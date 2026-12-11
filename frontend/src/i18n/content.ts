import fs from "node:fs";
import path from "node:path";

import type { Locale } from "./config";
import type { Profile, Ui } from "./types";

import enUi from "@/content/en/ui.json";
import frUi from "@/content/fr/ui.json";

// Textes d'interface : génériques, commités, importés directement (vérifiés par TypeScript).
const uis: Record<Locale, Ui> = { fr: frUi, en: enUi };

const CONTENT_DIR = path.join(process.cwd(), "src", "content");

/**
 * Profil d'une langue, lu au build (composants serveur uniquement).
 * - profile.json : contenu réel, local, gitignoré ;
 * - profile.example.json : gabarit commité, utilisé si le réel est absent (clone Git, CI).
 * La structure est vérifiée par les tests (src/i18n/content.test.ts).
 *
 * REQUIRE_PROFILE=1 (posé par l'image Docker de production) interdit le repli sur le gabarit :
 * un profile.json oublié sur le VPS fait échouer le build au lieu de publier le faux profil.
 */
export function loadProfile(lang: Locale, contentDir: string = CONTENT_DIR): Profile {
  const real = path.join(contentDir, lang, "profile.json");
  if (!fs.existsSync(real) && process.env.REQUIRE_PROFILE === "1") {
    throw new Error(
      `REQUIRE_PROFILE=1 : ${path.join("src", "content", lang, "profile.json")} est absent. ` +
        "Copiez le profil réel avant le build (il est gitignoré).",
    );
  }
  const file = fs.existsSync(real) ? real : path.join(contentDir, lang, "profile.example.json");
  return JSON.parse(fs.readFileSync(file, "utf8")) as Profile;
}

export function getContent(lang: Locale): { profile: Profile; ui: Ui } {
  return { profile: loadProfile(lang), ui: uis[lang] };
}
