"use client";

import { useState, useEffect, useCallback } from "react";
import { storageService, Season } from "@/lib/storage";

/**
 * Liste des saisons et saison courante : la saison active la plus récente,
 * ou à défaut la dernière saison terminée (entre deux saisons).
 */
export function useSeasons() {
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    const list = await storageService.getSeasons();
    setSeasons(list);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const currentSeason = seasons.find((s) => s.status === "active") ?? seasons[0] ?? null;

  return { seasons, currentSeason, isLoading, refresh };
}
