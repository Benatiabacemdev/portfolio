import { parseBlocks, parseInline } from "./miniMarkdown";

describe("parseInline", () => {
  it("texte simple", () => {
    expect(parseInline("Bonjour")).toEqual([{ text: "Bonjour" }]);
  });

  it("gras et italique", () => {
    expect(parseInline("Il a **migré 400 sites** en *deux* ans")).toEqual([
      { text: "Il a " },
      { text: "migré 400 sites", bold: true },
      { text: " en " },
      { text: "deux", italic: true },
      { text: " ans" },
    ]);
  });

  it("marqueur non fermé (réponse en cours d'écriture) : laissé tel quel", () => {
    expect(parseInline("Il a **migré")).toEqual([{ text: "Il a **migré" }]);
  });

  it("une étoile isolée n'est pas de l'italique", () => {
    expect(parseInline("2 * 3 = 6")).toEqual([{ text: "2 * 3 = 6" }]);
  });

  it("le HTML reste du texte", () => {
    expect(parseInline("<script>alert(1)</script>")).toEqual([{ text: "<script>alert(1)</script>" }]);
  });
});

describe("parseBlocks", () => {
  it("paragraphes séparés par une ligne vide, lignes gardées à l'intérieur", () => {
    expect(parseBlocks("Ligne 1\nLigne 2\n\nParagraphe 2")).toEqual([
      { type: "paragraph", lines: ["Ligne 1", "Ligne 2"] },
      { type: "paragraph", lines: ["Paragraphe 2"] },
    ]);
  });

  it("liste à puces après une phrase, sans ligne vide entre les deux", () => {
    expect(parseBlocks("Ses certifications :\n- PL-900\n* AZ-900\n• MS-900\nFin.")).toEqual([
      { type: "paragraph", lines: ["Ses certifications :"] },
      { type: "list", ordered: false, items: ["PL-900", "AZ-900", "MS-900"] },
      { type: "paragraph", lines: ["Fin."] },
    ]);
  });

  it("liste numérotée", () => {
    expect(parseBlocks("1. Cadrage\n2. Migration")).toEqual([
      { type: "list", ordered: true, items: ["Cadrage", "Migration"] },
    ]);
  });

  it("une puce puis un numéro : deux listes distinctes", () => {
    expect(parseBlocks("- a\n1. b")).toEqual([
      { type: "list", ordered: false, items: ["a"] },
      { type: "list", ordered: true, items: ["b"] },
    ]);
  });

  it("titre markdown : rendu comme un paragraphe en gras", () => {
    expect(parseBlocks("### Expériences\nTexte")).toEqual([
      { type: "paragraph", lines: ["**Expériences**", "Texte"] },
    ]);
  });

  it("fins de ligne \\r\\n et lignes vides en trop", () => {
    expect(parseBlocks("\r\nA\r\n\r\n\r\nB\r\n")).toEqual([
      { type: "paragraph", lines: ["A"] },
      { type: "paragraph", lines: ["B"] },
    ]);
  });

  it("texte vide : aucun bloc", () => {
    expect(parseBlocks("")).toEqual([]);
  });
});
