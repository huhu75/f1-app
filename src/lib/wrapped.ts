/**
 * Statistiques du Wrapped de fin de saison.
 * Fonctions pures, calculées à partir des pronostics, résultats et calendrier d'une saison :
 * chaque slide est choisie par des règles (rien d'écrit à la main pour une saison donnée).
 * Une slide dont les données manquent vaut null et n'est pas affichée.
 */

import type { Race } from "./f1-data";
import type { Prediction } from "./storage";
import {
  computeSeasonStats,
  type PlayerFlairProfile,
  type PlayerSeasonStats,
  type PredictionsByRound,
  type ResultsByRound,
} from "./scoring";

export type Session = "qualifs" | "course";
export type CrownCategory = "quali" | "race" | "bets";

const GRID = { qualifs: "qualiPositions", course: "racePositions" } as const;
const SESSIONS: Session[] = ["qualifs", "course"];

export interface PickRef {
  gp: string;
  round: number;
  session: Session;
  driver: string;
  /** Position pronostiquée, de 1 à 10. */
  position: number;
}

export interface PlayerWrapped {
  name: string;
  intro: { gpCount: number; driversPlaced: number };
  dreamWeekend: {
    gp: string;
    points: number;
    groupAverage: number;
    soloBestCount: number;
    scores: { gp: string; points: number }[];
  } | null;
  /** Placement exact que personne d'autre n'a trouvé, le plus inattendu. */
  genius: (PickRef & { others: { name: string; label: string }[] }) | null;
  soloFinds: {
    exactCount: number;
    winnersFound: number;
    polesFound: number;
    solo: { gp: string; kind: "victoire" | "pole"; driver: string }[];
  };
  nearMiss: { count: number; share: number };
  /** Pilote placé sur le podium du prono qui finit très loin (null = hors du top 10). */
  fail: (PickRef & { actual: number | null }) | null;
  /** Vainqueur le plus souvent pronostiqué, et ses victoires quand le joueur y croyait. */
  favourite: { driver: string; picks: number; wins: number } | null;
  /** Pilote le plus mal jugé : bias > 0 = surestimé (finit plus loin que prévu). */
  blindSpot: { driver: string; bias: number; picks: number } | null;
  crown: {
    titles: CrownCategory[];
    closest: { category: CrownCategory; gap: number; holder: string } | null;
    points: Record<CrownCategory, number>;
    best: Record<CrownCategory, { value: number; holders: string[] }>;
  };
  bets: { won: number; total: number; quote: { gp: string; text: string; won: boolean } | null };
  edits: {
    total: number;
    mostEdited: { gp: string; count: number } | null;
    lastMinute: { gp: string; minutes: number } | null;
    earliest: { gp: string; days: number } | null;
    netEffect: number;
    afterQuali: number;
  };
  duels: { opponent: string; wins: number; draws: number; losses: number }[];
  titleRace: {
    ranks: number[];
    gps: string[];
    leadCount: number;
    longestLead: { length: number; from: string; to: string; lostAt: string | null } | null;
    /** Si le joueur finit 1er : GP à partir duquel il ne l'a plus quitté. */
    tookLeadAt: string | null;
  };
  final: { rank: number; points: number; playerCount: number; profile: PlayerFlairProfile };
}

export interface GroupWrapped {
  /** Tous les joueurs ont mis le même pilote en P1… et il s'est raté. */
  crash: { gp: string; session: Session; driver: string; actual: number | null; alsoAt: string[] } | null;
  /** Pilote très présent dans les top 10 officiels mais peu pronostiqué. */
  surprise: { driver: string; top10Count: number; picks: { name: string; count: number }[] } | null;
}

export interface SeasonWrapped {
  players: Record<string, PlayerWrapped>;
  group: GroupWrapped;
}

// ─── Outils ───────────────────────────────────────────────────────────────────

const exactCount = (grid: string[], actual: string[]) =>
  grid.filter((d, i) => d && d === actual[i]).length;

const sessionResult = (results: ResultsByRound, round: number, session: Session): string[] | null => {
  const grid = results[round]?.[GRID[session]];
  return grid && grid.some(Boolean) ? grid : null;
};

const isComplete = (grid: string[]) => grid.filter(Boolean).length === grid.length && grid.length > 0;

// ─── Calcul ───────────────────────────────────────────────────────────────────

export function computeSeasonWrapped(
  predictions: PredictionsByRound,
  results: ResultsByRound,
  calendar: Race[],
  players: string[]
): SeasonWrapped {
  const rounds = calendar.map((r) => r.round);
  const raceOf = (round: number) => calendar.find((r) => r.round === round)!;
  const gpName = (round: number) => raceOf(round)?.name ?? `Round ${round}`;
  const stats = computeSeasonStats(predictions, results, rounds, players);
  const statsOf = (name: string) => stats.players.find((p) => p.name === name)!;
  const scoredRounds = rounds.filter((r) => results[r]);
  const scoredIdx = scoredRounds.map((r) => rounds.indexOf(r));
  const pred = (round: number, name: string): Prediction | undefined => predictions[round]?.[name];
  /** Prono enregistré avant le départ de la course (exclut les saisies faites après coup). */
  const madeBeforeRace = (p: Prediction) => {
    const last = p.history?.at(-1)?.timestamp;
    return !last || new Date(last) < raceOf(p.round).startDate;
  };

  // ── Slides communes ──
  const crashes: { round: number; session: Session; driver: string; actual: number | null }[] = [];
  for (const round of scoredRounds) {
    for (const session of SESSIONS) {
      const actual = sessionResult(results, round, session);
      if (!actual) continue;
      const p1s = players.map((n) => pred(round, n)?.[GRID[session]]?.[0]);
      if (p1s.some((d) => !d) || new Set(p1s).size !== 1) continue;
      const idx = actual.indexOf(p1s[0]!);
      if (idx === -1 || idx >= 5) crashes.push({ round, session, driver: p1s[0]!, actual: idx === -1 ? null : idx + 1 });
    }
  }
  crashes.sort(
    (a, b) =>
      (a.actual === null ? 0 : 1) - (b.actual === null ? 0 : 1) ||
      (a.session === "course" ? 0 : 1) - (b.session === "course" ? 0 : 1) ||
      a.round - b.round
  );
  const crash = crashes[0]
    ? {
        gp: gpName(crashes[0].round),
        session: crashes[0].session,
        driver: crashes[0].driver,
        actual: crashes[0].actual,
        alsoAt: [...new Set(crashes.slice(1).map((c) => gpName(c.round)))].filter((g) => g !== gpName(crashes[0].round)),
      }
    : null;

  const sessionsWithResult = scoredRounds.flatMap((r) => SESSIONS.filter((s) => sessionResult(results, r, s)).map((s) => [r, s] as const));
  const top10Count: Record<string, number> = {};
  const pickCount: Record<string, Record<string, number>> = {};
  for (const [round, session] of sessionsWithResult) {
    sessionResult(results, round, session)!.forEach((d) => d && (top10Count[d] = (top10Count[d] || 0) + 1));
    for (const n of players) {
      (pred(round, n)?.[GRID[session]] ?? []).forEach((d) => {
        if (!d) return;
        (pickCount[d] ??= {})[n] = (pickCount[d][n] || 0) + 1;
      });
    }
  }
  const minAppearances = Math.max(4, Math.ceil(sessionsWithResult.length * 0.2));
  const surpriseCandidates = Object.entries(top10Count)
    .filter(([, c]) => c >= minAppearances)
    .map(([driver, c]) => {
      const picks = players.map((n) => ({ name: n, count: pickCount[driver]?.[n] ?? 0 }));
      const ratio = picks.reduce((s, p) => s + p.count, 0) / players.length / c;
      return { driver, top10Count: c, picks, ratio };
    })
    .sort((a, b) => a.ratio - b.ratio);
  const surprise = surpriseCandidates[0] && surpriseCandidates[0].ratio < 0.75 ? surpriseCandidates[0] : null;

  // ── Couronnes (mêmes titres que le tableau de bord) ──
  const crownValue = (p: PlayerSeasonStats): Record<CrownCategory, number> => ({
    quali: p.qualiPoints,
    race: p.racePoints,
    bets: p.betPoints,
  });
  const best = (["quali", "race", "bets"] as CrownCategory[]).reduce((acc, cat) => {
    const value = Math.max(...stats.players.map((p) => crownValue(p)[cat]), 0);
    acc[cat] = { value, holders: value > 0 ? stats.players.filter((p) => crownValue(p)[cat] === value).map((p) => p.name) : [] };
    return acc;
  }, {} as Record<CrownCategory, { value: number; holders: string[] }>);

  // ── Joueurs ──
  const out: Record<string, PlayerWrapped> = {};
  for (const name of players) {
    const st = statsOf(name);
    const others = players.filter((n) => n !== name);

    // Week-end de rêve
    const scored = scoredIdx.map((i) => ({ round: rounds[i], points: st.roundScores[i], i }));
    const groupAvg = (i: number) => stats.players.reduce((s, p) => s + p.roundScores[i], 0) / players.length;
    const top = [...scored].sort((a, b) => b.points - a.points || b.points - groupAvg(b.i) - (a.points - groupAvg(a.i)))[0];
    const dreamWeekend = top && top.points > 0
      ? {
          gp: gpName(top.round),
          points: top.points,
          groupAverage: Math.round(groupAvg(top.i) * 10) / 10,
          soloBestCount: scored.filter((s) => stats.players.every((p) => p.name === name || p.roundScores[s.i] < s.points)).length,
          scores: scored.map((s) => ({ gp: gpName(s.round), points: s.points })),
        }
      : null;

    // Coup de génie, trouvailles, fails, chouchou, angle mort
    const geniusCandidates: (NonNullable<PlayerWrapped["genius"]> & { surprise: number })[] = [];
    const failCandidates: (NonNullable<PlayerWrapped["fail"]> & { unique: boolean; drop: number })[] = [];
    const solo: PlayerWrapped["soloFinds"]["solo"] = [];
    let winnersFound = 0;
    let polesFound = 0;
    const winnerPicks: Record<string, { picks: number; wins: number }> = {};
    const bias: Record<string, number[]> = {};

    for (const round of scoredRounds) {
      const mine = pred(round, name);
      if (!mine) continue;
      for (const session of SESSIONS) {
        const actual = sessionResult(results, round, session);
        if (!actual) continue;
        const grid = mine[GRID[session]];
        const otherGrids = others.map((n) => pred(round, n)?.[GRID[session]]);

        grid.forEach((driver, i) => {
          if (!driver) return;
          const a = actual.indexOf(driver);
          const ref = { gp: gpName(round), round, session, driver, position: i + 1 };
          if (a !== -1) (bias[driver] ??= []).push(a - i);

          if (a === i && madeBeforeRace(mine) && otherGrids.every((g) => g?.[i] !== driver)) {
            const otherPos = otherGrids.map((g) => (g ? (g.indexOf(driver) === -1 ? 11 : g.indexOf(driver) + 1) : 11));
            geniusCandidates.push({
              ...ref,
              others: others.map((n, k) => ({
                name: n,
                label: !otherGrids[k] ? "pas de prono" : otherPos[k] === 11 ? "hors top 10" : `P${otherPos[k]}`,
              })),
              surprise: otherPos.reduce((s, x) => s + Math.abs(x - (i + 1)), 0) / Math.max(1, otherPos.length),
            });
          }

          const drop = a === -1 ? 99 : a - i;
          const everyone = otherGrids.length > 0 && otherGrids.every((g) => g?.[i] === driver);
          if (!everyone && (a === -1 ? i <= 2 : drop >= 6)) {
            failCandidates.push({ ...ref, actual: a === -1 ? null : a + 1, unique: otherGrids.every((g) => g?.[i] !== driver), drop });
          }
        });

        if (grid[0] && grid[0] === actual[0]) {
          if (session === "course") winnersFound++;
          else polesFound++;
          if (otherGrids.every((g) => g?.[0] !== actual[0])) {
            solo.push({ gp: gpName(round), kind: session === "course" ? "victoire" : "pole", driver: actual[0] });
          }
        }
        if (session === "course" && grid[0]) {
          const w = (winnerPicks[grid[0]] ??= { picks: 0, wins: 0 });
          w.picks++;
          if (actual[0] === grid[0]) w.wins++;
        }
      }
    }

    const fav = Object.entries(winnerPicks).sort((a, b) => b[1].picks - a[1].picks || b[1].wins - a[1].wins)[0];
    const blind = Object.entries(bias)
      .filter(([, v]) => v.length >= 8)
      .map(([driver, v]) => ({ driver, bias: Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10, picks: v.length }))
      .sort((a, b) => Math.abs(b.bias) - Math.abs(a.bias))[0];
    const overrated = blind && blind.bias >= 0.5 ? blind.driver : null;

    geniusCandidates.sort((a, b) => b.surprise - a.surprise || a.position - b.position);
    // À égalité, le fail sur le pilote surestimé passe devant (« l'amour rend aveugle »)
    failCandidates.sort(
      (a, b) =>
        Number(b.unique) - Number(a.unique) ||
        (a.actual === null ? 0 : 1) - (b.actual === null ? 0 : 1) ||
        a.position - b.position ||
        Number(b.driver === overrated) - Number(a.driver === overrated) ||
        b.drop - a.drop
    );

    // Couronne
    const points = crownValue(st);
    const titles = (["quali", "race", "bets"] as CrownCategory[]).filter((c) => best[c].holders.includes(name));
    const closest = titles.length
      ? null
      : (["quali", "race", "bets"] as CrownCategory[])
          .filter((c) => best[c].holders.length)
          .map((c) => ({ category: c, gap: best[c].value - points[c], holder: best[c].holders[0] }))
          .sort((a, b) => a.gap - b.gap)[0] ?? null;

    // Paris
    const myPreds = rounds.map((r) => pred(r, name)).filter((p): p is Prediction => !!p);
    const wonBets = myPreds.filter((p) => p.betWon && p.specialBet?.trim());
    const quoteSource = wonBets.length
      ? [...wonBets].sort((a, b) => b.specialBet.length - a.specialBet.length)[0]
      : [...myPreds].filter((p) => p.specialBet?.trim()).sort((a, b) => b.specialBet.length - a.specialBet.length)[0];

    // Modifications (seulement les pronos faits avant la course : exclut les saisies après coup)
    const timed = myPreds.filter((p) => p.history?.length && madeBeforeRace(p));
    let lastMinute: PlayerWrapped["edits"]["lastMinute"] = null;
    let earliest: PlayerWrapped["edits"]["earliest"] = null;
    let netEffect = 0;
    let afterQuali = 0;
    for (const p of timed) {
      const race = raceOf(p.round);
      const minutes = (race.startDate.getTime() - new Date(p.history.at(-1)!.timestamp).getTime()) / 60000;
      if (!lastMinute || minutes < lastMinute.minutes) lastMinute = { gp: race.name, minutes: Math.round(minutes) };
      const days = (race.qualiDate.getTime() - new Date(p.history[0].timestamp).getTime()) / 86400000;
      if (!earliest || days > earliest.days) earliest = { gp: race.name, days: Math.round(days * 10) / 10 };
      afterQuali += p.history.filter((h) => new Date(h.timestamp) > race.qualiDate).length;
      const res = results[p.round];
      const firstFull = p.history.find((h) => isComplete(h.qualiPositions) && isComplete(h.racePositions));
      if (res && firstFull) {
        const score = (h: { qualiPositions: string[]; racePositions: string[] }) =>
          exactCount(h.qualiPositions, res.qualiPositions ?? []) + exactCount(h.racePositions, res.racePositions ?? []);
        netEffect += score(p.history.at(-1)!) - score(firstFull);
      }
    }
    const mostEdited = [...timed].sort((a, b) => (b.editCount || 0) - (a.editCount || 0))[0];

    // Duels
    const duels = others.map((opponent) => {
      const op = statsOf(opponent);
      let wins = 0, draws = 0, losses = 0;
      for (const i of scoredIdx) {
        if (!pred(rounds[i], name) || !pred(rounds[i], opponent)) continue;
        const a = st.roundScores[i], b = op.roundScores[i];
        if (a > b) wins++; else if (a < b) losses++; else draws++;
      }
      return { opponent, wins, draws, losses };
    });

    // Course au titre
    const ranks = scoredIdx.map((i) => 1 + stats.players.filter((p) => p.cumulative[i] > st.cumulative[i]).length);
    const gps = scoredRounds.map(gpName);
    let longestLead: PlayerWrapped["titleRace"]["longestLead"] = null;
    for (let i = 0; i < ranks.length; ) {
      if (ranks[i] !== 1) { i++; continue; }
      let j = i;
      while (j + 1 < ranks.length && ranks[j + 1] === 1) j++;
      const length = j - i + 1;
      if (!longestLead || length > longestLead.length) {
        longestLead = { length, from: gps[i], to: gps[j], lostAt: j + 1 < gps.length ? gps[j + 1] : null };
      }
      i = j + 1;
    }
    let tookLeadAt: string | null = null;
    if (ranks.at(-1) === 1) {
      let k = ranks.length - 1;
      while (k > 0 && ranks[k - 1] === 1) k--;
      tookLeadAt = gps[k];
    }

    out[name] = {
      name,
      intro: { gpCount: scored.filter((s) => pred(s.round, name)).length, driversPlaced: st.totalPredicted },
      dreamWeekend,
      genius: geniusCandidates[0]
        ? (() => {
            const { gp, round, session, driver, position, others: o } = geniusCandidates[0];
            return { gp, round, session, driver, position, others: o };
          })()
        : null,
      soloFinds: { exactCount: st.exactCount, winnersFound, polesFound, solo },
      nearMiss: { count: st.nearMissCount, share: st.totalPredicted ? Math.round((st.nearMissCount / st.totalPredicted) * 100) : 0 },
      fail: failCandidates[0]
        ? (() => {
            const { gp, round, session, driver, position, actual } = failCandidates[0];
            return { gp, round, session, driver, position, actual };
          })()
        : null,
      favourite: fav ? { driver: fav[0], ...fav[1] } : null,
      blindSpot: blind && Math.abs(blind.bias) >= 0.5 ? blind : null,
      crown: { titles, closest, points, best },
      bets: {
        won: st.betsWon,
        total: st.betsTotal,
        quote: quoteSource ? { gp: gpName(quoteSource.round), text: quoteSource.specialBet.trim(), won: !!quoteSource.betWon } : null,
      },
      edits: {
        total: timed.reduce((s, p) => s + (p.editCount || 0), 0),
        mostEdited: mostEdited ? { gp: gpName(mostEdited.round), count: mostEdited.editCount } : null,
        lastMinute,
        earliest,
        netEffect,
        afterQuali,
      },
      duels,
      titleRace: { ranks, gps, leadCount: ranks.filter((r) => r === 1).length, longestLead, tookLeadAt },
      final: { rank: st.rank, points: st.points, playerCount: players.length, profile: st.profile },
    };
  }

  return { players: out, group: { crash, surprise: surprise ? { driver: surprise.driver, top10Count: surprise.top10Count, picks: surprise.picks } : null } };
}
