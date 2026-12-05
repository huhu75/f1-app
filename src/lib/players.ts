/**
 * Configuration des joueurs : seul endroit à modifier pour ajouter
 * ou renommer un joueur, changer sa couleur ou ses accords au féminin.
 */

export interface Player {
  name: string;
  color: string;
  female: boolean;
  /** Première saison jouée. Absent : le joueur participe depuis le début. */
  since?: number;
}

export const PLAYER_CONFIG: readonly Player[] = [
  { name: "Hugo", color: "#334155", female: false },     // Slate
  { name: "François", color: "#10b981", female: false }, // Emerald
  { name: "Carole", color: "#fb7185", female: true },    // Sunset Rose
];

export const PLAYERS: string[] = PLAYER_CONFIG.map((p) => p.name);

export const DEFAULT_PLAYER = PLAYERS[0];

/** Clé localStorage du joueur mémorisé sur cet appareil (réactions, Wrapped). */
export const ACTIVE_PLAYER_STORAGE_KEY = "f1_active_player";

/** Joueurs inscrits à une saison donnée. */
export const getSeasonPlayers = (season: number): string[] =>
  PLAYER_CONFIG.filter((p) => (p.since ?? 0) <= season).map((p) => p.name);

const FALLBACK_COLOR = "#2b62e3";

const findPlayer = (name: string) => PLAYER_CONFIG.find((p) => p.name === name);

export const getPlayerColor = (name: string): string => findPlayer(name)?.color ?? FALLBACK_COLOR;

export const isFemale = (name: string): boolean => findPlayer(name)?.female ?? false;

/** Identifiant d'URL d'un joueur : « François » → « francois ». */
export const playerSlug = (name: string): string =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
