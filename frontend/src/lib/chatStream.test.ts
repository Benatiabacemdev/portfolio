/**
 * @jest-environment node
 */
// Environnement node : jsdom n'a ni fetch, ni Response, ni ReadableStream ; Node 22 a les vrais.
import { ChatError, parseSSE, streamChat, type ChatMessage } from "./chatStream";

const encoder = new TextEncoder();

/** Réponse HTTP dont le corps arrive en plusieurs paquets, découpés où on veut. */
function sseResponse(packets: (string | Uint8Array)[], status = 200): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const p of packets) controller.enqueue(typeof p === "string" ? encoder.encode(p) : p);
      controller.close();
    },
  });
  return new Response(body, { status, headers: { "Content-Type": "text/event-stream" } });
}

async function* fromStrings(parts: string[]) {
  for (const p of parts) yield p;
}

async function collect<T>(it: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const x of it) out.push(x);
  return out;
}

const question: ChatMessage[] = [{ role: "user", content: "Bonjour" }];

describe("parseSSE", () => {
  it("découpe les événements et lit leur type", async () => {
    const events = await collect(parseSSE(fromStrings(['data: "a"\n\ndata: "b"\n\nevent: done\ndata: ""\n\n'])));
    expect(events).toEqual([
      { event: "message", data: '"a"' },
      { event: "message", data: '"b"' },
      { event: "done", data: '""' },
    ]);
  });

  it("recolle un événement coupé entre deux paquets", async () => {
    const events = await collect(parseSSE(fromStrings(["da", 'ta: "bon', 'jour"\n', "\n"])));
    expect(events).toEqual([{ event: "message", data: '"bonjour"' }]);
  });

  it("accepte les fins de ligne \\r\\n", async () => {
    const events = await collect(parseSSE(fromStrings(['data: "a"\r\n\r\nevent: done\r\ndata: ""\r\n\r\n'])));
    expect(events.map((e) => e.event)).toEqual(["message", "done"]);
  });

  it("ignore les commentaires (pings de maintien de connexion)", async () => {
    const events = await collect(parseSSE(fromStrings([': ping\n\ndata: "a"\n\n'])));
    expect(events).toEqual([{ event: "message", data: '"a"' }]);
  });

  it("joint les lignes data multiples par un retour à la ligne", async () => {
    const events = await collect(parseSSE(fromStrings(["data: un\ndata: deux\n\n"])));
    expect(events).toEqual([{ event: "message", data: "un\ndeux" }]);
  });
});

describe("streamChat", () => {
  const fetchMock = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>();

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it("envoie la langue et l'historique en POST JSON", async () => {
    fetchMock.mockResolvedValue(sseResponse(['event: done\ndata: ""\n\n']));
    await collect(streamChat({ lang: "fr", messages: question, apiBase: "http://localhost:8000" }));

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8000/api/chat");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(init?.body as string)).toEqual({ lang: "fr", messages: question });
  });

  it("appelle /api/chat sur la même origine par défaut", async () => {
    fetchMock.mockResolvedValue(sseResponse(['event: done\ndata: ""\n\n']));
    await collect(streamChat({ lang: "fr", messages: question, apiBase: "" }));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/chat");
  });

  it("renvoie les morceaux de texte décodés jusqu'à done", async () => {
    fetchMock.mockResolvedValue(
      sseResponse(['data: "r\\u00e9ponse "\n\n', 'data: "sur\\ndeux \\"lignes\\""\n\n', 'event: done\ndata: ""\n\n']),
    );
    const chunks = await collect(streamChat({ lang: "fr", messages: question, apiBase: "" }));
    expect(chunks).toEqual(["réponse ", 'sur\ndeux "lignes"']);
  });

  it("recolle un caractère accentué coupé entre deux paquets d'octets", async () => {
    const bytes = encoder.encode('data: "é"\n\nevent: done\ndata: ""\n\n');
    const cut = 7; // au milieu des deux octets de « é »
    fetchMock.mockResolvedValue(sseResponse([bytes.slice(0, cut), bytes.slice(cut)]));
    const chunks = await collect(streamChat({ lang: "fr", messages: question, apiBase: "" }));
    expect(chunks).toEqual(["é"]);
  });

  it("transmet le signal d'annulation à fetch", async () => {
    fetchMock.mockResolvedValue(sseResponse(['event: done\ndata: ""\n\n']));
    const controller = new AbortController();
    await collect(streamChat({ lang: "fr", messages: question, apiBase: "", signal: controller.signal }));
    expect(fetchMock.mock.calls[0][1]?.signal).toBe(controller.signal);
  });

  it.each([
    [400, "rejected"],
    [422, "rejected"],
    [429, "rateLimited"],
    [500, "unavailable"],
    [502, "unavailable"],
  ])("statut %i → erreur %s", async (status, kind) => {
    fetchMock.mockResolvedValue(new Response('{"detail":"x"}', { status }));
    await expect(collect(streamChat({ lang: "fr", messages: question, apiBase: "" }))).rejects.toEqual(
      new ChatError(kind as ChatError["kind"]),
    );
  });

  it("serveur injoignable → unavailable", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(collect(streamChat({ lang: "fr", messages: question, apiBase: "" }))).rejects.toEqual(
      new ChatError("unavailable"),
    );
  });

  it("événement error du serveur → unavailable, après les morceaux déjà reçus", async () => {
    fetchMock.mockResolvedValue(sseResponse(['data: "début"\n\n', 'event: error\ndata: "indisponible"\n\n']));
    const received: string[] = [];
    await expect(
      (async () => {
        for await (const c of streamChat({ lang: "fr", messages: question, apiBase: "" })) received.push(c);
      })(),
    ).rejects.toEqual(new ChatError("unavailable"));
    expect(received).toEqual(["début"]);
  });

  it("flux coupé sans done → interrupted", async () => {
    fetchMock.mockResolvedValue(sseResponse(['data: "début"\n\n']));
    await expect(collect(streamChat({ lang: "fr", messages: question, apiBase: "" }))).rejects.toEqual(
      new ChatError("interrupted"),
    );
  });

  it("laisse passer l'annulation volontaire telle quelle (pas une erreur à afficher)", async () => {
    fetchMock.mockRejectedValue(new DOMException("aborted", "AbortError"));
    await expect(collect(streamChat({ lang: "fr", messages: question, apiBase: "" }))).rejects.toMatchObject({
      name: "AbortError",
    });
  });
});
