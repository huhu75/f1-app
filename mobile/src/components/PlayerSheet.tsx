import type { ComponentType, ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { isFemale } from "@shared/players";
import type { AccuracyStats, PlayerSeasonStats } from "@shared/scoring";
import type { PlayerTitles } from "@shared/titles";
import { Flag, Gauge, Play, Target, Timer } from "../icons";
import { percent, rankLabel } from "../labels";
import { openWrapped } from "../site";
import { brand, fade, radius, shadow, tw, white } from "../theme";
import ChampionBadge from "./ChampionBadge";
import Text from "./Text";
import { Button, Label, ProfileBadge, Sheet } from "./ui";

/** Analyse d'un joueur sur une saison : la fenêtre du site, dans un panneau. */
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
    <Sheet visible={stats !== null} onClose={onClose}>
      {stats ? <Analysis year={year} finished={finished} stats={stats} titles={titles} /> : null}
    </Sheet>
  );
}

function Analysis({ year, finished, stats, titles }: { year: number; finished: boolean; stats: PlayerSeasonStats; titles?: PlayerTitles }) {
  const { name, profile, bestDriver, worstDriver, qualiStats, raceStats } = stats;
  const female = isFemale(name);
  const accuracy = [
    { icon: "🎯", label: "Dans le mille", count: stats.exactCount, hint: "Rang exact (+1 pt)", tone: ACCURACY.exact },
    { icon: "🤏", label: "À ±1 place", count: stats.nearMissCount, hint: "Frôlé ! (Si proche)", tone: ACCURACY.near },
    { icon: "📍", label: "Top 10", count: stats.top10OnlyCount, hint: "Vu, mais décalé", tone: ACCURACY.top10 },
    { icon: "❌", label: "Hors-piste", count: stats.missCount, hint: "Hors du Top 10", tone: ACCURACY.miss },
  ];

  return (
    <View style={styles.root}>
      <View>
        <View style={styles.identity}>
          <Text size={30} weight={900} upper tracking="tighter" color={tw.slate[900]} accessibilityRole="header">
            {name}
          </Text>
          <ChampionBadge name={name} titles={titles} />
          <ProfileBadge profile={profile} />
        </View>
        <Label size={10}>{female ? "Analyse de la pilote" : "Analyse du pilote"} • Pronostics F1</Label>
        <Text size={12} weight={500} color={tw.slate[500]} style={styles.description}>
          « {profile.description} »
        </Text>
        {finished ? (
          <Button variant="dark" Icon={PlayFilled} label={`Voir son Wrapped ${year}`} onPress={() => openWrapped(year, name)} style={styles.wrapped} />
        ) : null}
      </View>

      <View style={styles.tiles}>
        <Tile label="Points Totaux" value={`${stats.points}`} detail={`${rankLabel(name, stats.rank)} ${finished ? "au final" : "au classement"}`} />
        <Tile label="Moyenne / GP" value={stats.avgPointsPerGP.toFixed(1)} detail="pts par week-end" />
        <Tile label="Écart Moyen" value={`±${stats.avgDistance}`} detail="places de la vérité" highlight />
      </View>

      <View style={[styles.panel, styles.panelWhite]}>
        <View style={styles.panelHeader}>
          <View style={styles.flex}>
            <PanelTitle Icon={Target} color={tw.indigo[600]}>
              Précision des tirs ({stats.totalPredicted} pilotes pronostiqués)
            </PanelTitle>
            <Text size={10} weight={500} color={tw.slate[400]}>
              Où atterrissent vos pilotes par rapport au résultat réel ?
            </Text>
          </View>
          <View style={styles.flair}>
            <Text size={12} weight={900} color={tw.indigo[600]}>
              {stats.proximityScore}% flair
            </Text>
          </View>
        </View>
        <View style={styles.accuracyBar}>
          {accuracy.map(({ label, count, tone }) =>
            count > 0 ? <View key={label} style={{ flex: count, backgroundColor: tone.bar }} /> : null
          )}
        </View>
        <View style={styles.grid}>
          {accuracy.map(({ icon, label, count, hint, tone }) => (
            <View key={label} style={[styles.accuracy, { backgroundColor: tone.bg, borderColor: tone.border }]}>
              <Text size={9} weight={900} upper color={tone.label}>
                {icon} {label}
              </Text>
              <Text size={20} weight={900} tabular color={tone.value}>
                {count}{" "}
                <Text size={10} weight={400} leading={28} color={tone.detail}>
                  ({percent(count, stats.totalPredicted)})
                </Text>
              </Text>
              <Text size={8} weight={700} color={tone.detail}>
                {hint}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.panel, styles.panelSoft]}>
        <View>
          <PanelTitle Icon={Gauge} color={tw.blue[600]}>
            Duel des Sessions : Qualifs vs Course
          </PanelTitle>
          <Text size={9} weight={900} upper color={tw.slate[500]}>
            {qualiStats.avgDistance < raceStats.avgDistance
              ? `Plus affûté${female ? "e" : ""} le samedi ⏱️`
              : "Meilleur flair en course 🏁"}
          </Text>
        </View>
        <View style={styles.duel}>
          <Session label="Qualifs" Icon={Timer} color={tw.indigo[600]} points={stats.qualiPoints} stats={qualiStats} />
          <Session label="Course" Icon={Flag} color={tw.blue[600]} points={stats.racePoints} stats={raceStats} />
        </View>
      </View>

      <View style={styles.duel}>
        <Fact icon="🟢" label="Pilote Fétiche" color={tw.emerald[600]}>
          {bestDriver
            ? { value: bestDriver.driver, detail: `${bestDriver.exact} rang${bestDriver.exact > 1 ? "s" : ""} exact${bestDriver.exact > 1 ? "s" : ""} • Écart ±${bestDriver.avgDist} pl.` }
            : { value: "En attente de courses", detail: "" }}
        </Fact>
        <Fact icon="🔴" label={worstDriver ? "Bête Noire" : "Paris Spéciaux"} color={tw.rose[600]}>
          {worstDriver
            ? { value: worstDriver.driver, detail: `Écart moyen ±${worstDriver.avgDist} pl.` }
            : { value: `${stats.betsWon} / ${stats.betsTotal} gagnés`, detail: `${Math.round(stats.betWinRate)}% de réussite` }}
        </Fact>
      </View>
    </View>
  );
}

const PlayFilled = ({ color }: { color?: string }) => <Play size={12} color={color} fill={color} />;

const ACCURACY = {
  exact: { bar: tw.emerald[500], bg: fade(tw.emerald[50], 0.6), border: tw.emerald[100], label: tw.emerald[700], value: tw.emerald[900], detail: tw.emerald[600] },
  near: { bar: tw.amber[400], bg: fade(tw.amber[50], 0.6), border: fade(tw.amber[200], 0.6), label: tw.amber[700], value: tw.amber[900], detail: tw.amber[700] },
  top10: { bar: brand, bg: fade(tw.blue[50], 0.6), border: tw.blue[100], label: tw.blue[700], value: tw.blue[900], detail: tw.blue[600] },
  miss: { bar: tw.slate[300], bg: tw.slate[50], border: fade(tw.slate[200], 0.6), label: tw.slate[500], value: tw.slate[800], detail: tw.slate[500] },
};

const Tile = ({ label, value, detail, highlight = false }: { label: string; value: string; detail: string; highlight?: boolean }) => (
  <View style={[styles.tile, highlight && styles.tileHighlight]}>
    <Text size={8} weight={900} upper color={highlight ? tw.indigo[500] : tw.slate[400]} style={styles.center}>
      {label}
    </Text>
    <Text size={24} weight={900} tabular color={highlight ? tw.indigo[700] : tw.slate[900]}>
      {value}
    </Text>
    <Text size={8} weight={700} color={highlight ? fade(tw.indigo[500], 0.8) : tw.slate[400]} style={styles.center}>
      {detail}
    </Text>
  </View>
);

const PanelTitle = ({ Icon, color, children }: { Icon: ComponentType<{ size?: number; color?: string }>; color: string; children: ReactNode }) => (
  <View style={styles.panelTitle}>
    <Icon size={16} color={color} />
    <Text size={12} weight={900} upper tracking="wider" color={tw.slate[800]} style={styles.flex} accessibilityRole="header">
      {children}
    </Text>
  </View>
);

const Session = ({ label, Icon, color, points, stats }: { label: string; Icon: ComponentType<{ size?: number; color?: string }>; color: string; points: number; stats: AccuracyStats }) => (
  <View style={styles.session}>
    <View style={styles.between}>
      <View style={styles.inline}>
        <Icon size={12} color={color} />
        <Text size={9} weight={900} upper color={color}>
          {label}
        </Text>
      </View>
      <Text size={12} weight={900} color={tw.slate[900]}>
        {points} pts
      </Text>
    </View>
    <View style={[styles.between, styles.sessionGap]}>
      <SessionLabel>Écart moyen :</SessionLabel>
      <Text size={14} weight={900} tabular color={color}>
        ±{stats.avgDistance} pl.
      </Text>
    </View>
    <View style={styles.between}>
      <SessionLabel>Rangs exacts :</SessionLabel>
      <Text size={9} weight={700} color={tw.slate[700]}>
        {stats.exactCount} ({percent(stats.exactCount, stats.totalPredicted)})
      </Text>
    </View>
    <View style={styles.between}>
      <SessionLabel>À ±1 place :</SessionLabel>
      <Text size={9} weight={700} color={tw.amber[600]}>
        {stats.nearMissCount} si proche
      </Text>
    </View>
  </View>
);

const SessionLabel = ({ children }: { children: ReactNode }) => (
  <Text size={9} weight={500} color={tw.slate[400]}>
    {children}
  </Text>
);

const Fact = ({ icon, label, color, children: { value, detail } }: { icon: string; label: string; color: string; children: { value: string; detail: string } }) => (
  <View style={styles.fact}>
    <Text size={8} weight={900} upper color={color} style={styles.factLabel}>
      {icon} {label}
    </Text>
    <Text size={14} weight={900} color={tw.slate[900]}>
      {value}
    </Text>
    {detail ? (
      <Text size={9} weight={700} color={tw.slate[400]} style={styles.factDetail}>
        {detail}
      </Text>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: "center" },
  root: { gap: 24 },
  // La croix du panneau flotte en haut à droite
  identity: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 8, paddingRight: 40, marginBottom: 8 },
  description: { fontStyle: "italic", marginTop: 6 },
  wrapped: { alignSelf: "flex-start", minHeight: 40, paddingHorizontal: 16, marginTop: 12 },
  tiles: { flexDirection: "row", gap: 12 },
  tile: { flex: 1, alignItems: "center", gap: 2, paddingHorizontal: 8, paddingVertical: 16, borderRadius: radius["2xl"], borderWidth: 1, borderColor: tw.slate[100], backgroundColor: tw.slate[50] },
  tileHighlight: { borderColor: tw.indigo[100], backgroundColor: fade(tw.indigo[50], 0.7) },
  panel: { gap: 16, padding: 20, borderRadius: radius["2xl"], borderWidth: 1 },
  panelWhite: { borderColor: fade(tw.slate[200], 0.8), backgroundColor: white, boxShadow: shadow.xs },
  panelSoft: { gap: 12, borderColor: tw.slate[100], backgroundColor: fade(tw.slate[50], 0.7) },
  panelHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  panelTitle: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  flair: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.md, borderWidth: 1, borderColor: tw.indigo[100], backgroundColor: tw.indigo[50] },
  accuracyBar: { height: 16, flexDirection: "row", borderRadius: 8, overflow: "hidden", backgroundColor: tw.slate[100] },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  accuracy: { flexGrow: 1, flexBasis: "45%", gap: 2, padding: 12, borderRadius: radius.xl, borderWidth: 1 },
  duel: { flexDirection: "row", gap: 12 },
  session: { flex: 1, gap: 6, padding: 12, borderRadius: radius.xl, borderWidth: 1, borderColor: tw.slate[100], backgroundColor: white, boxShadow: shadow.xs },
  sessionGap: { paddingTop: 6, borderTopWidth: 1, borderTopColor: tw.slate[50] },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  inline: { flexDirection: "row", alignItems: "center", gap: 4 },
  fact: { flex: 1, padding: 16, borderRadius: radius.xl, borderWidth: 1, borderColor: tw.slate[100], backgroundColor: white, boxShadow: shadow.xs },
  factLabel: { marginBottom: 4 },
  factDetail: { marginTop: 4 },
});
