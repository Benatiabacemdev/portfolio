"use client";

import { useState } from "react";

import styles from "./ExperienceList.module.css";

export type ExperienceItem = {
  id: string;
  company: string;
  role: string;
  /** Déjà formatée au build ("févr. 2023 – aujourd'hui"). */
  period: string;
  /** Chemin du logo s'il existe dans public/, sinon null (initiales). */
  logoSrc: string | null;
  initials: string;
  summary: string;
  highlights: string[];
};

type Props = { items: ExperienceItem[]; highlightsTitle: string };

/**
 * Liste dépliable (une seule expérience ouverte à la fois) : le détail s'ouvre sous la ligne cliquée.
 * Tout est fermé au départ ; un second clic sur la même ligne referme le détail.
 */
export function ExperienceExplorer({ items, highlightsTitle }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  function toggle(id: string) {
    setSelectedId((current) => (current === id ? null : id));
  }

  return (
    <ul className={styles.list}>
      {items.map((xp) => {
        const open = xp.id === selectedId;
        const panelId = `xp-${xp.id}`;
        return (
          <li key={xp.id}>
            <button
              aria-controls={panelId}
              aria-expanded={open}
              className={styles.row}
              id={`${panelId}-btn`}
              onClick={() => toggle(xp.id)}
              type="button"
            >
              <Logo initials={xp.initials} src={xp.logoSrc} />
              <span className={styles.heading}>
                <span className={styles.company}>{xp.company}</span>
                <span className={styles.role}>{xp.role}</span>
              </span>
              <span className={styles.period}>{xp.period}</span>
            </button>

            {open && (
              <div aria-labelledby={`${panelId}-btn`} className={styles.panel} id={panelId} role="region">
                <p className={styles.summary}>{xp.summary}</p>

                {xp.highlights.length > 0 && (
                  <>
                    <h3 className={styles.subTitle}>{highlightsTitle}</h3>
                    <ul className={styles.highlights}>
                      {xp.highlights.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Logo({ src, initials }: { src: string | null; initials: string }) {
  if (src) {
    // Décoratif (alt vide) : le nom de l'entreprise est écrit à côté.
    // eslint-disable-next-line @next/next/no-img-element -- petit fichier statique, pas besoin de next/image
    return <img alt="" className={styles.logo} src={src} />;
  }
  return (
    <span aria-hidden="true" className={`${styles.logo} ${styles.initials}`}>
      {initials}
    </span>
  );
}
