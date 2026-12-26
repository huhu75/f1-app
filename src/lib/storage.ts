import { supabase } from "./supabase";
import { sharedRanks, type FinalStanding, type PredictionsByRound, type ResultsByRound } from "./scoring";

/**
 * Accès à Supabase : lecture et écriture des pronostics, résultats et saisons.
 * Toutes les données sont rangées par saison (année). Les calculs de points
 * sont dans scoring.ts.
 */

export interface PredictionHistory {
  timestamp: string;
  editCount: number;
  qualiPositions: string[];
  racePositions: string[];
  specialBet: string;
  changes: string;
}

export interface Prediction {
  round: number;
  playerName: string;
  qualiPositions: string[];
  racePositions: string[];
  specialBet: string;
  /** undefined tant que le pari n'a pas été validé. */
  betWon?: boolean;
  updatedAt: string;
  editCount: number;
  history: PredictionHistory[];
  reactions?: Record<string, string[]>;
}

export interface RaceResult {
  round: number;
  qualiPositions: string[];
  racePositions: string[];
}

export interface Season {
  year: number;
  status: "active" | "finished";
  /** Champions de la saison clôturée : plusieurs en cas d'égalité de points, vide sinon. */
  champions: string[];
  finalStandings: FinalStanding[] | null;
  finishedAt: string | null;
}

/** Une lecture en échec est toujours levée : la prendre pour une absence de données ferait écraser l'existant. */
const readFailure = (error: { message: string }) =>
  new Error(error.message || "Impossible de joindre la base de données");

export const storageService = {
  // ─── Saisons ────────────────────────────────────────────────────────────────

  /**
   * Toutes les saisons, la plus récente en premier.
   * Une table absente donne une liste vide (migration à lancer) ; toute autre
   * erreur (réseau coupé, requête bloquée par une extension…) est levée.
   */
  async getSeasons(): Promise<Season[]> {
    const { data, error } = await supabase
      .from("seasons")
      .select("*")
      .order("year", { ascending: false });

    if (error) {
      // 42P01 : table inconnue de Postgres ; PGRST205 : table absente du cache de l'API
      if (error.code === "42P01" || error.code === "PGRST205") return [];
      console.error("Error fetching seasons:", error);
      throw readFailure(error);
    }

    return (data ?? []).map((row) => {
      // Rangs recalculés depuis les points : les ex aequo partagent le rang (et le titre),
      // y compris pour les saisons clôturées avant cette règle.
      const raw: FinalStanding[] | null = row.final_standings;
      const ranks = raw ? sharedRanks(raw) : [];
      const finalStandings = raw?.map((p, i) => ({ ...p, rank: ranks[i] })) ?? null;
      const champions =
        row.status !== "finished"
          ? []
          : finalStandings
            ? finalStandings.filter((p) => p.rank === 1).map((p) => p.name)
            : row.champion
              ? [row.champion]
              : [];
      return {
        year: row.year,
        status: row.status,
        champions,
        finalStandings,
        finishedAt: row.finished_at,
      };
    });
  },

  /**
   * Clôture la saison : le classement final est figé. Les champions s'en déduisent
   * (tous les 1ers ex aequo) ; la colonne `champion` ne garde que le premier, pour mémoire.
   */
  async closeSeason(year: number, finalStandings: FinalStanding[]): Promise<void> {
    const { error } = await supabase
      .from("seasons")
      .update({
        status: "finished",
        champion: finalStandings[0]?.name ?? null,
        final_standings: finalStandings,
        finished_at: new Date().toISOString(),
      })
      .eq("year", year);

    if (error) throw error;
  },

  /** Annule une clôture faite par erreur. */
  async reopenSeason(year: number): Promise<void> {
    const { error } = await supabase
      .from("seasons")
      .update({ status: "active", champion: null, final_standings: null, finished_at: null })
      .eq("year", year);

    if (error) throw error;
  },

  // ─── Pronostics ─────────────────────────────────────────────────────────────

  /** Enregistre un pronostic ; la date de mise à jour et l'historique sont calculés ici. */
  async savePrediction(season: number, prediction: Omit<Prediction, "editCount" | "history" | "updatedAt">): Promise<void> {
    // 1. Récupère l'existant pour calculer l'historique
    const { data: existing, error: readError } = await supabase
      .from("predictions")
      .select("*")
      .eq("season", season)
      .eq("round", prediction.round)
      .eq("player_name", prediction.playerName)
      .maybeSingle();
    if (readError) throw readFailure(readError);

    let changes = "Initiale";
    let editCount = 1;
    let history: PredictionHistory[] = [];

    if (existing) {
      const diffs: string[] = [];
      const qDiff = prediction.qualiPositions.filter((p, i) => p !== existing.quali_positions[i]).length;
      const rDiff = prediction.racePositions.filter((p, i) => p !== existing.race_positions[i]).length;
      if (qDiff > 0) diffs.push(`${qDiff} quali`);
      if (rDiff > 0) diffs.push(`${rDiff} course`);
      if (prediction.specialBet !== existing.special_bet) diffs.push(`pari`);

      changes = diffs.length > 0 ? diffs.join(", ") : "Pas de changement";
      editCount = (existing.edit_count || 0) + 1;
      history = existing.history || [];
    }

    history.push({
      timestamp: new Date().toISOString(),
      editCount,
      qualiPositions: [...prediction.qualiPositions],
      racePositions: [...prediction.racePositions],
      specialBet: prediction.specialBet,
      changes,
    });

    // 2. Upsert
    const { error } = await supabase
      .from("predictions")
      .upsert({
        season,
        round: prediction.round,
        player_name: prediction.playerName,
        quali_positions: prediction.qualiPositions,
        race_positions: prediction.racePositions,
        special_bet: prediction.specialBet,
        bet_won: existing?.bet_won, // Conserve la validation du pari si elle existe
        updated_at: new Date().toISOString(),
        edit_count: editCount,
        history,
        reactions: existing?.reactions || {},
      }, { onConflict: "season,round,player_name" });

    if (error) throw error;
  },

  async getAllPredictions(season: number): Promise<PredictionsByRound> {
    const { data, error } = await supabase
      .from("predictions")
      .select("*")
      .eq("season", season);

    if (error) {
      console.error("Error fetching predictions:", error);
      throw readFailure(error);
    }

    const result: PredictionsByRound = {};
    data.forEach((row) => {
      if (!result[row.round]) result[row.round] = {};
      result[row.round][row.player_name] = {
        round: row.round,
        playerName: row.player_name,
        qualiPositions: row.quali_positions,
        racePositions: row.race_positions,
        specialBet: row.special_bet,
        betWon: row.bet_won ?? undefined,
        updatedAt: row.updated_at,
        editCount: row.edit_count,
        history: row.history,
        reactions: row.reactions || {},
      };
    });
    return result;
  },

  async updateBetStatus(season: number, round: number, playerName: string, won: boolean): Promise<void> {
    const { error } = await supabase
      .from("predictions")
      .update({ bet_won: won })
      .eq("season", season)
      .eq("round", round)
      .eq("player_name", playerName);

    if (error) throw error;
  },

  async toggleBetReaction(
    season: number,
    round: number,
    targetPlayer: string,
    emoji: string,
    reactorName: string
  ): Promise<Record<string, string[]>> {
    const { data: existing, error: readError } = await supabase
      .from("predictions")
      .select("reactions")
      .eq("season", season)
      .eq("round", round)
      .eq("player_name", targetPlayer)
      .maybeSingle();
    if (readError) throw readFailure(readError);

    const currentReactions: Record<string, string[]> = { ...(existing?.reactions || {}) };
    const reactors: string[] = currentReactions[emoji] ? [...currentReactions[emoji]] : [];
    const idx = reactors.indexOf(reactorName);

    if (idx !== -1) {
      reactors.splice(idx, 1);
    } else {
      reactors.push(reactorName);
    }

    if (reactors.length > 0) {
      currentReactions[emoji] = reactors;
    } else {
      delete currentReactions[emoji];
    }

    const { error } = await supabase
      .from("predictions")
      .update({ reactions: currentReactions })
      .eq("season", season)
      .eq("round", round)
      .eq("player_name", targetPlayer);
    if (error) console.warn("Could not persist reaction to Supabase:", error);

    return currentReactions;
  },

  // ─── Résultats officiels ────────────────────────────────────────────────────

  async saveRaceResult(season: number, result: RaceResult): Promise<void> {
    const { error } = await supabase
      .from("race_results")
      .upsert({
        season,
        round: result.round,
        quali_positions: result.qualiPositions,
        race_positions: result.racePositions,
        updated_at: new Date().toISOString(),
      }, { onConflict: "season,round" });

    if (error) throw error;
  },

  async getRaceResults(season: number): Promise<ResultsByRound> {
    const { data, error } = await supabase
      .from("race_results")
      .select("*")
      .eq("season", season);

    if (error) {
      console.error("Error fetching results:", error);
      throw readFailure(error);
    }

    const result: ResultsByRound = {};
    data.forEach((row) => {
      result[row.round] = {
        round: row.round,
        qualiPositions: row.quali_positions,
        racePositions: row.race_positions,
      };
    });
    return result;
  },
};
