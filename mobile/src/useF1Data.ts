import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { storageService, type Prediction, type Season } from "@shared/storage";
import { errorDetail, loadSeason, type SeasonContent } from "./data";

export interface F1Data {
  /** Toutes les saisons, la plus récente en premier. */
  seasons: Season[];
  /** Saison courante ; `null` si la base n'en contient aucune. */
  current: Season | null;
  /** Contenu des saisons déjà ouvertes, par année. */
  content: Record<number, SeasonContent>;
}

/** Même règle que le site : la saison active la plus récente, sinon la dernière terminée. */
const findCurrent = (seasons: Season[]) => seasons.find((s) => s.status === "active") ?? seasons[0] ?? null;

/** Données de l'app, relues à chaque retour au premier plan. */
export function useF1Data() {
  const [data, setData] = useState<F1Data | null>(null);
  /** `null` : pas d'erreur. Chaîne vide : simple coupure réseau, sans détail à afficher. */
  const [error, setError] = useState<string | null>(null);
  const lastRequest = useRef(0);
  /** Dernière saison ouverte : relue avec la saison courante. */
  const opened = useRef<number | undefined>(undefined);

  /** Relit les saisons, la saison courante et la dernière saison ouverte (ou celle demandée). */
  const refresh = useCallback(async (year?: number) => {
    const request = ++lastRequest.current;
    opened.current = year ?? opened.current;
    setError(null);
    try {
      const seasons = await storageService.getSeasons();
      const current = findCurrent(seasons);
      const years = [...new Set([current?.year, opened.current])].filter((y) => y !== undefined);
      const loaded = await Promise.all(years.map(async (y) => [y, await loadSeason(y)] as const));
      if (request !== lastRequest.current) return;
      setData((d) => ({ seasons, current, content: { ...d?.content, ...Object.fromEntries(loaded) } }));
    } catch (e) {
      if (request === lastRequest.current) setError(errorDetail(e));
    }
  }, []);

  useEffect(() => {
    void refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  /** Affiche tout de suite une modification déjà enregistrée en ligne, puis relit la base. */
  const applyPrediction = useCallback((year: number, round: number, player: string, patch: Partial<Prediction>) => {
    setData((d) => {
      const season = d?.content[year];
      if (!d || !season) return d;
      const previous = season.predictions[round]?.[player] ?? {
        round,
        playerName: player,
        qualiPositions: [],
        racePositions: [],
        specialBet: "",
        updatedAt: "",
        editCount: 0,
        history: [],
      };
      const predictions = {
        ...season.predictions,
        [round]: { ...season.predictions[round], [player]: { ...previous, ...patch } },
      };
      return { ...d, content: { ...d.content, [year]: { ...season, predictions } } };
    });
    // Remplace aussi une lecture partie avant l'enregistrement, donc périmée
    void refresh();
  }, [refresh]);

  return { data, error, refresh, applyPrediction };
}
