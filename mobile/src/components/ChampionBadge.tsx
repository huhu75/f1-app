import { StyleSheet, Text, View } from "react-native";
import { isFemale } from "@shared/players";
import type { PlayerTitles } from "@shared/titles";
import { Trophy } from "../icons";
import { colors } from "../theme";

/** Badge doré des champions : « Championne 2026 », « 2 titres · tenante du titre ». */
export default function ChampionBadge({ name, titles }: { name: string; titles?: PlayerTitles }) {
  if (!titles) return null;
  const e = isFemale(name) ? "e" : "";
  const { years, defending } = titles;
  const label = years.length > 1 ? `${years.length} titres` : `Champion${e && "ne"} ${years[0]}`;
  return (
    <View style={styles.badge}>
      <Trophy size={12} color={colors.goldInk} />
      <Text style={styles.label}>{defending ? `${label} · tenant${e} du titre` : label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: colors.gold,
  },
  label: { fontSize: 12, fontWeight: "800", color: colors.goldInk },
});
