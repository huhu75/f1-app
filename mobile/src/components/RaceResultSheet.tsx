import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import type { Race } from "@shared/f1-data";
import { getPlayerColor } from "@shared/players";
import type { Prediction, RaceResult } from "@shared/storage";
import { errorDetail, toggleReaction, TOP } from "../data";
import { lastName } from "../labels";
import { colors, compact, text } from "../theme";
import { PlayerDot, Sheet } from "./ui";

/** Mêmes réactions que sur le site. */
const EMOJIS = [
  { emoji: "🔥", label: "Audacieux" },
  { emoji: "💀", label: "Risqué" },
  { emoji: "🤡", label: "Farfelu" },
  { emoji: "🎯", label: "Sniper" },
];

interface Props {
  year: number;
  race: Race;
  finished: boolean;
  /** Joueurs qui ont posé un prono, dans l'ordre d'affichage. */
  predictions: Prediction[];
  result: RaceResult | undefined;
  player: string;
  onReacted: (round: number, target: string, reactions: Record<string, string[]>) => void;
}

/** Un Grand Prix : résultat officiel, pronos de chacun, paris et réactions. */
export default function RaceResultSheet({ race, onClose, ...props }: Omit<Props, "race"> & { race: Race | null; onClose: () => void }) {
  return (
    <Sheet visible={race !== null} title={race?.name ?? ""} onClose={onClose}>
      {race ? <Content race={race} {...props} /> : null}
    </Sheet>
  );
}

function Content({ year, race, finished, predictions, result, player, onReacted }: Props) {
  const [busy, setBusy] = useState(false);

  const react = async (target: string, emoji: string) => {
    setBusy(true);
    try {
      onReacted(race.round, target, await toggleReaction(year, race.round, target, emoji, player));
    } catch (e) {
      Alert.alert("Réaction non enregistrée", `Vérifie ta connexion puis réessaie.\n\n${errorDetail(e)}`.trim());
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <Text style={text.small}>
        Manche {race.round} · {race.date_string}
        {result ? "" : " · résultats en attente"}
      </Text>
      {predictions.length === 0 ? <Text style={text.body}>Personne n&apos;a posé de prono pour ce Grand Prix.</Text> : null}

      <Grid title="Qualifs" official={result?.qualiPositions} predictions={predictions} of={(p) => p.qualiPositions} />
      <Grid title="Course" official={result?.racePositions} predictions={predictions} of={(p) => p.racePositions} />

      {predictions.length > 0 ? (
        <View style={styles.section}>
          <Text style={text.heading} accessibilityRole="header">
            Paris spéciaux
          </Text>
          {predictions.map((p) => (
            <View key={p.playerName} style={styles.bet}>
              <View style={styles.betHeader}>
                <PlayerDot color={getPlayerColor(p.playerName)} />
                <Text style={[text.strong, styles.flex]}>{p.playerName}</Text>
                <BetOutcome won={p.betWon} />
              </View>
              <Text style={styles.betText}>{p.specialBet || "Pas de pari"}</Text>
              <View style={styles.reactions}>
                {EMOJIS.filter(({ emoji }) => !finished || p.reactions?.[emoji]?.length).map(({ emoji, label }) => {
                  const voters = p.reactions?.[emoji] ?? [];
                  const mine = voters.includes(player);
                  return (
                    <Pressable
                      key={emoji}
                      disabled={finished || busy}
                      onPress={() => void react(p.playerName, emoji)}
                      accessibilityRole="button"
                      accessibilityLabel={`${label}${voters.length ? `, par ${voters.join(", ")}` : ""}`}
                      accessibilityState={{ selected: mine, disabled: finished || busy }}
                      style={[styles.reaction, mine && styles.mine]}
                    >
                      <Text style={styles.emoji}>{emoji}</Text>
                      {voters.length > 0 ? <Text style={styles.voters}>{voters.join(", ")}</Text> : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function BetOutcome({ won }: { won: boolean | undefined }) {
  if (won === undefined) return <Text style={text.small}>En attente</Text>;
  return <Text style={[styles.outcome, { color: won ? colors.green : colors.muted }]}>{won ? "Gagné, +2 pts" : "Perdu"}</Text>;
}

function Grid({
  title,
  official,
  predictions,
  of,
}: {
  title: string;
  official: string[] | undefined;
  predictions: Prediction[];
  of: (p: Prediction) => string[];
}) {
  const hit = (p: Prediction, i: number) => !!of(p)[i] && of(p)[i] === official?.[i];
  const score = (p: Prediction) => of(p).filter((_, i) => hit(p, i)).length;

  return (
    <View style={styles.section}>
      <Text style={text.heading} accessibilityRole="header">
        {title}
      </Text>
      <View>
        <View style={styles.line}>
          <Text style={styles.position} />
          <Text style={[styles.head, styles.cell]}>Officiel</Text>
          {predictions.map((p) => (
            <Text key={p.playerName} style={[styles.head, styles.cell]} numberOfLines={1}>
              {p.playerName}
            </Text>
          ))}
        </View>
        {Array.from({ length: TOP }, (_, i) => (
          <View key={i} style={[styles.line, styles.divider]}>
            <Text {...compact} style={styles.position}>
              {i + 1}
            </Text>
            <Text {...compact} style={[styles.cell, styles.official]} numberOfLines={1}>
              {official?.[i] ? lastName(official[i]) : "–"}
            </Text>
            {predictions.map((p) => {
              const driver = of(p)[i];
              const good = hit(p, i);
              return (
                <View key={p.playerName} style={styles.cell}>
                  <Text
                    {...compact}
                    style={[styles.driver, good && styles.hit]}
                    numberOfLines={1}
                    accessibilityLabel={`${p.playerName} : ${driver || "vide"}${good ? ", exact" : ""}`}
                  >
                    {driver ? lastName(driver) : "–"}
                  </Text>
                </View>
              );
            })}
          </View>
        ))}
        {official?.some(Boolean) && predictions.length > 0 ? (
          <View style={[styles.line, styles.divider]}>
            <Text style={styles.position} />
            <Text style={[styles.cell, styles.head]}>Points</Text>
            {predictions.map((p) => (
              <Text key={p.playerName} style={[styles.cell, styles.score]}>
                {score(p)}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { gap: 22, paddingBottom: 8 },
  section: { gap: 8 },
  line: { flexDirection: "row", alignItems: "center", minHeight: 34, gap: 4 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  position: { width: 20, fontSize: 12, fontWeight: "700", color: colors.muted, fontVariant: ["tabular-nums"] },
  cell: { flex: 1 },
  head: { fontSize: 12, fontWeight: "700", color: colors.muted },
  official: { fontSize: 13, fontWeight: "800", color: colors.ink },
  driver: { fontSize: 13, color: colors.muted, alignSelf: "flex-start", maxWidth: "100%" },
  hit: { fontWeight: "800", color: colors.green, backgroundColor: colors.greenSoft, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2, marginLeft: -5 },
  score: { fontSize: 15, fontWeight: "900", color: colors.ink },
  bet: { padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.line },
  betHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  betText: { marginTop: 8, fontSize: 15, lineHeight: 21, color: colors.body },
  outcome: { fontSize: 13, fontWeight: "800" },
  reactions: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  reaction: { marginTop: 8, minHeight: 40, minWidth: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: colors.surface },
  mine: { backgroundColor: colors.amberSoft },
  emoji: { fontSize: 17 },
  voters: { fontSize: 12, fontWeight: "700", color: colors.body },
});
