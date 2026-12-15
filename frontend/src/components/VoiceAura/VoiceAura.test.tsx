import { render } from "@testing-library/react";

import { VoiceAura } from "./VoiceAura";

test("spectre décoratif : caché aux lecteurs d'écran, sans dessin au repos", () => {
  const getContext = jest.spyOn(HTMLCanvasElement.prototype, "getContext");
  const log = document.createElement("div");
  log.setAttribute("role", "log");
  log.setAttribute("aria-busy", "false");
  document.body.appendChild(log);

  const { container } = render(<VoiceAura />);

  expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  expect(container.querySelector("canvas")).toBeInTheDocument();
  // Conversation au repos : rien n'est dessiné (pas de calcul inutile).
  expect(getContext).not.toHaveBeenCalled();

  log.remove();
  getContext.mockRestore();
});
