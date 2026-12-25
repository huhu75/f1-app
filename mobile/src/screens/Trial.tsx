import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Race } from "@shared/f1-data";
import { Button } from "../components/ui";
import { emptyDraft, type Draft } from "../data";
import { colors, text } from "../theme";
import Predictions from "./Predictions";

const DAY_MS = 24 * 60 * 60 * 1000;

function trialRace(season: number): Race {
  const qualiDate = new Date(Date.now() + 2 * DAY_MS);
  const startDate = new Date(Date.now() + 3 * DAY_MS);
  return {
    season,
    round: 1,
    name: "GP d'essai",
    date_string: "essai",
    quali_start: qualiDate.toISOString(),
    race_start: startDate.toISOString(),
    qualiDate,
    startDate,
  };
}

/** Saisie d'un prono fictif hors saison. Tout reste en mémoire, rien n'est envoyé. */
export default function Trial({ year, onClose }: { year: number; onClose: () => void }) {
  const [races] = useState(() => [trialRace(year)]);
  const [saved, setSaved] = useState<Record<number, Draft>>({});

  return (
    <>
      <View style={styles.banner}>
        <Text style={[text.small, styles.message]}>Essai : ce prono n&apos;est pas envoyé et ne compte pas.</Text>
        <Button label="Quitter" variant="quiet" onPress={onClose} />
      </View>
      <Predictions
        id={null}
        year={year}
        races={races}
        predictions={saved}
        store={{ load: async (round) => saved[round] ?? emptyDraft(), save: async () => {} }}
        onSaved={(round, draft) => setSaved((all) => ({ ...all, [round]: draft }))}
      />
    </>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  message: { flex: 1, color: colors.body },
});
