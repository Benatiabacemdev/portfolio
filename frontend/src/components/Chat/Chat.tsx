"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import type { Locale } from "@/i18n/config";
import type { Ui } from "@/i18n/types";
import { ChatError, streamChat, type ChatErrorKind, type ChatMessage } from "@/lib/chatStream";
import styles from "./Chat.module.css";
import { MarkdownText } from "./MarkdownText";
import { TypingDots } from "./TypingDots";

// Même limite que MAX_MESSAGE_CHARS du backend (au-delà, il répond 400).
const MAX_QUESTION_CHARS = 1000;

type Props = { lang: Locale; texts: Ui["chat"] };

/**
 * Conversation avec l'assistant. Composant client : il tourne dans le navigateur.
 *
 * L'historique ne vit que dans cette page (le serveur est sans état) et il est renvoyé
 * en entier à chaque question. Il ne contient que des échanges réussis : une question
 * en échec en est retirée et revient dans le champ de saisie.
 */
export function Chat({ lang, texts }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  /** Réponse en cours de réception ; null = aucune requête en cours. */
  const [streaming, setStreaming] = useState<string | null>(null);
  const [error, setError] = useState<ChatErrorKind | null>(null);
  const [input, setInput] = useState("");
  const controllerRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const busy = streaming !== null;

  // Quitter la page coupe la requête : le serveur libère sa place et ferme l'appel au LLM.
  useEffect(() => () => controllerRef.current?.abort(), []);

  // Garde la fin de la conversation visible pendant que la réponse s'écrit.
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages, streaming]);

  async function ask(raw: string) {
    const question = raw.trim();
    if (!question || busy) return;

    const before = messages;
    const history: ChatMessage[] = [...before, { role: "user", content: question }];
    const controller = new AbortController();
    controllerRef.current = controller;
    setMessages(history);
    setStreaming("");
    setError(null);
    setInput("");

    let answer = "";
    // En cas d'échec : retire la question de l'historique et la rend au champ de saisie.
    const giveBack = () => {
      setMessages(before);
      setInput(question);
    };

    try {
      for await (const chunk of streamChat({ lang, messages: history, signal: controller.signal })) {
        answer += chunk;
        setStreaming(answer);
      }
      setMessages([...history, { role: "assistant", content: answer }]);
    } catch (e) {
      if (controller.signal.aborted) {
        // Arrêt volontaire : on garde ce qui a été lu, sinon on revient à l'état d'avant.
        if (answer) setMessages([...history, { role: "assistant", content: answer }]);
        else giveBack();
      } else {
        setError(e instanceof ChatError ? e.kind : "unavailable");
        giveBack();
      }
    } finally {
      controllerRef.current = null;
      setStreaming(null);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void ask(input);
  }

  // Entrée envoie, Maj+Entrée passe à la ligne (pas pendant la composition d'un caractère accentué).
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void ask(input);
    }
  }

  return (
    <div className={styles.chat}>
      <div className={styles.log} role="log" aria-live="polite" aria-busy={busy}>
        {messages.map((message, index) => (
          <Message key={index} role={message.role} content={message.content} texts={texts} />
        ))}
        {busy &&
          (streaming ? (
            <Message role="assistant" content={streaming} texts={texts} />
          ) : (
            <TypingDots label={texts.thinking} />
          ))}
        <div ref={endRef} />
      </div>

      {messages.length === 0 && !busy && (
        <ul className={styles.suggestions} aria-label={texts.suggestionsTitle}>
          {texts.suggestions.map((suggestion) => (
            <li key={suggestion}>
              <button type="button" className={styles.suggestion} onClick={() => void ask(suggestion)}>
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {texts.errors[error]}
        </p>
      )}

      <form className={styles.form} onSubmit={onSubmit}>
        <label className={styles.visuallyHidden} htmlFor="chat-question">
          {texts.inputLabel}
        </label>
        <textarea
          id="chat-question"
          className={styles.input}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={texts.placeholder}
          maxLength={MAX_QUESTION_CHARS}
          rows={2}
          aria-describedby={texts.privacy ? "chat-privacy" : undefined}
        />
        {busy ? (
          <button type="button" className={styles.stop} onClick={() => controllerRef.current?.abort()}>
            {texts.stop}
          </button>
        ) : (
          <button type="submit" className={styles.send} disabled={!input.trim()}>
            {texts.send}
          </button>
        )}
        {/* Mention RGPD : lue avant d'envoyer, et par les lecteurs d'écran avec le champ. */}
        {texts.privacy && (
          <p id="chat-privacy" className={styles.privacy}>
            {texts.privacy}
          </p>
        )}
      </form>
    </div>
  );
}

function Message({ role, content, texts }: ChatMessage & { texts: Ui["chat"] }) {
  const isUser = role === "user";
  return (
    <div className={isUser ? styles.user : styles.assistant}>
      <span className={styles.visuallyHidden}>{isUser ? texts.userLabel : texts.assistantLabel} : </span>
      {/* La question du visiteur reste du texte brut ; seule la réponse du bot est mise en forme. */}
      {isUser ? (
        <p className={`${styles.bubble} ${styles.plain}`}>{content}</p>
      ) : (
        <div className={styles.bubble}>
          <MarkdownText text={content} />
        </div>
      )}
    </div>
  );
}
