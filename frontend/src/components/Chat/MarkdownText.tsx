import { Fragment } from "react";

import { parseBlocks, parseInline } from "@/lib/miniMarkdown";
import styles from "./Chat.module.css";

/** Réponse du bot mise en forme (mini-markdown). Tout est rendu en éléments React, jamais en HTML brut. */
export function MarkdownText({ text }: { text: string }) {
  return (
    <>
      {parseBlocks(text).map((block, index) => {
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List key={index} className={styles.list}>
              {block.items.map((item, i) => (
                <li key={i}>
                  <InlineText text={item} />
                </li>
              ))}
            </List>
          );
        }
        return (
          <p key={index} className={styles.paragraph}>
            {block.lines.map((line, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                <InlineText text={line} />
              </Fragment>
            ))}
          </p>
        );
      })}
    </>
  );
}

function InlineText({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((part, i) =>
        part.bold ? <strong key={i}>{part.text}</strong> : part.italic ? <em key={i}>{part.text}</em> : part.text,
      )}
    </>
  );
}
