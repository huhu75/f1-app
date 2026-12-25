import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Team } from "@shared/f1-data";
import { colors } from "../theme";
import { Button, Sheet } from "./ui";

/** Choix du pilote d'une place, par écurie. Les pilotes déjà classés affichent leur position. */
export default function DriverPicker({
  title,
  teams,
  positions,
  index,
  onChoose,
  onClose,
}: {
  title: string;
  teams: Team[];
  positions: string[];
  /** Place à remplir ; `null` : panneau fermé. */
  index: number | null;
  onChoose: (driver: string) => void;
  onClose: () => void;
}) {
  const current = index === null ? "" : positions[index];
  return (
    <Sheet visible={index !== null} title={index === null ? title : `${title} : place ${index + 1}`} onClose={onClose}>
      {teams.map((team) => (
        <View key={team.name} style={styles.team}>
          <Text style={styles.teamName}>{team.name}</Text>
          <View style={styles.drivers}>
            {team.drivers.map((driver) => {
              const placed = positions.indexOf(driver);
              const selected = driver === current;
              const taken = placed !== -1 && !selected;
              return (
                <Pressable
                  key={driver}
                  disabled={taken}
                  onPress={() => onChoose(driver)}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: taken, selected }}
                  accessibilityLabel={taken ? `${driver}, déjà en position ${placed + 1}` : driver}
                  style={({ pressed }) => [
                    styles.driver,
                    selected && styles.selected,
                    taken && styles.taken,
                    pressed && { backgroundColor: colors.blueSoft },
                  ]}
                >
                  <Text style={[styles.driverName, taken && { color: colors.muted }]} numberOfLines={1}>
                    {driver}
                  </Text>
                  {placed !== -1 ? <Text style={styles.placed}>P{placed + 1}</Text> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      {current ? <Button label="Vider cette place" variant="quiet" onPress={() => onChoose("")} style={styles.clear} /> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  team: { marginBottom: 12, gap: 5 },
  teamName: { fontSize: 13, fontWeight: "700", color: colors.muted },
  drivers: { flexDirection: "row", gap: 8 },
  driver: {
    flex: 1,
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  selected: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  taken: { backgroundColor: colors.surface },
  driverName: { flex: 1, fontSize: 14, fontWeight: "700", color: colors.ink },
  placed: { fontSize: 12, fontWeight: "800", color: colors.blue },
  clear: { marginTop: 4 },
});
