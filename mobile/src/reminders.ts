import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import type { Race } from "@shared/f1-data";

/**
 * Rappels avant la clôture des qualifs. Ils sont programmés sur le téléphone à partir
 * du calendrier, sans serveur : ils partent même si l'app est fermée ou hors ligne.
 * Un horaire modifié dans le calendrier est pris en compte à la prochaine ouverture.
 */

const CHANNEL = "rappels";
const PREFIX = "quali-";
const HOUR_MS = 60 * 60 * 1000;
/** iOS ne garde que 64 notifications programmées par app. */
const MAX_SCHEDULED = 60;

const OFFSETS = [
  { hours: 24, when: "demain" },
  { hours: 2, when: "dans 2 heures" },
];

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const formatTime = (date: Date) => date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

/** Demande l'autorisation si besoin. `false` : refusée, à changer dans les réglages du téléphone. */
export async function requestReminderPermission(): Promise<boolean> {
  if (Platform.OS === "android") {
    // Android n'affiche la demande que si un canal existe déjà
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Rappels avant les qualifs",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  return (await Notifications.requestPermissionsAsync()).granted;
}

export const hasReminderPermission = async (): Promise<boolean> =>
  (await Notifications.getPermissionsAsync()).granted;

/** Rappels à programmer : GP à venir dont le prono n'est pas complet. */
export function planReminders(races: Race[], completeRounds: ReadonlySet<number>, now: Date) {
  return races
    .filter((race) => !completeRounds.has(race.round))
    .flatMap((race) =>
      OFFSETS.map(({ hours, when }) => ({
        id: `${PREFIX}${race.season}-${race.round}-${hours}h`,
        date: new Date(race.qualiDate.getTime() - hours * HOUR_MS),
        title: `${race.name} : qualifs ${when}`,
        body: `As-tu posé ton prono ? Le top 10 des qualifs se ferme à ${formatTime(race.qualiDate)}.`,
      }))
    )
    .filter((reminder) => reminder.date > now)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, MAX_SCHEDULED);
}

async function applyReminders(planned: ReturnType<typeof planReminders>): Promise<void> {
  const keep = new Set(planned.map((r) => r.id));
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (identifier.startsWith(PREFIX) && !keep.has(identifier)) {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    }
  }
  if (planned.length === 0 || !(await hasReminderPermission())) return;
  // Même identifiant : la nouvelle programmation remplace l'ancienne
  for (const { id, date, title, body } of planned) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  }
}

let queue: Promise<void> = Promise.resolve();

/** Aligne les rappels du téléphone sur la liste voulue ; les appels passent l'un après l'autre. */
export function syncReminders(planned: ReturnType<typeof planReminders>): Promise<void> {
  queue = queue.then(() => applyReminders(planned)).catch((e) => console.warn("Rappels non programmés :", e));
  return queue;
}
