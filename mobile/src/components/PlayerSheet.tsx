import { StyleSheet, Text, View } from "react-native";
import type { AccuracyStats, PlayerSeasonStats } from "@shared/scoring";
import type { PlayerTitles } from "@shared/titles";
import { percent, points, rankLabel } from "../labels";
import { openWrapped } from "../site";
import { accuracyColors, colors, text } from "../theme";
import ChampionBadge from "./ChampionBadge";
import { Button, Sheet } from "./ui";

/** Analyse d'un joueur sur une saison. */
export default function PlayerSheet({
  year,
  finished,
  stats,
  titles,
  onClose,
}: {
  year: number;
  finished: boolean;
  /** `null` : panneau fermé. */
  stats: PlayerSeasonStats | null;
  titles?: PlayerTitles;
  onClose: () => void;
}) {
  return (
    <Sheet visible={stats !== null} title={stats?.name ?? ""} onClose={onClose}>
      {stats ? <Analysis year={year} finished={finished} stats={stats} titles={titles} /> : null}
    </Sheet>
  );
}

function Analysis({ year, finished, stats, titles }: { year: number; finished: boolean; stats: PlayerSeasonStats; titles?: PlayerTitles }) {
  const { profile, bestDriver, worstDriver } = stats;
  const accuracy = [
    { label: "Rang exact", count: stats.exactCount },
    { label: "À une place près", count: stats.nearMissCount },
    { label: "Dans le top 10, plus loin", count: stats.top10OnlyCount },
    { label: "Hors du top 10", count: stats.missCount },
  ];

  return (
    <View style={styles.root}>
      <View style={styles.intro}>
        <ChampionBadge name={stats.name} titles={titles} />
        <Text style={text.strong}>
          {profile.icon} {profile.title}
        </Text>
        <Text style={text.body}>{profile.description}</Text>
      </View>

      <View style={styles.tiles}>
        <Tile value={`${stats.points}`} label="Points" detail={`${rankLabel(stats.name, stats.rank)} ${finished ? "au final" : "au classement"}`} />
        <Tile value={stats.avgPointsPerGP.toFixed(1).replace(".", ",")} label="Par GP" detail="points en moyenne" />
        <Tile value={`±${decimal(stats.avgDistance)}`} label="Écart" detail="places en moyenne" />
      </View>

      <Section title={`Précision sur ${stats.totalPredicted} pilotes placés`}>
        <View style={styles.accuracyBar}>
          {accuracy.map(({ label, count }, i) =>
            count > 0 ? <View key={label} style={{ flex: count, backgroundColor: accuracyColors[i] }} /> : null
          )}
        </View>
        {accuracy.map(({ label, count }, i) => (
          <View key={label} style={styles.row}>
            <View style={[styles.swatch, { backgroundColor: accuracyColors[i] }]} />
            <Text style={[styles.rowLabel, styles.flex]}>{label}</Text>
            <Text style={styles.count}>{count}</Text>
            <Text style={styles.share}>{percent(count, stats.totalPredicted)}</Text>
          </View>
        ))}
      </Section>

      <Section title="Qualifs et course">
        <View style={styles.row}>
          <Text style={[text.small, styles.flex]} />
          <Text style={styles.head}>Qualifs</Text>
          <Text style={styles.head}>Course</Text>
        </View>
        <Versus label="Points" quali={`${stats.qualiPoints}`} race={`${stats.racePoints}`} />
        <Versus label="Écart moyen" quali={gap(stats.qualiStats)} race={gap(stats.raceStats)} />
        <Versus label="Rangs exacts" quali={exact(stats.qualiStats)} race={exact(stats.raceStats)} />
        <Versus label="À une place près" quali={`${stats.qualiStats.nearMissCount}`} race={`${stats.raceStats.nearMissCount}`} />
      </Section>

      <Section title="Paris spéciaux">
        <Text style={text.body}>
          {stats.betsTotal > 0
            ? `${stats.betsWon} gagné${stats.betsWon > 1 ? "s" : ""} sur ${stats.betsTotal}, soit ${points(stats.betPoints)}`
            : "Aucun pari jugé pour l'instant"}
        </Text>
      </Section>

      {bestDriver ? (
        <Section title="Pilotes">
          <DriverRow
            label="Fétiche"
            driver={bestDriver.driver}
            detail={`${bestDriver.exact} rang${bestDriver.exact > 1 ? "s" : ""} exact${bestDriver.exact > 1 ? "s" : ""}, écart ±${decimal(bestDriver.avgDist)}`}
          />
          {worstDriver ? <DriverRow label="Bête noire" driver={worstDriver.driver} detail={`écart ±${decimal(worstDriver.avgDist)}`} /> : null}
        </Section>
      ) : null}

      {finished ? <Button label={`Voir le Wrapped ${year}`} onPress={() => openWrapped(year, stats.name)} /> : null}
    </View>
  );
}

const decimal = (n: number) => `${n}`.replace(".", ",");
const gap = (s: AccuracyStats) => `±${decimal(s.avgDistance)}`;
const exact = (s: AccuracyStats) => `${s.exactCount} (${percent(s.exactCount, s.totalPredicted)})`;

const Tile = ({ value, label, detail }: { value: string; label: string; detail: string }) => (
  <View style={styles.tile}>
    <Text style={text.small}>{label}</Text>
    <Text style={styles.tileValue}>{value}</Text>
    <Text style={styles.tileDetail}>{detail}</Text>
  </View>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View style={styles.section}>
    <Text style={text.heading} accessibilityRole="header">
      {title}
    </Text>
    {children}
  </View>
);

const Versus = ({ label, quali, race }: { label: string; quali: string; race: string }) => (
  <View style={[styles.row, styles.divider]}>
    <Text style={[styles.rowLabel, styles.flex]}>{label}</Text>
    <Text style={styles.cell}>{quali}</Text>
    <Text style={styles.cell}>{race}</Text>
  </View>
);

const DriverRow = ({ label, driver, detail }: { label: string; driver: string; detail: string }) => (
  <View style={styles.driver}>
    <Text style={text.small}>{label}</Text>
    <Text style={text.strong}>{driver}</Text>
    <Text style={text.small}>{detail}</Text>
  </View>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { gap: 24, paddingBottom: 8 },
  intro: { gap: 6 },
  tiles: { flexDirection: "row", gap: 8 },
  tile: { flex: 1, padding: 12, borderRadius: 14, backgroundColor: colors.surface },
  tileValue: { fontSize: 24, fontWeight: "900", letterSpacing: -0.6, color: colors.ink },
  tileDetail: { fontSize: 12, color: colors.muted },
  section: { gap: 8 },
  accuracyBar: { height: 12, flexDirection: "row", gap: 2, borderRadius: 6, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 28 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line, minHeight: 38 },
  swatch: { width: 12, height: 12, borderRadius: 4 },
  rowLabel: { fontSize: 14, color: colors.body },
  count: { fontSize: 15, fontWeight: "800", color: colors.ink, fontVariant: ["tabular-nums"] },
  share: { width: 46, textAlign: "right", fontSize: 13, color: colors.muted, fontVariant: ["tabular-nums"] },
  head: { width: 86, textAlign: "right", fontSize: 13, fontWeight: "700", color: colors.muted },
  cell: { width: 86, textAlign: "right", fontSize: 15, fontWeight: "700", color: colors.ink, fontVariant: ["tabular-nums"] },
  driver: { gap: 1 },
});
