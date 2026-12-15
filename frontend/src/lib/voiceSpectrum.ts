/**
 * Calculs du spectre circulaire du chat (VoiceAura), séparés du dessin pour être testés.
 */

export type ChatActivity = "idle" | "thinking" | "talking";

/**
 * État du chat, lu dans la conversation (Chat.tsx) : aria-busy="true" pendant toute la réponse,
 * et les points d'attente (role="status") tant qu'aucun texte n'est arrivé.
 */
export function chatActivity(log: Element | null): ChatActivity {
  if (log?.getAttribute("aria-busy") !== "true") return "idle";
  return log.querySelector('[role="status"]') ? "thinking" : "talking";
}

/** Intensité visée pour chaque état : discret pendant la réflexion, pleine quand l'IA « parle ». */
export const LEVELS: Record<ChatActivity, number> = { idle: 0, thinking: 0.35, talking: 1 };

// Fréquences entières : l'onde se referme exactement sur le cercle (pas de raccord visible à 0°).
const HARMONICS = [3, 5, 7, 11];
const WEIGHTS = HARMONICS.map((_, k) => 1 / (k + 1.4));
const NORM = WEIGHTS.reduce((a, b) => a + b, 0);

/**
 * Hauteur relative (0 à 1) de chaque barre à l'instant t (secondes), pour une intensité level (0 à 1).
 * Une somme de sinus donne une onde lisse qui tourne et change de forme ; une seconde enveloppe
 * la fait « respirer », comme les syllabes d'une voix.
 */
export function spectrum(bars: number, t: number, level: number): number[] {
  const breath = 0.55 + 0.45 * Math.abs(Math.sin(t * 2.1) * Math.sin(t * 0.9 + 1));
  return Array.from({ length: bars }, (_, i) => {
    const theta = (i / bars) * 2 * Math.PI;
    let wave = 0;
    HARMONICS.forEach((f, k) => {
      wave += Math.sin(f * theta + t * (1.3 + k * 0.7) + 0.7 * (k + 1)) * WEIGHTS[k];
    });
    const shape = (wave + NORM) / (2 * NORM); // 0 à 1
    return Math.min(1, level * (0.12 + 0.88 * shape * breath));
  });
}
