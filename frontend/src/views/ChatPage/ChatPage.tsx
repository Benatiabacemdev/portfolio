import { Avatar } from "@/components/Avatar/Avatar";
import { Chat } from "@/components/Chat/Chat";
import { VoiceAura } from "@/components/VoiceAura/VoiceAura";
import { site } from "@/config/site";
import type { Locale } from "@/i18n/config";
import { getContent } from "@/i18n/content";
import styles from "./ChatPage.module.css";

// Page du chat d'une langue. Composant serveur : la photo, l'accueil et le titre sont du HTML statique,
// seule la conversation (<Chat>, composant client) tourne dans le navigateur.
// Grand écran : la colonne de gauche (photo + accueil) reste visible pendant le défilement.
// Petit écran : elle passe au-dessus de la conversation.
export function ChatPage({ lang }: { lang: Locale }) {
  const { profile, ui } = getContent(lang);

  return (
    <div className={styles.page}>
      <aside className={styles.aside}>
        {/* Photo entourée d'un spectre, qui s'anime pendant que l'assistant répond (CSS seul). */}
        <span className={styles.photo}>
          <Avatar name={profile.identity.name} priority size={140} />
          <VoiceAura />
        </span>
        <div className={styles.welcome}>
          <p className={styles.intro}>{ui.chat.intro}</p>
          {site.linkedinUrl && (
            <a className={styles.linkedin} href={site.linkedinUrl} rel="noopener noreferrer" target="_blank">
              {ui.contact.linkedinCta}
            </a>
          )}
        </div>
      </aside>

      <div className={styles.main}>
        {/* Titre de la page pour les lecteurs d'écran et le référencement, masqué à l'écran :
            la colonne d'accueil joue ce rôle visuellement. La mention est facultative. */}
        <h1 className={styles.visuallyHidden}>{ui.chat.title}</h1>
        {ui.chat.disclaimer && <p className={styles.disclaimer}>{ui.chat.disclaimer}</p>}
        <Chat lang={lang} texts={ui.chat} />
      </div>
    </div>
  );
}
