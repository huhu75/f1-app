import { Pressable, StyleSheet, View } from "react-native";
import type { Race } from "@shared/f1-data";
import { emptyDraft, isComplete, sameDraft, type Draft } from "../data";
import { radius, tw } from "../theme";
import type { Edit, Edits } from "../useEdits";
import Text from "./Text";
import { Sheet } from "./ui";

function status(race: Race, saved: Draft | undefined, edit: Edit | undefined, now: Date) {
  if (now > race.startDate) return saved ? { label: "Terminé", tone: tw.slate } : { label: "Manqué", tone: tw.rose };
  if (edit && !sameDraft(edit.draft, saved ?? emptyDraft())) return { label: "Non enregistré", tone: tw.amber };
  if (!saved) return { label: "À faire", tone: tw.slate };
  return isComplete(saved) ? { label: "Complet", tone: tw.emerald } : { label: "Incomplet", tone: tw.amber };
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
    <Sheet visible={visible} title="Calendrier" subtitle="Sélectionner un Grand Prix" onClose={onClose}>
      {races.map((race) => {
        const { label, tone } = status(race, predictions[race.round], edits[race.round], now);
        const selected = race.round === round;
        return (
          <Pressable
            key={race.round}
            onPress={() => onChoose(race.round)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={({ pressed }) => [styles.row, (selected || pressed) && styles.selected]}
          >
            <Text size={10} weight={900} tabular color={tw.slate[400]} style={styles.round}>
              R{race.round}
            </Text>
            <View style={styles.flex}>
              <Text size={12} weight={900} upper tracking="wider" color={tw.slate[900]}>
                {race.name}
              </Text>
              <Text size={10} weight={700} color={tw.slate[400]}>
                {race.date_string}
              </Text>
            </View>
            <View style={[styles.status, { backgroundColor: tone[50], borderColor: tone[100] }]}>
              <Text size={8} weight={900} upper color={tone === tw.slate ? tw.slate[500] : tone[600]}>
                {label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, borderRadius: radius.xl, borderWidth: 1, borderColor: "transparent" },
  selected: { borderColor: tw.slate[200], backgroundColor: tw.slate[50] },
  round: { width: 26 },
  status: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full, borderWidth: 1 },
});
