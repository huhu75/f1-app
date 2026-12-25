import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as Haptics from "expo-haptics";
import { ChevronDown, ChevronLeft, ChevronRight, Lock } from "../icons";
import { formatCountdown, getNextRaceFromList, getTeams, type Race } from "@shared/f1-data";
import DriverList from "../components/DriverList";
import DriverPicker from "../components/DriverPicker";
import GrandPrixSheet from "../components/GrandPrixSheet";
import { Button, Segmented } from "../components/ui";
import { countFilled, emptyDraft, errorDetail, sameDraft, TOP, type Draft } from "../data";
import { colors, text } from "../theme";
import { useEdits } from "../useEdits";

type Tab = "quali" | "race" | "bet";

function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/** Onglet utile à l'ouverture d'un GP : la course dès que les qualifs sont closes. */
const defaultTab = (race: Race, now: Date): Tab =>
  now > race.qualiDate && now <= race.startDate ? "race" : "quali";

/** « 2 jours, 03h 12m », sans « 0 jours » le jour même ni « 1 jours ». */
const countdown = (target: Date): string =>
  formatCountdown(target).replace(/^0 jours, /, "").replace(/^1 jours/, "1 jour");

/** Où lire et écrire les pronos : la base en ligne, ou la mémoire du téléphone pour un essai. */
export interface PredictionStore {
  load: (round: number) => Promise<Draft>;
  save: (round: number, draft: Draft) => Promise<void>;
}

export default function Predictions({
  id,
  year,
  races,
  closed = false,
  predictions,
  store,
  onSaved,
}: {
  /** Identifie les brouillons gardés sur le téléphone ; `null` pour ne rien garder. */
  id: string | null;
  year: number;
  races: Race[];
  /** Saison terminée : consultation seule. */
  closed?: boolean;
  predictions: Record<number, Draft>;
  store: PredictionStore;
  onSaved: (round: number, saved: Draft) => void;
}) {
  const now = useNow(5_000);
  const teams = getTeams(year);

  const [round, setRound] = useState(() => (getNextRaceFromList(races) ?? races[0]).round);
  const [tab, setTab] = useState<Tab>(() => defaultTab(getNextRaceFromList(races) ?? races[0], now));
  const [edits, setEdits] = useEdits(id, races);
  const [picking, setPicking] = useState<number | null>(null);
  const [showRaces, setShowRaces] = useState(false);
  const [saving, setSaving] = useState(false);

  const raceIndex = Math.max(races.findIndex((r) => r.round === round), 0);
  const race = races[raceIndex];
  const qualiLocked = closed || now > race.qualiDate;
  const raceLocked = closed || now > race.startDate;

  const saved = predictions[race.round] ?? emptyDraft();
  const edit = edits[race.round];
  // Ce qui est verrouillé affiche toujours la version enregistrée, jamais un brouillon qui ne comptera pas
  const draft = !edit || raceLocked ? saved : qualiLocked ? { ...edit.draft, quali: saved.quali } : edit.draft;
  const dirty = !sameDraft(draft, saved);

  const change = (patch: Partial<Draft>) => {
    if (saving) return;
    setEdits((all) => {
      const current = all[race.round] ?? { draft: saved, base: saved };
      return { ...all, [race.round]: { ...current, draft: { ...current.draft, ...patch } } };
    });
  };
  const discard = () =>
    setEdits((all) => {
      const { [race.round]: _, ...rest } = all;
      return rest;
    });

  const list = tab === "race" ? "race" : "quali";
  const listLocked = list === "race" ? raceLocked : qualiLocked;

  const choose = (driver: string) => {
    if (picking === null || listLocked) return setPicking(null);
    const positions = [...draft[list]];
    const wasEmpty = positions[picking] === "";
    positions[picking] = driver;
    change({ [list]: positions });
    // En remplissage, on enchaîne sur la prochaine place libre sans refermer le panneau
    const after = positions.indexOf("", picking + 1);
    const next = after !== -1 ? after : positions.indexOf("");
    setPicking(wasEmpty && next !== -1 ? next : null);
  };

  const copyQuali = () => {
    const copy = () => change({ race: [...draft.quali] });
    if (countFilled(draft.race) === 0) return copy();
    Alert.alert("Remplacer le top 10 de la course ?", "Il reprendra ton top 10 des qualifs.", [
      { text: "Annuler", style: "cancel" },
      { text: "Remplacer", onPress: copy },
    ]);
  };

  const goTo = (target: number) => {
    const next = races.find((r) => r.round === target);
    if (next && target !== race.round) setTab(defaultTab(next, new Date()));
    setRound(target);
    setPicking(null);
    setShowRaces(false);
  };

  const save = async (overwrite = false) => {
    if (!edit) return;
    setSaving(true);
    try {
      // Relecture juste avant d'écrire : le prono a pu être modifié depuis le site ou un autre téléphone
      const current = await store.load(race.round);
      if (!overwrite && !sameDraft(current, edit.base) && !sameDraft(current, edit.draft)) {
        Alert.alert("Prono modifié ailleurs", "Une autre version a été enregistrée depuis que tu as commencé à modifier celle-ci.", [
          { text: "Annuler", style: "cancel" },
          {
            text: "Voir l'autre version",
            onPress: () => {
              discard();
              onSaved(race.round, current);
            },
          },
          { text: "Garder la mienne", onPress: () => void save(true) },
        ]);
        return;
      }

      const at = new Date();
      if (at > race.startDate) {
        Alert.alert("Pronos fermés", "La course a commencé, ce prono ne peut plus être modifié.");
        return;
      }
      // Qualifs commencées pendant la saisie : seuls la course et le pari sont enregistrés
      const qualiClosed = at > race.qualiDate;
      const next: Draft = qualiClosed ? { ...edit.draft, quali: current.quali } : edit.draft;
      await store.save(race.round, next);
      onSaved(race.round, next);
      discard();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (!sameDraft(next, edit.draft)) {
        Alert.alert("Qualifs déjà commencées", "Ton top 10 des qualifs n'a pas changé. La course et le pari sont enregistrés.");
      }
    } catch (e) {
      Alert.alert(
        "Prono non enregistré",
        `Vérifie ta connexion puis réessaie. Tes choix sont gardés sur ce téléphone.\n\n${errorDetail(e)}`.trim()
      );
    } finally {
      setSaving(false);
    }
  };

  const lock = <Lock size={12} color={colors.muted} />;
  const tabs = [
    { id: "quali" as const, label: "Qualifs", detail: qualiLocked ? lock : `${countFilled(draft.quali)}/${TOP}` },
    { id: "race" as const, label: "Course", detail: raceLocked ? lock : `${countFilled(draft.race)}/${TOP}` },
    { id: "bet" as const, label: "Pari", detail: raceLocked ? lock : draft.bet.trim() ? "1/1" : "0/1" },
  ];

  return (
    <View style={styles.flex}>
      <View style={styles.header}>
        <View style={styles.gpRow}>
          <Arrow direction="previous" race={races[raceIndex - 1]} onPress={goTo} />
          <Pressable style={styles.gp} onPress={() => setShowRaces(true)} accessibilityRole="button" accessibilityHint="Ouvre le calendrier">
            <View style={styles.gpTitle}>
              <Text style={[text.title, styles.shrink]} numberOfLines={1} adjustsFontSizeToFit>
                {race.name}
              </Text>
              <ChevronDown size={20} color={colors.muted} />
            </View>
            <Text style={text.small}>
              Manche {race.round} · {race.date_string}
            </Text>
          </Pressable>
          <Arrow direction="next" race={races[raceIndex + 1]} onPress={goTo} />
        </View>
        {closed ? null : <LockStatus race={race} qualiLocked={qualiLocked} raceLocked={raceLocked} />}
        <Segmented options={tabs} value={tab} onChange={setTab} />
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {tab === "bet" ? (
          <TextInput
            value={draft.bet}
            onChangeText={(bet) => change({ bet })}
            editable={!raceLocked && !saving}
            multiline
            placeholder="Intuition, abandon, pluie…"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Pari spécial"
            style={[styles.bet, raceLocked && styles.betLocked]}
          />
        ) : (
          <>
            <DriverList
              // Une liste par GP et par onglet : pas d'animation d'une grille à l'autre
              key={`${race.round}-${list}`}
              positions={draft[list]}
              locked={listLocked || saving}
              onPick={setPicking}
              onReorder={(positions) => change({ [list]: positions })}
            />
            {tab === "race" && !raceLocked && countFilled(draft.quali) > 0 ? (
              <Button label="Copier mon top 10 des qualifs" variant="quiet" onPress={copyQuali} style={styles.copy} />
            ) : null}
          </>
        )}
      </ScrollView>

      {raceLocked ? null : (
        <View style={styles.footer}>
          <Button
            label={dirty ? "Enregistrer mon prono" : predictions[race.round] ? "Prono enregistré" : "Rien à enregistrer"}
            disabled={!dirty}
            busy={saving}
            onPress={() => void save()}
          />
        </View>
      )}

      <DriverPicker
        title={list === "race" ? "Course" : "Qualifs"}
        teams={teams}
        positions={draft[list]}
        index={picking}
        onChoose={choose}
        onClose={() => setPicking(null)}
      />
      <GrandPrixSheet
        visible={showRaces}
        races={races}
        predictions={predictions}
        edits={edits}
        round={race.round}
        now={now}
        onChoose={goTo}
        onClose={() => setShowRaces(false)}
      />
    </View>
  );
}

function Arrow({
  direction,
  race,
  onPress,
}: {
  direction: "previous" | "next";
  race: Race | undefined;
  onPress: (round: number) => void;
}) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;
  return (
    <Pressable
      disabled={!race}
      onPress={() => race && onPress(race.round)}
      accessibilityRole="button"
      accessibilityLabel={direction === "previous" ? "Grand Prix précédent" : "Grand Prix suivant"}
      style={[styles.arrow, !race && styles.arrowOff]}
    >
      <Icon size={24} color={colors.ink} />
    </Pressable>
  );
}

function LockStatus({ race, qualiLocked, raceLocked }: { race: Race; qualiLocked: boolean; raceLocked: boolean }) {
  if (raceLocked) {
    return (
      <View style={[styles.lock, { backgroundColor: colors.roseSoft }]}>
        <Text style={[styles.lockText, { color: colors.rose }]}>Pronos fermés, la course a commencé</Text>
      </View>
    );
  }
  const target = qualiLocked ? race.startDate : race.qualiDate;
  const color = qualiLocked ? colors.amber : colors.blue;
  return (
    <View style={[styles.lock, { backgroundColor: qualiLocked ? colors.amberSoft : colors.blueSoft }]}>
      <Text style={[styles.lockText, { color }]}>{qualiLocked ? "La course se ferme dans" : "Les qualifs se ferment dans"}</Text>
      <Text style={[styles.lockText, styles.countdown, { color }]}>{countdown(target)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  header: { paddingHorizontal: 16, gap: 10, paddingBottom: 10 },
  gpRow: { flexDirection: "row", alignItems: "center" },
  gp: { flex: 1, alignItems: "center", paddingVertical: 4 },
  gpTitle: { flexDirection: "row", alignItems: "center", gap: 4 },
  arrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  arrowOff: { opacity: 0.2 },
  lock: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: 12,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  lockText: { fontSize: 14, fontWeight: "700" },
  countdown: { fontWeight: "900", fontVariant: ["tabular-nums"] },
  content: { paddingHorizontal: 16, paddingBottom: 16 },
  copy: { marginTop: 12 },
  bet: {
    minHeight: 160,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    padding: 16,
    fontSize: 16,
    lineHeight: 23,
    color: colors.ink,
    textAlignVertical: "top",
  },
  betLocked: { backgroundColor: colors.surface, color: colors.muted },
  footer: { paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white },
});
