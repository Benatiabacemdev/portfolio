/**
 * Client du chat : envoie l'historique à POST /api/chat et lit la réponse en streaming (SSE).
 *
 * Pas d'EventSource : il ne fait que du GET. On lit donc le corps de fetch nous-mêmes.
 * Événements envoyés par le backend (backend/app/chat.py) :
 *   data: "morceau"      texte encodé en JSON, autant que nécessaire
 *   event: done          fin normale
 *   event: error         erreur après le début du flux (le statut HTTP 200 est déjà parti)
 *   : ping               commentaire de maintien de connexion, ignoré
 */
import type { Locale } from "@/i18n/config";

/** Miroir du ChatMessage du backend : le client n'envoie jamais de rôle « system ». */
export type ChatMessage = { role: "user" | "assistant"; content: string };

/**
 * Cause d'un échec, que l'interface traduit en message (textes dans ui.json, pas ici).
 * - rejected : requête refusée (400/422), par exemple une question trop longue ;
 * - rateLimited : trop de questions depuis cette IP (429, limite Nginx) ;
 * - unavailable : serveur injoignable, en erreur, ou fournisseur LLM en échec ;
 * - interrupted : flux coupé avant la fin (réseau, proxy).
 */
export type ChatErrorKind = "rejected" | "rateLimited" | "unavailable" | "interrupted";

export class ChatError extends Error {
  constructor(public readonly kind: ChatErrorKind) {
    super(kind);
    this.name = "ChatError";
  }
}

export type SSEEvent = { event: string; data: string };

/**
 * Découpe un flux de texte en événements SSE.
 * Les paquets réseau ne respectent pas les limites des événements : on accumule jusqu'à une ligne vide.
 */
export async function* parseSSE(chunks: AsyncIterable<string>): AsyncGenerator<SSEEvent> {
  let buffer = "";
  let event = "message";
  let data: string[] = [];

  for await (const chunk of chunks) {
    buffer += chunk;
    let newline: number;
    while ((newline = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, newline).replace(/\r$/, "");
      buffer = buffer.slice(newline + 1);

      if (line === "") {
        // Ligne vide : fin de l'événement.
        if (data.length > 0) yield { event, data: data.join("\n") };
        event = "message";
        data = [];
      } else if (line.startsWith(":")) {
        // Commentaire (ping) : ignoré.
      } else {
        const colon = line.indexOf(":");
        const field = colon === -1 ? line : line.slice(0, colon);
        const value = colon === -1 ? "" : line.slice(colon + 1).replace(/^ /, "");
        if (field === "event") event = value;
        else if (field === "data") data.push(value);
      }
    }
  }
}

/** Lit le corps d'une réponse en texte UTF-8, sans couper un caractère réparti sur deux paquets. */
async function* readText(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      yield decoder.decode(value, { stream: true });
    }
    const rest = decoder.decode();
    if (rest) yield rest;
  } finally {
    // Sortie anticipée (annulation, erreur) : on libère le flux, la connexion se ferme.
    reader.releaseLock();
  }
}

function errorForStatus(status: number): ChatError {
  if (status === 429) return new ChatError("rateLimited");
  if (status >= 400 && status < 500) return new ChatError("rejected");
  return new ChatError("unavailable");
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export type StreamChatOptions = {
  lang: Locale;
  /** Historique complet, terminé par la question : le serveur est sans état. */
  messages: ChatMessage[];
  /** Annule la requête (bouton Stop, sortie de la page) : le serveur libère alors sa place. */
  signal?: AbortSignal;
  /**
   * Préfixe de l'URL de l'API. Vide en production (même origine, servie par Nginx).
   * En développement : NEXT_PUBLIC_API_BASE=http://localhost:8000 dans frontend/.env.local.
   */
  apiBase?: string;
};

/**
 * Envoie la conversation et renvoie la réponse morceau par morceau.
 * Lève ChatError en cas d'échec ; une annulation volontaire lève l'AbortError d'origine.
 */
export async function* streamChat({
  lang,
  messages,
  signal,
  apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "",
}: StreamChatOptions): AsyncGenerator<string> {
  let response: Response;
  try {
    response = await fetch(`${apiBase}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lang, messages }),
      signal,
    });
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new ChatError("unavailable");
  }

  if (!response.ok) throw errorForStatus(response.status);
  if (!response.body) throw new ChatError("unavailable");

  try {
    for await (const { event, data } of parseSSE(readText(response.body))) {
      if (event === "done") return;
      if (event === "error") throw new ChatError("unavailable");
      if (event === "message") yield JSON.parse(data) as string;
    }
  } catch (error) {
    if (error instanceof ChatError || isAbort(error)) throw error;
    throw new ChatError("interrupted");
  }
  // Fin du flux sans « done » : réponse incomplète.
  throw new ChatError("interrupted");
}
