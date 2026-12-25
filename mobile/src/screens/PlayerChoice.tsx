import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronRight } from "../icons";
import { getPlayerColor } from "@shared/players";
import { colors, text } from "../theme";

/** Premier lancement : le joueur est mémorisé, la question n'est plus posée ensuite. */
export default function PlayerChoice({ players, onChoose }: { players: string[]; onChoose: (name: string) => void }) {
  return (
    <View style={styles.root}>
      <Text style={text.title}>Qui es-tu ?</Text>
      <Text style={text.body}>Tes pronos seront enregistrés à ce nom. Tu pourras en changer dans les réglages.</Text>
      <View style={styles.list}>
        {players.map((name) => (
          <Pressable
            key={name}
            accessibilityRole="button"
            onPress={() => onChoose(name)}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}
          >
            <View style={[styles.avatar, { backgroundColor: getPlayerColor(name) }]}>
              <Text style={styles.initial}>{name[0]}</Text>
            </View>
            <Text style={[text.heading, styles.name]}>{name}</Text>
            <ChevronRight size={20} color={colors.muted} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "center", padding: 24, gap: 8 },
  list: { gap: 10, marginTop: 20 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
  },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  initial: { color: colors.white, fontSize: 17, fontWeight: "800" },
  name: { flex: 1 },
});
