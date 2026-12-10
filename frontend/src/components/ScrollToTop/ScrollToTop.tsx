"use client";

import { useEffect, useRef } from "react";

// Navigation par Précédent / Suivant : le navigateur restaure lui-même la position, on n'y touche pas.
let lastNavigationWasHistory = false;
// Premier affichage après un chargement complet (adresse tapée, F5) : comportement natif conservé.
let initialLoad = true;

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    lastNavigationWasHistory = true;
  });
}

/**
 * Remet la page tout en haut quand on y arrive par un lien interne sans ancre (ex. le nom dans
 * la barre du haut, depuis /chat). Constaté sous Edge : après la navigation, la page se retrouvait
 * défilée jusqu'à Parcours. Les liens avec ancre (/#parcours…) gardent leur comportement.
 */
export function ScrollToTop() {
  // En développement, React (mode Strict) exécute l'effet deux fois au montage : on ne traite qu'une fois.
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const fromHistory = lastNavigationWasHistory;
    lastNavigationWasHistory = false;
    if (initialLoad) {
      initialLoad = false;
      return;
    }
    if (fromHistory || window.location.hash) return;

    // « instant » : annule aussi un éventuel défilement fluide encore en cours.
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, []);

  return null;
}

/** Pour les tests : remet l'état du module comme au chargement de la page. */
export function resetScrollToTopForTests() {
  lastNavigationWasHistory = false;
  initialLoad = true;
}
