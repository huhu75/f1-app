import { Pressable, StyleSheet, View } from "react-native";
import { getPlayerColor } from "@shared/players";
import Text from "../components/Text";
import { Checkers, PlayerDot } from "../components/ui";
import { fade, radius, tw, white } from "../theme";

/** Premier lancement : le joueur est mémorisé, la question n'est plus posée ensuite. */
export default function PlayerChoice({ players, onChoose }: { players: string[]; onChoose: (name: string) => void }) {
  return (
    <View style={styles.root}>
      <View style={styles.card}>
        <Checkers strip />
        <View style={styles.body}>
          <Text size={10} weight={900} upper tracking={0.3} color={fade(white, 0.5)} style={styles.kicker}>
            F1 Friends
          </Text>
          <Text size={30} weight={900} upper tracking="tighter" color={white} accessibilityRole="header">
            Qui es-tu ?
          </Text>
          <Text size={14} color={fade(white, 0.6)} style={styles.text}>
            Tes pronostics seront enregistrés à ce nom. Tu pourras en changer dans les réglages.
          </Text>
          <View style={styles.list}>
            {players.map((name) => (
              <Pressable
                key={name}
                accessibilityRole="button"
                onPress={() => onChoose(name)}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: fade(white, 0.2) }]}
              >
                <PlayerDot color={getPlayerColor(name)} size={10} />
                <Text size={14} weight={900} upper tracking="widest" color={white}>
                  {name}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "center", padding: 16 },
  card: { borderRadius: radius["3xl"], backgroundColor: tw.slate[900], overflow: "hidden" },
  body: { padding: 28 },
  kicker: { marginBottom: 8 },
  text: { marginTop: 8 },
  list: { gap: 8, marginTop: 24 },
  row: { height: 48, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, borderRadius: radius.xl, backgroundColor: fade(white, 0.1) },
});
