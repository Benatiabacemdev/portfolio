// Bulle de discussion au trait (24 × 24), même dessin que les icônes d'Expertise.
// Remplace l'emoji 💬, dont le rendu change d'un système à l'autre.
// Décorative : le texte du bouton suffit (aria-hidden). Taille et couleur viennent du bouton.
export function ChatIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height="18"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
      width="18"
    >
      <path d="M20.5 11.5a8 8 0 0 1-11.7 7.1L4 20l1.3-4.4A8 8 0 1 1 20.5 11.5z" />
      <path d="M8.5 10h7M8.5 13.5h4.5" />
    </svg>
  );
}
