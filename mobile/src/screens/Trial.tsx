import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { Race } from "@shared/f1-data";
import Text from "../components/Text";
import { Button, Label } from "../components/ui";
import { emptyDraft, type Draft } from "../data";
import { radius, tw } from "../theme";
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
    <Predictions
      id={null}
      year={year}
      races={races}
      predictions={saved}
      store={{ load: async (round) => saved[round] ?? emptyDraft(), save: async () => {} }}
      onSaved={(round, draft) => setSaved((all) => ({ ...all, [round]: draft }))}
      intro={
        <View style={styles.banner}>
          <View style={styles.message}>
            <Label size={10} color={tw.amber[600]}>
              Mode essai
            </Label>
            <Text size={12} color={tw.slate[500]}>
              Ce prono n&apos;est pas envoyé et ne compte pas.
            </Text>
          </View>
          <Button label="Quitter" variant="outline" onPress={onClose} />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: radius["2xl"], borderWidth: 1, borderColor: tw.amber[100], backgroundColor: tw.amber[50] },
  message: { flex: 1 },
});
