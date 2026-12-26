import { useEffect, useState, type ReactNode } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import * as Haptics from "expo-haptics";
import { formatCountdown, getNextRaceFromList, getTeams, type Race } from "@shared/f1-data";
import type { PredictionHistory } from "@shared/storage";
import DriverList from "../components/DriverList";
import DriverPicker from "../components/DriverPicker";
import GrandPrixSheet from "../components/GrandPrixSheet";
import Text from "../components/Text";
import { Button, Label, Segmented } from "../components/ui";
import { countFilled, emptyDraft, errorDetail, sameDraft, TOP, type Draft } from "../data";
import { Check, ChevronDown, ChevronLeft, ChevronRight, History, Lock, Zap } from "../icons";
import { brand, fade, radius, shadow, tw, white } from "../theme";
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
  /** Modifications successives ; absent pour un essai. */
  history?: (round: number) => Promise<PredictionHistory[]>;
}

export default function Predictions({
  id,
  year,
  races,
  closed = false,
  predictions,
  editCounts = {},
  store,
  intro,
  onSaved,
}: {
  /** Identifie les brouillons gardés sur le téléphone ; `null` pour ne rien garder. */
  id: string | null;
  year: number;
  races: Race[];
  /** Saison terminée : consultation seule. */
  closed?: boolean;
  predictions: Record<number, Draft>;
  /** Nombre d'enregistrements de chaque prono, par manche. */
  editCounts?: Record<number, number>;
  store: PredictionStore;
  /** Affiché en haut de la page : saison terminée, essai, rappels… */
  intro?: ReactNode;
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

  const lock = <Lock size={10} color={tw.slate[400]} />;
  const tabs = [
    { id: "quali" as const, label: "Qualifs", detail: qualiLocked ? lock : `${countFilled(draft.quali)}/${TOP}` },
    { id: "race" as const, label: "Course", detail: raceLocked ? lock : `${countFilled(draft.race)}/${TOP}` },
    { id: "bet" as const, label: "Pari", detail: raceLocked ? lock : draft.bet.trim() ? "1/1" : "0/1" },
  ];

  return (
    <View style={styles.flex}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {intro}

        <View style={styles.header}>
          <View style={styles.title}>
            <View style={styles.kicker}>
              <View style={styles.bar} />
              <Text size={10} weight={900} upper tracking={0.4} color={fade(brand, 0.6)}>
                Pronostics
              </Text>
            </View>
            <Text size={36} weight={900} upper tracking="tighter" color={tw.slate[900]} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">
              {race.name}
            </Text>
            <View style={styles.chips}>
              <View style={[styles.chip, styles.chipRound]}>
                <Label size={10} color={tw.slate[500]}>
                  Round {race.round}
                </Label>
              </View>
              <View style={[styles.chip, styles.chipYear]}>
                <Label size={10} color={white}>
                  F1 {year}
                </Label>
              </View>
            </View>
          </View>
          <View style={styles.choice}>
            <Arrow direction="previous" race={races[raceIndex - 1]} onPress={goTo} />
            <Pressable style={styles.select} onPress={() => setShowRaces(true)} accessibilityRole="button" accessibilityHint="Ouvre le calendrier">
              <Text size={12} weight={900} upper tracking="wider" color={tw.slate[900]} style={styles.flex} numberOfLines={1}>
                R{race.round} • {race.name}
              </Text>
              <ChevronDown size={16} color={tw.slate[400]} />
            </Pressable>
            <Arrow direction="next" race={races[raceIndex + 1]} onPress={goTo} />
          </View>
        </View>

        {closed ? null : (
          <LockStatus
            key={race.round}
            race={race}
            qualiLocked={qualiLocked}
            raceLocked={raceLocked}
            editCount={editCounts[race.round] ?? 0}
            loadHistory={store.history}
          />
        )}

        <View style={styles.entry}>
          <Segmented options={tabs} value={tab} onChange={setTab} />
          {tab === "bet" ? (
            <Card title="Pari Spécial" locked={raceLocked}>
              <TextInput
                value={draft.bet}
                onChangeText={(bet) => change({ bet })}
                editable={!raceLocked && !saving}
                multiline
                placeholder="Intuition, abandon, pluie..."
                placeholderTextColor={tw.slate[300]}
                accessibilityLabel="Pari spécial"
                style={styles.bet}
              />
            </Card>
          ) : (
            <Card
              title={tab === "race" ? "Course" : "Qualifs"}
              detail="Top 10"
              locked={listLocked}
              action={
                tab === "race" && !raceLocked && countFilled(draft.quali) > 0 ? (
                  <Pressable onPress={copyQuali} hitSlop={12} accessibilityRole="button">
                    <Text size={9} weight={900} upper tracking="wider" color={brand}>
                      Dupliquer Qualifs ↷
                    </Text>
                  </Pressable>
                ) : null
              }
            >
              <DriverList
                // Une liste par GP et par onglet : pas d'animation d'une grille à l'autre
                key={`${race.round}-${list}`}
                positions={draft[list]}
                locked={listLocked || saving}
                onPick={setPicking}
                onReorder={(positions) => change({ [list]: positions })}
              />
            </Card>
          )}
          {raceLocked && !closed ? (
            <Text size={10} weight={900} upper tracking="widest" color={tw.rose[400]} style={styles.closed}>
              Ce Grand Prix est déjà en cours ou terminé. Les pronostics ne peuvent plus être modifiés.
            </Text>
          ) : null}
        </View>
      </ScrollView>

      {raceLocked ? null : dirty ? (
        <View style={styles.footer}>
          <Button large label={saving ? "Envoi..." : "Sauvegarder"} disabled={saving} onPress={() => void save()} />
        </View>
      ) : predictions[race.round] ? (
        <View style={[styles.footer, styles.success]}>
          <Check size={16} color={tw.emerald[600]} />
          <Label size={10} color={tw.emerald[600]}>
            Enregistré
          </Label>
        </View>
      ) : null}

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
      <Icon size={16} color={tw.slate[400]} />
    </Pressable>
  );
}

/** Carte d'une partie du prono : bandeau gris clair, puis la saisie. */
const Card = ({ title, detail, action, locked, children }: { title: string; detail?: string; action?: ReactNode; locked: boolean; children: ReactNode }) => (
  <View style={[styles.card, locked && styles.cardLocked]}>
    <View style={styles.cardHeader}>
      <Text size={11} weight={900} upper tracking={0.2} color={tw.slate[900]} accessibilityRole="header">
        {title}
      </Text>
      {detail && action ? <Label>{detail}</Label> : null}
      <View style={styles.flex} />
      {action ?? (detail ? <Label>{detail}</Label> : null)}
    </View>
    <View style={styles.cardBody}>{children}</View>
  </View>
);

/** Bandeau du compte à rebours : bleu avant les qualifs, orange avant la course, rose ensuite. */
function LockStatus({
  race,
  qualiLocked,
  raceLocked,
  editCount,
  loadHistory,
}: {
  race: Race;
  qualiLocked: boolean;
  raceLocked: boolean;
  editCount: number;
  loadHistory?: (round: number) => Promise<PredictionHistory[]>;
}) {
  const [history, setHistory] = useState<PredictionHistory[] | null>(null);
  const look = raceLocked ? BANNER.closed : qualiLocked ? BANNER.race : BANNER.quali;

  const toggleHistory = async () => {
    if (history) return setHistory(null);
    try {
      setHistory((await loadHistory?.(race.round)) ?? []);
    } catch (e) {
      Alert.alert("Historique indisponible", `Vérifie ta connexion puis réessaie.\n\n${errorDetail(e)}`.trim());
    }
  };

  return (
    <>
      <View style={[styles.banner, look.banner]}>
        <View style={styles.bannerMain}>
          <View style={[styles.bannerIcon, look.icon]}>
            {raceLocked ? <Lock size={28} color={tw.rose[500]} /> : <Zap size={28} color={white} />}
          </View>
          <View style={styles.shrink}>
            <Text size={9} weight={900} upper tracking={0.3} color={look.label}>
              {look.title}
            </Text>
            <Text size={24} weight={900} tracking="tight" tabular color={look.value} numberOfLines={1} adjustsFontSizeToFit>
              {raceLocked ? "Course commencée" : countdown(qualiLocked ? race.startDate : race.qualiDate)}
            </Text>
          </View>
        </View>
        <View style={styles.bannerAside}>
          {editCount > 0 && loadHistory ? (
            <Pressable onPress={() => void toggleHistory()} hitSlop={8} accessibilityRole="button" accessibilityState={{ expanded: history !== null }} style={styles.edits}>
              <History size={16} color={look.label} />
              <Label size={10} color={look.label}>
                {editCount} modif{editCount > 1 ? "s" : ""}
              </Label>
            </Pressable>
          ) : null}
          <View style={[styles.state, look.state]}>
            <Label size={10} color={look.stateText}>
              {look.stateLabel}
            </Label>
          </View>
        </View>
      </View>
      {history ? (
        <View style={styles.history}>
          <View style={styles.kicker}>
            <History size={14} color={tw.slate[800]} />
            <Label size={10} color={tw.slate[800]}>
              Historique
            </Label>
          </View>
          {[...history].reverse().map((h) => (
            <View key={h.timestamp} style={styles.historyRow}>
              <Text size={10} weight={700} color={tw.slate[400]} style={styles.flex}>
                #{h.editCount} - {h.changes}
              </Text>
              <Text size={10} weight={500} color={tw.slate[400]} style={styles.italic}>
                {new Date(h.timestamp).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </>
  );
}

const tile = { backgroundColor: fade(white, 0.1), borderColor: fade(white, 0.2) };

const BANNER = {
  quali: {
    title: "Clôture Pronos Qualifs",
    stateLabel: "Ouvert",
    banner: { backgroundColor: brand, borderColor: brand, boxShadow: shadow.xlOf(tw.blue[100]) },
    icon: tile,
    label: fade(white, 0.6),
    value: white,
    state: { backgroundColor: tw.emerald[50], borderColor: tw.emerald[100] },
    stateText: tw.emerald[600],
  },
  race: {
    title: "Clôture Pronos Course",
    stateLabel: "Course Seule",
    banner: { backgroundImage: `linear-gradient(to right, ${tw.amber[500]}, ${tw.amber[600]})`, borderColor: tw.amber[500], boxShadow: shadow.xlOf(tw.amber[100]) },
    icon: tile,
    label: tw.amber[200],
    value: white,
    state: { backgroundColor: tw.amber[100], borderColor: tw.amber[200] },
    stateText: tw.amber[700],
  },
  closed: {
    title: "Paris Clos",
    stateLabel: "Fermé",
    banner: { backgroundColor: tw.rose[50], borderColor: tw.rose[100], boxShadow: shadow.xlOf(tw.rose[50]) },
    icon: { backgroundColor: tw.rose[100], borderColor: tw.rose[200] },
    label: tw.rose[400],
    value: tw.rose[600],
    state: { backgroundColor: tw.rose[100], borderColor: tw.rose[200] },
    stateText: tw.rose[600],
  },
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  italic: { fontStyle: "italic" },
  content: { gap: 32, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32 },
  header: { gap: 24, paddingBottom: 32, borderBottomWidth: 1, borderBottomColor: tw.slate[100] },
  title: { gap: 8 },
  kicker: { flexDirection: "row", alignItems: "center", gap: 8 },
  bar: { width: 32, height: 4, backgroundColor: brand },
  chips: { flexDirection: "row", gap: 8, paddingTop: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.md },
  chipRound: { backgroundColor: tw.slate[50], borderWidth: 1, borderColor: tw.slate[200] },
  chipYear: { justifyContent: "center", backgroundColor: brand, boxShadow: shadow.lgOf(tw.blue[100]) },
  choice: { flexDirection: "row", gap: 8 },
  select: { flex: 1, height: 48, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, borderRadius: radius.xl, borderWidth: 1, borderColor: tw.slate[200], backgroundColor: white },
  arrow: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: radius.xl, borderWidth: 1, borderColor: tw.slate[200] },
  arrowOff: { opacity: 0.4 },
  banner: { gap: 20, padding: 24, borderRadius: radius["2xl"], borderWidth: 1 },
  bannerMain: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 24 },
  bannerIcon: { width: 56, height: 56, alignItems: "center", justifyContent: "center", borderRadius: radius.xl, borderWidth: 1 },
  bannerAside: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 24 },
  edits: { flexDirection: "row", alignItems: "center", gap: 8 },
  state: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.lg, borderWidth: 1 },
  history: { gap: 8, padding: 24, borderRadius: radius["2xl"], borderWidth: 1, borderColor: tw.slate[200], backgroundColor: tw.slate[50] },
  historyRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: radius.xl, borderWidth: 1, borderColor: tw.slate[100], backgroundColor: white, boxShadow: shadow.sm },
  entry: { gap: 16 },
  card: { borderRadius: radius["2xl"], borderWidth: 1, borderColor: tw.slate[200], backgroundColor: white, boxShadow: shadow.sm, overflow: "hidden" },
  cardLocked: { opacity: 0.7 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 16, backgroundColor: fade(tw.slate[50], 0.5), borderBottomWidth: 1, borderBottomColor: tw.slate[100] },
  cardBody: { padding: 12 },
  bet: { minHeight: 140, padding: 16, fontFamily: "Inter", fontSize: 12, fontWeight: 700, lineHeight: 18, color: tw.slate[600], textAlignVertical: "top", borderRadius: radius["2xl"], borderWidth: 1, borderColor: tw.slate[100], backgroundColor: tw.slate[50] },
  closed: { textAlign: "center", paddingTop: 16 },
  success: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  footer: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: tw.slate[100], backgroundColor: white },
});
