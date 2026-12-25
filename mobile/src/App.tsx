import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState, BackHandler, KeyboardAvoidingView, Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { getPlayerColor, getSeasonPlayers } from "@shared/players";
import { storageService, type Season } from "@shared/storage";
import SettingsSheet from "./components/SettingsSheet";
import TabBar, { type AppTab } from "./components/TabBar";
import { Button, Loader, Notice } from "./components/ui";
import { isComplete, loadDraft, toDraft, type Draft, type SeasonContent } from "./data";
import { loadPreferences, savePlayer, saveReminders, type Preferences } from "./preferences";
import { hasReminderPermission, planReminders, requestReminderPermission, syncReminders } from "./reminders";
import Champions from "./screens/Champions";
import PlayerChoice from "./screens/PlayerChoice";
import Predictions from "./screens/Predictions";
import Results from "./screens/Results";
import Trial from "./screens/Trial";
import { colors, text } from "./theme";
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

  const reload = <Button label="Actualiser" variant="quiet" onPress={() => void refresh()} />;

  const predictionsTab = (season: Season, races: SeasonContent["races"], name: string) => {
    if (trial) return <Trial year={season.year} onClose={() => setTrial(false)} />;
    if (races.length === 0) {
      return (
        <Notice title={`Saison ${season.year}`} action={reload}>
          Le calendrier n&apos;est pas encore renseigné. Les pronos ouvriront dès que les Grands Prix seront ajoutés.
        </Notice>
      );
    }
    const finished = season.status === "finished";
    return (
      <>
        {finished ? (
          <View style={styles.card}>
            <Text style={[text.strong, { color: colors.body }]}>
              Tes pronos {season.year}, en lecture seule. La saisie rouvrira avec la saison {season.year + 1}.
            </Text>
            <Button label="Essayer la saisie" variant="quiet" onPress={() => setTrial(true)} />
          </View>
        ) : null}
        {!finished && reminders === null ? (
          <View style={styles.card}>
            <Text style={[text.strong, { color: colors.body }]}>Un rappel avant la clôture des qualifs ?</Text>
            <View style={styles.actions}>
              <Button label="Activer" onPress={() => void setReminders(true)} style={styles.flex} />
              <Button label="Non merci" variant="quiet" onPress={() => void setReminders(false)} style={styles.flex} />
            </View>
          </View>
        ) : null}
        <Predictions
          key={`${season.year}-${name}`}
          id={`${season.year}_${name}`}
          year={season.year}
          races={races}
          closed={finished}
          predictions={drafts}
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
          }}
          onSaved={(round, saved) =>
            applyPrediction(season.year, round, name, {
              qualiPositions: saved.quali,
              racePositions: saved.race,
              specialBet: saved.bet,
            })
          }
        />
      </>
    );
  };

  const body = () => {
    if (!preferences) return <Loader />;
    if (!data) {
      if (error === null) return <Loader />;
      return (
        <Notice title="Connexion impossible" action={<Button label="Réessayer" onPress={() => void refresh()} />}>
          Les données n&apos;ont pas pu être chargées. Vérifie ta connexion puis réessaie.
          {error ? `\n\n${error}` : ""}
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
          <Text style={[text.heading, styles.flex]}>F1 Friends</Text>
          <Pressable
            onPress={() => setShowSettings(true)}
            accessibilityRole="button"
            accessibilityLabel={`${player}, ouvrir les réglages`}
            style={({ pressed }) => [styles.player, pressed && { backgroundColor: colors.surface }]}
          >
            <View style={[styles.dot, { backgroundColor: getPlayerColor(player) }]} />
            <Text style={text.strong}>{player}</Text>
          </Pressable>
        </View>
        {error !== null ? (
          <Pressable style={styles.offline} onPress={() => void refresh()} accessibilityRole="button">
            <Text style={styles.offlineText}>Hors connexion : l&apos;affichage n&apos;est peut-être pas à jour. Réessayer</Text>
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
  root: { backgroundColor: colors.white },
  bar: { flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 8, minHeight: 48 },
  player: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, borderRadius: 12 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  offline: { backgroundColor: colors.amberSoft, paddingHorizontal: 16, paddingVertical: 10, marginBottom: 10 },
  offlineText: { fontSize: 13, fontWeight: "700", color: colors.amber },
  card: { marginHorizontal: 16, marginBottom: 8, padding: 14, gap: 10, borderRadius: 14, borderWidth: 1, borderColor: colors.line },
  actions: { flexDirection: "row", gap: 8 },
});
