"use client";

/**
 * Lecteur de stories plein écran : barres de progression, tap à droite / à gauche,
 * appui long pour mettre en pause, flèches du clavier, transition en cercle.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion, useMotionValue } from "framer-motion";
import { Pause, X } from "lucide-react";

export interface Story {
  key: string;
  /** Durée d'affichage en secondes (Infinity : pas d'avance automatique). */
  duration: number;
  background: string;
  foreground: string;
  render: () => ReactNode;
}

const HOLD_MS = 220;

export default function StoryPlayer({
  stories,
  title,
  badge,
  onClose,
}: {
  stories: Story[];
  title: string;
  badge?: string;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const progress = useMotionValue(0);
  const elapsed = useRef(0);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const story = stories[index];

  const goTo = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(stories.length - 1, next));
      elapsed.current = 0;
      progress.set(0);
      setIndex(clamped);
    },
    [stories.length, progress]
  );

  // Avance automatique
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (!paused && Number.isFinite(story.duration)) {
        elapsed.current += dt;
        const p = Math.min(1, elapsed.current / story.duration);
        progress.set(p);
        if (p >= 1 && index < stories.length - 1) {
          goTo(index + 1);
          return;
        }
      } else if (!Number.isFinite(story.duration)) {
        progress.set(1);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [index, paused, story.duration, stories.length, goTo, progress]);

  // Clavier
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") goTo(index + 1);
      else if (e.key === "ArrowLeft") goTo(index - 1);
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, goTo, onClose]);

  const onPointerDown = () => {
    held.current = false;
    holdTimer.current = setTimeout(() => {
      held.current = true;
      setPaused(true);
    }, HOLD_MS);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    if (held.current) {
      setPaused(false);
      return;
    }
    // Ne pas naviguer quand on clique sur un bouton ou un lien dans la slide
    if ((e.target as HTMLElement).closest("button, a")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    goTo(e.clientX - rect.left < rect.width / 3 ? index - 1 : index + 1);
  };

  const onPointerCancel = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    if (held.current) setPaused(false);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="fixed inset-0 z-[100] bg-slate-950 flex items-center justify-center select-none">
        <div
          className="relative w-full h-full sm:h-[min(92vh,880px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[28px] overflow-hidden touch-manipulation"
          style={{ backgroundColor: story.background, color: story.foreground }}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onContextMenu={(e) => e.preventDefault()}
        >
          <AnimatePresence initial={false}>
            <motion.div
              key={story.key}
              className="absolute inset-0"
              style={{ backgroundColor: story.background, color: story.foreground, zIndex: index + 1 }}
              initial={{ clipPath: "circle(0% at 50% 55%)" }}
              animate={{ clipPath: "circle(150% at 50% 55%)" }}
              exit={{ opacity: 1, transition: { duration: 0.6 } }}
              transition={{ duration: 0.6, ease: [0.7, 0, 0.3, 1] }}
            >
              {story.render()}
            </motion.div>
          </AnimatePresence>

          {/* Barres de progression et en-tête */}
          <div className="absolute top-0 inset-x-0 z-[90] px-3 pt-3 pointer-events-none" style={{ color: story.foreground }}>
            <div className="flex gap-1">
              {stories.map((s, i) => (
                <div
                  key={s.key}
                  className="flex-1 h-[3px] rounded-full overflow-hidden"
                  style={{ backgroundColor: "color-mix(in srgb, currentColor 30%, transparent)" }}
                >
                  {i < index && <div className="h-full w-full bg-current" />}
                  {i === index && <motion.div className="h-full w-full origin-left bg-current" style={{ scaleX: progress }} />}
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between mt-3">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-[0.25em] opacity-80">{title}</span>
                {badge && (
                  <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border border-current opacity-80">
                    {badge}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 pointer-events-auto">
                {paused && <Pause className="w-4 h-4 opacity-80" aria-label="En pause" />}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fermer le Wrapped"
                  className="w-9 h-9 -mr-1 flex items-center justify-center rounded-full hover:bg-black/10 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
