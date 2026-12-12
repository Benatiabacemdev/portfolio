// Test de charge de POST /api/chat, TOUJOURS en mode mock (aucun appel payant).
//
// Il vise le backend directement (port local 8000), pas Nginx : k6 tourne depuis une seule IP,
// le rate limit de Nginx (10 questions/min par IP) refuserait presque tout en 429.
//
// Lancement (README, section « Test de charge ») :
//   docker compose -f docker-compose.yml -f tests/load/compose.mock.yml up --build -d backend
//   docker run --rm -i --add-host=host.docker.internal:host-gateway -v "$PWD/tests/load:/s" grafana/k6 run /s/chat.js
// Variables (-e NOM=valeur après « run ») :
//   SCENARIO  nominal (défaut) | saturation
//   BASE_URL  http://host.docker.internal:8000 par défaut
//
// Ce que le test vérifie : chaque question reçoit un flux complet terminé par « event: done »,
// sans erreur ni 5xx, et le délai reste borné, y compris quand le sémaphore du backend
// (LLM_MAX_CONCURRENCY, 20) fait attendre les visiteurs en trop.

import http from "k6/http";
import { check, fail, sleep } from "k6";
import { Counter, Rate } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://host.docker.internal:8000";
const SCENARIO = __ENV.SCENARIO || "nominal";

// Morceau envoyé par le faux fournisseur (backend/app/llm/mock_provider.py) : garde-fou contre un backend réel.
// Le flux envoie un mot par événement, encodé en JSON : on cherche donc la ligne entière, sans accent.
const MOCK_MARKER = 'data: "mock "';

const QUESTIONS = [
  "Quelles migrations SharePoint a-t-il menées ?",
  "Quelles sont ses certifications ?",
  "A-t-il travaillé avec Power Automate ?",
  "Quelle est son expérience avec Azure ?",
];

// Réponse complète : 200 et flux terminé par « event: done ».
const chatDone = new Rate("chat_done");
// Flux terminés par « event: error » (fournisseur trop lent, attente du sémaphore trop longue…).
const chatErrors = new Counter("chat_errors");

const SCENARIOS = {
  // Jusqu'à 20 visiteurs simultanés : autant que LLM_MAX_CONCURRENCY, personne n'attend.
  // Durée attendue ≈ MOCK_DELAY_S (3 s) + l'envoi des morceaux.
  nominal: {
    executor: "ramping-vus",
    stages: [
      { duration: "20s", target: 20 },
      { duration: "1m", target: 20 },
      { duration: "10s", target: 0 },
    ],
  },
  // 3 fois plus de visiteurs que de places : les autres attendent leur tour (file du sémaphore).
  // Tous doivent être servis avant LLM_TIMEOUT_S (30 s), simplement plus lentement.
  saturation: {
    executor: "ramping-vus",
    stages: [
      { duration: "20s", target: 60 },
      { duration: "1m", target: 60 },
      { duration: "10s", target: 0 },
    ],
  },
};

const DURATION_P95 = { nominal: 6000, saturation: 30000 };

if (!SCENARIOS[SCENARIO]) {
  throw new Error(`SCENARIO inconnu : ${SCENARIO} (nominal ou saturation)`);
}

export const options = {
  scenarios: { [SCENARIO]: SCENARIOS[SCENARIO] },
  thresholds: {
    chat_done: ["rate==1"],
    chat_errors: ["count==0"],
    http_req_failed: ["rate==0"],
    // Seulement les questions : la requête de vérification de setup() n'est pas comptée.
    "http_req_duration{name:chat}": [`p(95)<${DURATION_P95[SCENARIO]}`],
  },
};

function ask(question, tags) {
  return http.post(
    `${BASE_URL}/api/chat`,
    JSON.stringify({ lang: "fr", messages: [{ role: "user", content: question }] }),
    { headers: { "Content-Type": "application/json" }, timeout: "60s", tags },
  );
}

// Garde-fou : une seule question avant le test. Si la réponse n'est pas celle du mock,
// le backend appelle un vrai LLM (LLM_PROVIDER=openai) : on arrête tout avant de payer des milliers de questions.
export function setup() {
  const res = ask("Test de charge : vérification du mode mock.", { name: "setup" });
  if (res.status !== 200 || !res.body.includes(MOCK_MARKER)) {
    fail(`Backend injoignable ou PAS en mode mock (statut ${res.status}) : test annulé. Voir tests/load/compose.mock.yml.`);
  }
}

export default function () {
  const res = ask(QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)], { name: "chat" });
  const body = res.body || "";
  const done = res.status === 200 && body.includes("event: done");

  chatDone.add(done);
  if (body.includes("event: error")) chatErrors.add(1);
  check(res, {
    "statut 200": (r) => r.status === 200,
    "flux SSE": (r) => (r.headers["Content-Type"] || "").startsWith("text/event-stream"),
    "terminé par event: done": () => done,
  });

  // Temps de lecture de la réponse avant la question suivante.
  sleep(1 + Math.random() * 2);
}
