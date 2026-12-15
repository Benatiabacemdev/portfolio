"use client";

import { useEffect, useRef } from "react";

import { LEVELS, chatActivity, spectrum, type ChatActivity } from "@/lib/voiceSpectrum";
import styles from "./VoiceAura.module.css";

/**
 * Spectre circulaire autour de la photo du chat : des traits fins dont les longueurs dessinent
 * une onde, calme pendant que l'assistant réfléchit, vive quand sa réponse s'affiche.
 * Décoratif (aria-hidden) : l'attente est déjà annoncée par le chat (role="status").
 *
 * L'état est lu dans la conversation (Chat.tsx) par un MutationObserver : le chat n'a pas à
 * connaître ce décor. Rien n'est dessiné ni calculé au repos.
 */
export function VoiceAura() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const log = document.querySelector('[role="log"]');
    if (!canvas || !log) return;

    // matchMedia est absent de certains environnements (jsdom des tests) : animation par défaut.
    const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let activity: ChatActivity = chatActivity(log);
    let level = 0; // intensité affichée, qui rejoint doucement LEVELS[activity]
    let clock = 0; // temps de l'onde, plus lent pendant la réflexion
    let last = 0;
    let frame = 0;

    function draw(values: number[]) {
      const ctx = canvas!.getContext("2d");
      if (!ctx) return;
      // Taille réelle (elle suit --avatar-size, qui change avec la largeur d'écran) et écrans haute densité.
      const size = canvas!.clientWidth;
      const ratio = window.devicePixelRatio || 1;
      if (canvas!.width !== Math.round(size * ratio)) {
        canvas!.width = canvas!.height = Math.round(size * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, size, size);
      if (!values.length) return;

      const photo = canvas!.parentElement?.parentElement?.firstElementChild;
      const radius = (photo?.getBoundingClientRect().width ?? size / 2) / 2;
      const center = size / 2;
      const inner = radius + Math.max(4, radius * 0.08);
      const reach = center - inner; // place disponible jusqu'au bord du canvas
      const primary = getComputedStyle(canvas!).getPropertyValue("--color-primary").trim() || "#0f4c9c";

      const gradient = ctx.createRadialGradient(center, center, inner, center, center, center);
      gradient.addColorStop(0, primary);
      gradient.addColorStop(1, "#7fd3ff");

      // Tous les traits dans un seul chemin : un seul tracé par image.
      ctx.beginPath();
      values.forEach((value, i) => {
        const angle = (i / values.length) * 2 * Math.PI - Math.PI / 2;
        const length = 2 + value * (reach - 2);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        ctx.moveTo(center + inner * cos, center + inner * sin);
        ctx.lineTo(center + (inner + length) * cos, center + (inner + length) * sin);
      });
      ctx.strokeStyle = gradient;
      ctx.lineWidth = radius > 50 ? 1.6 : 1.2;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    function bars() {
      const radius = canvas!.clientWidth / 2;
      return Math.max(48, Math.round(radius * 1.25)); // ≈ 120 traits autour de la grande photo
    }

    function tick(now: number) {
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      const target = LEVELS[activity];
      level += (target - level) * Math.min(1, dt * 4);
      clock += dt * (activity === "thinking" ? 0.5 : 1);

      if (target === 0 && level < 0.01) {
        draw([]);
        frame = 0;
        last = 0;
        return; // au repos : l'animation s'arrête
      }
      draw(spectrum(bars(), clock, level));
      frame = requestAnimationFrame(tick);
    }

    function update() {
      activity = chatActivity(log);
      if (reducedMotion()) {
        // Sans animation demandée : une onde fixe pendant la réponse, rien au repos.
        draw(activity === "idle" ? [] : spectrum(bars(), 0.8, 0.6));
        return;
      }
      if (!frame && activity !== "idle") frame = requestAnimationFrame(tick);
    }

    const observer = new MutationObserver(update);
    observer.observe(log, { attributes: true, attributeFilter: ["aria-busy"], childList: true, subtree: true });
    update();

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <span aria-hidden="true" className={styles.aura}>
      <canvas className={styles.canvas} ref={canvasRef} />
    </span>
  );
}
