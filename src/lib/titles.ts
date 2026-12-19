import { isFemale } from "./players";
import type { Season } from "./storage";

/**
 * Titres de champion, déduits des saisons clôturées (aucune année en dur).
 * Une saison en cours ne donne jamais de titre : le champion n'existe qu'après la clôture.
 */

export interface PlayerTitles {
  /** Années des titres gagnés, de la plus ancienne à la plus récente. */
  years: number[];
  /** Champion de la dernière saison terminée, pendant la saison en cours qui suit. */
  defending: boolean;
}

/**
 * Titres de chaque joueur tels qu'on les voit depuis la saison `viewedYear` :
 * seules les saisons terminées jusqu'à cette année incluse comptent, pour qu'une
 * saison passée n'affiche pas les titres gagnés plus tard.
 */
export function getPlayerTitles(seasons: Season[], viewedYear: number): Record<string, PlayerTitles> {
  const finished = seasons
    .filter((s) => s.status === "finished" && s.champions.length > 0 && s.year <= viewedYear)
    .sort((a, b) => a.year - b.year);

  const titles: Record<string, PlayerTitles> = {};
  for (const s of finished) {
    for (const name of s.champions) (titles[name] ??= { years: [], defending: false }).years.push(s.year);
  }

  // Tenant du titre : uniquement pendant une saison en cours
  const viewed = seasons.find((s) => s.year === viewedYear);
  const lastBefore = finished.filter((s) => s.year < viewedYear).at(-1);
  if (viewed?.status === "active" && lastBefore) {
    for (const name of lastBefore.champions) titles[name].defending = true;
  }

  return titles;
}

/** « Champion », « Championne », « Champions » ou « Championnes » selon les titrés. */
export function championLabel(names: string[]): string {
  const allFemale = names.length > 0 && names.every(isFemale);
  return (allFemale ? "Championne" : "Champion") + (names.length > 1 ? "s" : "");
}

/** « François », « François et Carole », « A, B et C ». */
export function joinNames(names: string[]): string {
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} et ${names.at(-1)}`;
}
