import type { ComponentType } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { getPlayerColor } from "@shared/players";
import type { PlayerSeasonStats } from "@shared/scoring";
import type { PlayerTitles } from "@shared/titles";
import { ChevronRight, Flag, Target, Timer, Trophy, Zap } from "../icons";
import { points, rankLabel } from "../labels";
import { brand, fade, radius, shadow, tw, white } from "../theme";
import ChampionBadge from "./ChampionBadge";
import Text from "./Text";
import { Label, ProfileBadge } from "./ui";

/** Carte d'un joueur au classement ; la toucher ouvre son analyse. */
export default function PlayerCard({
  stats: p,
  titles,
  finished,
  onPress,
}: {
  stats: PlayerSeasonStats;
  titles?: PlayerTitles;
  finished: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${p.name}, ${rankLabel(p.name, p.rank)}, ${points(p.points)} : ${p.qualiPoints} en qualifs, ${p.racePoints} en course, ${p.betPoints} aux paris`}
      accessibilityHint="Ouvre son analyse"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={[styles.stripe, { backgroundColor: getPlayerColor(p.name) }]} />

      <View style={styles.identity}>
        <View style={styles.flex}>
          <View style={styles.rank}>
            <Text size={11} weight={900} upper color={tw.slate[400]}>
              {rankLabel(p.name, p.rank)}
            </Text>
            {p.rank === 1 && finished ? <Trophy size={14} color={tw.amber[500]} fill={tw.amber[500]} /> : null}
          </View>
          <Text size={20} weight={900} upper tracking="tight" color={tw.slate[900]} numberOfLines={1} adjustsFontSizeToFit>
            {p.name}
          </Text>
        </View>
        <ProfileBadge profile={p.profile} />
      </View>
      {titles ? (
        <View style={styles.titles}>
          <ChampionBadge name={p.name} titles={titles} />
        </View>
      ) : null}

      <View style={styles.total}>
        <View>
          <Label>Points Totaux</Label>
          <View style={styles.baseline}>
            <Text size={48} weight={900} tracking="tighter" tabular color={tw.slate[900]}>
              {p.points}
            </Text>
            <Text size={12} weight={900} upper color={tw.slate[400]}>
              pts
            </Text>
          </View>
        </View>
        <View style={styles.right}>
          <Label size={8}>Écart moyen</Label>
          <Text size={20} weight={900} tabular color={tw.indigo[600]}>
            ±{p.avgDistance}{" "}
            <Text size={10} weight={700} leading={28} color={tw.slate[400]}>
              pl.
            </Text>
          </Text>
        </View>
      </View>

      <View style={styles.sessions}>
        <Label size={8}>Points par session</Label>
        <View style={styles.tiles}>
          <Session label="Qualifs" value={p.qualiPoints} Icon={Timer} tone={TONES.quali} />
          <Session label="Course" value={p.racePoints} Icon={Flag} tone={TONES.race} />
          <Session label="Paris" value={p.betPoints} Icon={Zap} tone={TONES.bet} />
        </View>
      </View>

      <View style={styles.flair}>
        <View style={styles.between}>
          <View style={styles.inline}>
            <Target size={12} color={tw.indigo[500]} />
            <Text size={9} weight={900} upper color={tw.slate[500]}>
              Indice de précision
            </Text>
          </View>
          <Text size={9} weight={700} upper color={tw.indigo[600]}>
            {p.proximityScore}% de flair
          </Text>
        </View>
        <View style={styles.between}>
          <Text size={10} weight={700} color={tw.slate[700]}>
            🎯 {p.exactCount} dans le mille
          </Text>
          <View style={styles.near}>
            <Text size={9} weight={900} color={tw.amber[700]}>
              🤏 {p.nearMissCount} à ±1 place
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.more}>
        <Text size={9} weight={900} upper tracking="wider" color={brand}>
          Voir l&apos;analyse détaillée
        </Text>
        <ChevronRight size={14} color={brand} />
      </View>
    </Pressable>
  );
}

interface Tone {
  bg: string;
  border: string;
  label: string;
  icon: string;
  value: string;
  unit: string;
}

const TONES: Record<"quali" | "race" | "bet", Tone> = {
  quali: { bg: fade(tw.indigo[50], 0.5), border: fade(tw.indigo[100], 0.7), label: tw.indigo[600], icon: tw.indigo[500], value: tw.indigo[950], unit: fade(tw.indigo[500], 0.7) },
  race: { bg: fade(tw.blue[50], 0.5), border: fade(tw.blue[100], 0.7), label: tw.blue[600], icon: tw.blue[500], value: tw.blue[950], unit: fade(tw.blue[500], 0.7) },
  bet: { bg: fade(tw.amber[50], 0.5), border: fade(tw.amber[100], 0.7), label: tw.amber[700], icon: tw.amber[500], value: tw.amber[950], unit: fade(tw.amber[600], 0.7) },
};

const Session = ({ label, value, Icon, tone }: { label: string; value: number; Icon: ComponentType<{ size?: number; color?: string }>; tone: Tone }) => (
  <View style={[styles.tile, { backgroundColor: tone.bg, borderColor: tone.border }]}>
    <View style={styles.inline}>
      <Icon size={12} color={tone.icon} />
      <Text size={8} weight={900} upper color={tone.label}>
        {label}
      </Text>
    </View>
    <Text size={20} weight={900} tabular color={tone.value}>
      {value}{" "}
      <Text size={9} weight={700} leading={28} color={tone.unit}>
        pts
      </Text>
    </Text>
  </View>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { padding: 24, borderRadius: radius["3xl"], borderWidth: 1, borderColor: tw.slate[100], backgroundColor: white, boxShadow: shadow.sm, overflow: "hidden" },
  pressed: { borderColor: fade(brand, 0.4) },
  stripe: { position: "absolute", top: 0, left: 0, right: 0, height: 6 },
  identity: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  rank: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  titles: { alignItems: "flex-start", marginTop: 12 },
  total: { marginTop: 20, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", padding: 16, borderRadius: radius["2xl"], borderWidth: 1, borderColor: tw.slate[100], backgroundColor: fade(tw.slate[50], 0.8) },
  baseline: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  right: { alignItems: "flex-end" },
  sessions: { marginTop: 20, gap: 8 },
  tiles: { flexDirection: "row", gap: 10 },
  tile: { flex: 1, gap: 4, padding: 12, borderRadius: radius.xl, borderWidth: 1 },
  inline: { flexDirection: "row", alignItems: "center", gap: 4 },
  flair: { marginTop: 20, gap: 8, padding: 12, borderRadius: radius.xl, borderWidth: 1, borderColor: tw.slate[100], backgroundColor: fade(tw.slate[50], 0.6) },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  near: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.md, borderWidth: 1, borderColor: fade(tw.amber[200], 0.6), backgroundColor: tw.amber[50] },
  more: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: fade(tw.slate[100], 0.7) },
});
