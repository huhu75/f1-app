import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState, BackHandler, KeyboardAvoidingView, Pressable, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { getPlayerColor, getSeasonPlayers } from "@shared/players";
import { storageService, type Season } from "@shared/storage";
import { joinNames } from "@shared/titles";
import SettingsSheet from "./components/SettingsSheet";
import TabBar, { type AppTab } from "./components/TabBar";
import Text from "./components/Text";
import { Button, Label, Loader, Notice, PlayerDot } from "./components/ui";
import { isComplete, loadDraft, loadHistory, toDraft, type Draft, type SeasonContent } from "./data";
import { loadPreferences, savePlayer, saveReminders, type Preferences } from "./preferences";
import { RotateCw, Trophy } from "./icons";
import { hasReminderPermission, planReminders, requestReminderPermission, syncReminders } from "./reminders";
import Champions from "./screens/Champions";
import PlayerChoice from "./screens/PlayerChoice";
import Predictions from "./screens/Predictions";
import Results from "./screens/Results";
import Trial from "./screens/Trial";
import { fade, gradient, radius, shadow, tw, white } from "./theme";
import { useF1Data } from "./useF1Data";

export default function App() {
  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Main />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Pronos d'un joueur, par manche. */
const playerDrafts = (content: SeasonContent, player: string): Record<number, Draft> =>
  Object.fromEntries(
    Object.entries(content.predictions).flatMap(([round, byPlayer]) =>
      byPlayer[player] ? [[round, toDraft(byPlayer[player])]] : []
    )
  );

function Main() {
  const insets = useSafeAreaInsets();
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [permission, setPermission] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  /** `null` : pas encore choisi, l'app ouvre l'onglet utile du moment. */
  const [pickedTab, setPickedTab] = useState<AppTab | null>(null);
  /** Saison affichée dans Résultats ; `null` : la saison courante. */
  const [pickedYear, setPickedYear] = useState<number | null>(null);
  const [trial, setTrial] = useState(false);

  const { data, error, refresh, applyPrediction } = useF1Data();
  const player = preferences?.player ?? null;
  const reminders = preferences?.reminders ?? null;
  const current = data?.current ?? null;
  const content = current ? data?.content[current.year] : undefined;

  const homeTab: AppTab = current?.status === "finished" ? "results" : "predictions";
  const tab = pickedTab ?? homeTab;

  const drafts = useMemo(() => (content && player ? playerDrafts(content, player) : {}), [content, player]);

  const editCounts = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(content?.predictions ?? {}).map(([round, byPlayer]) => [round, (player && byPlayer[player]?.editCount) || 0])
      ),
    [content, player]
  );

  useEffect(() => {
    void loadPreferences().then(setPreferences);
  }, []);

  // Retour d'Android : quitte l'essai, puis revient à l'onglet d'accueil avant de fermer l'app
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (tab === "predictions" && trial) setTrial(false);
      else if (tab !== homeTab) setPickedTab(homeTab);
      else return false;
      return true;
    });
    return () => subscription.remove();
  }, [tab, homeTab, trial]);

  // L'autorisation peut changer dans les réglages du téléphone pendant que l'app est en arrière-plan
  useEffect(() => {
    const check = () => void hasReminderPermission().then(setPermission);
    check();
    const subscription = AppState.addEventListener("change", (state) => state === "active" && check());
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!content || !player || reminders === null) return;
    const wanted = reminders === "on" && current?.status === "active";
    const complete = new Set(Object.keys(drafts).map(Number).filter((round) => isComplete(drafts[round])));
    void syncReminders(wanted ? planReminders(content.races, complete, new Date()) : []);
  }, [content, current?.status, drafts, player, reminders, permission]);

  const setReminders = useCallback(async (on: boolean) => {
    if (on) setPermission(await requestReminderPermission());
    const choice = on ? "on" : "off";
    await saveReminders(choice);
    setPreferences((p) => p && { ...p, reminders: choice });
  }, []);

  const choosePlayer = (name: string) => {
    void savePlayer(name);
    setPreferences((p) => p && { ...p, player: name });
    setShowSettings(false);
  };

  const openSeason = (year: number) => {
    setPickedYear(year);
    setPickedTab("results");
    if (!data?.content[year]) void refresh(year);
  };

  const reload = <Button label="Actualiser" Icon={RotateCw} onPress={() => void refresh()} />;

  const predictionsTab = (season: Season, races: SeasonContent["races"], name: string) => {
    if (trial) return <Trial year={season.year} onClose={() => setTrial(false)} />;
    if (races.length === 0) {
      return (
        <Notice title={`Saison ${season.year}`} action={reload}>
          Le calendrier {season.year} n&apos;est pas encore renseigné. Les pronostics ouvriront dès que les Grands Prix seront ajoutés.
        </Notice>
      );
    }
    const finished = season.status === "finished";
    const intro = finished ? (
      <View style={styles.finished}>
        <View style={styles.trophy}>
          <Trophy size={32} color={white} />
        </View>
        <View style={styles.finishedText}>
          <Text size={30} weight={900} upper tracking="tighter" color={tw.slate[900]} style={styles.center} accessibilityRole="header">
            Saison {season.year} terminée
          </Text>
          <Text size={14} color={tw.slate[500]} style={styles.center}>
            {season.champions.length > 0 ? (
              <>
                Bravo à{" "}
                <Text weight={700} color={tw.slate[900]}>
                  {joinNames(season.champions)}
                </Text>{" "}
                !{" "}
              </>
            ) : null}
            Les pronostics rouvriront avec la saison {season.year + 1}.
          </Text>
        </View>
        <Button label={`Voir les résultats ${season.year}`} onPress={() => openSeason(season.year)} />
        <Button label="Essayer la saisie" variant="outline" onPress={() => setTrial(true)} />
      </View>
    ) : reminders === null ? (
      <View style={styles.reminder}>
        <View>
          <Label size={10}>Rappels</Label>
          <Text size={14} weight={700} color={tw.slate[800]}>
            Un rappel avant la clôture des qualifs ?
          </Text>
        </View>
        <View style={styles.actions}>
          <Button label="Non merci" variant="outline" onPress={() => void setReminders(false)} style={styles.flex} />
          <Button label="Activer" onPress={() => void setReminders(true)} style={styles.flex} />
        </View>
      </View>
    ) : null;
    return (
      <Predictions
        key={`${season.year}-${name}`}
        id={`${season.year}_${name}`}
        year={season.year}
        races={races}
        closed={finished}
        predictions={drafts}
        editCounts={editCounts}
        intro={intro}
        store={{
          load: (round) => loadDraft(season.year, round, name),
          save: (round, draft) =>
            storageService.savePrediction(season.year, {
              round,
              playerName: name,
              qualiPositions: draft.quali,
              racePositions: draft.race,
              specialBet: draft.bet,
            }),
          history: (round) => loadHistory(season.year, round, name),
        }}
        onSaved={(round, saved) =>
          applyPrediction(season.year, round, name, {
            qualiPositions: saved.quali,
            racePositions: saved.race,
            specialBet: saved.bet,
          })
        }
      />
    );
  };

  const body = () => {
    if (!preferences) return <Loader />;
    if (!data) {
      if (error === null) return <Loader />;
      return (
        <Notice title="Connexion impossible" detail={error} action={<Button label="Réessayer" Icon={RotateCw} onPress={() => void refresh()} />}>
          Les données n&apos;ont pas pu être chargées. Vérifie ta connexion puis réessaie.
        </Notice>
      );
    }
    if (!current || !content) return <Notice title="Aucune saison trouvée" action={reload} />;

    const players = getSeasonPlayers(current.year);
    if (player === null || !players.includes(player)) return <PlayerChoice players={players} onChoose={choosePlayer} />;

    const season = data.seasons.find((s) => s.year === pickedYear) ?? current;
    // Les onglets restent montés : on retrouve chacun là où on l'avait laissé
    const page = (id: AppTab) => (id === tab ? styles.flex : styles.hidden);

    return (
      <>
        <View style={styles.bar}>
          <Text size={20} weight={700} tracking="tight" color="#000000" style={styles.flex}>
            F1 Friends
          </Text>
          <Pressable
            onPress={() => setShowSettings(true)}
            accessibilityRole="button"
            accessibilityLabel={`${player}, ouvrir les réglages`}
            hitSlop={6}
            style={({ pressed }) => [styles.player, pressed && { backgroundColor: tw.slate[100] }]}
          >
            <PlayerDot color={getPlayerColor(player)} />
            <Label size={10} color={tw.slate[900]}>
              {player}
            </Label>
          </Pressable>
        </View>
        {error !== null ? (
          <Pressable style={styles.offline} onPress={() => void refresh()} accessibilityRole="button">
            <Text size={12} weight={700} color={tw.amber[700]}>
              Hors connexion : l&apos;affichage n&apos;est peut-être pas à jour. Réessayer
            </Text>
          </Pressable>
        ) : null}

        <View style={page("predictions")}>{predictionsTab(current, content.races, player)}</View>
        <View style={page("results")}>
          <Results
            key={season.year}
            season={season}
            seasons={data.seasons}
            content={data.content[season.year]}
            failed={error !== null}
            player={player}
            onChooseSeason={openSeason}
            onRefresh={refresh}
            onReacted={(round, target, reactions) => applyPrediction(season.year, round, target, { reactions })}
          />
        </View>
        <View style={page("champions")}>
          <Champions seasons={data.seasons} onOpenSeason={openSeason} />
        </View>

        <TabBar tab={tab} onChange={setPickedTab} />
        <SettingsSheet
          visible={showSettings}
          players={players}
          player={player}
          reminders={reminders === "on"}
          permissionDenied={reminders === "on" && !permission}
          onChoosePlayer={choosePlayer}
          onToggleReminders={(on) => void setReminders(on)}
          onClose={() => setShowSettings(false)}
        />
      </>
    );
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.flex, styles.root]}>
      <View style={[styles.flex, { paddingTop: insets.top }]}>{body()}</View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hidden: { display: "none" },
  center: { textAlign: "center" },
  root: { backgroundColor: white },
  bar: { height: 56, flexDirection: "row", alignItems: "center", paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: tw.slate[200] },
  player: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.lg, borderWidth: 1, borderColor: tw.slate[100], backgroundColor: tw.slate[50] },
  offline: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: tw.amber[50], borderBottomWidth: 1, borderBottomColor: tw.amber[100] },
  finished: { alignItems: "center", gap: 20, paddingTop: 24, paddingBottom: 40, borderBottomWidth: 1, borderBottomColor: tw.slate[100] },
  finishedText: { gap: 8 },
  trophy: { width: 64, height: 64, borderRadius: radius["2xl"], alignItems: "center", justifyContent: "center", backgroundImage: gradient.gold, boxShadow: shadow.lgOf(tw.amber[200]) },
  reminder: { gap: 16, padding: 20, borderRadius: radius["2xl"], borderWidth: 1, borderColor: tw.slate[200], backgroundColor: fade(tw.slate[50], 0.5) },
  actions: { flexDirection: "row", gap: 12 },
});
