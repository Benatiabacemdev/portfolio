"use client";

import { useSyncExternalStore } from "react";

import { decodeEmail } from "@/lib/obfuscateEmail";
import { MailIcon } from "./icons";

type EmailLinkProps = {
  /** Adresse encodée par encodeEmail() au build : jamais en clair dans la page. */
  encoded: string;
  label: string;
  className: string;
  placeholderClassName: string;
};

const noSubscribe = () => () => {};

// Le lien mailto: n'existe que dans le navigateur. Au build (et sans JavaScript),
// un emplacement vide garde la place du bouton pour éviter un décalage.
export function EmailLink({ encoded, label, className, placeholderClassName }: EmailLinkProps) {
  const href = useSyncExternalStore(
    noSubscribe,
    () => `mailto:${decodeEmail(encoded)}`,
    () => null,
  );

  if (!href) {
    return <span aria-hidden="true" className={placeholderClassName} />;
  }
  return (
    <a aria-label={label} className={className} href={href} title={label}>
      <MailIcon />
    </a>
  );
}
