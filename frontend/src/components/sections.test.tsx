// Tests des sections de défilement de l'accueil (contenu réel ou gabarit, selon ce qui est présent).
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";

import { site } from "@/config/site";
import { getContent } from "@/i18n/content";
import { getCompanyInitials } from "@/lib/initials";
import { formatMonthPeriod } from "@/lib/period";
import { resolvePublicFile } from "@/lib/publicFile";
import { Certifications } from "./Certifications/Certifications";
import { Contact } from "./Contact/Contact";
import { ExperienceList } from "./ExperienceList/ExperienceList";
import { ExpertiseGrid } from "./ExpertiseGrid/ExpertiseGrid";
import { Tag } from "./Tag/Tag";
import { TechGrid } from "./TechGrid/TechGrid";

jest.mock("@/lib/publicFile");
const mockedResolve = jest.mocked(resolvePublicFile);

const { profile, ui } = getContent("fr");
const props = { lang: "fr" as const, profile, ui };

beforeEach(() => mockedResolve.mockReturnValue(null));

describe("ExperienceList", () => {
  test("une ligne par expérience, toutes fermées au départ", () => {
    render(<ExperienceList {...props} />);
    const rows = screen.getAllByRole("button");
    expect(rows).toHaveLength(profile.experiences.length);
    rows.forEach((row) => expect(row).toHaveAttribute("aria-expanded", "false"));
  });

  test("la ligne montre l'entreprise, le rôle et la période au mois près", () => {
    render(<ExperienceList {...props} />);
    const first = profile.experiences[0];
    const row = screen.getByRole("button", { name: new RegExp(first.company) });
    expect(row).toHaveTextContent(first.role);
    expect(row).toHaveTextContent(formatMonthPeriod(first.start, first.end, ui.experience.present, "fr"));
  });

  test("sans fichier de logo, les initiales de l'entreprise remplacent le logo", () => {
    render(<ExperienceList {...props} />);
    const first = profile.experiences[0];
    expect(screen.getByRole("button", { name: new RegExp(first.company) })).toHaveTextContent(
      getCompanyInitials(first.company),
    );
  });

  test("un clic ouvre le détail (description et réalisations), un second clic le referme", async () => {
    render(<ExperienceList {...props} />);
    const first = profile.experiences[0];
    const row = screen.getByRole("button", { name: new RegExp(first.company) });

    await userEvent.click(row);
    expect(row).toHaveAttribute("aria-expanded", "true");
    const panel = screen.getByRole("region", { name: new RegExp(first.company) });
    expect(within(panel).getByText(first.summary)).toBeInTheDocument();
    for (const h of first.highlights) expect(within(panel).getByText(h)).toBeInTheDocument();

    await userEvent.click(row);
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(first.summary)).not.toBeInTheDocument();
  });

  test("un clic sur une autre ligne remplace le détail affiché", async () => {
    if (profile.experiences.length < 2) return;
    render(<ExperienceList {...props} />);
    const [first, second] = profile.experiences;
    await userEvent.click(screen.getByRole("button", { name: new RegExp(first.company) }));
    await userEvent.click(screen.getByRole("button", { name: new RegExp(second.company) }));
    expect(screen.getByText(second.summary)).toBeInTheDocument();
    expect(screen.queryByText(first.summary)).not.toBeInTheDocument();
  });

  test("est la section #parcours", () => {
    render(<ExperienceList {...props} />);
    expect(screen.getByRole("region", { name: ui.sections.experience })).toHaveAttribute("id", "parcours");
  });
});

describe("ExpertiseGrid", () => {
  test("est la section #expertise et affiche chaque domaine avec son résumé", () => {
    render(<ExpertiseGrid {...props} />);
    expect(screen.getByRole("region", { name: ui.sections.expertise })).toHaveAttribute("id", "expertise");
    for (const item of profile.expertise) {
      expect(screen.getByRole("heading", { level: 3, name: item.title })).toBeInTheDocument();
      expect(screen.getByText(item.summary)).toBeInTheDocument();
    }
  });
});

describe("TechGrid", () => {
  test("est la section #technologies et liste les technologies dans l'ordre", () => {
    render(<TechGrid {...props} />);
    expect(screen.getByRole("region", { name: ui.sections.technologies })).toHaveAttribute("id", "technologies");
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual(profile.technologies.map((tech) => tech.name));
  });
});

describe("Tag", () => {
  test("sans fichier de logo : texte seul", () => {
    render(<Tag logo="react.svg" name="React" />);
    expect(screen.getByText("React")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  test("avec un fichier de logo présent dans public/logos : image décorative + texte", () => {
    mockedResolve.mockReturnValue("/logos/react.svg");
    const { container } = render(<Tag logo="react.svg" name="React" />);
    const img = container.querySelector("img");
    expect(img).toHaveAttribute("src", "/logos/react.svg");
    expect(img).toHaveAttribute("alt", "");
    expect(screen.getByText("React")).toBeInTheDocument();
  });
});

describe("Certifications", () => {
  test("est la section #certifications et liste certifications et formation", () => {
    render(<Certifications {...props} />);
    expect(screen.getByRole("region", { name: ui.sections.certifications })).toHaveAttribute("id", "certifications");
    for (const text of [...profile.certifications, ...profile.education]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });
});

describe("Contact", () => {
  const originalUrl = site.linkedinUrl;
  afterEach(() => {
    site.linkedinUrl = originalUrl;
  });

  test("est la section #contact et propose le chat", () => {
    render(<Contact {...props} />);
    expect(screen.getByRole("region", { name: ui.sections.contact })).toHaveAttribute("id", "contact");
    expect(screen.getByRole("link", { name: new RegExp(ui.contact.chatCta) })).toHaveAttribute("href", "/chat/");
  });

  test("le bouton du chat porte une icône au trait, pas un emoji", () => {
    render(<Contact {...props} />);
    const link = screen.getByRole("link", { name: ui.contact.chatCta });
    expect(link.querySelector("svg[aria-hidden='true']")).not.toBeNull();
    expect(link.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  test("sans URL LinkedIn configurée, pas de bouton LinkedIn", () => {
    site.linkedinUrl = "";
    render(<Contact {...props} />);
    expect(screen.queryByRole("link", { name: new RegExp(ui.contact.linkedinCta) })).not.toBeInTheDocument();
  });

  test("avec une URL LinkedIn, le lien s'ouvre dans un nouvel onglet en toute sécurité", () => {
    site.linkedinUrl = "https://www.linkedin.com/in/exemple";
    render(<Contact {...props} />);
    const link = screen.getByRole("link", { name: new RegExp(ui.contact.linkedinCta) });
    expect(link).toHaveAttribute("href", "https://www.linkedin.com/in/exemple");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("LinkedIn est une icône seule, nommée pour les lecteurs d'écran", () => {
    site.linkedinUrl = "https://www.linkedin.com/in/exemple";
    render(<Contact {...props} />);
    const link = screen.getByRole("link", { name: ui.contact.linkedinCta });
    expect(link.querySelector("svg[aria-hidden='true']")).not.toBeNull();
    expect(link.textContent).toBe("");
  });

  test("dans le navigateur, l'icône e-mail ouvre la messagerie vers l'adresse du profil", () => {
    render(<Contact {...props} />);
    const link = screen.getByRole("link", { name: ui.contact.emailCta });
    expect(link).toHaveAttribute("href", `mailto:${profile.identity.email}`);
    expect(link.textContent).toBe("");
  });

  test("le HTML généré au build ne contient pas l'adresse e-mail", () => {
    const html = renderToString(<Contact {...props} />);
    expect(html).not.toContain(profile.identity.email);
    expect(html).not.toContain("mailto:");
    expect(html).not.toContain("@");
  });

  test("sans adresse e-mail dans le profil, pas de bouton e-mail", () => {
    const noEmail = { ...profile, identity: { ...profile.identity, email: "" } };
    render(<Contact {...props} profile={noEmail} />);
    expect(screen.queryByRole("link", { name: ui.contact.emailCta })).not.toBeInTheDocument();
  });

  test("le chat vient après LinkedIn et l'e-mail", () => {
    render(<Contact {...props} />);
    const email = screen.getByRole("link", { name: ui.contact.emailCta });
    const chat = screen.getByRole("link", { name: ui.contact.chatCta });
    expect(email.compareDocumentPosition(chat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test("aucune adresse e-mail ni numéro de téléphone n'est affiché", () => {
    const { container } = render(<Contact {...props} />);
    expect(container.textContent).not.toMatch(/@|\+33|\b0[1-9](?:[ .]?\d{2}){4}\b/);
  });
});
