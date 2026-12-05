"use client";

/**
 * Ouvre automatiquement le Wrapped de la dernière saison clôturée, une seule fois par
 * appareil : directement celui du joueur mémorisé, sinon une fenêtre demande « Qui es-tu ? ».
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import type { Season } from "@/lib/storage";
import { ACTIVE_PLAYER_STORAGE_KEY, getPlayerColor, getSeasonPlayers, playerSlug } from "@/lib/players";

/** Marqueur « Wrapped déjà proposé » pour une saison, dans le localStorage. */
export const wrappedSeenKey = (year: number) => `f1_wrapped_vu_${year}`;

export default function WrappedAutoOpen({ seasons }: { seasons: Season[] }) {
  const router = useRouter();

  // Ce composant n'est monté que côté navigateur (après le chargement des saisons)
  const [target] = useState(() => {
    const latest = seasons.filter((s) => s.status === "finished").sort((a, b) => b.year - a.year)[0];
    if (!latest || localStorage.getItem(wrappedSeenKey(latest.year))) return null;
    const players = getSeasonPlayers(latest.year);
    const saved = localStorage.getItem(ACTIVE_PLAYER_STORAGE_KEY);
    return { year: latest.year, players, player: saved && players.includes(saved) ? saved : null };
  });
  const [chooserOpen, setChooserOpen] = useState(!!target && !target.player);

  useEffect(() => {
    if (!target) return;
    localStorage.setItem(wrappedSeenKey(target.year), "1");
    if (target.player) router.push(`/wrapped/${target.year}/${playerSlug(target.player)}`);
  }, [target, router]);

  if (!target || !chooserOpen) return null;

  const choose = (name: string) => {
    localStorage.setItem(ACTIVE_PLAYER_STORAGE_KEY, name);
    router.push(`/wrapped/${target.year}/${playerSlug(name)}`);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setChooserOpen(false)} />
      <div className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-slate-900 text-white shadow-2xl animate-in fade-in zoom-in-95 duration-300">
        <div
          aria-hidden
          className="h-6 opacity-20"
          style={{ backgroundImage: "repeating-conic-gradient(#fff 0 25%, transparent 0 50%)", backgroundSize: "12px 12px" }}
        />
        <button
          type="button"
          onClick={() => setChooserOpen(false)}
          aria-label="Fermer"
          className="absolute top-8 right-4 w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="p-7">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/50 mb-2">Saison {target.year} terminée</p>
          <h2 className="text-3xl font-black uppercase tracking-tighter leading-none">Ton Wrapped est prêt</h2>
          <p className="text-sm text-white/60 mt-3">Ta saison en stories. Qui es-tu ?</p>
          <div className="grid gap-2 mt-6">
            {target.players.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => choose(name)}
                className="h-12 rounded-xl bg-white/10 hover:bg-white/20 transition-colors flex items-center gap-3 px-4 text-sm font-black uppercase tracking-widest"
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: getPlayerColor(name) }} />
                {name}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setChooserOpen(false)}
            className="w-full mt-4 text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-white/70"
          >
            Plus tard
          </button>
        </div>
      </div>
    </div>
  );
}
