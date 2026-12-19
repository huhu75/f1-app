"use client";

import Link from "next/link";
import { Trophy, ChevronRight, Play } from "lucide-react";
import { useSeasons } from "@/hooks/useSeasons";
import { getPlayerColor, getSeasonPlayers, isFemale, playerSlug } from "@/lib/players";
import { FullPageLoader, LoadErrorNotice, NoSeasonNotice } from "@/components/PageState";
import { getPlayerTitles, championLabel, joinNames } from "@/lib/titles";

export default function Palmares() {
  const { seasons, currentSeason, isLoading, error, retry } = useSeasons();

  if (isLoading) return <FullPageLoader label="Chargement..." />;
  if (error && !currentSeason) return <LoadErrorNotice error={error} onRetry={retry} />;
  if (!currentSeason) return <NoSeasonNotice />;

  // Nombre de titres par joueur, du plus titré au moins titré
  const titles = Object.entries(getPlayerTitles(seasons, Infinity))
    .map(([name, t]) => [name, t.years] as const)
    .sort((a, b) => b[1].length - a[1].length);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pb-24 space-y-10 text-slate-900">
      <header className="pt-4 sm:pt-12 border-b border-slate-50 pb-8">
        <h1 className="text-4xl font-black uppercase tracking-tighter mb-2">Palmarès</h1>
        <div className="flex items-center gap-2">
          <div className="w-12 h-1 bg-amber-400 rounded-full" />
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-600/70">Les champions, saison après saison</p>
        </div>
      </header>

      {titles.length > 0 && (
        <section className="flex flex-wrap gap-3">
          {titles.map(([name, years]) => (
            <div key={name} className="flex items-center gap-3 px-4 py-3 bg-white border border-slate-100 rounded-2xl shadow-sm">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: getPlayerColor(name) }} />
              <span className="text-sm font-black uppercase">{name}</span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-black">
                <Trophy className="w-3 h-3" /> {years.length > 1 ? `×${years.length}` : years[0]}
              </span>
            </div>
          ))}
        </section>
      )}

      <section className="space-y-4">
        {seasons.map((s) => {
          const podium = s.finalStandings?.slice(0, 3) ?? [];
          const href = s.year === currentSeason.year ? "/" : `/?saison=${s.year}`;
          const finished = s.status === "finished" && s.champions.length > 0;

          return (
            <div
              key={s.year}
              className="bg-white border border-slate-100 rounded-3xl shadow-sm hover:shadow-lg hover:border-slate-200 transition-all overflow-hidden"
            >
            <Link href={href} className="group block p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="text-3xl font-black tracking-tighter text-slate-200 tabular-nums group-hover:text-slate-300 transition-colors">
                    {s.year}
                  </div>
                  {finished ? (
                    <div className="min-w-0">
                      <p className="text-[9px] font-black uppercase tracking-widest text-amber-600">
                        {championLabel(s.champions)}
                      </p>
                      <p className="text-xl font-black uppercase tracking-tight truncate flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0" />
                        {joinNames(s.champions)}
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 border border-slate-100 rounded-lg">
                      <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-600">Saison en cours</span>
                    </div>
                  )}
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-1 transition-all shrink-0" />
              </div>

              {podium.length > 0 && (
                <ol className="mt-4 grid grid-cols-3 gap-2">
                  {podium.map((p) => (
                    <li
                      key={p.name}
                      className={`px-3 py-2 rounded-xl border text-center ${
                        p.rank === 1 ? "bg-amber-50/70 border-amber-100" : "bg-slate-50/70 border-slate-100"
                      }`}
                    >
                      <div className="text-[8px] font-black uppercase tracking-widest text-slate-400">
                        {p.rank === 1 ? (isFemale(p.name) ? "1ère" : "1er") : `${p.rank}e`}
                      </div>
                      <div className="text-[11px] font-black uppercase truncate">{p.name}</div>
                      <div className="text-[10px] font-bold text-slate-500 tabular-nums">{p.points} pts</div>
                    </li>
                  ))}
                </ol>
              )}
            </Link>
              {finished && (
                <div className="flex flex-wrap items-center gap-2 px-5 sm:px-6 py-3 bg-slate-900 text-white">
                  <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-white/50 mr-1">
                    <Play className="w-3 h-3 fill-white/50" /> Wrapped
                  </span>
                  {getSeasonPlayers(s.year).map((p) => (
                    <Link
                      key={p}
                      href={`/wrapped/${s.year}/${playerSlug(p)}`}
                      className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 transition-colors flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getPlayerColor(p) }} />
                      {p}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
