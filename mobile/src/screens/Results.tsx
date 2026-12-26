import { useMemo, useState, type ComponentType } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { getSeasonPlayers, isFemale } from "@shared/players";
import { computeSeasonStats, type FinalStanding, type PlayerSeasonStats } from "@shared/scoring";
import type { Season } from "@shared/storage";
import { championLabel, getPlayerTitles, joinNames } from "@shared/titles";
import PlayerCard from "../components/PlayerCard";
import PlayerSheet from "../components/PlayerSheet";
import PointsMatrix from "../components/PointsMatrix";
import PointsSplit from "../components/PointsSplit";
import RaceResultSheet from "../components/RaceResultSheet";
import Text from "../components/Text";
import TitleRace from "../components/TitleRace";
import { Button, Label, Loader, Notice, PageHeader, Segmented } from "../components/ui";
import WrappedLinks from "../components/WrappedLinks";
import type { SeasonContent } from "../data";
import { Flag, Lock, RotateCw, Timer, Trophy, Zap } from "../icons";
import { points, rankLabel } from "../labels";
import { brand, fade, gradient, radius, shadow, tw, white } from "../theme";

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

/** Résultats d'une saison : même page que l'accueil du site, dans le même ordre. */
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
    return (
      <Notice title="Connexion impossible" action={<Button label="Réessayer" Icon={RotateCw} onPress={() => void onRefresh(season.year)} />}>
        Les données n&apos;ont pas pu être chargées. Vérifie ta connexion puis réessaie.
      </Notice>
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void pull()} colors={[brand]} tintColor={brand} />}
    >
      <PageHeader title="Résultats" kicker={`Saison F1 ${season.year}`}>
        {seasons.length > 1 ? (
          <Segmented
            options={seasons.map((s) => ({ id: s.year, label: `${s.year}` })).reverse()}
            value={season.year}
            onChange={onChooseSeason}
          />
        ) : null}
        <View style={styles.chips}>
          {season.status === "finished" ? (
            <View style={[styles.chip, { backgroundColor: tw.slate[900] }]}>
              <Lock size={12} color={white} />
              <Label size={10} color={white}>
                Saison terminée
              </Label>
            </View>
          ) : (
            <View style={[styles.chip, styles.chipOpen]}>
              <View style={styles.live} />
              <Label size={10} color={tw.slate[600]}>
                Saison en cours
              </Label>
            </View>
          )}
          {content ? (
            <View style={[styles.chip, styles.chipCount]}>
              <Label size={10} color={white}>
                {content.races.length} Grands Prix
              </Label>
            </View>
          ) : null}
        </View>
      </PageHeader>
      {main()}
    </ScrollView>
  );
}

function SeasonResults({ season, seasons, content, player, onReacted }: Omit<Props, "content"> & { content: SeasonContent }) {
  const { races, predictions, results } = content;
  const finished = season.status === "finished";
  const [openPlayer, setOpenPlayer] = useState<string | null>(null);
  const [openRound, setOpenRound] = useState<number | null>(null);

  const names = useMemo(() => getSeasonPlayers(season.year), [season.year]);
  const stats = useMemo(
    () => computeSeasonStats(predictions, results, races.map((r) => r.round), names),
    [predictions, results, races, names]
  );
  const titles = useMemo(() => getPlayerTitles(seasons, season.year), [seasons, season.year]);

  return (
    <>
      {finished && season.finalStandings ? <ChampionCard year={season.year} standings={season.finalStandings} /> : null}
      {finished ? <WrappedLinks year={season.year} /> : null}

      <View style={styles.stack}>
        {stats.players.map((p) => (
          <PlayerCard key={p.name} stats={p} titles={titles[p.name]} finished={finished} onPress={() => setOpenPlayer(p.name)} />
        ))}
      </View>

      <SessionKings players={stats.players} />

      {races.length > 0 ? (
        <>
          <PointsMatrix races={races} rounds={stats.rounds} players={stats.players} titles={titles} onOpen={setOpenRound} />
          <View style={styles.charts}>
            <View style={styles.glow} pointerEvents="none" />
            <TitleRace races={races} rounds={stats.rounds} players={names.flatMap((name) => stats.players.find((p) => p.name === name) ?? [])} />
            <View style={styles.separator} />
            <PointsSplit players={stats.players} />
          </View>
        </>
      ) : null}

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
        races={races}
        round={openRound}
        predictions={names.flatMap((name) => predictions[openRound ?? 0]?.[name] ?? [])}
        result={results[openRound ?? 0]}
        titles={titles}
        player={player}
        onReacted={onReacted}
        onMove={setOpenRound}
        onClose={() => setOpenRound(null)}
      />
    </>
  );
}

/** Champions figés à la clôture. */
function ChampionCard({ year, standings }: { year: number; standings: FinalStanding[] }) {
  const champions = standings.filter((p) => p.rank === 1);
  if (champions.length === 0) return null;
  const names = champions.map((p) => p.name);
  const next = standings.find((p) => p.rank > 1);
  const details = [
    `${champions[0].points} pts`,
    champions.length > 1 ? "ex aequo" : "",
    next ? `${points(champions[0].points - next.points)} devant ${next.name}` : "",
  ];
  return (
    <View style={styles.champion}>
      <View style={styles.championGlow} pointerEvents="none" />
      <View style={styles.championRow}>
        <View style={styles.trophy}>
          <Trophy size={32} color={white} fill={fade(white, 0.3)} />
        </View>
        <View style={styles.flex}>
          <Text size={10} weight={900} upper tracking={0.3} color={fade(tw.amber[700], 0.7)} style={styles.championLabel}>
            {championLabel(names)} {year}
          </Text>
          <Text size={30} weight={900} upper tracking="tighter" color={tw.slate[900]}>
            {joinNames(names)}
          </Text>
          <Text size={12} weight={700} color={fade(tw.amber[800], 0.8)} style={styles.championDetail}>
            {details.filter(Boolean).join(" • ")}
          </Text>
        </View>
      </View>
      <View style={styles.podium}>
        {standings
          .filter((p) => p.rank > 1 && p.rank <= 3)
          .map((p) => (
            <View key={p.name} style={styles.podiumPlace}>
              <Label size={8}>{rankLabel(p.name, p.rank)}</Label>
              <Text size={11} weight={900} upper color={tw.slate[800]}>
                {p.name}
              </Text>
              <Text size={10} weight={700} tabular color={tw.slate[500]}>
                {p.points} pts
              </Text>
            </View>
          ))}
      </View>
    </View>
  );
}

const KINGS = [
  { key: "qualiPoints", titles: ["L'Expert des Qualifs", "L'Experte des Qualifs"], Icon: Timer, color: tw.indigo[500] },
  { key: "racePoints", titles: ["Le Maître de la Course", "La Maîtresse de la Course"], Icon: Flag, color: tw.blue[500] },
  { key: "betPoints", titles: ["Le Roi des Paris", "La Reine des Paris"], Icon: Zap, color: tw.amber[500] },
] as const;

/** Le meilleur de chaque session. */
const SessionKings = ({ players }: { players: PlayerSeasonStats[] }) => (
  <View style={styles.stack}>
    {KINGS.map(({ key, titles, Icon, color }) => {
      const king = [...players].sort((a, b) => b[key] - a[key])[0];
      if (!king) return null;
      return <King key={key} title={titles[isFemale(king.name) ? 1 : 0]} name={king.name} score={king[key]} Icon={Icon} color={color} />;
    })}
  </View>
);

const King = ({ title, name, score, Icon, color }: { title: string; name: string; score: number; Icon: ComponentType<{ size?: number; color?: string }>; color: string }) => (
  <View style={styles.king}>
    <View style={styles.kingIcon}>
      <Icon size={24} color={color} />
    </View>
    <View style={styles.flex}>
      <Label>{title}</Label>
      <Text size={20} weight={900} upper color={tw.slate[900]} numberOfLines={1} adjustsFontSizeToFit>
        {name}
      </Text>
    </View>
    <View style={styles.kingScore}>
      <Text size={24} weight={900} tabular color={brand}>
        {score}
      </Text>
      <Text size={8} weight={900} upper color={tw.slate[300]}>
        points
      </Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, gap: 48, paddingHorizontal: 16, paddingBottom: 48 },
  stack: { gap: 24 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  chip: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.lg },
  chipOpen: { gap: 12, backgroundColor: tw.slate[50], borderWidth: 1, borderColor: tw.slate[100] },
  chipCount: { backgroundColor: brand, boxShadow: shadow.lgOf(tw.blue[200]) },
  live: { width: 8, height: 8, borderRadius: 4, backgroundColor: tw.emerald[500] },
  champion: { gap: 24, padding: 24, borderRadius: radius["3xl"], borderWidth: 1, borderColor: tw.amber[200], backgroundImage: gradient.champion, boxShadow: shadow.sm, overflow: "hidden" },
  championGlow: { position: "absolute", right: -104, top: -104, width: 352, height: 352, backgroundImage: `radial-gradient(circle, ${fade(tw.amber[300], 0.2)} 20%, ${fade(tw.amber[300], 0)} 70%)` },
  championRow: { flexDirection: "row", alignItems: "center", gap: 20 },
  championLabel: { marginBottom: 4 },
  championDetail: { marginTop: 4 },
  trophy: { width: 64, height: 64, borderRadius: radius["2xl"], alignItems: "center", justifyContent: "center", backgroundImage: gradient.gold, boxShadow: shadow.lgOf(tw.amber[200]) },
  podium: { flexDirection: "row", gap: 8 },
  podiumPlace: { alignItems: "center", paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.xl, borderWidth: 1, borderColor: tw.amber[100], backgroundColor: fade(white, 0.8) },
  king: { flexDirection: "row", alignItems: "center", gap: 16, padding: 24, borderRadius: radius["3xl"], borderWidth: 1, borderColor: tw.slate[100], backgroundColor: "#fbfcfe", boxShadow: shadow.sm },
  kingIcon: { width: 48, height: 48, borderRadius: radius["2xl"], alignItems: "center", justifyContent: "center", backgroundColor: white, boxShadow: shadow.sm },
  kingScore: { alignItems: "flex-end" },
  charts: { gap: 24, padding: 20, borderRadius: radius["3xl"], borderWidth: 1, borderColor: tw.slate[100], backgroundColor: white, boxShadow: shadow.sm, overflow: "hidden" },
  glow: { position: "absolute", right: -112, top: -112, width: 384, height: 384, backgroundImage: "radial-gradient(circle, rgba(43,127,255,0.05) 20%, rgba(43,127,255,0) 70%)" },
  separator: { height: 1, backgroundColor: tw.slate[100] },
});
