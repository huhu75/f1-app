import { Pressable, StyleSheet, Text, View } from "react-native";
import { getPlayerColor, getSeasonPlayers } from "@shared/players";
import { Play } from "../icons";
import { openWrapped } from "../site";
import { colors } from "../theme";
import { PlayerDot } from "./ui";

/** Wrapped de chaque joueur, ouverts sur le site. */
export default function WrappedLinks({ year }: { year: number }) {
  return (
    <View style={styles.root}>
      <View style={styles.title}>
        <Play size={14} color={colors.white} fill={colors.white} />
        <Text style={styles.titleText}>Wrapped {year}</Text>
      </View>
      <View style={styles.players}>
        {getSeasonPlayers(year).map((name) => (
          <Pressable
            key={name}
            onPress={() => openWrapped(year, name)}
            accessibilityRole="link"
            accessibilityLabel={`Wrapped ${year} de ${name}, s'ouvre dans le navigateur`}
            style={({ pressed }) => [styles.player, pressed && styles.pressed]}
          >
            <PlayerDot color={getPlayerColor(name)} />
            <Text style={styles.name}>{name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { padding: 14, gap: 10, borderRadius: 16, backgroundColor: colors.ink },
  title: { flexDirection: "row", alignItems: "center", gap: 8 },
  titleText: { fontSize: 15, fontWeight: "800", color: colors.white },
  players: { flexDirection: "row", gap: 8 },
  player: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 12,
    backgroundColor: colors.white,
  },
  pressed: { backgroundColor: colors.line },
  name: { fontSize: 14, fontWeight: "700", color: colors.ink },
});
