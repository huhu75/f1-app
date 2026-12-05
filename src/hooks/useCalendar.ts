"use client";

import { useState, useEffect, useCallback } from "react";
import { fetchCalendar, Race } from "@/lib/f1-data";

/** Calendrier d'une saison (vide tant que la saison n'est pas connue). */
export function useCalendar(season: number | null) {
  const [calendar, setCalendar] = useState<Race[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(() => {
    if (season === null) return;
    setIsLoading(true);
    fetchCalendar(season).then((races) => {
      setCalendar(races);
      setIsLoading(false);
    });
  }, [season]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { calendar, isLoading, refresh };
}
