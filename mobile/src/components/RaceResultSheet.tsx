import { useState, type ComponentType } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import type { Race } from "@shared/f1-data";
import { getPlayerColor } from "@shared/players";
import type { Prediction, RaceResult } from "@shared/storage";
import type { PlayerTitles } from "@shared/titles";
import { errorDetail, toggleReaction, TOP } from "../data";
import { ChevronLeft, ChevronRight, Flag, Info, MessageSquare, Zap } from "../icons";
import { lastName } from "../labels";
import { fade, radius, shadow, tw, white } from "../theme";
import ChampionBadge from "./ChampionBadge";
import Text from "./Text";
import { Label, PlayerDot, Sheet } from "./ui";

/** Mêmes réactions que sur le site. */
const EMOJIS = [
  { emoji: "🔥", label: "Audacieux" },
  { emoji: "💀", label: "Risqué" },
  { emoji: "🤡", label: "Farfelu" },
  { emoji: "🎯", label: "Sniper" },
];

interface Props {
  year: number;
  races: Race[];
  /** Manche affichée ; `null` : panneau fermé. */
  round: number | null;
  finished: boolean;
  /** Joueurs qui ont posé un prono, dans l'ordre d'affichage. */
  predictions: Prediction[];
  result: RaceResult | undefined;
  titles: Record<string, PlayerTitles>;
  player: string;
  onReacted: (round: number, target: string, reactions: Record<string, string[]>) => void;
  onMove: (round: number) => void;
  onClose: () => void;
}

/** Historique d'un Grand Prix : résultat officiel, pronos de chacun, paris et réactions. */
export default function RaceResultSheet({ races, round, predictions, result, onMove, onClose, ...props }: Props) {
  const index = races.findIndex((r) => r.round === round);
  const race = races[index];

  const header = race ? (
    <View style={styles.header}>
      <Arrow Icon={ChevronLeft} label="Grand Prix précédent" race={races[index - 1]} onMove={onMove} />
      <View style={styles.title}>
        <Label size={8}>Historique</Label>
        <Text size={12} weight={900} upper color={tw.slate[900]} numberOfLines={1} accessibilityRole="header">
          {race.name}
        </Text>
      </View>
      <Arrow Icon={ChevronRight} label="Grand Prix suivant" race={races[index + 1]} onMove={onMove} />
      <View style={styles.flex} />
      {result ? null : (
        <View style={styles.waiting}>
          <Label size={8} color={tw.amber[600]}>
            En attente
          </Label>
        </View>
      )}
    </View>
  ) : null;

  return (
    <Sheet visible={race !== undefined} header={header} onClose={onClose}>
      {!race ? null : predictions.length === 0 ? (
        <View style={styles.empty}>
          <Info size={32} color={tw.slate[300]} />
          <Label size={10}>Aucun pronostic enregistré</Label>
        </View>
      ) : (
        <View style={styles.root}>
          <Grid title="Qualifications" Icon={Zap} official={result?.qualiPositions} predictions={predictions} of={(p) => p.qualiPositions} />
          <Grid title="Course" Icon={Flag} official={result?.racePositions} predictions={predictions} of={(p) => p.racePositions} />
          <Bets key={race.round} round={race.round} predictions={predictions} {...props} />
        </View>
      )}
    </Sheet>
  );
}

const Arrow = ({ Icon, label, race, onMove }: { Icon: ComponentType<{ size?: number; color?: string }>; label: string; race: Race | undefined; onMove: (round: number) => void }) => (
  <Pressable
    disabled={!race}
    onPress={() => race && onMove(race.round)}
    hitSlop={4}
    accessibilityRole="button"
    accessibilityLabel={label}
    style={[styles.arrow, !race && styles.off]}
  >
    <Icon size={16} color={tw.slate[400]} />
  </Pressable>
);

function Grid({
  title,
  Icon,
  official,
  predictions,
  of,
}: {
  title: string;
  Icon: ComponentType<{ size?: number; color?: string }>;
  official: string[] | undefined;
  predictions: Prediction[];
  of: (p: Prediction) => string[];
}) {
  return (
    <View>
      <View style={styles.gridTitle}>
        <Icon size={12} color={tw.slate[400]} />
        <Text size={10} weight={700} upper tracking="widest" color={tw.slate[400]} accessibilityRole="header">
          {title}
        </Text>
      </View>
      <View style={styles.line}>
        <Text size={8} weight={700} upper tracking="widest" color={tw.slate[400]} style={styles.position}>
          Pos
        </Text>
        <Text size={8} weight={700} upper tracking="widest" color={tw.slate[400]} style={styles.official}>
          Officiel
        </Text>
        {predictions.map((p) => (
          <Text key={p.playerName} size={8} weight={900} upper color={tw.slate[400]} style={styles.pick} numberOfLines={1}>
            {p.playerName}
          </Text>
        ))}
      </View>
      {Array.from({ length: TOP }, (_, i) => (
        <View key={i} style={[styles.line, styles.row]}>
          <Text size={10} color={tw.slate[400]} style={[styles.position, styles.mono]}>
            P{i + 1}
          </Text>
          <Text size={12} weight={700} color={tw.slate[900]} style={styles.official} numberOfLines={1} adjustsFontSizeToFit>
            {official?.[i] || "—"}
          </Text>
          {predictions.map((p) => {
            const driver = of(p)[i];
            const hit = !!driver && driver === official?.[i];
            return (
              <View key={p.playerName} style={styles.pick}>
                <View style={[styles.driver, hit && styles.hit]}>
                  <Text
                    size={9}
                    weight={700}
                    color={hit ? tw.emerald[600] : fade(tw.slate[400], 0.75)}
                    maxFontSizeMultiplier={1}
                    numberOfLines={1}
                    accessibilityLabel={`${p.playerName} : ${driver || "vide"}${hit ? ", exact" : ""}`}
                  >
                    {driver ? lastName(driver) : "—"}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** Paris spéciaux de chacun et réactions des autres joueurs. */
function Bets({
  year,
  round,
  finished,
  predictions,
  titles,
  player,
  onReacted,
}: Pick<Props, "year" | "finished" | "predictions" | "titles" | "player" | "onReacted"> & { round: number }) {
  const [busy, setBusy] = useState(false);

  const react = async (target: string, emoji: string) => {
    setBusy(true);
    try {
      onReacted(round, target, await toggleReaction(year, round, target, emoji, player));
    } catch (e) {
      Alert.alert("Réaction non enregistrée", `Vérifie ta connexion puis réessaie.\n\n${errorDetail(e)}`.trim());
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.bets}>
      <View>
        <View style={styles.inline}>
          <MessageSquare size={14} color={tw.amber[500]} />
          <Label size={10}>Paris Spéciaux & Réactions</Label>
        </View>
        <Text size={10} weight={500} color={tw.slate[400]}>
          {finished ? "Les réactions de la saison, figées à la clôture" : "Réagis d'un clic aux prédictions de tes adversaires"}
        </Text>
      </View>
      {predictions.map((p) => (
        <View key={p.playerName} style={styles.bet}>
          <View style={styles.betHeader}>
            <PlayerDot color={getPlayerColor(p.playerName)} />
            <Text size={9} weight={900} upper color={tw.slate[400]}>
              {p.playerName}
            </Text>
            <ChampionBadge name={p.playerName} titles={titles[p.playerName]} size="sm" />
            <View style={styles.flex} />
            <BetOutcome won={p.betWon} />
          </View>
          <Text size={12} weight={700} leading={17} color={tw.slate[800]}>
            “{p.specialBet || "—"}”
          </Text>
          <View style={styles.reactions}>
            {EMOJIS.map(({ emoji, label }) => {
              const voters = p.reactions?.[emoji] ?? [];
              const mine = voters.includes(player);
              return (
                <Pressable
                  key={emoji}
                  disabled={finished || busy}
                  onPress={() => void react(p.playerName, emoji)}
                  hitSlop={{ top: 6, bottom: 6 }}
                  accessibilityRole="button"
                  accessibilityLabel={`${label}${voters.length ? `, par ${voters.join(", ")}` : ""}`}
                  accessibilityState={{ selected: mine, disabled: finished || busy }}
                  style={[styles.reaction, voters.length > 0 && styles.voted, mine && styles.mine]}
                >
                  <Text size={14}>{emoji}</Text>
                  {voters.length > 0 ? (
                    <Text size={10} weight={900} tabular color={mine ? tw.amber[700] : tw.slate[500]}>
                      {voters.length}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

function BetOutcome({ won }: { won: boolean | undefined }) {
  if (won === undefined) {
    return (
      <Text size={8} weight={900} upper color={tw.slate[300]}>
        En attente
      </Text>
    );
  }
  const tone = won ? tw.emerald : tw.rose;
  return (
    <View style={[styles.outcome, { backgroundColor: tone[50], borderColor: tone[100] }]}>
      <Text size={8} weight={900} upper color={tone[600]}>
        {won ? "✓ Gagné (+2)" : "✗ Perdu (0)"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  mono: { fontFamily: "monospace" },
  root: { gap: 32 },
  inline: { flexDirection: "row", alignItems: "center", gap: 8 },
  header: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  title: { minWidth: 96, alignItems: "center", gap: 2 },
  arrow: { width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: radius.lg, borderWidth: 1, borderColor: tw.slate[200] },
  off: { opacity: 0.4 },
  waiting: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.full, borderWidth: 1, borderColor: tw.amber[100], backgroundColor: tw.amber[50] },
  empty: { alignItems: "center", gap: 12, paddingVertical: 64, opacity: 0.6 },
  gridTitle: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  line: { flexDirection: "row", alignItems: "center", minHeight: 24 },
  row: { minHeight: 40, borderTopWidth: 1, borderTopColor: tw.slate[50] },
  position: { width: 32 },
  official: { flex: 1, minWidth: 100, paddingRight: 4 },
  pick: { width: 72, textAlign: "center", alignItems: "center" },
  driver: { maxWidth: "100%", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: "transparent" },
  hit: { borderColor: tw.emerald[100], backgroundColor: tw.emerald[50], boxShadow: shadow.smOf(tw.emerald[50]) },
  // Le bloc des paris va jusqu'aux bords du panneau, sur fond gris clair
  bets: { gap: 16, marginHorizontal: -20, marginBottom: -24, padding: 20, paddingBottom: 24, borderTopWidth: 1, borderTopColor: tw.slate[100], backgroundColor: fade(tw.slate[50], 0.3) },
  bet: { gap: 8, padding: 16, borderRadius: radius["2xl"], borderWidth: 1, borderColor: tw.slate[100], backgroundColor: white, boxShadow: shadow.sm },
  betHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  outcome: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full, borderWidth: 1 },
  reactions: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: tw.slate[100] },
  reaction: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.lg, borderWidth: 1, borderColor: "transparent" },
  voted: { borderColor: tw.slate[200], backgroundColor: tw.slate[50] },
  mine: { borderColor: tw.amber[300], backgroundColor: tw.amber[50], boxShadow: shadow.xs },
});
