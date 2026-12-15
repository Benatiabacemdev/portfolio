// Icônes des boutons de contact (décoratives : le nom du lien est porté par aria-label).

export function LinkedInIcon() {
  return (
    <svg aria-hidden="true" fill="currentColor" height="22" viewBox="0 0 24 24" width="22">
      <circle cx="5.5" cy="5.2" r="2.1" />
      <rect height="11.6" rx="0.4" width="3.6" x="3.7" y="8.9" />
      <path d="M9.6 8.9h3.4v1.6c.7-1.2 2-1.9 3.7-1.9 3 0 4.3 1.9 4.3 5.1v6.8h-3.6v-6.2c0-1.6-.6-2.5-1.9-2.5-1.4 0-2.4 1-2.4 2.7v6H9.6z" />
    </svg>
  );
}

export function MailIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="22"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
      width="22"
    >
      <rect height="14" rx="2" width="18" x="3" y="5" />
      <path d="m3.8 6.5 8.2 6.3 8.2-6.3" />
    </svg>
  );
}
