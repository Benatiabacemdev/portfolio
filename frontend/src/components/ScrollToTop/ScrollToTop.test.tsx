import { render } from "@testing-library/react";
import { StrictMode } from "react";

import { ScrollToTop, resetScrollToTopForTests } from "./ScrollToTop";

const scrollTo = jest.fn();

beforeEach(() => {
  resetScrollToTopForTests();
  scrollTo.mockReset();
  window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
  window.history.replaceState(null, "", "/");
});

/** Premier affichage (chargement complet), puis retour sur la page par navigation interne. */
function loadThenNavigateBack() {
  render(<ScrollToTop />).unmount();
  render(<ScrollToTop />);
}

test("premier chargement (adresse tapée, F5) : position native conservée", () => {
  render(<ScrollToTop />);
  expect(scrollTo).not.toHaveBeenCalled();
});

test("arrivée par un lien interne sans ancre : remise en haut immédiate", () => {
  loadThenNavigateBack();
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
});

test("lien avec ancre (/#parcours) : on laisse aller à la section", () => {
  render(<ScrollToTop />).unmount();
  window.history.replaceState(null, "", "/#parcours");
  render(<ScrollToTop />);
  expect(scrollTo).not.toHaveBeenCalled();
});

test("bouton Précédent du navigateur : le navigateur restaure sa position", () => {
  render(<ScrollToTop />).unmount();
  window.dispatchEvent(new PopStateEvent("popstate"));
  render(<ScrollToTop />);
  expect(scrollTo).not.toHaveBeenCalled();

  // La navigation suivante, par un lien, remet bien en haut.
  render(<ScrollToTop />);
  expect(scrollTo).toHaveBeenCalledTimes(1);
});

test("mode Strict de React (effet exécuté deux fois) : le premier chargement reste intact", () => {
  render(
    <StrictMode>
      <ScrollToTop />
    </StrictMode>,
  );
  expect(scrollTo).not.toHaveBeenCalled();
});
