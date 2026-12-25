import { Linking, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Check } from "../icons";
import { getPlayerColor } from "@shared/players";
import { colors, text } from "../theme";
import { Button, Sheet } from "./ui";

/** Réglages du téléphone : joueur et rappels. */
export default function SettingsSheet({
  visible,
  players,
  player,
  reminders,
  permissionDenied,
  onChoosePlayer,
  onToggleReminders,
  onClose,
}: {
  visible: boolean;
  players: string[];
  player: string;
  reminders: boolean;
  /** Rappels voulus, mais notifications refusées dans les réglages du téléphone. */
  permissionDenied: boolean;
  onChoosePlayer: (name: string) => void;
  onToggleReminders: (on: boolean) => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title="Réglages" onClose={onClose}>
      <Text style={styles.label}>Joueur</Text>
      <View style={styles.group}>
        {players.map((name, i) => (
          <Pressable
            key={name}
            onPress={() => onChoosePlayer(name)}
            accessibilityRole="radio"
            accessibilityState={{ checked: name === player }}
            style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && { backgroundColor: colors.surface }]}
          >
            <View style={[styles.dot, { backgroundColor: getPlayerColor(name) }]} />
            <Text style={[text.strong, styles.flex]}>{name}</Text>
            {name === player ? <Check size={20} color={colors.blue} /> : null}
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Rappels</Text>
      <View style={styles.group}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={text.strong}>Avant les qualifs</Text>
            <Text style={text.small}>24 h et 2 h avant, tant que ton prono n&apos;est pas complet</Text>
          </View>
          <Switch
            value={reminders}
            onValueChange={onToggleReminders}
            trackColor={{ true: colors.blue }}
            thumbColor={colors.white}
            accessibilityLabel="Rappels avant les qualifs"
          />
        </View>
      </View>
      {permissionDenied ? (
        <View style={styles.denied}>
          <Text style={text.small}>Les notifications de F1 Friends sont bloquées sur ce téléphone.</Text>
          <Button label="Ouvrir les réglages du téléphone" variant="quiet" onPress={() => void Linking.openSettings()} />
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { fontSize: 13, fontWeight: "700", color: colors.muted, marginTop: 8, marginBottom: 6 },
  group: { borderWidth: 1, borderColor: colors.line, borderRadius: 14, overflow: "hidden", marginBottom: 12 },
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  dot: { width: 12, height: 12, borderRadius: 6 },
  denied: { gap: 10 },
});
