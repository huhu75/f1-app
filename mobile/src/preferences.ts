import AsyncStorage from "@react-native-async-storage/async-storage";
import { ACTIVE_PLAYER_STORAGE_KEY } from "@shared/players";

/** Réglages gardés sur le téléphone : joueur et rappels. */

const REMINDERS_KEY = "f1_reminders";

/** `null` : la question n'a pas encore été posée. */
export type ReminderChoice = "on" | "off" | null;

export interface Preferences {
  player: string | null;
  reminders: ReminderChoice;
}

export async function loadPreferences(): Promise<Preferences> {
  const [player, reminders] = await Promise.all([
    AsyncStorage.getItem(ACTIVE_PLAYER_STORAGE_KEY),
    AsyncStorage.getItem(REMINDERS_KEY),
  ]);
  return { player, reminders: reminders === "on" || reminders === "off" ? reminders : null };
}

export const savePlayer = (name: string) => AsyncStorage.setItem(ACTIVE_PLAYER_STORAGE_KEY, name);
export const saveReminders = (choice: "on" | "off") => AsyncStorage.setItem(REMINDERS_KEY, choice);
