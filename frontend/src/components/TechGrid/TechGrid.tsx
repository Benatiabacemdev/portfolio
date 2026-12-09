import { Section } from "../Section/Section";
import type { SectionProps } from "../sectionProps";
import { Tag } from "../Tag/Tag";
import styles from "./TechGrid.module.css";

// Technologies en une seule liste de tags, dans l'ordre de profile.json.
export function TechGrid({ profile, ui }: SectionProps) {
  return (
    <Section id="technologies" title={ui.sections.technologies}>
      <ul className={styles.items}>
        {profile.technologies.map((tech) => (
          <li key={tech.name}>
            <Tag logo={tech.logo} name={tech.name} />
          </li>
        ))}
      </ul>
    </Section>
  );
}
