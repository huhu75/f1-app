import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Race } from "@shared/f1-data";
import { getPlayerColor, getSeasonPlayers } from "@shared/players";
import { computeSeasonStats, type FinalStanding, type PlayerSeasonStats } from "@shared/scoring";
import type { Season } from "@shared/storage";
import { championLabel, getPlayerTitles, joinNames, type PlayerTitles } from "@shared/titles";
import ChampionBadge from "../components/ChampionBadge";
import PlayerSheet from "../components/PlayerSheet";
import RaceResultSheet from "../components/RaceResultSheet";
import TitleRace from "../components/TitleRace";
import { Button, Loader, Notice, PlayerDot, Segmented } from "../components/ui";
import WrappedLinks from "../components/WrappedLinks";
import type { SeasonContent } from "../data";
import { ChevronRight, Trophy } from "../icons";
import { points, rankLabel } from "../labels";
import { colors, compact, text } from "../theme";

interface Props {
  season: Season;
  seasons: Season[];
  /** Absent tant que la saison n'a pas été chargée. */
  content: SeasonContent | undefined;
  failed: boolean;
  player: string;
  onChooseSeason: (year: number) => void;
  onRefresh: (year?: number) => Promise<void>;
  onReacted: (round: number, target: string, reactions: Record<string, string[]>) => void;
}

/** Résultats d'une saison : classement et détail des Grands Prix. */
export default function Results({ content, ...props }: Props) {
  const { season, seasons, failed, onChooseSeason, onRefresh } = props;
  const [refreshing, setRefreshing] = useState(false);

  const pull = async () => {
    setRefreshing(true);
    await onRefresh(season.year);
    setRefreshing(false);
  };

  const main = () => {
    if (content) return <SeasonResults content={content} {...props} />;
    if (!failed) return <Loader />;
    return <Notice title="Connexion impossible" action={<Button label="Réessayer" onPress={() => void onRefresh(season.year)} />} />;
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void pull()} colors={[colors.blue]} tintColor={colors.blue} />}
    >
      <View style={styles.titleRow}>
        <Text style={[text.title, styles.flex]} accessibilityRole="header">
          Saison {season.year}
        </Text>
        <Text style={[text.small, styles.status]}>{season.status === "finished" ? "Terminée" : "En cours"}</Text>
      </View>
      {seasons.length > 1 ? (
        <Segmented
          options={seasons.map((s) => ({ id: s.year, label: `${s.year}` })).reverse()}
          value={season.year}
          onChange={onChooseSeason}
        />
      ) : null}
      {main()}
    </ScrollView>
  );
}

function SeasonResults({ season, seasons, content, player, onReacted }: Omit<Props, "content"> & { content: SeasonContent }) {
  const { races, predictions, results } = content;
  const finished = season.status === "finished";
  const [view, setView] = useState<"standings" | "races">("standings");
  const [openPlayer, setOpenPlayer] = useState<string | null>(null);
  const [openRound, setOpenRound] = useState<number | null>(null);

  const names = useMemo(() => getSeasonPlayers(season.year), [season.year]);
  const stats = useMemo(
    () => computeSeasonStats(predictions, results, races.map((r) => r.round), names),
    [predictions, results, races, names]
  );
  const titles = useMemo(() => getPlayerTitles(seasons, season.year), [seasons, season.year]);
  // Courses courues : la courbe s'arrête à la dernière, sans prolonger un plat jusqu'à la fin du calendrier
  const played = races.slice(0, races.findLastIndex((r) => results[r.round]) + 1);
  const best = (key: "qualiPoints" | "racePoints" | "betPoints") => Math.max(...stats.players.map((p) => p[key]));

  return (
    <>
      <Segmented
        options={[
          { id: "standings", label: "Classement" },
          { id: "races", label: "Grands Prix" },
        ]}
        value={view}
        onChange={setView}
      />

      {view === "races" ? (
        <PointsByRace races={races} content={content} players={names} stats={stats.players} onOpen={setOpenRound} />
      ) : (
        <>
          {finished && season.finalStandings ? <Podium year={season.year} standings={season.finalStandings} /> : null}

          <View>
            <View style={styles.line}>
              <Text style={styles.flex} />
              <Text maxFontSizeMultiplier={1} style={styles.head}>Qualifs</Text>
              <Text maxFontSizeMultiplier={1} style={styles.head}>Course</Text>
              <Text maxFontSizeMultiplier={1} style={styles.head}>Paris</Text>
              <Text maxFontSizeMultiplier={1} style={[styles.head, styles.total]}>Total</Text>
              <View style={styles.chevron} />
            </View>
            {stats.players.map((p) => (
              <Standing
                key={p.name}
                stats={p}
                titles={titles[p.name]}
                best={{ quali: best("qualiPoints"), race: best("racePoints"), bet: best("betPoints") }}
                onPress={() => setOpenPlayer(p.name)}
              />
            ))}
          </View>

          {played.length > 1 ? (
            <View style={styles.section}>
              <Text style={text.heading} accessibilityRole="header">
                Course au titre
              </Text>
              <TitleRace races={played} players={stats.players} />
            </View>
          ) : null}

          {finished ? <WrappedLinks year={season.year} /> : null}
        </>
      )}

      <PlayerSheet
        year={season.year}
        finished={finished}
        stats={stats.players.find((p) => p.name === openPlayer) ?? null}
        titles={openPlayer ? titles[openPlayer] : undefined}
        onClose={() => setOpenPlayer(null)}
      />
      <RaceResultSheet
        year={season.year}
        finished={finished}
        race={races.find((r) => r.round === openRound) ?? null}
        predictions={names.flatMap((name) => predictions[openRound ?? 0]?.[name] ?? [])}
        result={results[openRound ?? 0]}
        player={player}
        onReacted={onReacted}
        onClose={() => setOpenRound(null)}
      />
    </>
  );
}

/** Champions figés à la clôture. */
function Podium({ year, standings }: { year: number; standings: FinalStanding[] }) {
  const champions = standings.filter((p) => p.rank === 1);
  if (champions.length === 0) return null;
  const names = champions.map((p) => p.name);
  const next = standings.find((p) => p.rank > 1);
  const details = [
    points(champions[0].points),
    champions.length > 1 ? "ex aequo" : "",
    next ? `${points(champions[0].points - next.points)} devant ${next.name}` : "",
  ];
  return (
    <View style={styles.podium}>
      <Trophy size={30} color={colors.goldInk} />
      <View style={styles.flex}>
        <Text style={styles.podiumLabel}>
          {championLabel(names)} {year}
        </Text>
        <Text style={styles.podiumNames}>{joinNames(names)}</Text>
        <Text style={styles.podiumLabel}>{details.filter(Boolean).join(" · ")}</Text>
      </View>
    </View>
  );
}

function Standing({
  stats: p,
  titles,
  best,
  onPress,
}: {
  stats: PlayerSeasonStats;
  titles?: PlayerTitles;
  best: { quali: number; race: number; bet: number };
  onPress: () => void;
}) {
  const score = (value: number, max: number) => (
    <Text {...compact} style={[styles.score, value === max && max > 0 && styles.best]}>
      {value}
    </Text>
  );
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${p.name}, ${rankLabel(p.name, p.rank)}, ${points(p.points)} : ${p.qualiPoints} en qualifs, ${p.racePoints} en course, ${p.betPoints} aux paris`}
      accessibilityHint="Ouvre son analyse"
      style={({ pressed }) => [styles.standing, pressed && { backgroundColor: colors.surface }]}
    >
      <View style={styles.line}>
        <View style={[styles.flex, styles.identity]}>
          <PlayerDot color={getPlayerColor(p.name)} />
          <Text {...compact} style={[text.strong, styles.shrink]} numberOfLines={1}>
            {p.name}
          </Text>
        </View>
        {score(p.qualiPoints, best.quali)}
        {score(p.racePoints, best.race)}
        {score(p.betPoints, best.bet)}
        <Text {...compact} style={[styles.score, styles.total, styles.totalValue]}>
          {p.points}
        </Text>
        <View style={styles.chevron}>
          <ChevronRight size={18} color={colors.muted} />
        </View>
      </View>
      <View style={styles.under}>
        <Text style={text.small}>
          {rankLabel(p.name, p.rank)} · {p.profile.title} {p.profile.icon}
        </Text>
        <ChampionBadge name={p.name} titles={titles} />
      </View>
    </Pressable>
  );
}

/** Points de chacun à chaque Grand Prix ; toucher une ligne ouvre le détail. */
function PointsByRace({
  races,
  content,
  players,
  stats,
  onOpen,
}: {
  races: Race[];
  content: SeasonContent;
  players: string[];
  stats: PlayerSeasonStats[];
  onOpen: (round: number) => void;
}) {
  if (races.length === 0) return <Text style={text.body}>Le calendrier n&apos;est pas encore renseigné.</Text>;
  const byName = Object.fromEntries(stats.map((p) => [p.name, p]));

  return (
    <View>
      <View style={styles.line}>
        <Text style={[styles.flex, text.small]}>Points marqués</Text>
        {players.map((name) => (
          <View key={name} style={styles.playerHead}>
            <PlayerDot color={getPlayerColor(name)} size={8} />
            <Text maxFontSizeMultiplier={1} style={styles.playerName} numberOfLines={1}>
              {name}
            </Text>
          </View>
        ))}
        <View style={styles.chevron} />
      </View>
      {races.map((race, i) => {
        const scores = players.map((name) => byName[name].roundScores[i]);
        const max = Math.max(...scores);
        return (
          <Pressable
            key={race.round}
            onPress={() => onOpen(race.round)}
            accessibilityRole="button"
            accessibilityLabel={`${race.name} : ${players.map((name, j) => `${name} ${scores[j]}`).join(", ")}`}
            style={({ pressed }) => [styles.line, styles.race, pressed && { backgroundColor: colors.surface }]}
          >
            <Text {...compact} style={styles.round}>
              {race.round}
            </Text>
            <Text {...compact} style={[text.strong, styles.flex]} numberOfLines={2}>
              {race.name}
            </Text>
            {players.map((name, j) => (
              <Text key={name} {...compact} style={[styles.raceScore, scores[j] === max && max > 0 && styles.best]}>
                {content.results[race.round] && content.predictions[race.round]?.[name] ? scores[j] : "–"}
              </Text>
            ))}
            <View style={styles.chevron}>
              <ChevronRight size={18} color={colors.muted} />
            </View>
          </Pressable>
        );
      })}
      <View style={[styles.line, styles.race]}>
        <Text style={[text.strong, styles.flex]}>Total</Text>
        {players.map((name) => (
          <Text key={name} {...compact} style={[styles.raceScore, styles.totalValue]}>
            {byName[name].points}
          </Text>
        ))}
        <View style={styles.chevron} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  content: { flexGrow: 1, gap: 16, paddingHorizontal: 16, paddingBottom: 24 },
  titleRow: { flexDirection: "row", alignItems: "baseline" },
  status: { fontWeight: "700" },
  section: { gap: 10 },
  line: { flexDirection: "row", alignItems: "center" },
  head: { width: 45, textAlign: "right", fontSize: 12, fontWeight: "700", color: colors.muted },
  total: { width: 40 },
  chevron: { width: 20, alignItems: "flex-end" },
  standing: { gap: 6, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.line },
  identity: { flexDirection: "row", alignItems: "center", gap: 8 },
  under: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  score: { width: 45, textAlign: "right", fontSize: 15, color: colors.muted, fontVariant: ["tabular-nums"] },
  best: { fontWeight: "800", color: colors.blue },
  totalValue: { fontSize: 18, fontWeight: "900", color: colors.ink },
  podium: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, backgroundColor: colors.gold },
  podiumLabel: { fontSize: 13, fontWeight: "700", color: colors.goldInk },
  podiumNames: { fontSize: 22, fontWeight: "900", letterSpacing: -0.5, color: colors.goldInk },
  playerHead: { width: 56, alignItems: "flex-end", gap: 3 },
  playerName: { fontSize: 12, fontWeight: "700", color: colors.muted },
  race: { minHeight: 48, borderTopWidth: 1, borderTopColor: colors.line },
  round: { width: 26, fontSize: 13, fontWeight: "700", color: colors.muted, fontVariant: ["tabular-nums"] },
  raceScore: { width: 56, textAlign: "right", fontSize: 15, color: colors.muted, fontVariant: ["tabular-nums"] },
});
