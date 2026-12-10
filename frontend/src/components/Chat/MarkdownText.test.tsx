import { render, screen, within } from "@testing-library/react";

import { MarkdownText } from "./MarkdownText";

test("paragraphe, liste et gras deviennent de vrais éléments", () => {
  const { container } = render(
    <MarkdownText text={"Il est certifié :\n- **PL-900**\n- AZ-900\n\nIl a *aussi* une licence."} />,
  );

  const items = within(screen.getByRole("list")).getAllByRole("listitem");
  expect(items.map((li) => li.textContent)).toEqual(["PL-900", "AZ-900"]);
  expect(container.querySelector("strong")).toHaveTextContent("PL-900");
  expect(container.querySelector("em")).toHaveTextContent("aussi");
  expect(container.querySelectorAll("p")).toHaveLength(2);
  expect(container.textContent).not.toContain("*");
});

test("retour à la ligne simple dans un paragraphe : <br>", () => {
  const { container } = render(<MarkdownText text={"Ligne 1\nLigne 2"} />);
  expect(container.querySelectorAll("p")).toHaveLength(1);
  expect(container.querySelectorAll("br")).toHaveLength(1);
});

test("liste numérotée : <ol>", () => {
  const { container } = render(<MarkdownText text={"1. Cadrage\n2. Migration"} />);
  expect(container.querySelector("ol")?.children).toHaveLength(2);
});

test("le HTML écrit par le LLM est affiché comme du texte, jamais interprété", () => {
  const { container } = render(<MarkdownText text={'<img src=x onerror="alert(1)"> **<b>gras</b>**'} />);
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector("b")).toBeNull();
  expect(container.textContent).toContain('<img src=x onerror="alert(1)">');
  expect(container.querySelector("strong")).toHaveTextContent("<b>gras</b>");
});
