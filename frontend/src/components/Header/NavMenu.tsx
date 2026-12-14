"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import styles from "./Header.module.css";

type NavMenuProps = {
  links: { href: string; label: string }[];
  menuLabel: string;
};

// Navigation du header. Sur ordinateur : liens en ligne, le bouton est masqué (CSS).
// Sur petit écran : un bouton « Menu » ouvre la liste sous la barre.
// Le menu se referme quand on choisit un lien, avec Échap (le focus revient au bouton)
// et par un clic en dehors.
export function NavMenu({ links, menuLabel }: NavMenuProps) {
  const [open, setOpen] = useState(false);
  const navId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div className={styles.menu} data-open={open} ref={rootRef}>
      <button
        aria-controls={navId}
        aria-expanded={open}
        aria-label={menuLabel}
        className={styles.toggle}
        onClick={() => setOpen((value) => !value)}
        ref={buttonRef}
        type="button"
      >
        {/* Trois traits qui deviennent une croix à l'ouverture (CSS). */}
        <svg aria-hidden="true" className={styles.toggleIcon} viewBox="0 0 24 24">
          <path className={styles.barTop} d="M4 7h16" />
          <path className={styles.barMiddle} d="M4 12h16" />
          <path className={styles.barBottom} d="M4 17h16" />
        </svg>
      </button>
      <nav className={styles.nav} id={navId}>
        {links.map((link) => (
          <Link className={styles.link} href={link.href} key={link.href} onClick={() => setOpen(false)}>
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
