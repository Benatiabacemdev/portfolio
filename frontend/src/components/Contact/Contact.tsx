import Link from "next/link";

import { site } from "@/config/site";
import { localePath } from "@/i18n/paths";
import { encodeEmail } from "@/lib/obfuscateEmail";
import { ChatIcon } from "../ChatIcon/ChatIcon";
import { Section } from "../Section/Section";
import type { SectionProps } from "../sectionProps";
import styles from "./Contact.module.css";
import { EmailLink } from "./EmailLink";
import { LinkedInIcon } from "./icons";

// Contact public : LinkedIn et e-mail (alias dédié, jamais en clair dans le HTML), puis le chat.
// Jamais de téléphone ni d'adresse postale.
export function Contact({ lang, profile, ui }: SectionProps) {
  const { email } = profile.identity;
  return (
    <Section id="contact" title={ui.sections.contact}>
      <div className={styles.card}>
        <p className={styles.text}>{ui.contact.text}</p>
        {(site.linkedinUrl || email) && (
          <div className={styles.links}>
            {site.linkedinUrl && (
              <a
                aria-label={ui.contact.linkedinCta}
                className={styles.iconLink}
                href={site.linkedinUrl}
                rel="noopener noreferrer"
                target="_blank"
                title={ui.contact.linkedinCta}
              >
                <LinkedInIcon />
              </a>
            )}
            {email && (
              <EmailLink
                className={styles.iconLink}
                encoded={encodeEmail(email)}
                label={ui.contact.emailCta}
                placeholderClassName={styles.iconPlaceholder}
              />
            )}
          </div>
        )}
        <Link className={styles.chat} href={localePath(lang, "/chat/")}>
          <ChatIcon />
          {ui.contact.chatCta}
        </Link>
      </div>
    </Section>
  );
}
