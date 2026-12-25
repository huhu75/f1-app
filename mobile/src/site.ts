import { Linking } from "react-native";
import { playerSlug } from "@shared/players";

const SITE_URL = "https://f1-app-xi-teal.vercel.app";

/** Le Wrapped n'existe que sur le site : l'app l'ouvre dans le navigateur. */
export const openWrapped = (year: number, player: string): void =>
  void Linking.openURL(`${SITE_URL}/wrapped/${year}/${playerSlug(player)}`);
