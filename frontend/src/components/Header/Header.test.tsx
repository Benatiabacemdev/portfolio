import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { getContent } from "@/i18n/content";
import { Header } from "./Header";

const { ui, profile } = getContent("fr");

function renderHeader() {
  return render(<Header lang="fr" name={profile.identity.name} ui={ui} />);
}

test("le nom renvoie vers l'accueil de la langue", () => {
  renderHeader();
  expect(screen.getByRole("link", { name: profile.identity.name })).toHaveAttribute("href", "/");
});

test("les ancres de l'accueil fonctionnent depuis n'importe quelle page", () => {
  renderHeader();
  expect(screen.getByRole("link", { name: ui.nav.experience })).toHaveAttribute("href", "/#parcours");
  expect(screen.getByRole("link", { name: ui.nav.expertise })).toHaveAttribute("href", "/#expertise");
  expect(screen.getByRole("link", { name: ui.nav.technologies })).toHaveAttribute("href", "/#technologies");
  expect(screen.getByRole("link", { name: ui.nav.contact })).toHaveAttribute("href", "/#contact");
});

test("le chat est une page dédiée", () => {
  renderHeader();
  expect(screen.getByRole("link", { name: ui.nav.chat })).toHaveAttribute("href", "/chat/");
});

test("en anglais, les liens sont préfixés par /en", () => {
  render(<Header lang="en" name={profile.identity.name} ui={getContent("en").ui} />);
  expect(screen.getByRole("link", { name: profile.identity.name })).toHaveAttribute("href", "/en/");
  expect(screen.getByRole("link", { name: getContent("en").ui.nav.chat })).toHaveAttribute("href", "/en/chat/");
});

test("la barre est un <header> avec une navigation", () => {
  renderHeader();
  expect(screen.getByRole("banner")).toBeInTheDocument();
  expect(screen.getByRole("navigation")).toBeInTheDocument();
});

describe("menu mobile", () => {
  // Le bouton n'est visible que sur petit écran (CSS) ; jsdom ne lit pas le CSS, il est donc toujours là.
  const menuButton = () => screen.getByRole("button", { name: ui.nav.menu });

  test("le bouton est fermé au départ et désigne la navigation qu'il contrôle", () => {
    renderHeader();
    expect(menuButton()).toHaveAttribute("aria-expanded", "false");
    expect(menuButton()).toHaveAttribute("aria-controls", screen.getByRole("navigation").id);
  });

  test("un clic ouvre puis referme le menu", async () => {
    const user = userEvent.setup();
    renderHeader();
    await user.click(menuButton());
    expect(menuButton()).toHaveAttribute("aria-expanded", "true");
    await user.click(menuButton());
    expect(menuButton()).toHaveAttribute("aria-expanded", "false");
  });

  test("choisir un lien referme le menu", async () => {
    const user = userEvent.setup();
    renderHeader();
    await user.click(menuButton());
    await user.click(screen.getByRole("link", { name: ui.nav.expertise }));
    expect(menuButton()).toHaveAttribute("aria-expanded", "false");
  });

  test("Échap referme le menu et rend le focus au bouton", async () => {
    const user = userEvent.setup();
    renderHeader();
    await user.click(menuButton());
    screen.getByRole("link", { name: ui.nav.contact }).focus();
    await user.keyboard("{Escape}");
    expect(menuButton()).toHaveAttribute("aria-expanded", "false");
    expect(menuButton()).toHaveFocus();
  });

  test("un clic en dehors du menu le referme", async () => {
    const user = userEvent.setup();
    renderHeader();
    await user.click(menuButton());
    await user.click(document.body);
    expect(menuButton()).toHaveAttribute("aria-expanded", "false");
  });
});
