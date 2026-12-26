import { Pressable, StyleSheet, View } from "react-native";
import { getPlayerColor, getSeasonPlayers } from "@shared/players";
import { Play } from "../icons";
import { openWrapped } from "../site";
import { fade, radius, tw, white } from "../theme";
import Text from "./Text";
import { Checkers, PlayerDot } from "./ui";

/** Wrapped de chaque joueur, ouverts sur le site. `compact` : bandeau au pied d'une carte du Palmarès. */
export default function WrappedLinks({ year, compact = false }: { year: number; compact?: boolean }) {
  const links = getSeasonPlayers(year).map((name) => (
    <Pressable
      key={name}
      onPress={() => openWrapped(year, name)}
      hitSlop={compact ? 6 : 0}
      accessibilityRole="link"
      accessibilityLabel={`Wrapped ${year} de ${name}, s'ouvre dans le navigateur`}
      style={({ pressed }) => [styles.link, compact && styles.linkCompact, pressed && styles.pressed]}
    >
      <PlayerDot color={getPlayerColor(name)} />
      <Text size={compact ? 10 : 11} weight={900} upper tracking="widest" color={white}>
        {name}
      </Text>
    </Pressable>
  ));

  if (compact) {
    return (
      <View style={styles.strip}>
        <View style={styles.label}>
          <Play size={12} color={fade(white, 0.5)} fill={fade(white, 0.5)} />
          <Text size={9} weight={900} upper tracking={0.2} color={fade(white, 0.5)}>
            Wrapped
          </Text>
        </View>
        {links}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Checkers />
      <View>
        <Text size={10} weight={900} upper tracking={0.3} color={fade(white, 0.5)} style={styles.kicker}>
          Wrapped {year}
        </Text>
        <Text size={18} weight={900} upper tracking="tight" color={white}>
          Ta saison en stories
        </Text>
        <Text size={12} color={fade(white, 0.6)} style={styles.text}>
          Coups de génie, gros fails et course au titre : à voir sur téléphone.
        </Text>
      </View>
      <View style={styles.links}>{links}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 24, gap: 16, borderRadius: radius["3xl"], backgroundColor: tw.slate[900], overflow: "hidden" },
  kicker: { marginBottom: 4 },
  text: { marginTop: 4 },
  links: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  link: { height: 40, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, borderRadius: radius.xl, backgroundColor: fade(white, 0.1) },
  linkCompact: { height: 32, gap: 6, paddingHorizontal: 12, borderRadius: radius.lg },
  pressed: { backgroundColor: fade(white, 0.2) },
  strip: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: tw.slate[900] },
  label: { flexDirection: "row", alignItems: "center", gap: 6, marginRight: 4 },
});
