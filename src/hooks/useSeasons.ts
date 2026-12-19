"use client";

import { useState, useEffect, useCallback } from "react";
import { storageService, Season } from "@/lib/storage";

/**
 * Liste des saisons et saison courante : la saison active la plus récente,
 * ou à défaut la dernière saison terminée (entre deux saisons).
 * `error` est renseigné quand la base n'a pas pu être lue (réseau, extension…),
 * à distinguer d'une liste vide (migration non appliquée).
 */
export function useSeasons() {
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const list = await storageService.getSeasons();
      setSeasons(list);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setIsLoading(false);
    }
  }, []);

  /** Relance le chargement en réaffichant le loader. */
  const retry = useCallback(() => {
    setIsLoading(true);
    refresh();
  }, [refresh]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const currentSeason = seasons.find((s) => s.status === "active") ?? seasons[0] ?? null;

  return { seasons, currentSeason, isLoading, error, refresh, retry };
}
