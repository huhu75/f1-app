import { StyleSheet, View } from "react-native";
import { isFemale } from "@shared/players";
import type { PlayerTitles } from "@shared/titles";
import { Trophy } from "../icons";
import { fade, gradient, radius, shadow, tw } from "../theme";
import Text from "./Text";

/**
 * Badge doré des champions, comme sur le site :
 * - `md` : « Champion 2026 », « 2 titres », suivi de « Tenant du titre » le cas échéant
 * - `sm` : version compacte pour les listes (« 2026 », « ×2 »)
 */
export default function ChampionBadge({ name, titles, size = "md" }: { name: string; titles?: PlayerTitles; size?: "sm" | "md" }) {
  if (!titles || titles.years.length === 0) return null;

  const { years, defending } = titles;
  const female = isFemale(name);
  const champion = female ? "Championne" : "Champion";
  const holder = `${female ? "Tenante" : "Tenant"} du titre`;
  const label = `${champion} ${years.join(", ")}${defending ? `, ${holder}` : ""}`;

  if (size === "sm") {
    return (
      <View style={[styles.badge, styles.sm]} accessible accessibilityLabel={label}>
        <Trophy size={10} color={tw.amber[950]} />
        <Text size={8} weight={900} leading={10} color={tw.amber[950]}>
          {years.length > 1 ? `×${years.length}` : years[0]}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.badge, styles.md]} accessible accessibilityLabel={label}>
      <Trophy size={12} color={tw.amber[950]} />
      <Text size={9} weight={900} upper tracking="wider" color={tw.amber[950]}>
        {years.length > 1 ? `${years.length} titres` : `${champion} ${years[0]}`}
      </Text>
      {defending ? (
        <View style={styles.holder}>
          <Text size={9} weight={700} color={tw.amber[950]}>
            {holder}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: "row", alignItems: "center", borderRadius: radius.full, backgroundImage: gradient.goldBadge },
  sm: { gap: 2, paddingHorizontal: 6, paddingVertical: 2, boxShadow: shadow.xs },
  md: { gap: 6, paddingHorizontal: 10, paddingVertical: 4, boxShadow: shadow.smOf(tw.amber[200]) },
  holder: { paddingLeft: 6, borderLeftWidth: 1, borderLeftColor: fade(tw.amber[950], 0.2) },
});
