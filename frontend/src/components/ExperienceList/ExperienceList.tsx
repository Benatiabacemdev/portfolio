import { getCompanyInitials } from "@/lib/initials";
import { formatMonthPeriod } from "@/lib/period";
import { resolvePublicFile } from "@/lib/publicFile";
import { Section } from "../Section/Section";
import type { SectionProps } from "../sectionProps";
import { ExperienceExplorer, type ExperienceItem } from "./ExperienceExplorer";

// Parcours (composant serveur) : prépare au build ce qui dépend du disque ou de la langue
// (logo présent ou non, dates formatées), puis délègue l'interaction au composant client.
export function ExperienceList({ lang, profile, ui }: SectionProps) {
  const items: ExperienceItem[] = profile.experiences.map((xp) => ({
    id: xp.id,
    company: xp.company,
    role: xp.role,
    period: formatMonthPeriod(xp.start, xp.end, ui.experience.present, lang),
    logoSrc: xp.logo ? resolvePublicFile(`/logos/${xp.logo}`) : null,
    initials: getCompanyInitials(xp.company),
    summary: xp.summary,
    highlights: xp.highlights,
  }));

  return (
    <Section id="parcours" title={ui.sections.experience}>
      <ExperienceExplorer highlightsTitle={ui.experience.highlightsTitle} items={items} />
    </Section>
  );
}
