// Forme des contenus par langue (src/content/<lang>/*.json).
// Chaque langue doit respecter ces types : TypeScript signale toute clé manquante.

import type { ChatErrorKind } from "@/lib/chatStream";

export type Tech = {
  name: string;
  /** Nom de fichier dans public/logos/ ; absent = texte seul. */
  logo?: string;
};

export type Experience = {
  id: string;
  company: string;
  role: string;
  /** Format AAAA-MM */
  start: string;
  /** Format AAAA-MM ; null = en cours */
  end: string | null;
  /** Nom de fichier dans public/logos/ ; absent ou introuvable = initiales. */
  logo?: string;
  /** Description de la mission, reformulée. */
  summary: string;
  /** Principales réalisations, une phrase chacune. */
  highlights: string[];
};

export type Mission = {
  id: string;
  title: string;
  context: string;
  actions: string[];
  tags: string[];
};

export type Profile = {
  identity: {
    name: string;
    title: string;
    description: string;
    availability: string;
    location: string;
    /** Adresse de contact publique (alias dédié). Vide = pas de bouton e-mail. Jamais écrite en clair dans le HTML. */
    email: string;
  };
  keyFigures: { value: string; label: string }[];
  experiences: Experience[];
  /** icon : nom d'une icône de ExpertiseGrid/icons.tsx (inconnu = étoile). */
  expertise: { title: string; icon: string; summary: string }[];
  technologies: Tech[];
  certifications: string[];
  education: string[];
  missions: Mission[];
};

export type Ui = {
  meta: { title: string; description: string };
  nav: {
    experience: string;
    expertise: string;
    technologies: string;
    chat: string;
    contact: string;
    /** Nom du bouton qui ouvre la navigation sur petit écran (lu par les lecteurs d'écran). */
    menu: string;
  };
  hero: { chatCta: string; scrollHint: string };
  sections: {
    keyFigures: string;
    experience: string;
    expertise: string;
    technologies: string;
    certifications: string;
    contact: string;
  };
  experience: { present: string; highlightsTitle: string };
  certifications: { certificationsTitle: string; educationTitle: string };
  contact: { text: string; linkedinCta: string; emailCta: string; chatCta: string };
  chat: {
    /** h1 de la page /chat, lu par les lecteurs d'écran seulement (masqué à l'écran). */
    title: string;
    /** Mention sous le titre ; vide = non affichée. */
    disclaimer: string;
    /** Mot d'accueil sous la photo, à la première personne. */
    intro: string;
    suggestionsTitle: string;
    suggestions: string[];
    inputLabel: string;
    placeholder: string;
    send: string;
    stop: string;
    /** Noms des auteurs des messages, lus par les lecteurs d'écran. */
    userLabel: string;
    assistantLabel: string;
    /** Affiché tant que le premier morceau de la réponse n'est pas arrivé. */
    thinking: string;
    /** Mention RGPD sous le champ (enregistrement des échanges, CHAT_LOG_ENABLED) ; vide = non affichée.
     * La durée annoncée doit correspondre à CHAT_LOG_RETENTION_DAYS du backend. */
    privacy: string;
    /** Un message par cause d'échec (src/lib/chatStream.ts). */
    errors: Record<ChatErrorKind, string>;
  };
  missions: { title: string };
  theme: { toggleLabel: string };
  footer: { text: string };
};
