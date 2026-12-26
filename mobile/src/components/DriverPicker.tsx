import { Pressable, StyleSheet, View } from "react-native";
import type { Team } from "@shared/f1-data";
import { brand, radius, tw, white } from "../theme";
import Text from "./Text";
import { Button, Label, Sheet } from "./ui";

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
    <Sheet visible={index !== null} title={title} subtitle={index === null ? undefined : `Place ${index + 1}`} onClose={onClose}>
      <View style={styles.teams}>
        {teams.map((team) => (
          <View key={team.name} style={styles.team}>
            <Label>{team.name}</Label>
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
                    style={({ pressed }) => [styles.driver, (selected || pressed) && styles.selected, taken && styles.taken]}
                  >
                    <Text size={12} weight={700} color={tw.slate[700]} style={styles.flex} numberOfLines={1}>
                      {driver}
                    </Text>
                    {placed !== -1 ? (
                      <Text size={10} weight={900} color={brand}>
                        P{placed + 1}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
        {current ? <Button label="Vider cette place" variant="outline" onPress={() => onChoose("")} /> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  teams: { gap: 12 },
  team: { gap: 6 },
  drivers: { flexDirection: "row", gap: 8 },
  driver: { flex: 1, height: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, borderRadius: radius.xl, borderWidth: 1, borderColor: tw.slate[200], backgroundColor: white },
  selected: { borderColor: brand, backgroundColor: tw.blue[50] },
  taken: { opacity: 0.5, backgroundColor: tw.slate[50] },
});
