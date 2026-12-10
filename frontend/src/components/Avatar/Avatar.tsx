import Image from "next/image";

import { site } from "@/config/site";
import { getInitials } from "@/lib/initials";
import { resolvePublicFile } from "@/lib/publicFile";
import styles from "./Avatar.module.css";

type Props = {
  name: string;
  /**
   * Dimensions intrinsèques de l'image, en pixels. La taille affichée vient de la variable CSS
   * --avatar-size, définie par la page (elle peut changer selon la largeur d'écran).
   */
  size: number;
  className?: string;
  /** Image affichée dès le chargement (au-dessus de la ligne de flottaison). */
  priority?: boolean;
};

/**
 * Photo ronde du portfolio (site.photo). Composant serveur : la présence du fichier est vérifiée
 * au build. La photo n'est pas dans Git : si elle manque, on affiche les initiales.
 */
export function Avatar({ name, size, className = "", priority = false }: Props) {
  const photo = resolvePublicFile(site.photo);

  return photo ? (
    <Image
      alt={name}
      className={`${styles.avatar} ${className}`}
      height={size}
      priority={priority}
      src={photo}
      width={size}
    />
  ) : (
    <div aria-label={name} className={`${styles.avatar} ${styles.initials} ${className}`} role="img">
      {getInitials(name)}
    </div>
  );
}
