// Icônes au trait (24 × 24) des domaines d'expertise, dessinées en SVG pour ne dépendre d'aucune librairie.
// Le nom est choisi dans profile.json (champ "icon") ; un nom inconnu affiche l'étoile.

const paths: Record<string, string[]> = {
  star: ["M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"],
  cloud: ["M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 17.7 8.1 4.5 4.5 0 0 1 17 18z", "M12 15V10", "M9.5 12.5L12 10l2.5 2.5"],
  refresh: ["M20 11a8 8 0 0 0-14.3-4.9L4 8", "M4 3v5h5", "M4 13a8 8 0 0 0 14.3 4.9L20 16", "M20 21v-5h-5"],
  code: ["M8 7l-5 5 5 5", "M16 7l5 5-5 5", "M13.5 4l-3 16"],
  shield: ["M12 3l8 3v6c0 4.8-3.4 8-8 9-4.6-1-8-4.2-8-9V6z", "M8.5 12l2.5 2.5 4.5-4.5"],
  people: [
    "M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20",
    "M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
    "M21 20v-1.5a4 4 0 0 0-3-3.87",
    "M15.5 4.1a3.5 3.5 0 0 1 0 6.8",
  ],
  compass: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M15.5 8.5l-2 5-5 2 2-5z"],
};

export function ExpertiseIcon({ name, className }: { name: string; className?: string }) {
  const d = paths[name] ?? paths.star;
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
    >
      {d.map((p) => (
        <path d={p} key={p} />
      ))}
    </svg>
  );
}
