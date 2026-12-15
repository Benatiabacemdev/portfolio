// Adresse e-mail jamais écrite en clair dans le HTML généré (ni dans les données React de la page) :
// le serveur l'encode au build, le navigateur la décode. La plupart des robots qui récoltent les
// adresses lisent le HTML sans exécuter le JavaScript. Ce n'est pas du chiffrement.

/** Inverse l'adresse puis l'encode en base64 : ni « @ » ni nom de domaine lisible. */
export function encodeEmail(email: string): string {
  return btoa([...email].reverse().join(""));
}

export function decodeEmail(encoded: string): string {
  return [...atob(encoded)].reverse().join("");
}
