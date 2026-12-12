import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { getContent } from "@/i18n/content";
import { ChatError, streamChat, type ChatMessage } from "@/lib/chatStream";
import { Chat } from "./Chat";

// streamChat est remplacé ; ChatError reste la vraie classe.
jest.mock("@/lib/chatStream", () => ({
  ...jest.requireActual("@/lib/chatStream"),
  streamChat: jest.fn(),
}));
const mockedStream = jest.mocked(streamChat);

const { ui } = getContent("fr");
const texts = ui.chat;

/** Réponse instantanée, en plusieurs morceaux. */
function answerWith(...chunks: string[]) {
  return async function* () {
    for (const c of chunks) yield c;
  };
}

/** Copie de l'historique reçu par chaque appel (le composant ne doit pas le modifier après coup). */
function sentHistories(): ChatMessage[][] {
  return mockedStream.mock.calls.map(([options]) => options.messages);
}

function renderChat() {
  const user = userEvent.setup();
  render(<Chat lang="fr" texts={texts} />);
  const input = screen.getByRole("textbox", { name: texts.inputLabel });
  return { user, input };
}

async function ask(user: ReturnType<typeof userEvent.setup>, input: HTMLElement, question: string) {
  await user.type(input, question);
  await user.click(screen.getByRole("button", { name: texts.send }));
}

beforeEach(() => mockedStream.mockReset());

test("au départ : questions suggérées, bouton Envoyer désactivé", () => {
  renderChat();
  const list = screen.getByRole("list", { name: texts.suggestionsTitle });
  expect(within(list).getAllByRole("button")).toHaveLength(texts.suggestions.length);
  expect(screen.getByRole("button", { name: texts.send })).toBeDisabled();
});

test("affiche la question puis la réponse reçue morceau par morceau", async () => {
  mockedStream.mockImplementation(answerWith("Il a mené ", "trois migrations."));
  const { user, input } = renderChat();

  await ask(user, input, "Quelles migrations ?");

  const log = screen.getByRole("log");
  expect(within(log).getByText("Quelles migrations ?")).toBeInTheDocument();
  expect(await within(log).findByText("Il a mené trois migrations.")).toBeInTheDocument();
  expect(mockedStream).toHaveBeenCalledWith(
    expect.objectContaining({ lang: "fr", messages: [{ role: "user", content: "Quelles migrations ?" }] }),
  );
  expect(input).toHaveValue("");
  expect(screen.queryByRole("list", { name: texts.suggestionsTitle })).not.toBeInTheDocument();
});

test("renvoie tout l'historique à chaque question (serveur sans état)", async () => {
  mockedStream.mockImplementationOnce(answerWith("Réponse 1")).mockImplementationOnce(answerWith("Réponse 2"));
  const { user, input } = renderChat();

  await ask(user, input, "Question 1");
  await screen.findByText("Réponse 1");
  await ask(user, input, "Question 2");
  await screen.findByText("Réponse 2");

  expect(sentHistories()[1]).toEqual([
    { role: "user", content: "Question 1" },
    { role: "assistant", content: "Réponse 1" },
    { role: "user", content: "Question 2" },
  ]);
});

test("un clic sur une question suggérée l'envoie", async () => {
  mockedStream.mockImplementation(answerWith("Oui."));
  const { user } = renderChat();

  await user.click(screen.getByRole("button", { name: texts.suggestions[0] }));

  expect(await screen.findByText("Oui.")).toBeInTheDocument();
  expect(sentHistories()[0]).toEqual([{ role: "user", content: texts.suggestions[0] }]);
});

test("Entrée envoie, Maj+Entrée passe à la ligne", async () => {
  mockedStream.mockImplementation(answerWith("Ok."));
  const { user, input } = renderChat();

  await user.type(input, "ligne 1{Shift>}{Enter}{/Shift}ligne 2");
  expect(mockedStream).not.toHaveBeenCalled();
  expect(input).toHaveValue("ligne 1\nligne 2");

  await user.type(input, "{Enter}");
  expect(sentHistories()[0]).toEqual([{ role: "user", content: "ligne 1\nligne 2" }]);
});

test("une question vide ou faite d'espaces n'est pas envoyée", async () => {
  const { user, input } = renderChat();
  await user.type(input, "   {Enter}");
  expect(mockedStream).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: texts.send })).toBeDisabled();
});

test.each(["rejected", "rateLimited", "unavailable", "interrupted"] as const)(
  "erreur %s : message affiché, question rendue au champ, historique propre",
  async (kind) => {
    mockedStream
      .mockImplementationOnce(async function* () {
        yield "début de réponse";
        throw new ChatError(kind);
      })
      .mockImplementationOnce(answerWith("Ça marche."));
    const { user, input } = renderChat();

    await ask(user, input, "Ma question");

    expect(await screen.findByRole("alert")).toHaveTextContent(texts.errors[kind]);
    expect(input).toHaveValue("Ma question");
    expect(screen.queryByText("début de réponse")).not.toBeInTheDocument();

    // Nouvel essai : l'échange raté n'est pas renvoyé au serveur, l'erreur disparaît.
    await user.click(screen.getByRole("button", { name: texts.send }));
    await screen.findByText("Ça marche.");
    expect(sentHistories()[1]).toEqual([{ role: "user", content: "Ma question" }]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  },
);

/** Flux qui envoie un morceau puis attend l'annulation, comme un vrai fetch. */
function streamUntilAborted(firstChunk?: string) {
  return async function* ({ signal }: { signal?: AbortSignal }) {
    if (firstChunk) yield firstChunk;
    await new Promise((_, reject) =>
      signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))),
    );
  };
}

test("pendant la réponse : indicateur d'attente, bouton Arrêter à la place d'Envoyer", async () => {
  mockedStream.mockImplementation(streamUntilAborted());
  const { user, input } = renderChat();

  await ask(user, input, "Question");

  // Points animés : le texte n'est pas visible mais reste annoncé aux lecteurs d'écran.
  expect(screen.getByRole("status")).toHaveTextContent(texts.thinking);
  expect(screen.getByRole("button", { name: texts.stop })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: texts.send })).not.toBeInTheDocument();
  expect(screen.getByRole("log")).toHaveAttribute("aria-busy", "true");
});

test("Arrêter garde la réponse partielle, sans message d'erreur", async () => {
  mockedStream.mockImplementationOnce(streamUntilAborted("Réponse coupée")).mockImplementationOnce(answerWith("Suite."));
  const { user, input } = renderChat();

  await ask(user, input, "Question 1");
  await screen.findByText("Réponse coupée");
  await user.click(screen.getByRole("button", { name: texts.stop }));

  expect(await screen.findByRole("button", { name: texts.send })).toBeInTheDocument();
  expect(screen.getByText("Réponse coupée")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  await ask(user, input, "Question 2");
  await screen.findByText("Suite.");
  expect(sentHistories()[1]).toEqual([
    { role: "user", content: "Question 1" },
    { role: "assistant", content: "Réponse coupée" },
    { role: "user", content: "Question 2" },
  ]);
});

test("Arrêter avant le premier morceau : la question revient dans le champ", async () => {
  mockedStream.mockImplementation(streamUntilAborted());
  const { user, input } = renderChat();

  await ask(user, input, "Question");
  await user.click(screen.getByRole("button", { name: texts.stop }));

  expect(await screen.findByRole("button", { name: texts.send })).toBeInTheDocument();
  expect(input).toHaveValue("Question");
  expect(within(screen.getByRole("log")).queryByText("Question")).not.toBeInTheDocument();
});

test("quitter la page coupe la requête en cours (le serveur libère sa place)", async () => {
  let signal: AbortSignal | undefined;
  mockedStream.mockImplementation((options) => {
    signal = options.signal;
    return streamUntilAborted()(options);
  });
  const user = userEvent.setup();
  const { unmount } = render(<Chat lang="fr" texts={texts} />);
  await ask(user, screen.getByRole("textbox", { name: texts.inputLabel }), "Question");

  expect(signal?.aborted).toBe(false);
  act(() => unmount());
  expect(signal?.aborted).toBe(true);
});

test("la mention sur l'enregistrement est visible avant d'écrire et décrit le champ", () => {
  const { input } = renderChat();
  expect(texts.privacy).not.toBe("");
  expect(input).toHaveAccessibleDescription(texts.privacy);
});

test("sans texte, la mention sur l'enregistrement n'est pas affichée", () => {
  render(<Chat lang="fr" texts={{ ...texts, privacy: "" }} />);
  expect(screen.getByRole("textbox", { name: texts.inputLabel })).not.toHaveAccessibleDescription();
});
