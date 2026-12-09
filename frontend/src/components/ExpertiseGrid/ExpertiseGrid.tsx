import { Section } from "../Section/Section";
import type { SectionProps } from "../sectionProps";
import styles from "./ExpertiseGrid.module.css";
import { ExpertiseIcon } from "./icons";

// Domaines d'expertise : le savoir-faire, sans liste d'outils (les outils sont dans TechGrid).
// Pas de cartes : une icône dans une pastille, le titre et une phrase.
export function ExpertiseGrid({ profile, ui }: SectionProps) {
  return (
    <Section id="expertise" title={ui.sections.expertise}>
      <ul className={styles.grid}>
        {profile.expertise.map((item) => (
          <li className={styles.item} key={item.title}>
            <span className={styles.badge}>
              <ExpertiseIcon className={styles.icon} name={item.icon} />
            </span>
            <h3 className={styles.title}>{item.title}</h3>
            <p className={styles.summary}>{item.summary}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
