import { Pressable, StyleSheet, View } from "react-native";
import type { Race } from "@shared/f1-data";
import { getPlayerColor } from "@shared/players";
import type { PlayerSeasonStats } from "@shared/scoring";
import type { PlayerTitles } from "@shared/titles";
import { ChevronRight, Info } from "../icons";
import { brand, fade, radius, shadow, tw, white } from "../theme";
import ChampionBadge from "./ChampionBadge";
import Text from "./Text";
import { Label, PlayerDot } from "./ui";

/**
 * Matrice des Points du site, tournée d'un quart de tour : les Grands Prix en lignes tiennent
 * dans la largeur du téléphone. Toucher une ligne ouvre l'historique du GP.
 */
export default function PointsMatrix({
  races,
  rounds,
  players,
  titles,
  onOpen,
}: {
  races: Race[];
  rounds: number[];
  players: PlayerSeasonStats[];
  titles: Record<string, PlayerTitles>;
  onOpen: (round: number) => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Info size={14} color={tw.slate[400]} />
        <Text size={10} weight={900} upper tracking={0.2} color={tw.slate[400]} accessibilityRole="header">
          Matrice des Points
        </Text>
      </View>

      <View style={[styles.line, styles.heads]}>
        <View style={styles.flex}>
          <Label>Grand Prix</Label>
        </View>
        {players.map((p) => (
          <View key={p.name} style={styles.head}>
            <View style={styles.name}>
              <PlayerDot color={getPlayerColor(p.name)} />
              <Text size={9} weight={900} upper color={tw.slate[900]} maxFontSizeMultiplier={1} numberOfLines={1}>
                {p.name}
              </Text>
            </View>
            <ChampionBadge name={p.name} titles={titles[p.name]} size="sm" />
          </View>
        ))}
        <View style={styles.chevron} />
      </View>

      {races.map((race) => {
        const scores = players.map((p) => p.roundScores[rounds.indexOf(race.round)]);
        return (
          <Pressable
            key={race.round}
            onPress={() => onOpen(race.round)}
            accessibilityRole="button"
            accessibilityLabel={`${race.name} : ${players.map((p, i) => `${p.name} ${scores[i]}`).join(", ")}`}
            accessibilityHint="Ouvre l'historique du Grand Prix"
            style={({ pressed }) => [styles.line, styles.race, pressed && { backgroundColor: tw.slate[50] }]}
          >
            <Text size={11} weight={900} upper color={tw.slate[900]} style={styles.flex} numberOfLines={1}>
              {race.name}
            </Text>
            {players.map((p, i) => (
              <Text key={p.name} size={10} weight={900} tabular color={tw.slate[400]} style={styles.score}>
                {scores[i] || "—"}
              </Text>
            ))}
            <View style={styles.chevron}>
              <ChevronRight size={14} color={tw.slate[300]} />
            </View>
          </Pressable>
        );
      })}

      <View style={[styles.line, styles.total]}>
        <View style={styles.flex}>
          <Label color={white}>Total</Label>
        </View>
        {players.map((p) => (
          <Text key={p.name} size={12} weight={900} tabular color={white} style={styles.score}>
            {p.points}
          </Text>
        ))}
        <View style={styles.chevron} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: radius["2xl"], borderWidth: 1, borderColor: tw.slate[100], backgroundColor: white, boxShadow: shadow.sm, overflow: "hidden" },
  header: { flexDirection: "row", alignItems: "center", gap: 8, padding: 24, backgroundColor: fade(tw.slate[50], 0.3), borderBottomWidth: 1, borderBottomColor: tw.slate[50] },
  line: { flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 10 },
  heads: { alignItems: "flex-start", paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: tw.slate[50] },
  head: { width: 72, alignItems: "center", gap: 4 },
  name: { flexDirection: "row", alignItems: "center", gap: 4 },
  race: { minHeight: 44, borderBottomWidth: 1, borderBottomColor: tw.slate[50] },
  score: { width: 72, textAlign: "center" },
  chevron: { width: 14 },
  total: { minHeight: 48, backgroundColor: brand },
});
