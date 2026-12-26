import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { getPlayerColor } from "@shared/players";
import type { Season } from "@shared/storage";
import { championLabel, getPlayerTitles, joinNames } from "@shared/titles";
import Text from "../components/Text";
import { Label, PageHeader, PlayerDot } from "../components/ui";
import WrappedLinks from "../components/WrappedLinks";
import { ChevronRight, Trophy } from "../icons";
import { rankLabel } from "../labels";
import { fade, radius, shadow, tw, white } from "../theme";

/** Palmarès : titres de chacun et champions, saison après saison. */
export default function Champions({ seasons, onOpenSeason }: { seasons: Season[]; onOpenSeason: (year: number) => void }) {
  const titles = Object.entries(getPlayerTitles(seasons, Infinity)).sort((a, b) => b[1].years.length - a[1].years.length);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <PageHeader title="Palmarès" kicker="Les champions, saison après saison" bar={tw.amber[400]} kickerColor={fade(tw.amber[600], 0.7)} />

      {titles.length > 0 ? (
        <View style={styles.titles}>
          {titles.map(([name, { years }]) => (
            <View key={name} style={styles.player} accessible accessibilityLabel={`${name}, titres : ${years.join(", ")}`}>
              <PlayerDot color={getPlayerColor(name)} size={10} />
              <Text size={14} weight={900} upper color={tw.slate[900]}>
                {name}
              </Text>
              <View style={styles.count}>
                <Trophy size={12} color={tw.amber[700]} />
                <Text size={10} weight={900} color={tw.amber[700]}>
                  {years.length > 1 ? `×${years.length}` : years[0]}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.seasons}>
        {seasons.map((season) => {
          const finished = season.status === "finished" && season.champions.length > 0;
          const podium = season.finalStandings?.slice(0, 3) ?? [];
          return (
            <View key={season.year} style={styles.season}>
              <View style={styles.clip}>
                <Pressable
                  onPress={() => onOpenSeason(season.year)}
                  accessibilityRole="button"
                  accessibilityHint="Ouvre les résultats de la saison"
                  style={({ pressed }) => [styles.card, pressed && { backgroundColor: tw.slate[50] }]}
                >
                  <View style={styles.header}>
                    <Text size={30} weight={900} tracking="tighter" tabular color={tw.slate[200]}>
                      {season.year}
                    </Text>
                    {finished ? (
                      <View style={styles.flex}>
                        <Label color={tw.amber[600]}>{championLabel(season.champions)}</Label>
                        <View style={styles.champions}>
                          <Trophy size={16} color={tw.amber[500]} fill={tw.amber[400]} />
                          {/* Le site coupe les noms trop longs sur téléphone : ici ils rétrécissent */}
                          <Text size={20} weight={900} upper tracking="tight" color={tw.slate[900]} style={styles.flex} numberOfLines={1} adjustsFontSizeToFit>
                            {joinNames(season.champions)}
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <View style={styles.flex}>
                        <View style={styles.open}>
                          <View style={styles.live} />
                          <Label size={10} color={tw.slate[600]}>
                            Saison en cours
                          </Label>
                        </View>
                      </View>
                    )}
                    <ChevronRight size={16} color={tw.slate[300]} />
                  </View>
                  {podium.length > 0 ? (
                    <View style={styles.podium}>
                      {podium.map((p) => (
                        <View key={p.name} style={[styles.place, p.rank === 1 && styles.first]}>
                          <Label size={8}>{rankLabel(p.name, p.rank)}</Label>
                          <Text size={11} weight={900} upper color={tw.slate[900]} numberOfLines={1}>
                            {p.name}
                          </Text>
                          <Text size={10} weight={700} tabular color={tw.slate[500]}>
                            {p.points} pts
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </Pressable>
                {finished ? <WrappedLinks year={season.year} compact /> : null}
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: 40, paddingHorizontal: 16, paddingBottom: 48 },
  titles: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  player: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius["2xl"], borderWidth: 1, borderColor: tw.slate[100], backgroundColor: white, boxShadow: shadow.sm },
  count: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full, borderWidth: 1, borderColor: tw.amber[200], backgroundColor: tw.amber[50] },
  seasons: { gap: 16 },
  season: { borderRadius: radius["3xl"], boxShadow: shadow.sm },
  clip: { borderRadius: radius["3xl"], borderWidth: 1, borderColor: tw.slate[100], backgroundColor: white, overflow: "hidden" },
  card: { gap: 16, padding: 20 },
  header: { flexDirection: "row", alignItems: "center", gap: 16 },
  champions: { flexDirection: "row", alignItems: "center", gap: 8 },
  open: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.lg, borderWidth: 1, borderColor: tw.slate[100], backgroundColor: tw.slate[50] },
  live: { width: 8, height: 8, borderRadius: 4, backgroundColor: tw.emerald[500] },
  podium: { flexDirection: "row", gap: 8 },
  place: { flex: 1, alignItems: "center", paddingHorizontal: 8, paddingVertical: 8, borderRadius: radius.xl, borderWidth: 1, borderColor: tw.slate[100], backgroundColor: fade(tw.slate[50], 0.7) },
  first: { borderColor: tw.amber[100], backgroundColor: fade(tw.amber[50], 0.7) },
});
