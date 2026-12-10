import styles from "./TypingDots.module.css";

/**
 * Indicateur d'attente avant le premier morceau de la réponse : trois points qui sautent dans une bulle.
 * CSS seul : couleurs du thème, aucun fichier à charger.
 * Le texte reste lu par les lecteurs d'écran ; l'animation s'arrête si le mouvement réduit est demandé.
 */
export function TypingDots({ label }: { label: string }) {
  return (
    <div className={styles.bubble} role="status">
      <span aria-hidden="true" className={styles.dot} />
      <span aria-hidden="true" className={styles.dot} />
      <span aria-hidden="true" className={styles.dot} />
      <span className={styles.visuallyHidden}>{label}</span>
    </div>
  );
}
