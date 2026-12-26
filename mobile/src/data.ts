import type { Race } from "@shared/f1-data";
import type { PredictionsByRound, ResultsByRound } from "@shared/scoring";
import type { Prediction, PredictionHistory } from "@shared/storage";
import { supabase } from "./supabase";

/**
 * Lectures propres à l'app. Celles du site (fetchCalendar, getAllPredictions…)
 * renvoient du vide en cas d'erreur réseau : sur un téléphone, un prono déjà posé
 * paraîtrait vierge et risquerait d'être écrasé. Ici, toute erreur est levée.
 */

export const TOP = 10;
export const emptyTop = (): string[] => Array(TOP).fill("");

/** Partie d'un pronostic que le joueur saisit. */
export interface Draft {
  quali: string[];
  race: string[];
  bet: string;
}

/** Tout ce que l'app affiche d'une saison. */
export interface SeasonContent {
  races: Race[];
  predictions: PredictionsByRound;
  results: ResultsByRound;
}

export const emptyDraft = (): Draft => ({ quali: emptyTop(), race: emptyTop(), bet: "" });

export const countFilled = (positions: string[]): number => positions.filter(Boolean).length;

export const isComplete = (d: Draft): boolean =>
  countFilled(d.quali) === TOP && countFilled(d.race) === TOP;

export const sameDraft = (a: Draft, b: Draft): boolean =>
  a.bet === b.bet && a.quali.join("|") === b.quali.join("|") && a.race.join("|") === b.race.join("|");

export const toDraft = (p: Prediction): Draft => ({ quali: p.qualiPositions, race: p.racePositions, bet: p.specialBet });

/** Détail technique à afficher sous un message d'erreur ; vide pour une simple coupure réseau. */
export function errorDetail(error: unknown): string {
  const message = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? error);
  return /fetch failed|network request failed|abort/i.test(message) ? "" : message;
}

const top = (positions: string[] | null): string[] => emptyTop().map((_, i) => positions?.[i] ?? "");

async function loadRaces(season: number): Promise<Race[]> {
  const { data, error } = await supabase.from("races").select("*").eq("season", season).order("round");
  if (error) throw new Error(error.message);
  return data.map((row) => ({
    season: row.season,
    round: row.round,
    name: row.name,
    date_string: row.date_string,
    race_start: row.race_start,
    quali_start: row.quali_start,
    startDate: new Date(row.race_start),
    qualiDate: new Date(row.quali_start),
  }));
}

/** Pronostics de tous les joueurs, sans l'historique des modifications (volumineux, lu à la demande par loadHistory). */
async function loadPredictions(season: number): Promise<PredictionsByRound> {
  const { data, error } = await supabase
    .from("predictions")
    .select("round, player_name, quali_positions, race_positions, special_bet, bet_won, updated_at, edit_count, reactions")
    .eq("season", season);
  if (error) throw new Error(error.message);

  const byRound: PredictionsByRound = {};
  for (const row of data) {
    (byRound[row.round] ??= {})[row.player_name] = {
      round: row.round,
      playerName: row.player_name,
      qualiPositions: top(row.quali_positions),
      racePositions: top(row.race_positions),
      specialBet: row.special_bet ?? "",
      betWon: row.bet_won ?? undefined,
      updatedAt: row.updated_at,
      editCount: row.edit_count,
      history: [],
      reactions: row.reactions ?? {},
    };
  }
  return byRound;
}

async function loadResults(season: number): Promise<ResultsByRound> {
  const { data, error } = await supabase
    .from("race_results")
    .select("round, quali_positions, race_positions")
    .eq("season", season);
  if (error) throw new Error(error.message);
  return Object.fromEntries(
    data.map((row) => [
      row.round,
      { round: row.round, qualiPositions: row.quali_positions ?? [], racePositions: row.race_positions ?? [] },
    ])
  );
}

export async function loadSeason(season: number): Promise<SeasonContent> {
  const [races, predictions, results] = await Promise.all([loadRaces(season), loadPredictions(season), loadResults(season)]);
  return { races, predictions, results };
}

/** Version en ligne d'un prono, relue juste avant de l'écraser. */
export async function loadDraft(season: number, round: number, player: string): Promise<Draft> {
  const { data, error } = await supabase
    .from("predictions")
    .select("quali_positions, race_positions, special_bet")
    .eq("season", season)
    .eq("round", round)
    .eq("player_name", player)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return emptyDraft();
  return { quali: top(data.quali_positions), race: top(data.race_positions), bet: data.special_bet ?? "" };
}

/** Modifications successives d'un prono, lues seulement quand le joueur les demande. */
export async function loadHistory(season: number, round: number, player: string): Promise<PredictionHistory[]> {
  const { data, error } = await supabase
    .from("predictions")
    .select("history")
    .eq("season", season)
    .eq("round", round)
    .eq("player_name", player)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.history ?? [];
}

/**
 * Ajoute ou retire la réaction d'un joueur et renvoie les réactions à jour. La version du
 * site ignore une lecture ratée, ce qui effacerait les réactions des autres.
 */
export async function toggleReaction(
  season: number,
  round: number,
  target: string,
  emoji: string,
  player: string
): Promise<Record<string, string[]>> {
  const row = () => ({ season, round, player_name: target });
  const { data, error } = await supabase.from("predictions").select("reactions").match(row()).single();
  if (error) throw new Error(error.message);

  const reactions: Record<string, string[]> = { ...(data.reactions ?? {}) };
  const voters = reactions[emoji] ?? [];
  const next = voters.includes(player) ? voters.filter((v) => v !== player) : [...voters, player];
  if (next.length > 0) reactions[emoji] = next;
  else delete reactions[emoji];

  const { error: writeError } = await supabase.from("predictions").update({ reactions }).match(row());
  if (writeError) throw new Error(writeError.message);
  return reactions;
}
