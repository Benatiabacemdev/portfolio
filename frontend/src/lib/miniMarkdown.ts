/**
 * Mini-markdown des réponses du chat : juste ce que le bot produit (consignes de backend/app/prompt.py).
 * - paragraphes (ligne vide entre deux), retours à la ligne gardés à l'intérieur ;
 * - listes à puces (- * •) et numérotées (1.) ;
 * - **gras** et *italique* ;
 * - un titre (# …), normalement interdit par les consignes, devient une ligne en gras.
 *
 * Sécurité : le résultat est une structure de données, rendue en éléments React (MarkdownText).
 * Jamais de HTML injecté : un « <script> » écrit par le LLM reste du texte.
 */

export type Inline = { text: string; bold?: true; italic?: true };

export type Block =
  | { type: "paragraph"; lines: string[] }
  | { type: "list"; ordered: boolean; items: string[] };

// **gras** ou *italique* (pas d'espace juste après l'étoile ouvrante ni avant la fermante).
const INLINE = /\*\*(?=\S)(.+?)(?<=\S)\*\*|\*(?=[^\s*])(.+?)(?<=[^\s*])\*/g;

export function parseInline(text: string): Inline[] {
  const parts: Inline[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) });
    parts.push(match[1] !== undefined ? { text: match[1], bold: true } : { text: match[2], italic: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;
const HEADING = /^\s*#{1,6}\s+(.*)$/;

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  // Bloc en cours de remplissage : on y ajoute tant que les lignes sont du même genre.
  let current: Block | null = null;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const bullet = BULLET.exec(line);
    const numbered = bullet ? null : NUMBERED.exec(line);
    const item = bullet ?? numbered;

    if (line.trim() === "") {
      current = null;
    } else if (item) {
      const ordered = numbered !== null;
      if (current?.type !== "list" || current.ordered !== ordered) {
        current = { type: "list", ordered, items: [] };
        blocks.push(current);
      }
      current.items.push(item[1]);
    } else {
      const heading = HEADING.exec(line);
      const content = heading ? `**${heading[1]}**` : line;
      if (current?.type !== "paragraph") {
        current = { type: "paragraph", lines: [] };
        blocks.push(current);
      }
      current.lines.push(content);
    }
  }
  return blocks;
}
