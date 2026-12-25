import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Race } from "@shared/f1-data";
import type { Draft } from "./data";

/** Modification pas encore enregistrée ; `base` est la version en ligne au moment où elle a commencé. */
export interface Edit {
  draft: Draft;
  base: Draft;
}

export type Edits = Record<number, Edit>;

/**
 * Brouillons par Grand Prix, gardés sur le téléphone : le geste « retour » d'Android ou
 * une app fermée en arrière-plan ne fait pas perdre une saisie. Ceux des courses parties
 * sont oubliés, ils ne peuvent plus être enregistrés. `id` à `null` : rien n'est gardé.
 */
export function useEdits(id: string | null, races: Race[]) {
  const key = id && `f1_edits_${id}`;
  const [edits, setEdits] = useState<Edits>({});
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    if (!key) return;
    AsyncStorage.getItem(key)
      .then((stored) => {
        const now = new Date();
        const open = new Set(races.filter((r) => r.startDate > now).map((r) => r.round));
        const previous = Object.entries<Edit>(stored ? JSON.parse(stored) : {}).filter(([round]) => open.has(Number(round)));
        setEdits((current) => ({ ...Object.fromEntries(previous), ...current }));
      })
      .catch((e) => console.warn("Brouillons illisibles :", e))
      .finally(() => setRestored(true));
    // Lecture unique à l'ouverture : l'écran est recréé à chaque changement de joueur ou de saison
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (key && restored) void AsyncStorage.setItem(key, JSON.stringify(edits));
  }, [key, edits, restored]);

  return [edits, setEdits] as const;
}
