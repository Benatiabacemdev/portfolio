// Content-Security-Policy du site statique, calculée après `next build`.
//
// Next.js (App Router) écrit des scripts en ligne dans chaque page (self.__next_f.push…).
// Plutôt que 'unsafe-inline' (qui laisserait passer aussi un script injecté), la CSP autorise
// chacun d'eux par son empreinte sha256 : le HTML étant figé au build, les empreintes aussi.
// Le programme qui parcourt out/ est build-csp.ts ; ce fichier ne contient que des fonctions pures.

import { createHash } from "node:crypto";

const SCRIPT_TAG = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;

/** Contenu des balises <script> sans attribut src, tel qu'il est servi (empreinte exacte). */
export function inlineScripts(html: string): string[] {
  const scripts: string[] = [];
  for (const [, attributes, code] of html.matchAll(SCRIPT_TAG)) {
    if (!/\bsrc\s*=/i.test(attributes)) scripts.push(code);
  }
  return scripts;
}

/** Source CSP d'un script en ligne : sha256 de ses octets UTF-8, en base64. */
export function hashScript(code: string): string {
  const digest = createHash("sha256").update(code, "utf8").digest("base64");
  return `'sha256-${digest}'`;
}

/**
 * Code exécutable qu'aucune empreinte ne peut autoriser : gestionnaires d'événements
 * (onclick=…) et liens javascript:. Le build doit échouer s'il y en a, sinon la CSP
 * les bloquerait en silence dans le navigateur.
 */
export function findUnhashable(html: string): string[] {
  const withoutScripts = html.replace(SCRIPT_TAG, "");
  const found: string[] = [];
  for (const [tag] of withoutScripts.matchAll(/<[a-z][^>]*>/gi)) {
    if (/\son[a-z]+\s*=/i.test(tag) || /\b(?:href|src|action|formaction)\s*=\s*["']?\s*javascript:/i.test(tag)) {
      found.push(tag);
    }
  }
  return found;
}

/**
 * Politique complète. Tout vient du même domaine : pages, scripts, CSS, images, et /api
 * (Nginx sert le site et l'API sur la même origine).
 * - style-src 'unsafe-inline' : Next ajoute style="color:transparent" aux <Image> ; un style
 *   injecté ne peut pas exécuter de code, le risque est faible.
 * - upgrade-insecure-requests viendra avec le TLS (il casserait le test local en http).
 */
export function buildPolicy(scriptHashes: Iterable<string>): string {
  const hashes = [...new Set(scriptHashes)].sort();
  return [
    "default-src 'self'",
    ["script-src 'self'", ...hashes].join(" "),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** Ligne de configuration Nginx, incluse dans le bloc server (voir default.conf.template). */
export function nginxDirective(policy: string): string {
  return [
    "# Généré par frontend/scripts/build-csp.ts au build de l'image : ne pas modifier à la main.",
    `add_header Content-Security-Policy "${policy}" always;`,
    "",
  ].join("\n");
}
