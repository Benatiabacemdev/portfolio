/** Initiales des deux premiers mots du nom ("Bacem Ben Atia" -> "BB"). */
export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

/**
 * Initiales d'une entreprise, en ignorant les petits mots en minuscule
 * ("Banque de France" -> "BF", "Vinci" -> "V").
 */
export function getCompanyInitials(company: string): string {
  const words = company.trim().split(/\s+/);
  const significant = words.filter((w) => /^\p{Lu}/u.test(w));
  return (significant.length > 0 ? significant : words)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
}
