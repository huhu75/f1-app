import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Race } from "@shared/f1-data";
import { emptyDraft, isComplete, sameDraft, type Draft } from "../data";
import { colors, text } from "../theme";
import type { Edit, Edits } from "../useEdits";
import { Sheet } from "./ui";

function status(race: Race, saved: Draft | undefined, edit: Edit | undefined, now: Date) {
  if (now > race.startDate) return { label: saved ? "Terminé" : "Manqué", color: colors.muted };
  if (edit && !sameDraft(edit.draft, saved ?? emptyDraft())) return { label: "Non enregistré", color: colors.amber };
  if (!saved) return { label: "À faire", color: colors.muted };
  return isComplete(saved) ? { label: "Complet", color: colors.green } : { label: "Incomplet", color: colors.amber };
}

/** Calendrier de la saison, avec l'état du prono pour chaque Grand Prix. */
export default function GrandPrixSheet({
  visible,
  races,
  predictions,
  edits,
  round,
  now,
  onChoose,
  onClose,
}: {
  visible: boolean;
  races: Race[];
  predictions: Record<number, Draft>;
  edits: Edits;
  round: number;
  now: Date;
  onChoose: (round: number) => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title="Grands Prix" onClose={onClose}>
      {races.map((race) => {
        const { label, color } = status(race, predictions[race.round], edits[race.round], now);
        const selected = race.round === round;
        return (
          <Pressable
            key={race.round}
            onPress={() => onChoose(race.round)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={({ pressed }) => [styles.row, (selected || pressed) && styles.selected]}
          >
            <Text style={styles.round}>{race.round}</Text>
            <View style={styles.flex}>
              <Text style={text.strong}>{race.name}</Text>
              <Text style={text.small}>{race.date_string}</Text>
            </View>
            <Text style={[styles.status, { color }]}>{label}</Text>
          </Pressable>
        );
      })}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, borderRadius: 12 },
  selected: { backgroundColor: colors.blueSoft },
  round: { width: 24, fontSize: 15, fontWeight: "800", color: colors.muted, fontVariant: ["tabular-nums"] },
  status: { fontSize: 13, fontWeight: "700" },
});
