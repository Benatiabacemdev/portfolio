import { render, screen, within } from "@testing-library/react";

import { site } from "@/config/site";
import { getContent } from "@/i18n/content";
import { getInitials } from "@/lib/initials";
import { resolvePublicFile } from "@/lib/publicFile";
import { ChatPage } from "./ChatPage";

jest.mock("@/lib/publicFile");
const mockedResolve = jest.mocked(resolvePublicFile);

const { profile, ui } = getContent("fr");
const originalUrl = site.linkedinUrl;

afterEach(() => {
  site.linkedinUrl = originalUrl;
});

test("colonne d'accueil : photo, mot d'accueil et lien LinkedIn", () => {
  mockedResolve.mockReturnValue("/photo.jpg");
  site.linkedinUrl = "https://www.linkedin.com/in/exemple";
  render(<ChatPage lang="fr" />);

  const aside = screen.getByRole("complementary");
  const photo = within(aside).getByRole("img", { name: profile.identity.name });
  expect(photo.tagName).toBe("IMG");
  expect(within(aside).getByText(ui.chat.intro)).toBeInTheDocument();
  const link = within(aside).getByRole("link", { name: ui.contact.linkedinCta });
  expect(link).toHaveAttribute("href", "https://www.linkedin.com/in/exemple");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
});

test("sans photo au build : initiales ; sans URL LinkedIn : pas de lien", () => {
  mockedResolve.mockReturnValue(null);
  site.linkedinUrl = "";
  render(<ChatPage lang="fr" />);

  const avatar = within(screen.getByRole("complementary")).getByRole("img", { name: profile.identity.name });
  expect(avatar.tagName).not.toBe("IMG");
  expect(avatar).toHaveTextContent(getInitials(profile.identity.name));
  expect(screen.queryByRole("link", { name: ui.contact.linkedinCta })).not.toBeInTheDocument();
});

test("h1 pour les lecteurs d'écran (masqué à l'écran) et conversation", () => {
  mockedResolve.mockReturnValue(null);
  render(<ChatPage lang="fr" />);

  expect(ui.chat.title).not.toBe("");
  const h1 = screen.getByRole("heading", { level: 1, name: ui.chat.title });
  expect(h1).toHaveClass("visuallyHidden");
  expect(screen.getByRole("textbox", { name: ui.chat.inputLabel })).toBeInTheDocument();
  if (ui.chat.disclaimer) expect(screen.getByText(ui.chat.disclaimer)).toBeInTheDocument();
});
