/**
 * Période d'une expérience en années ("2021 – 2023", "2023 – aujourd'hui", "2017").
 * `start` et `end` au format AAAA-MM ; `end` null = en cours.
 */
export function formatPeriod(start: string, end: string | null, presentLabel: string): string {
  const from = start.slice(0, 4);
  const to = end === null ? presentLabel : end.slice(0, 4);
  return from === to ? from : `${from} – ${to}`;
}

/**
 * Période au mois près, dans la langue de la page ("févr. 2023 – aujourd'hui").
 * Calculée au build (composant serveur) pour que le HTML et l'hydratation concordent.
 */
export function formatMonthPeriod(start: string, end: string | null, presentLabel: string, lang: string): string {
  const fmt = new Intl.DateTimeFormat(lang, { month: "short", year: "numeric", timeZone: "UTC" });
  const toDate = (ym: string) => new Date(`${ym}-01T00:00:00Z`);
  const to = end === null ? presentLabel : fmt.format(toDate(end));
  return `${fmt.format(toDate(start))} – ${to}`;
}
