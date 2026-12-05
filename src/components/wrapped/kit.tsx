"use client";

/**
 * Briques d'animation partagées par les slides du Wrapped (Framer Motion).
 * Chaque slide est remontée à son affichage : les animations rejouent à chaque passage.
 * Les délais tiennent compte de la transition d'entrée (~0,4 s).
 */

import { useEffect, type ReactNode } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import confetti from "canvas-confetti";

export const SPRING = { type: "spring", stiffness: 320, damping: 22 } as const;
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
/** Délai de base : laisse la transition entre slides se terminer. */
export const ENTER = 0.35;

/** Nombre qui défile de 0 à `to`. */
export function CountUp({
  to,
  delay = ENTER,
  duration = 1.4,
  format = (v: number) => String(Math.round(v)),
  className,
}: {
  to: number;
  delay?: number;
  duration?: number;
  format?: (v: number) => string;
  className?: string;
}) {
  const value = useMotionValue(0);
  const text = useTransform(value, format);
  useEffect(() => {
    const controls = animate(value, to, { duration, delay, ease: EASE_OUT });
    return () => controls.stop();
  }, [value, to, delay, duration]);
  return <motion.span className={`tabular-nums ${className ?? ""}`}>{text}</motion.span>;
}

/** Texte qui apparaît mot par mot, avec un léger rebond. */
export function Words({
  text,
  delay = ENTER,
  stagger = 0.07,
  className,
}: {
  text: string;
  delay?: number;
  stagger?: number;
  className?: string;
}) {
  const words = text.split(" ");
  return (
    <span className={className}>
      {words.map((w, i) => (
        <motion.span
          key={`${w}-${i}`}
          className="inline-block whitespace-pre"
          initial={{ opacity: 0, y: 14, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...SPRING, delay: delay + i * stagger }}
        >
          {w}
          {i < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </span>
  );
}

/** Bloc qui monte en fondu. */
export function Rise({
  children,
  delay = ENTER,
  y = 24,
  className,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRING, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Petit libellé en capitales en haut de slide. */
export function Kicker({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={`text-[11px] font-black uppercase tracking-[0.25em] ${className ?? ""}`}
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, delay: 0.25, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

/** Bande de damier F1 qui se déroule. */
export function Checker({ className, delay = ENTER }: { className?: string; delay?: number }) {
  return (
    <motion.div
      aria-hidden
      className={`h-7 opacity-25 ${className ?? ""}`}
      style={{
        backgroundImage: "repeating-conic-gradient(currentColor 0 25%, transparent 0 50%)",
        backgroundSize: "14px 14px",
      }}
      initial={{ clipPath: "inset(0 100% 0 0)" }}
      animate={{ clipPath: "inset(0 0% 0 0)" }}
      transition={{ duration: 1.1, delay, ease: EASE_OUT }}
    />
  );
}

/** Pluie de confettis (désactivée si l'utilisateur limite les animations). */
export function burstConfetti(colors: string[]) {
  const shoot = (x: number) =>
    confetti({
      particleCount: 70,
      spread: 75,
      startVelocity: 45,
      origin: { x, y: 0.75 },
      colors,
      disableForReducedMotion: true,
      zIndex: 200,
    });
  shoot(0.2);
  shoot(0.8);
}

/** Nom court d'un pilote pour l'affichage en grand (« Max Verstappen » → « Verstappen »). */
export const lastName = (driver: string) => driver.split(" ").slice(1).join(" ") || driver;

/** Accord au féminin. */
export const g = (female: boolean, masc: string, fem: string) => (female ? fem : masc);

/** Couleur de texte lisible sur une couleur de fond (hex). */
export function readableOn(hex: string, dark = "#1c1917", light = "#ffffff") {
  const n = parseInt(hex.replace("#", ""), 16);
  const [r, gr, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
  return lum > 0.35 ? dark : light;
}
