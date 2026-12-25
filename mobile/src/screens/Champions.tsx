import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { getPlayerColor } from "@shared/players";
import type { Season } from "@shared/storage";
import { championLabel, getPlayerTitles, joinNames } from "@shared/titles";
import { PlayerDot } from "../components/ui";
import WrappedLinks from "../components/WrappedLinks";
import { ChevronRight, Trophy } from "../icons";
import { points, rankLabel } from "../labels";
import { colors, text } from "../theme";

/** Palmarès : titres de chacun et champions, saison après saison. */
export default function Champions({ seasons, onOpenSeason }: { seasons: Season[]; onOpenSeason: (year: number) => void }) {
  const titles = Object.entries(getPlayerTitles(seasons, Infinity)).sort((a, b) => b[1].years.length - a[1].years.length);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={text.title} accessibilityRole="header">
        Palmarès
      </Text>

      {titles.length > 0 ? (
        <View style={styles.titles}>
          {titles.map(([name, { years }]) => (
            <View key={name} style={styles.player}>
              <View style={styles.name}>
                <PlayerDot color={getPlayerColor(name)} />
                <Text style={text.strong}>{name}</Text>
              </View>
              <Text style={text.small}>
                {years.length} titre{years.length > 1 ? "s" : ""} · {years.join(", ")}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {seasons.map((season) => {
        const finished = season.status === "finished" && season.champions.length > 0;
        return (
          <View key={season.year} style={styles.season}>
            <Pressable
              onPress={() => onOpenSeason(season.year)}
              accessibilityRole="button"
              accessibilityHint="Ouvre les résultats de la saison"
              style={({ pressed }) => [styles.card, pressed && { backgroundColor: colors.surface }]}
            >
              <View style={styles.header}>
                <Text style={styles.year}>{season.year}</Text>
                <View style={styles.flex}>
                  <Text style={text.small}>{finished ? championLabel(season.champions) : "Saison en cours"}</Text>
                  {finished ? (
                    <View style={styles.name}>
                      <Trophy size={17} color={colors.amber} />
                      <Text style={[text.heading, styles.flex]}>{joinNames(season.champions)}</Text>
                    </View>
                  ) : null}
                </View>
                <ChevronRight size={20} color={colors.muted} />
              </View>
              {season.finalStandings?.map((p) => (
                <View key={p.name} style={styles.row}>
                  <Text style={styles.rank}>{rankLabel(p.name, p.rank)}</Text>
                  <Text style={[text.strong, styles.flex]}>{p.name}</Text>
                  <Text style={styles.points}>{points(p.points)}</Text>
                </View>
              ))}
            </Pressable>
            {finished ? <WrappedLinks year={season.year} /> : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: 16, paddingHorizontal: 16, paddingBottom: 24 },
  titles: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  player: { flexGrow: 1, gap: 2, padding: 12, borderRadius: 14, backgroundColor: colors.surface },
  name: { flexDirection: "row", alignItems: "center", gap: 8 },
  season: { gap: 8 },
  card: { padding: 14, gap: 4, borderRadius: 16, borderWidth: 1, borderColor: colors.line },
  header: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 6 },
  year: { fontSize: 26, fontWeight: "900", letterSpacing: -0.8, color: colors.ink },
  row: { flexDirection: "row", alignItems: "center", minHeight: 36, borderTopWidth: 1, borderTopColor: colors.line },
  rank: { width: 44, fontSize: 13, fontWeight: "700", color: colors.muted },
  points: { fontSize: 15, fontWeight: "700", color: colors.ink, fontVariant: ["tabular-nums"] },
});
