import { decodeEmail, encodeEmail } from "./obfuscateEmail";

test("l'adresse encodée ne contient ni l'adresse, ni « @ », ni le domaine", () => {
  const encoded = encodeEmail("contact@exemple.fr");
  expect(encoded).not.toContain("@");
  expect(encoded).not.toContain("contact");
  expect(encoded).not.toContain("exemple");
});

test("le décodage rend l'adresse d'origine", () => {
  expect(decodeEmail(encodeEmail("contact@exemple.fr"))).toBe("contact@exemple.fr");
});
