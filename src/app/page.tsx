"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Trophy, Flag, Info, Target, Zap, ChevronRight, ChevronLeft, Gauge, Timer, MessageSquare, Lock, RotateCcw, Play } from "lucide-react";
import { getNextRaceFromList } from "@/lib/f1-data";
import { useCalendar } from "@/hooks/useCalendar";
import { useSeasons } from "@/hooks/useSeasons";
import { storageService, Season } from "@/lib/storage";
import { computeSeasonStats, toFinalStandings, PredictionsByRound, ResultsByRound } from "@/lib/scoring";
import { PLAYERS, DEFAULT_PLAYER, ACTIVE_PLAYER_STORAGE_KEY, getPlayerColor, getSeasonPlayers, isFemale, playerSlug } from "@/lib/players";
import WrappedAutoOpen from "@/components/wrapped/WrappedAutoOpen";
import ResultsEntry from "@/components/ResultsEntry";
import CalendarManager from "@/components/CalendarManager";
import { FullPageLoader, LoadErrorNotice, NoSeasonNotice } from "@/components/PageState";
import ChampionBadge from "@/components/ChampionBadge";
import { getPlayerTitles, championLabel, joinNames } from "@/lib/titles";
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, LineChart, Line, Rectangle, type BarShapeProps } from 'recharts';
import { motion, AnimatePresence } from "framer-motion";

const AVAILABLE_EMOJIS = [
  { emoji: "🔥", label: "Audacieux" },
  { emoji: "💀", label: "Risqué" },
  { emoji: "🤡", label: "Farfelu" },
  { emoji: "🎯", label: "Sniper" },
];

// Arrondit le haut du segment le plus haut de chaque barre empilée (sans pari gagné, c'est Course)
type StackSegment = "qualiPercent" | "racePercent" | "betPercent";
const renderStackSegment = (segment: StackSegment) => (props: BarShapeProps) => {
  const d = props.payload;
  const top: StackSegment = d.betPercent > 0 ? "betPercent" : d.racePercent > 0 ? "racePercent" : "qualiPercent";
  return <Rectangle {...props} radius={top === segment ? [6, 6, 0, 0] : 0} />;
};

// Custom Tooltip component for the Championship Line Chart
const CustomLineTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const gpName = payload[0]?.payload?.gpName || label;
    const sorted = [...payload].sort((a, b) => (b.value || 0) - (a.value || 0));
    return (
      <div className="backdrop-blur-md bg-white/95 border border-slate-200/50 p-3.5 rounded-2xl shadow-xl min-w-[190px]">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
          <p className="text-xs font-black uppercase tracking-wider text-slate-800">{gpName}</p>
          <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">{label}</span>
        </div>
        <div className="space-y-1.5">
          {sorted.map((entry: any) => (
            <div key={entry.name} className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
                <span className="font-bold text-slate-700 uppercase text-[11px]">{entry.name}</span>
              </div>
              <span className="font-black tabular-nums text-slate-900">{entry.value} pts</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
};

// Custom Tooltip component for the 100% stacked points distribution chart
const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0]?.payload;
    const rawTotal = data?.rawTotal ?? 0;
    return (
      <div className="backdrop-blur-md bg-white/95 border border-slate-200/50 p-4 rounded-2xl shadow-xl min-w-[210px] transition-all duration-200">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2.5">
          <p className="text-xs font-black uppercase tracking-wider text-slate-800">{label}</p>
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total : {rawTotal} pts</span>
        </div>
        <div className="space-y-2">
          {payload.map((entry: any) => {
            let gradColor = "";
            let rawVal = 0;
            if (entry.dataKey === "qualiPercent") {
              gradColor = "bg-gradient-to-r from-indigo-500 to-purple-500";
              rawVal = data?.rawQuali ?? 0;
            } else if (entry.dataKey === "racePercent") {
              gradColor = "bg-gradient-to-r from-blue-500 to-cyan-500";
              rawVal = data?.rawRace ?? 0;
            } else if (entry.dataKey === "betPercent") {
              gradColor = "bg-gradient-to-r from-amber-500 to-yellow-500";
              rawVal = data?.rawBet ?? 0;
            }
            
            return (
              <div key={entry.name} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${gradColor}`} />
                  <span className="text-[11px] font-black text-slate-500 uppercase tracking-tight">{entry.name}</span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-black tabular-nums text-slate-800">{rawVal} pts</span>
                  <span className="text-[10px] font-bold text-slate-400 tabular-nums ml-1.5">({entry.value}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
  return null;
};


export default function DashboardPage() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <SeasonRouter />
    </Suspense>
  );
}

/** Choisit la saison affichée : `?saison=AAAA` si elle existe, sinon la saison courante. */
function SeasonRouter() {
  const searchParams = useSearchParams();
  const { seasons, currentSeason, isLoading, error, refresh, retry } = useSeasons();

  if (isLoading) return <FullPageLoader />;
  if (error && !currentSeason) return <LoadErrorNotice error={error} onRetry={retry} />;
  if (!currentSeason) return <NoSeasonNotice />;

  const requested = Number(searchParams.get("saison"));
  const season = seasons.find((s) => s.year === requested) ?? currentSeason;

  // La clé remet à zéro tout l'état de la page quand on change de saison
  return (
    <>
      {/* Wrapped proposé une fois après la clôture, à l'arrivée sur l'accueil */}
      {!searchParams.get("saison") && <WrappedAutoOpen seasons={seasons} />}
      <Dashboard
        key={season.year}
        season={season}
        seasons={seasons}
        currentYear={currentSeason.year}
        onSeasonUpdated={refresh}
      />
    </>
  );
}

function Dashboard({
  season,
  seasons,
  currentYear,
  onSeasonUpdated,
}: {
  season: Season;
  seasons: Season[];
  currentYear: number;
  onSeasonUpdated: () => Promise<void>;
}) {
  const year = season.year;
  const isFinished = season.status === "finished";
  const players = useMemo(() => getSeasonPlayers(year), [year]);
  const { calendar, isLoading: calendarLoading, refresh: refreshCalendar } = useCalendar(year);
  const [allPredictions, setAllPredictions] = useState<PredictionsByRound>({});
  const [allResults, setAllResults] = useState<ResultsByRound>({});
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const isLoading = calendarLoading || isDataLoading;

  const stats = useMemo(
    () => computeSeasonStats(allPredictions, allResults, calendar.map((r) => r.round), players),
    [allPredictions, allResults, calendar, players]
  );
  const standings = stats.players;

  // GP affiché dans l'historique : par défaut le prochain GP, jusqu'à ce que l'utilisateur navigue
  const [pickedViewerRound, setPickedViewerRound] = useState<number | null>(null);
  const viewerRound = pickedViewerRound ?? getNextRaceFromList(calendar)?.round ?? 1;
  const firstRound = calendar[0]?.round ?? 1;
  const lastRound = calendar[calendar.length - 1]?.round ?? 1;
  const viewerPredictions = allPredictions[viewerRound] ?? {};
  const viewerResult = allResults[viewerRound] ?? null;

  // Player Detail Modal State
  const [selectedPlayerName, setSelectedPlayerName] = useState<string | null>(null);
  const playerStats = standings.find((p) => p.name === selectedPlayerName) ?? null;

  // Active user for emoji reactions (stored in localStorage)
  const [activePlayer, setActivePlayer] = useState<string>(DEFAULT_PLAYER);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(ACTIVE_PLAYER_STORAGE_KEY);
      if (saved && PLAYERS.includes(saved)) {
        setActivePlayer(saved);
      }
    }
  }, []);

  const changeActivePlayer = (name: string) => {
    setActivePlayer(name);
    if (typeof window !== "undefined") {
      localStorage.setItem(ACTIVE_PLAYER_STORAGE_KEY, name);
    }
  };

  const setReactions = (round: number, targetPlayer: string, reactions: Record<string, string[]>) => {
    setAllPredictions(prev => {
      const roundPreds = prev[round];
      if (!roundPreds?.[targetPlayer]) return prev;
      return {
        ...prev,
        [round]: { ...roundPreds, [targetPlayer]: { ...roundPreds[targetPlayer], reactions } },
      };
    });
  };

  const handleReaction = async (targetPlayer: string, emoji: string) => {
    if (isFinished) return;
    const round = viewerRound;
    const currentPred = viewerPredictions[targetPlayer];
    if (!currentPred) return;

    const currentReactions: Record<string, string[]> = { ...(currentPred.reactions || {}) };
    const voters = currentReactions[emoji] ? [...currentReactions[emoji]] : [];
    const idx = voters.indexOf(activePlayer);
    if (idx !== -1) {
      voters.splice(idx, 1);
    } else {
      voters.push(activePlayer);
    }
    if (voters.length > 0) {
      currentReactions[emoji] = voters;
    } else {
      delete currentReactions[emoji];
    }

    // Optimistic UI update
    setReactions(round, targetPlayer, currentReactions);

    // Server update
    try {
      const updated = await storageService.toggleBetReaction(year, round, targetPlayer, emoji, activePlayer);
      setReactions(round, targetPlayer, updated);
    } catch (e) {
      // Rien n'a été enregistré : on remet les réactions d'avant le clic
      console.error(e);
      setReactions(round, targetPlayer, currentPred.reactions || {});
    }
  };

  // Charge (ou recharge en arrière-plan) les pronostics et résultats de la saison.
  // Le loader plein écran n'apparaît qu'au premier chargement : un rafraîchissement
  // (après saisie des résultats) ne démonte pas la page.
  const loadAllData = async () => {
    try {
      const [preds, results] = await Promise.all([
        storageService.getAllPredictions(year),
        storageService.getRaceResults(year),
      ]);
      setAllPredictions(preds);
      setAllResults(results);
      setDataError(null);
      setIsDataLoading(false);
    } catch (e) {
      setDataError(e instanceof Error ? e.message : String(e));
    }
  };

  const retryData = () => {
    setDataError(null);
    setIsDataLoading(true);
    loadAllData();
  };

  useEffect(() => {
    loadAllData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  // Clôture : possible une fois la dernière course partie et le résultat de chaque course saisi
  const lastRace = calendar[calendar.length - 1];
  const canClose =
    !isFinished &&
    calendar.length > 0 &&
    !!lastRace &&
    new Date() > lastRace.startDate &&
    calendar.every((r) => allResults[r.round]?.racePositions?.some(Boolean));
  const [isClosing, setIsClosing] = useState(false);

  const handleCloseSeason = async () => {
    const leaders = standings.filter((p) => p.rank === 1);
    if (!leaders.length) return;
    const names = leaders.map((p) => p.name);
    const crowned =
      names.length > 1
        ? `${joinNames(names)} seront sacré${names.every(isFemale) ? "es" : "s"} ${championLabel(names).toLowerCase()} ex aequo`
        : `${names[0]} sera sacré${isFemale(names[0]) ? "e" : ""} ${championLabel(names).toLowerCase()}`;
    const ok = window.confirm(
      `Clôturer la saison ${year} ?\n\n${crowned} avec ${leaders[0].points} pts. Le classement final sera figé et la saison passera en lecture seule.`
    );
    if (!ok) return;
    setIsClosing(true);
    try {
      await storageService.closeSeason(year, toFinalStandings(stats));
      await onSeasonUpdated();
    } catch (e) {
      console.error(e);
      alert("Erreur lors de la clôture de la saison");
    } finally {
      setIsClosing(false);
    }
  };

  const handleReopenSeason = async () => {
    if (!window.confirm(`Rouvrir la saison ${year} ? Le titre de champion sera retiré jusqu'à la prochaine clôture.`)) return;
    try {
      await storageService.reopenSeason(year);
      await onSeasonUpdated();
    } catch (e) {
      console.error(e);
      alert("Erreur lors de la réouverture de la saison");
    }
  };

  // Titres de champion vus depuis cette saison (rien tant qu'aucune saison n'est clôturée)
  const titles = useMemo(() => getPlayerTitles(seasons, year), [seasons, year]);
  const champions = season.finalStandings?.filter((p) => p.rank === 1) ?? [];
  const champion = champions[0] ?? null;
  const runnerUp = season.finalStandings?.find((p) => p.rank > 1) ?? null;
  const championNames = champions.map((p) => p.name);

  // Winners by session
  const qualiChamp = [...standings].sort((a, b) => b.qualiPoints - a.qualiPoints)[0];
  const raceChamp = [...standings].sort((a, b) => b.racePoints - a.racePoints)[0];
  const betChamp = [...standings].sort((a, b) => b.betPoints - a.betPoints)[0];

  // 100% stacked points data normalized per player
  const chartData100 = standings.map(p => {
    const q = p.qualiPoints || 0;
    const r = p.racePoints || 0;
    const b = p.betPoints || 0;
    const sum = q + r + b;
    if (sum === 0) {
      return {
        name: p.name,
        rawTotal: 0,
        rawQuali: 0,
        rawRace: 0,
        rawBet: 0,
        qualiPercent: 0,
        racePercent: 0,
        betPercent: 0,
      };
    }
    const qualiPercent = Number(((q / sum) * 100).toFixed(1));
    const racePercent = Number(((r / sum) * 100).toFixed(1));
    const betPercent = Number((100 - qualiPercent - racePercent).toFixed(1));
    return {
      name: p.name,
      rawTotal: sum,
      rawQuali: q,
      rawRace: r,
      rawBet: b,
      qualiPercent,
      racePercent,
      betPercent,
    };
  });

  // Cumulative progress data for Championship Line Chart
  const roundsWithData = stats.rounds.filter((round, rIdx) => {
    const hasScore = standings.some(p => (p.roundScores[rIdx] || 0) > 0);
    return hasScore || round === firstRound;
  });

  const seasonLineData = roundsWithData.map((round) => {
    const rIdx = stats.rounds.indexOf(round);
    const race = calendar.find(c => c.round === round);
    const point: Record<string, any> = {
      round: `R${round}`,
      gpName: race?.name || `Round ${round}`,
    };
    standings.forEach(p => {
      point[p.name] = rIdx !== -1 ? (p.cumulative[rIdx] || 0) : 0;
    });
    return point;
  });

  if (dataError) return <LoadErrorNotice error={dataError} onRetry={retryData} />;
  if (isLoading) return <FullPageLoader />;

  return (
    <div className="space-y-12 text-slate-900 bg-white pb-24 max-w-6xl mx-auto px-4 sm:px-6">
      {/* Header SOFT FLAT */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pt-4 sm:pt-12 border-b border-slate-50 pb-8">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter text-slate-900 mb-2">Résultats</h1>
          <div className="flex items-center gap-2">
            <div className="w-12 h-1 bg-[#2b62e3] rounded-full" />
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#2b62e3]/60">Saison F1 {year}</p>
          </div>
          {seasons.length > 1 && (
            <nav className="flex flex-wrap gap-1 p-1 mt-4 bg-slate-50 border border-slate-100 rounded-xl w-fit" aria-label="Saisons">
              {[...seasons].sort((a, b) => a.year - b.year).map(s => (
                <Link
                  key={s.year}
                  href={s.year === currentYear ? "/" : `/?saison=${s.year}`}
                  scroll={false}
                  aria-current={s.year === year ? "page" : undefined}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                    s.year === year
                      ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                      : "text-slate-400 hover:text-slate-700"
                  }`}
                >
                  {s.year}
                </Link>
              ))}
            </nav>
          )}
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          {isFinished ? (
            <div className="bg-slate-900 px-4 py-2 rounded-lg flex items-center gap-2 text-white">
              <Lock className="w-3 h-3" />
              <span className="text-[10px] font-black uppercase tracking-widest">Saison terminée</span>
            </div>
          ) : (
            <div className="bg-slate-50 px-4 py-2 rounded-lg border border-slate-100 flex items-center gap-3">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-600">Saison en cours</span>
            </div>
          )}
          <div className="bg-[#2b62e3] px-4 py-2 rounded-lg text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-blue-200">
            {calendar.length} Grands Prix
          </div>
          {!isFinished && <CalendarManager season={year} onSaved={refreshCalendar} />}
        </div>
      </header>

      {/* CHAMPION DE LA SAISON (figé à la clôture) */}
      {isFinished && champion && (
        <section className="relative overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 via-yellow-50 to-white p-6 sm:p-8 shadow-sm">
          <div className="absolute -right-10 -top-10 w-56 h-56 bg-amber-300/20 rounded-full blur-3xl pointer-events-none" />
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 shrink-0 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center shadow-lg shadow-amber-200">
                <Trophy className="w-8 h-8 text-white fill-white/30" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-700/70 mb-1">
                  {championLabel(championNames)} {year}
                </p>
                <p className="text-3xl sm:text-4xl font-black uppercase tracking-tighter text-slate-900">{joinNames(championNames)}</p>
                <p className="text-xs font-bold text-amber-800/80 mt-1">
                  {champion.points} pts
                  {champions.length > 1 && " • ex aequo"}
                  {runnerUp && ` • ${champion.points - runnerUp.points} pt${champion.points - runnerUp.points > 1 ? "s" : ""} devant ${runnerUp.name}`}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-start sm:items-end gap-2">
              <div className="flex gap-2">
                {season.finalStandings?.filter((p) => p.rank > 1 && p.rank <= 3).map(p => (
                  <div key={p.name} className="px-3 py-2 bg-white/80 border border-amber-100 rounded-xl text-center">
                    <div className="text-[8px] font-black uppercase tracking-widest text-slate-400">{p.rank}e</div>
                    <div className="text-[11px] font-black uppercase text-slate-800">{p.name}</div>
                    <div className="text-[10px] font-bold text-slate-500 tabular-nums">{p.points} pts</div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleReopenSeason}
                className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-amber-700/50 hover:text-amber-800 transition-colors"
              >
                <RotateCcw className="w-3 h-3" /> Rouvrir la saison
              </button>
            </div>
          </div>
        </section>
      )}

      {/* WRAPPED DE FIN DE SAISON (après la clôture) */}
      {isFinished && (
        <section className="rounded-3xl bg-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 overflow-hidden relative">
          <div
            aria-hidden
            className="absolute right-0 top-0 bottom-0 w-24 opacity-10"
            style={{ backgroundImage: "repeating-conic-gradient(#fff 0 25%, transparent 0 50%)", backgroundSize: "16px 16px" }}
          />
          <div className="relative">
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/50 mb-1">Wrapped {year}</p>
            <p className="text-lg font-black uppercase tracking-tight">Ta saison en stories</p>
            <p className="text-xs text-white/60 mt-1">Coups de génie, gros fails et course au titre : à voir sur téléphone.</p>
          </div>
          <div className="relative flex flex-wrap gap-2">
            {players.map(name => (
              <Link
                key={name}
                href={`/wrapped/${year}/${playerSlug(name)}`}
                className="h-10 px-4 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center gap-2 bg-white/10 hover:bg-white/20 transition-colors"
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getPlayerColor(name) }} />
                {name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* CLÔTURE DE LA SAISON */}
      {canClose && (
        <section className="rounded-3xl border border-slate-900 bg-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl shadow-slate-200">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/50 mb-1">Drapeau à damier</p>
            <p className="text-lg font-black uppercase tracking-tight">Tous les GP {year} sont terminés</p>
            <p className="text-xs text-white/60 mt-1">
              Clôturer la saison sacre {joinNames(standings.filter((p) => p.rank === 1).map((p) => p.name))} et fige le classement final.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCloseSeason}
            disabled={isClosing}
            className="shrink-0 h-12 px-6 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-900 text-[11px] font-black uppercase tracking-widest hover:brightness-105 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Trophy className="w-4 h-4" />
            {isClosing ? "Clôture..." : "Clôturer la saison"}
          </button>
        </section>
      )}

      {/* STATS OVERVIEW */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {standings.map((p) => {
          const female = isFemale(p.name);
          const rankLabel = p.rank === 1 ? (female ? "1ère" : "1er") : `${p.rank}e`;
          
          return (
            <button 
              key={p.name} 
              onClick={() => setSelectedPlayerName(p.name)}
              className="group text-left bg-white border border-slate-100 p-6 rounded-3xl relative shadow-sm hover:shadow-xl hover:border-[#2b62e3]/40 transition-all duration-300 overflow-hidden flex flex-col justify-between"
            >
              <div 
                className="absolute top-0 left-0 right-0 h-1.5 transition-all group-hover:h-2" 
                style={{ backgroundColor: getPlayerColor(p.name) }} 
              />
              
              <div className="space-y-5">
                {/* 1. Header: Rank + Name + Flair Profile Badge */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-[11px] font-black text-slate-400 group-hover:text-slate-600 transition-colors uppercase">
                        {rankLabel}
                      </span>
                      {p.rank === 1 && isFinished && <Trophy className="w-3.5 h-3.5 text-amber-500 fill-amber-500 inline" />}
                    </div>
                    <p className="text-xl font-black text-slate-900 uppercase tracking-tight">{p.name}</p>
                  </div>
                  
                  {p.profile && (
                    <div className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border flex items-center gap-1.5 shadow-xs ${p.profile.badgeClass}`}>
                      <span>{p.profile.icon}</span>
                      <span>{p.profile.title}</span>
                    </div>
                  )}
                </div>
                <div className="-mt-2 empty:hidden"><ChampionBadge name={p.name} titles={titles[p.name]} /></div>

                {/* 2. PRIORITÉ 1 : POINTS TOTAUX (Grand & Imposant) */}
                <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-100 flex items-baseline justify-between">
                  <div>
                    <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block mb-0.5">Points Totaux</span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-5xl font-black text-slate-900 tabular-nums tracking-tighter">
                        {p.points || 0}
                      </span>
                      <span className="text-xs font-black text-slate-400 uppercase">pts</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 block mb-0.5">Écart moyen</span>
                    <span className="text-xl font-black text-indigo-600 tabular-nums">
                      ±{p.avgDistance || 0} <span className="text-[10px] font-bold text-slate-400">pl.</span>
                    </span>
                  </div>
                </div>

                {/* 3. PRIORITÉ 2 : DÉTAIL DES POINTS (QUALIFS, COURSE, PARIS) */}
                <div>
                  <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 block mb-2">Points par session</span>
                  <div className="grid grid-cols-3 gap-2.5">
                    {/* Qualifs */}
                    <div className="bg-indigo-50/50 p-3 rounded-xl border border-indigo-100/70 flex flex-col justify-between">
                      <div className="flex items-center gap-1 text-[8px] font-black uppercase text-indigo-600 mb-1">
                        <Timer className="w-3 h-3 text-indigo-500 shrink-0" />
                        <span>Qualifs</span>
                      </div>
                      <div className="text-xl font-black text-indigo-950 tabular-nums">
                        {p.qualiPoints || 0}
                        <span className="text-[9px] font-bold text-indigo-500/70 ml-1">pts</span>
                      </div>
                    </div>

                    {/* Course */}
                    <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-100/70 flex flex-col justify-between">
                      <div className="flex items-center gap-1 text-[8px] font-black uppercase text-blue-600 mb-1">
                        <Flag className="w-3 h-3 text-blue-500 shrink-0" />
                        <span>Course</span>
                      </div>
                      <div className="text-xl font-black text-blue-950 tabular-nums">
                        {p.racePoints || 0}
                        <span className="text-[9px] font-bold text-blue-500/70 ml-1">pts</span>
                      </div>
                    </div>

                    {/* Paris */}
                    <div className="bg-amber-50/50 p-3 rounded-xl border border-amber-100/70 flex flex-col justify-between">
                      <div className="flex items-center gap-1 text-[8px] font-black uppercase text-amber-700 mb-1">
                        <Zap className="w-3 h-3 text-amber-500 shrink-0" />
                        <span>Paris</span>
                      </div>
                      <div className="text-xl font-black text-amber-950 tabular-nums">
                        {p.betPoints || 0}
                        <span className="text-[9px] font-bold text-amber-600/70 ml-1">pts</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. SYNTHÈSE FLAIR & PROXIMITÉ (Plus compacte) */}
                <div className="p-3 bg-slate-50/60 rounded-xl border border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-[9px] font-black uppercase text-slate-500">
                    <span className="flex items-center gap-1">
                      <Target className="w-3 h-3 text-indigo-500" />
                      Indice de précision
                    </span>
                    <span className="text-indigo-600 font-bold">{p.proximityScore || 0}% de flair</span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                    <span className="text-slate-700 flex items-center gap-1">
                      <span>🎯</span> {p.exactCount || 0} dans le mille
                    </span>
                    <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/60 flex items-center gap-1 font-black text-[9px]">
                      <span>🤏</span> {p.nearMissCount || 0} à ±1 place
                    </span>
                  </div>
                </div>
              </div>

              {/* Call to action footer */}
              <div className="mt-4 pt-3 border-t border-slate-100/70 flex items-center justify-between text-[9px] font-black uppercase tracking-wider text-[#2b62e3] group-hover:text-[#1d4ed8]">
                <span>Voir l'analyse détaillée</span>
                <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </button>
          );
        })}
      </div>

      {/* SESSION KINGS SECTION */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-slate-50/50 border border-slate-100 rounded-3xl p-6 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm">
              <Timer className="w-6 h-6 text-indigo-500" />
            </div>
            <div>
              <h4 className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                {isFemale(qualiChamp?.name || "") ? "L'Experte des Qualifs" : "L'Expert des Qualifs"}
              </h4>
              <p className="text-xl font-black text-slate-900 uppercase">{qualiChamp?.name || "—"}</p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-2xl font-black text-[#2b62e3] tabular-nums">{qualiChamp?.qualiPoints || 0}</span>
            <p className="text-[8px] font-black uppercase text-slate-300">points</p>
          </div>
        </div>

        <div className="bg-slate-50/50 border border-slate-100 rounded-3xl p-6 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm">
              <Flag className="w-6 h-6 text-blue-500" />
            </div>
            <div>
              <h4 className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                {isFemale(raceChamp?.name || "") ? "La Maîtresse de la Course" : "Le Maître de la Course"}
              </h4>
              <p className="text-xl font-black text-slate-900 uppercase">{raceChamp?.name || "—"}</p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-2xl font-black text-[#2b62e3] tabular-nums">{raceChamp?.racePoints || 0}</span>
            <p className="text-[8px] font-black uppercase text-slate-300">points</p>
          </div>
        </div>

        <div className="bg-slate-50/50 border border-slate-100 rounded-3xl p-6 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm">
              <Zap className="w-6 h-6 text-amber-500" />
            </div>
            <div>
              <h4 className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                {isFemale(betChamp?.name || "") ? "La Reine des Paris" : "Le Roi des Paris"}
              </h4>
              <p className="text-xl font-black text-slate-900 uppercase">{betChamp?.name || "—"}</p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-2xl font-black text-[#2b62e3] tabular-nums">{betChamp?.betPoints || 0}</span>
            <p className="text-[8px] font-black uppercase text-slate-300">points</p>
          </div>
        </div>
      </section>

      {/* TABLE SECTION */}
      <section className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-slate-50/30">
          <h2 className="text-[10px] font-black flex items-center gap-2 text-slate-400 uppercase tracking-[0.2em]">
            <Info className="w-3.5 h-3.5" />
            Matrice des Points
          </h2>
        </div>
        <div className="overflow-x-auto relative">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white">
                <th className="sticky left-0 z-30 px-3 py-4 sm:p-4 text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50 sm:min-w-[120px] bg-white">Joueur</th>
                {stats.rounds.map(r => {
                  const name = calendar.find(c => c.round === r)?.name;
                  return (
                    <th key={`head-${r}`} className="relative h-24 min-w-[34px] sm:min-w-[45px] p-0 border-b border-slate-50 bg-white">
                      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center justify-center">
                        <span className="whitespace-nowrap -rotate-45 origin-center text-[8px] font-black text-slate-300 uppercase tracking-wider">
                          {name}
                        </span>
                      </div>
                    </th>
                  );
                })}
                <th className="sticky right-0 z-30 px-3 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50 text-center bg-white min-w-[52px] sm:min-w-[70px]">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {standings.map((p) => (
                <tr key={`row-${p.name}`} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="sticky left-0 z-20 px-3 py-4 sm:p-4 text-[11px] font-black text-slate-900 bg-white group-hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-center gap-2 sm:gap-3">
                      <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: getPlayerColor(p.name) }} />
                      <span className="truncate uppercase">{p.name}</span>
                      <ChampionBadge name={p.name} titles={titles[p.name]} size="sm" />
                    </div>
                  </td>
                  {p.roundScores.map((s, sIdx) => (
                    <td key={`score-${p.name}-${sIdx}`} className="px-1 py-4 text-center text-[10px] font-black text-slate-400 tabular-nums">
                      {s || "—"}
                    </td>
                  ))}
                  <td className="sticky right-0 z-20 px-2 sm:px-3 py-4 text-center text-xs font-black text-white bg-[#2b62e3] tabular-nums group-hover:bg-[#1d4ed8] transition-colors">
                    {p.cumulative[p.cumulative.length - 1]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* COMBINED COMPARATIVE ANALYSIS & CHAMPIONSHIP TRAJECTORY */}
      <section className="bg-white border border-slate-100 p-5 sm:p-7 rounded-3xl shadow-sm relative overflow-hidden">
        {/* Subtle glow background */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-indigo-500/5 via-blue-500/5 to-cyan-500/5 rounded-full blur-3xl pointer-events-none -mr-28 -mt-28" />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10 divide-y lg:divide-y-0 lg:divide-x divide-slate-100 relative z-10">
          {/* 1. LEFT: CHAMPIONSHIP PROGRESSION LINE CHART */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 mb-0.5">Course au Titre</h2>
                <p className="text-lg font-black text-slate-900 uppercase tracking-tight">Évolution des Points</p>
              </div>

              {/* Player pills legend */}
              <div className="flex flex-wrap gap-2 text-[9px] font-black uppercase tracking-wider text-slate-600">
                {players.map(name => (
                  <div key={`legend-${name}`} className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-100 rounded-lg">
                    <span className="w-2 h-2 rounded-full shadow-xs" style={{ backgroundColor: getPlayerColor(name) }} />
                    <span>{name}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="h-[220px] w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={seasonLineData} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="round" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#64748b', fontSize: 10, fontWeight: 900 }} 
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#94a3b8', fontSize: 9, fontWeight: 900 }} 
                  />
                  <Tooltip content={<CustomLineTooltip />} />
                  {players.map(name => (
                    <Line
                      key={`line-${name}`}
                      type="monotone"
                      dataKey={name}
                      stroke={getPlayerColor(name)}
                      strokeWidth={3}
                      dot={{ r: 3.5, strokeWidth: 2, stroke: getPlayerColor(name), fill: '#ffffff' }}
                      activeDot={{ r: 6, stroke: getPlayerColor(name), strokeWidth: 2, fill: '#ffffff' }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2. RIGHT: 100% STACKED BAR CHART */}
          <div className="space-y-4 pt-6 lg:pt-0 lg:pl-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 mb-0.5">Équilibre des Forces</h2>
                <p className="text-lg font-black text-slate-900 uppercase tracking-tight">Répartition des Points</p>
              </div>

              {/* Custom HTML Legend */}
              <div className="flex flex-wrap gap-2 text-[9px] font-black uppercase tracking-wider text-slate-500">
                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-100 rounded-lg cursor-default">
                  <span className="w-2 h-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 shadow-xs" />
                  <span>Qualifs</span>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-100 rounded-lg cursor-default">
                  <span className="w-2 h-2 rounded-full bg-gradient-to-r from-blue-500 to-cyan-500 shadow-xs" />
                  <span>Course</span>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-100 rounded-lg cursor-default">
                  <span className="w-2 h-2 rounded-full bg-gradient-to-r from-amber-500 to-yellow-500 shadow-xs" />
                  <span>Paris</span>
                </div>
              </div>
            </div>

            <div className="h-[220px] w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData100} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="qualiGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" />
                      <stop offset="100%" stopColor="#818cf8" />
                    </linearGradient>
                    <linearGradient id="raceGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" />
                      <stop offset="100%" stopColor="#38bdf8" />
                    </linearGradient>
                    <linearGradient id="betGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f59e0b" />
                      <stop offset="100%" stopColor="#fbbf24" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 10, fontWeight: 900 }} />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#94a3b8', fontSize: 9, fontWeight: 900 }} 
                  />
                  <Tooltip 
                    cursor={{ fill: 'rgba(241, 245, 249, 0.4)', radius: 8 }}
                    content={<CustomTooltip />}
                  />
                  <Bar dataKey="qualiPercent" name="Qualifs" stackId="points100" fill="url(#qualiGrad)" shape={renderStackSegment("qualiPercent")} barSize={34} />
                  <Bar dataKey="racePercent" name="Course" stackId="points100" fill="url(#raceGrad)" shape={renderStackSegment("racePercent")} barSize={34} />
                  <Bar dataKey="betPercent" name="Paris" stackId="points100" fill="url(#betGrad)" shape={renderStackSegment("betPercent")} barSize={34} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* GP History Viewer & Admin */}
      <section className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
        <div className="bg-slate-50/50 p-4 sm:p-6 flex items-center justify-between gap-2 border-b border-slate-50">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <button 
              onClick={() => setPickedViewerRound(Math.max(firstRound, viewerRound - 1))}
              className="p-2.5 sm:p-2 shrink-0 hover:bg-white rounded-lg border border-slate-200 transition-all text-slate-400 hover:text-slate-900"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-center min-w-[96px] sm:min-w-[140px]">
              <div className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Historique</div>
              <div className="text-xs font-black text-slate-900 uppercase">{calendar.find(r => r.round === viewerRound)?.name}</div>
            </div>
            <button 
              onClick={() => setPickedViewerRound(Math.min(lastRound, viewerRound + 1))}
              className="p-2.5 sm:p-2 shrink-0 hover:bg-white rounded-lg border border-slate-200 transition-all text-slate-400 hover:text-slate-900"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {!viewerResult && (
            <span className="shrink-0 whitespace-nowrap px-3 py-1 bg-amber-50 text-amber-600 text-[8px] font-black uppercase tracking-widest rounded-full border border-amber-100">En attente</span>
          )}
        </div>
        
        <div className="p-6">
          {Object.keys(viewerPredictions).length === 0 ? (
            <div className="py-16 text-center flex flex-col items-center gap-3 opacity-40">
              <Info className="w-8 h-8 text-slate-300" />
              <p className="font-bold text-slate-400 uppercase tracking-widest text-[10px]">Aucun pronostic enregistré</p>
            </div>
          ) : (
            <div className="grid gap-10 lg:grid-cols-2">
              <div className="space-y-4">
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                  <Zap className="w-3 h-3" /> Qualifications
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[8px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50">
                        <th className="pb-2 w-8">Pos</th>
                        <th className="pb-2 min-w-[100px]">Officiel</th>
                        {Object.keys(viewerPredictions).map(p => (
                          <th key={p} className="pb-2 text-center px-2 font-black">{p}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {Array.from({ length: 10 }).map((_, i) => {
                        const result = viewerResult?.qualiPositions[i];
                        return (
                          <tr key={`quali-row-${i}`} className="group hover:bg-slate-50/50 transition-colors">
                            <td className="py-2 font-mono text-[10px] text-slate-400">P{i+1}</td>
                            <td className="py-2 font-bold text-xs text-slate-900">
                              {result || "—"}
                            </td>
                            {Object.entries(viewerPredictions).map(([name, pred]) => {
                              const p = pred.qualiPositions[i];
                              const isCorrect = result && p === result;
                              return (
                                <td key={`quali-${name}-${i}`} className="py-2 text-center">
                                  <div className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold transition-all ${isCorrect ? 'bg-emerald-50 text-emerald-600 border border-emerald-100 shadow-sm shadow-emerald-50' : 'text-slate-400 opacity-60'}`}>
                                    {p ? p.split(' ').pop() : "—"}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                  <Flag className="w-3 h-3" /> Course
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[8px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50">
                        <th className="pb-2 w-8">Pos</th>
                        <th className="pb-2 min-w-[100px]">Officiel</th>
                        {Object.keys(viewerPredictions).map(p => (
                          <th key={p} className="pb-2 text-center px-2 font-black">{p}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {Array.from({ length: 10 }).map((_, i) => {
                        const result = viewerResult?.racePositions[i];
                        return (
                          <tr key={`race-row-${i}`} className="group hover:bg-slate-50/50 transition-colors">
                            <td className="py-2 font-mono text-[10px] text-slate-400">P{i+1}</td>
                            <td className="py-2 font-bold text-xs text-slate-900">
                              {result || "—"}
                            </td>
                            {Object.entries(viewerPredictions).map(([name, pred]) => {
                              const p = pred.racePositions[i];
                              const isCorrect = result && p === result;
                              return (
                                <td key={`race-${name}-${i}`} className="py-2 text-center">
                                  <div className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold transition-all ${isCorrect ? 'bg-emerald-50 text-emerald-600 border border-emerald-100 shadow-sm shadow-emerald-50' : 'text-slate-400 opacity-60'}`}>
                                    {p ? p.split(' ').pop() : "—"}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
        
        {Object.keys(viewerPredictions).length > 0 && (
          <div className="bg-slate-50/30 p-6 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                  <MessageSquare className="w-3.5 h-3.5 text-amber-500" />
                  Paris Spéciaux & Réactions
                </h4>
                <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                  {isFinished ? "Les réactions de la saison, figées à la clôture" : "Réagis d'un clic aux prédictions de tes adversaires"}
                </p>
              </div>

              {/* Identity switcher for reactions (masqué pour une saison terminée) */}
              {!isFinished && (
              <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200/80 shadow-xs">
                <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider">Tu réagis en :</span>
                <div className="flex gap-1">
                  {players.map(p => (
                    <button
                      key={`react-user-${p}`}
                      type="button"
                      onClick={() => changeActivePlayer(p)}
                      className={`px-2 py-1.5 sm:py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all ${
                        activePlayer === p 
                          ? 'bg-slate-900 text-white shadow-xs' 
                          : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {Object.entries(viewerPredictions).map(([name, pred]) => (
                <div key={`bet-${name}`} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between min-h-[140px] hover:border-slate-200 transition-all">
                  <div>
                    <div className="text-[9px] font-black text-slate-400 uppercase mb-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: getPlayerColor(name) }} />
                        <span>{name}</span>
                        <ChampionBadge name={name} titles={titles[name]} size="sm" />
                      </div>
                      {pred.betWon !== undefined ? (
                        <div className={`inline-flex items-center gap-1 text-[8px] font-black uppercase px-2 py-0.5 rounded-full border ${pred.betWon ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-rose-50 text-rose-600 border-rose-100'}`}>
                          {pred.betWon ? '✓ Gagné (+2)' : '✗ Perdu (0)'}
                        </div>
                      ) : (
                        <div className="text-[8px] font-black uppercase text-slate-300 italic">En attente</div>
                      )}
                    </div>
                    <div className="text-[12px] font-bold text-slate-800 leading-snug">&ldquo;{pred.specialBet || "—"}&rdquo;</div>
                  </div>

                  {/* Reactions bar */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-100 mt-4">
                    {AVAILABLE_EMOJIS.map(({ emoji, label }) => {
                      const voters = (pred.reactions && pred.reactions[emoji]) || [];
                      const hasVoted = voters.includes(activePlayer);
                      const count = voters.length;

                      return (
                        <button
                          key={emoji}
                          type="button"
                          disabled={isFinished}
                          onClick={() => handleReaction(name, emoji)}
                          title={voters.length > 0 ? `${label} • Réagi par : ${voters.join(', ')}` : `${label} • Cliquez pour réagir`}
                          className={`group/btn relative flex items-center gap-1 px-2.5 py-1.5 sm:px-2 sm:py-1 rounded-lg text-xs transition-all active:scale-95 disabled:cursor-default disabled:active:scale-100 ${
                            hasVoted
                              ? 'bg-amber-50 border border-amber-300 text-amber-900 shadow-xs ring-1 ring-amber-200'
                              : count > 0
                                ? 'bg-slate-50 border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                                : 'bg-transparent border border-transparent hover:border-slate-200 hover:bg-slate-50 text-slate-400'
                          }`}
                        >
                          <span className="text-sm leading-none transition-transform group-hover/btn:scale-125">{emoji}</span>
                          {count > 0 && (
                            <span className={`text-[10px] font-black tabular-nums ${hasVoted ? 'text-amber-700' : 'text-slate-500'}`}>
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Admin Panel (saison en cours uniquement) */}
      {!isFinished && <ResultsEntry season={year} calendar={calendar} onSaved={loadAllData} />}

      {/* Player Detail Modal */}
      <AnimatePresence>
        {selectedPlayerName && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setSelectedPlayerName(null)} 
              className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm" 
            />
            <motion.div 
              initial={{ opacity: 0, y: 20, scale: 0.96 }} 
              animate={{ opacity: 1, y: 0, scale: 1 }} 
              exit={{ opacity: 0, y: 20, scale: 0.96 }} 
              className="relative bg-white rounded-3xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 border border-slate-100"
            >
              {/* Modal Header */}
              <div className="flex justify-between items-start mb-6">
                <div>
                  <div className="flex flex-wrap items-center gap-3 mb-1">
                    <h3 className="text-3xl font-black uppercase tracking-tighter text-slate-900">
                      {selectedPlayerName}
                    </h3>
                    <ChampionBadge name={selectedPlayerName} titles={titles[selectedPlayerName]} />
                    {playerStats?.profile && (
                      <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border flex items-center gap-1.5 shadow-xs ${playerStats.profile.badgeClass}`}>
                        <span>{playerStats.profile.icon}</span>
                        <span>{playerStats.profile.title}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    {isFemale(selectedPlayerName) ? "Analyse de la pilote • Pronostics F1" : "Analyse du pilote • Pronostics F1"}
                  </p>
                  {playerStats?.profile?.description && (
                    <p className="text-xs text-slate-500 italic mt-1.5 font-medium">
                      « {playerStats.profile.description} »
                    </p>
                  )}
                  {isFinished && (
                    <Link
                      href={`/wrapped/${year}/${playerSlug(selectedPlayerName)}`}
                      className="mt-3 inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-colors"
                    >
                      <Play className="w-3 h-3 fill-white" /> Voir son Wrapped {year}
                    </Link>
                  )}
                </div>
                <button 
                  onClick={() => setSelectedPlayerName(null)} 
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-800 flex items-center justify-center text-lg font-bold transition-colors"
                >
                  ×
                </button>
              </div>
              
              {playerStats ? (
                <div className="space-y-6">
                  {/* Top 3 High-Level Metrics */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-center">
                      <div className="text-[8px] font-black text-slate-400 uppercase mb-1">Points Totaux</div>
                      <div className="text-2xl font-black text-slate-900 tabular-nums">{playerStats.points}</div>
                      <div className="text-[8px] font-bold text-slate-400 mt-0.5">
                        {playerStats.rank === 1 ? (isFemale(playerStats.name) ? "1ère" : "1er") : `${playerStats.rank}e`} {isFinished ? "au final" : "au classement"}
                      </div>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-center">
                      <div className="text-[8px] font-black text-slate-400 uppercase mb-1">Moyenne / GP</div>
                      <div className="text-2xl font-black text-slate-900 tabular-nums">{playerStats.avgPointsPerGP.toFixed(1)}</div>
                      <div className="text-[8px] font-bold text-slate-400 mt-0.5">pts par week-end</div>
                    </div>
                    <div className="bg-indigo-50/70 p-4 rounded-2xl border border-indigo-100 text-center">
                      <div className="text-[8px] font-black text-indigo-500 uppercase mb-1">Écart Moyen</div>
                      <div className="text-2xl font-black text-indigo-700 tabular-nums">±{playerStats.avgDistance}</div>
                      <div className="text-[8px] font-bold text-indigo-500/80 mt-0.5">places de la vérité</div>
                    </div>
                  </div>

                  {/* LE RADAR DE TIR : OU TOMBENT TES PRONOSTICS ? */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                          <Target className="w-4 h-4 text-indigo-600" />
                          Précision des tirs ({playerStats.totalPredicted} pilotes pronostiqués)
                        </h4>
                        <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                          Où atterrissent vos pilotes par rapport au résultat réel ?
                        </p>
                      </div>
                      <span className="text-xs font-black px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-600 border border-indigo-100">
                        {playerStats.proximityScore}% flair
                      </span>
                    </div>

                    {/* Stacked bar of accuracy */}
                    <div className="h-4 w-full bg-slate-100 rounded-full overflow-hidden flex shadow-inner">
                      {playerStats.exactCount > 0 && (
                        <div 
                          style={{ width: `${(playerStats.exactCount / (playerStats.totalPredicted || 1)) * 100}%` }}
                          className="bg-emerald-500 h-full transition-all duration-700" 
                          title={`Dans le mille : ${playerStats.exactCount}`}
                        />
                      )}
                      {playerStats.nearMissCount > 0 && (
                        <div 
                          style={{ width: `${(playerStats.nearMissCount / (playerStats.totalPredicted || 1)) * 100}%` }}
                          className="bg-amber-400 h-full transition-all duration-700" 
                          title={`À ±1 place : ${playerStats.nearMissCount}`}
                        />
                      )}
                      {playerStats.top10OnlyCount > 0 && (
                        <div 
                          style={{ width: `${(playerStats.top10OnlyCount / (playerStats.totalPredicted || 1)) * 100}%` }}
                          className="bg-[#2b62e3] h-full transition-all duration-700" 
                          title={`Dans le Top 10 : ${playerStats.top10OnlyCount}`}
                        />
                      )}
                      {playerStats.missCount > 0 && (
                        <div 
                          style={{ width: `${(playerStats.missCount / (playerStats.totalPredicted || 1)) * 100}%` }}
                          className="bg-slate-300 h-full transition-all duration-700" 
                          title={`Hors Top 10 : ${playerStats.missCount}`}
                        />
                      )}
                    </div>

                    {/* 4 Cards under stacked bar */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-100 text-left">
                        <div className="flex items-center gap-1 text-[9px] font-black uppercase text-emerald-700 mb-0.5">
                          <span>🎯</span> Dans le mille
                        </div>
                        <div className="text-xl font-black text-emerald-900 tabular-nums">
                          {playerStats.exactCount}
                          <span className="text-[10px] font-normal text-emerald-600 ml-1">
                            ({Math.round((playerStats.exactCount / (playerStats.totalPredicted || 1)) * 100)}%)
                          </span>
                        </div>
                        <div className="text-[8px] font-bold text-emerald-600/80 mt-1">
                          Rang exact (+1 pt)
                        </div>
                      </div>

                      <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/60 text-left">
                        <div className="flex items-center gap-1 text-[9px] font-black uppercase text-amber-700 mb-0.5">
                          <span>🤏</span> À ±1 place
                        </div>
                        <div className="text-xl font-black text-amber-900 tabular-nums">
                          {playerStats.nearMissCount}
                          <span className="text-[10px] font-normal text-amber-700 ml-1">
                            ({Math.round((playerStats.nearMissCount / (playerStats.totalPredicted || 1)) * 100)}%)
                          </span>
                        </div>
                        <div className="text-[8px] font-black text-amber-600 mt-1">
                          Frôlé ! (Si proche)
                        </div>
                      </div>

                      <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 text-left">
                        <div className="flex items-center gap-1 text-[9px] font-black uppercase text-blue-700 mb-0.5">
                          <span>📍</span> Top 10
                        </div>
                        <div className="text-xl font-black text-blue-900 tabular-nums">
                          {playerStats.top10OnlyCount}
                          <span className="text-[10px] font-normal text-blue-600 ml-1">
                            ({Math.round((playerStats.top10OnlyCount / (playerStats.totalPredicted || 1)) * 100)}%)
                          </span>
                        </div>
                        <div className="text-[8px] font-bold text-blue-600/80 mt-1">
                          Vu, mais décalé
                        </div>
                      </div>

                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60 text-left">
                        <div className="flex items-center gap-1 text-[9px] font-black uppercase text-slate-500 mb-0.5">
                          <span>❌</span> Hors-piste
                        </div>
                        <div className="text-xl font-black text-slate-800 tabular-nums">
                          {playerStats.missCount}
                          <span className="text-[10px] font-normal text-slate-500 ml-1">
                            ({Math.round((playerStats.missCount / (playerStats.totalPredicted || 1)) * 100)}%)
                          </span>
                        </div>
                        <div className="text-[8px] font-bold text-slate-400 mt-1">
                          Hors du Top 10
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* DUEL SAMEDI vs DIMANCHE */}
                  <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        <Gauge className="w-4 h-4 text-blue-600" />
                        Duel des Sessions : Qualifs vs Course
                      </h4>
                      <span className="text-[9px] font-black uppercase text-slate-500">
                        {playerStats.qualiStats.avgDistance < playerStats.raceStats.avgDistance
                          ? (isFemale(playerStats.name) ? "Plus affûtée le samedi ⏱️" : "Plus affûté le samedi ⏱️")
                          : (isFemale(playerStats.name) ? "Meilleur flair en course 🏁" : "Meilleur flair en course 🏁")
                        }
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {/* Qualifs */}
                      <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase text-indigo-600 flex items-center gap-1">
                            <Timer className="w-3 h-3" /> Qualifications
                          </span>
                          <span className="text-xs font-black text-slate-900">{playerStats.qualiPoints} pts</span>
                        </div>
                        <div className="flex items-baseline justify-between pt-1 border-t border-slate-50">
                          <span className="text-[9px] font-medium text-slate-400">Écart moyen :</span>
                          <span className="text-sm font-black text-indigo-600 tabular-nums">±{playerStats.qualiStats.avgDistance} pl.</span>
                        </div>
                        <div className="flex items-baseline justify-between text-[9px]">
                          <span className="font-medium text-slate-400">Rangs exacts :</span>
                          <span className="font-bold text-slate-700">{playerStats.qualiStats.exactCount} ({playerStats.qualiStats.totalPredicted ? Math.round((playerStats.qualiStats.exactCount / playerStats.qualiStats.totalPredicted) * 100) : 0}%)</span>
                        </div>
                        <div className="flex items-baseline justify-between text-[9px]">
                          <span className="font-medium text-slate-400">À ±1 place :</span>
                          <span className="font-bold text-amber-600">{playerStats.qualiStats.nearMissCount} si proche</span>
                        </div>
                      </div>

                      {/* Course */}
                      <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase text-blue-600 flex items-center gap-1">
                            <Flag className="w-3 h-3" /> Course
                          </span>
                          <span className="text-xs font-black text-slate-900">{playerStats.racePoints} pts</span>
                        </div>
                        <div className="flex items-baseline justify-between pt-1 border-t border-slate-50">
                          <span className="text-[9px] font-medium text-slate-400">Écart moyen :</span>
                          <span className="text-sm font-black text-blue-600 tabular-nums">±{playerStats.raceStats.avgDistance} pl.</span>
                        </div>
                        <div className="flex items-baseline justify-between text-[9px]">
                          <span className="font-medium text-slate-400">Rangs exacts :</span>
                          <span className="font-bold text-slate-700">{playerStats.raceStats.exactCount} ({playerStats.raceStats.totalPredicted ? Math.round((playerStats.raceStats.exactCount / playerStats.raceStats.totalPredicted) * 100) : 0}%)</span>
                        </div>
                        <div className="flex items-baseline justify-between text-[9px]">
                          <span className="font-medium text-slate-400">À ±1 place :</span>
                          <span className="font-bold text-amber-600">{playerStats.raceStats.nearMissCount} si proche</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* PILOTE FÉTICHE & BÊTE NOIRE + PARIS SPÉCIAUX */}
                  <div className="grid grid-cols-2 gap-3">
                    {/* Pilote Fétiche */}
                    <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs flex flex-col justify-between">
                      <div>
                        <div className="text-[8px] font-black uppercase text-emerald-600 mb-1 flex items-center gap-1">
                          <span>🟢</span> Pilote Fétiche
                        </div>
                        {playerStats.bestDriver ? (
                          <>
                            <div className="text-sm font-black text-slate-900">{playerStats.bestDriver.driver}</div>
                            <div className="text-[9px] font-bold text-slate-400 mt-1">
                              {playerStats.bestDriver.exact} rang(s) exact(s) • Écart ±{playerStats.bestDriver.avgDist} pl.
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-slate-400 italic">En attente de courses</div>
                        )}
                      </div>
                    </div>

                    {/* Bête Noire ou Paris */}
                    <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs flex flex-col justify-between">
                      <div>
                        <div className="text-[8px] font-black uppercase text-rose-600 mb-1 flex items-center gap-1">
                          <span>🔴</span> {playerStats.worstDriver ? "Bête Noire" : "Paris Spéciaux"}
                        </div>
                        {playerStats.worstDriver ? (
                          <>
                            <div className="text-sm font-black text-slate-900">{playerStats.worstDriver.driver}</div>
                            <div className="text-[9px] font-bold text-slate-400 mt-1">
                              Écart moyen ±{playerStats.worstDriver.avgDist} pl.
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-sm font-black text-slate-900">{playerStats.betsWon} / {playerStats.betsTotal} gagnés</div>
                            <div className="text-[9px] font-bold text-slate-400 mt-1">
                              {Math.round(playerStats.betWinRate)}% de réussite
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-20 text-center text-[10px] font-black text-slate-300 animate-pulse">
                  Chargement de l'analyse...
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
