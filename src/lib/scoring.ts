/**
 * Calcul des points et des statistiques d'une saison.
 * Fonctions pures (aucun accès à Supabase) : un seul endroit définit le barème,
 * utilisé par le classement, la courbe, la matrice, les fiches joueurs et la clôture.
 *
 * Barème : 1 pt par pilote placé exactement (qualifs et course), 2 pts par pari spécial gagné.
 * Égalité de points : même rang (ex aequo, co-champions en fin de saison). Les placements
 * exacts, puis les paris gagnés, ne servent qu'à ordonner l'affichage des ex aequo.
 */

import { isFemale } from "./players";
import type { Prediction, RaceResult } from "./storage";

export type PredictionsByRound = Record<number, Record<string, Prediction>>;
export type ResultsByRound = Record<number, RaceResult>;

export interface AccuracyStats {
  exactCount: number;
  nearMissCount: number;
  top10OnlyCount: number;
  missCount: number;
  totalPredicted: number;
  avgDistance: number;
  proximityScore: number;
}

export interface DriverStatSummary {
  driver: string;
  picks: number;
  exact: number;
  near: number;
  avgDist: number;
}

export interface PlayerFlairProfile {
  title: string;
  tag: string;
  icon: string;
  badgeClass: string;
  description: string;
}

export interface PlayerSeasonStats extends AccuracyStats {
  name: string;
  rank: number;
  points: number;
  qualiPoints: number;
  racePoints: number;
  betPoints: number;
  betsWon: number;
  betsTotal: number;
  betWinRate: number;
  roundsPlayed: number;
  avgPointsPerGP: number;
  qualiStats: AccuracyStats;
  raceStats: AccuracyStats;
  bestDriver: DriverStatSummary | null;
  worstDriver: DriverStatSummary | null;
  favoriteDrivers: { name: string; count: number }[];
  /** Points marqués à chaque manche, dans l'ordre de `rounds`. */
  roundScores: number[];
  /** Total cumulé après chaque manche, dans l'ordre de `rounds`. */
  cumulative: number[];
  profile: PlayerFlairProfile;
}

export interface SeasonStats {
  rounds: number[];
  /** Joueurs triés par classement (1er en premier). */
  players: PlayerSeasonStats[];
}

/** Ligne du classement final figée dans `seasons.final_standings` à la clôture. */
export interface FinalStanding {
  name: string;
  rank: number;
  points: number;
  qualiPoints: number;
  racePoints: number;
  betPoints: number;
  exactCount: number;
  betsWon: number;
}

// ─── Précision d'une grille ───────────────────────────────────────────────────

interface Accumulator {
  exact: number;
  near: number;
  top10Only: number;
  miss: number;
  predicted: number;
  distance: number;
}

const emptyAccumulator = (): Accumulator => ({ exact: 0, near: 0, top10Only: 0, miss: 0, predicted: 0, distance: 0 });

const toAccuracy = (a: Accumulator): AccuracyStats => ({
  exactCount: a.exact,
  nearMissCount: a.near,
  top10OnlyCount: a.top10Only,
  missCount: a.miss,
  totalPredicted: a.predicted,
  avgDistance: a.predicted ? parseFloat((a.distance / a.predicted).toFixed(1)) : 0,
  proximityScore: a.predicted
    ? Math.max(0, Math.min(100, Math.round(100 * (1 - a.distance / (a.predicted * 5.5)))))
    : 0,
});

/**
 * Compare une grille pronostiquée au résultat officiel et alimente les compteurs.
 * Un pilote absent du top 10 officiel compte comme une erreur de max(1, 10 - position).
 * Renvoie le nombre de pilotes placés exactement (= points marqués).
 */
function scoreGrid(
  predicted: string[],
  actual: string[],
  accs: Accumulator[],
  onDriver: (driver: string, distance: number, found: boolean) => void
): number {
  let exact = 0;
  predicted.forEach((driver, idx) => {
    if (!driver) return;
    const actualIdx = actual.indexOf(driver);
    const distance = actualIdx === -1 ? Math.max(1, 10 - idx) : Math.abs(idx - actualIdx);
    for (const acc of accs) {
      acc.predicted++;
      acc.distance += distance;
      if (actualIdx === -1) acc.miss++;
      else if (distance === 0) acc.exact++;
      else if (distance === 1) acc.near++;
      else acc.top10Only++;
    }
    if (actualIdx !== -1 && distance === 0) exact++;
    onDriver(driver, distance, actualIdx !== -1);
  });
  return exact;
}

// ─── Saison complète ──────────────────────────────────────────────────────────

/** Ordre du classement : points, puis placements exacts, puis paris gagnés. */
export const compareStandings = (
  a: { points: number; exactCount: number; betsWon: number },
  b: { points: number; exactCount: number; betsWon: number }
) => b.points - a.points || b.exactCount - a.exactCount || b.betsWon - a.betsWon;

export function computeSeasonStats(
  predictions: PredictionsByRound,
  results: ResultsByRound,
  rounds: number[],
  players: string[]
): SeasonStats {
  const raw = players.map((name) => {
    const all = emptyAccumulator();
    const quali = emptyAccumulator();
    const race = emptyAccumulator();
    let qualiPoints = 0;
    let racePoints = 0;
    let betsWon = 0;
    let betsTotal = 0;
    let roundsPlayed = 0;
    let running = 0;
    const roundScores: number[] = [];
    const cumulative: number[] = [];
    const driverFrequency: Record<string, number> = {};
    const driverStats: Record<string, { picks: number; exact: number; near: number; totalDist: number }> = {};

    const trackDriver = (driver: string, distance: number, found: boolean) => {
      const d = (driverStats[driver] ??= { picks: 0, exact: 0, near: 0, totalDist: 0 });
      d.picks++;
      if (found && distance === 0) d.exact++;
      if (found && distance === 1) d.near++;
      d.totalDist += distance;
    };

    rounds.forEach((round) => {
      const pred = predictions[round]?.[name];
      const result = results[round];
      let roundScore = 0;

      if (pred) {
        [...pred.qualiPositions, ...pred.racePositions].forEach((driver) => {
          if (driver) driverFrequency[driver] = (driverFrequency[driver] || 0) + 1;
        });

        if (result) {
          roundsPlayed++;
          if (result.qualiPositions?.length) {
            const pts = scoreGrid(pred.qualiPositions, result.qualiPositions, [all, quali], trackDriver);
            qualiPoints += pts;
            roundScore += pts;
          }
          if (result.racePositions?.length) {
            const pts = scoreGrid(pred.racePositions, result.racePositions, [all, race], trackDriver);
            racePoints += pts;
            roundScore += pts;
          }
        }

        if (pred.betWon !== undefined) {
          betsTotal++;
          if (pred.betWon) {
            betsWon++;
            roundScore += 2;
          }
        }
      }

      running += roundScore;
      roundScores.push(roundScore);
      cumulative.push(running);
    });

    const driverList: DriverStatSummary[] = Object.entries(driverStats).map(([driver, s]) => ({
      driver,
      picks: s.picks,
      exact: s.exact,
      near: s.near,
      avgDist: s.picks ? parseFloat((s.totalDist / s.picks).toFixed(1)) : 0,
    }));
    const bestDriver =
      [...driverList].sort((a, b) => b.exact - a.exact || a.avgDist - b.avgDist)[0] ?? null;
    const worstDriver =
      driverList
        .filter((d) => d.driver !== bestDriver?.driver)
        .sort((a, b) => b.avgDist - a.avgDist)[0] ?? null;

    const points = qualiPoints + racePoints + betsWon * 2;

    return {
      name,
      points,
      qualiPoints,
      racePoints,
      betPoints: betsWon * 2,
      betsWon,
      betsTotal,
      betWinRate: betsTotal ? (betsWon / betsTotal) * 100 : 0,
      roundsPlayed,
      avgPointsPerGP: roundsPlayed ? points / roundsPlayed : 0,
      ...toAccuracy(all),
      qualiStats: toAccuracy(quali),
      raceStats: toAccuracy(race),
      bestDriver,
      worstDriver,
      favoriteDrivers: Object.entries(driverFrequency)
        .map(([driverName, count]) => ({ name: driverName, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 3),
      roundScores,
      cumulative,
    };
  });

  raw.sort(compareStandings);

  const maxQuali = Math.max(...raw.map((p) => p.qualiPoints), 0);
  const maxNear = Math.max(...raw.map((p) => p.nearMissCount), 0);

  const ranks = sharedRanks(raw);
  const ranked = raw.map((p, i) => {
    const isLeader = i === 0;
    const isBestQuali = !isLeader && p.qualiPoints === maxQuali;
    const isBestNear = !isLeader && !isBestQuali && (p.nearMissCount === maxNear || p.nearMissCount >= 45);
    return {
      ...p,
      rank: ranks[i],
      profile: getPlayerFlairProfile(p.name, p, { isLeader, isBestQuali, isBestNear }),
    };
  });

  return { rounds, players: ranked };
}

/** Rang de chaque joueur : 1 + le nombre de joueurs qui ont strictement plus de points. */
export const sharedRanks = (players: { points: number }[]): number[] =>
  players.map((p) => 1 + players.filter((q) => q.points > p.points).length);

export const toFinalStandings = (stats: SeasonStats): FinalStanding[] =>
  stats.players.map((p) => ({
    name: p.name,
    rank: p.rank,
    points: p.points,
    qualiPoints: p.qualiPoints,
    racePoints: p.racePoints,
    betPoints: p.betPoints,
    exactCount: p.exactCount,
    betsWon: p.betsWon,
  }));

// ─── Profils de joueurs ───────────────────────────────────────────────────────

export const getPlayerFlairProfile = (
  name: string,
  stats: {
    avgDistance: number;
    nearMissCount: number;
    exactCount: number;
    qualiPoints?: number;
    racePoints?: number;
  },
  context?: {
    isLeader?: boolean;
    isBestQuali?: boolean;
    isBestNear?: boolean;
  }
): PlayerFlairProfile => {
  const female = isFemale(name);

  // 1. Leader du championnat / Maître de la course
  if (context?.isLeader) {
    return {
      title: female ? "La Reine de la Course" : "Le Maître de la Course",
      tag: "Leader du Général",
      icon: "🏁",
      badgeClass: female ? "bg-rose-50 text-rose-600 border-rose-200" : "bg-blue-50 text-blue-600 border-blue-200",
      description: female
        ? "Excellente vision stratégique le dimanche : elle fait la différence en course et sur les paris."
        : "Excellente vision stratégique le dimanche : il fait la différence en course et sur les paris."
    };
  }

  // 2. Chasseur de pôles (le meilleur en qualifications)
  if (context?.isBestQuali || (stats.qualiPoints !== undefined && stats.racePoints !== undefined && stats.qualiPoints > stats.racePoints + 5)) {
    return {
      title: female ? "Chasseuse de Pôles" : "Chasseur de Pôles",
      tag: stats.qualiPoints ? `Leader Qualifs (${stats.qualiPoints} pts)` : "Expert du samedi",
      icon: "⏱️",
      badgeClass: "bg-indigo-50 text-indigo-600 border-indigo-200",
      description: female
        ? "Impressionnante le samedi sur le tour chrono : elle trouve les pôles et le top 5 avec brio."
        : "Impressionnant le samedi sur le tour chrono : il trouve les pôles et le top 5 avec brio."
    };
  }

  // 3. Le Frôleur d'élite (le plus de quasi-tirs / meilleur écart moyen)
  if (context?.isBestNear || stats.nearMissCount >= 45 || (stats.avgDistance > 0 && stats.avgDistance <= 2.05)) {
    return {
      title: female ? "La Frôleuse d'Élite" : "Le Frôleur d'Élite",
      tag: `${stats.nearMissCount} fois à ±1 place`,
      icon: "🤏",
      badgeClass: "bg-amber-50 text-amber-600 border-amber-200",
      description: "Précision chirurgicale et flair affûté : constamment à un cheveu du bonus parfait !"
    };
  }

  // 4. Sniper (si taux d'exacts particulièrement élevé)
  if (stats.exactCount >= 45 || (stats.avgDistance > 0 && stats.avgDistance <= 1.7)) {
    return {
      title: female ? "Snipeuse du Paddock" : "Sniper du Paddock",
      tag: "Précision chirurgicale",
      icon: "🎯",
      badgeClass: "bg-emerald-50 text-emerald-600 border-emerald-200",
      description: female
        ? "Elle place ses pilotes au millimètre près avec une régularité impressionnante."
        : "Il place ses pilotes au millimètre près avec une régularité impressionnante."
    };
  }

  // 5. Profil régulier par défaut
  return {
    title: female ? "Pilote Régulière" : "Pilote Régulier",
    tag: "Dans le peloton",
    icon: "🚗",
    badgeClass: "bg-slate-50 text-slate-600 border-slate-200",
    description: "Une constance honorable avec de belles fulgurances le week-end."
  };
};
