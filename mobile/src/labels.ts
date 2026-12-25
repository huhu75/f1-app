import { isFemale } from "@shared/players";

/** « 1er », « 1ère », « 2e »… */
export const rankLabel = (name: string, rank: number): string =>
  rank === 1 ? (isFemale(name) ? "1ère" : "1er") : `${rank}e`;

/** « 1 pt », « 8 pts ». */
export const points = (n: number): string => `${n} pt${n > 1 ? "s" : ""}`;

export const percent = (part: number, total: number): string => `${total ? Math.round((part / total) * 100) : 0} %`;

/** Nom de famille, pour les tableaux étroits. */
export const lastName = (driver: string): string => driver.split(" ").pop() ?? driver;
