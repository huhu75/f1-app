import { Linking, Pressable, StyleSheet, Switch, View } from "react-native";
import { getPlayerColor } from "@shared/players";
import { Check } from "../icons";
import { brand, radius, shadow, tw, white } from "../theme";
import Text from "./Text";
import { Button, Label, PlayerDot, Sheet } from "./ui";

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
    <Sheet visible={visible} title="Réglages" subtitle="Joueur et rappels" onClose={onClose}>
      <View style={styles.root}>
        <View style={styles.section}>
          <Label>Joueur</Label>
          {players.map((name) => {
            const checked = name === player;
            return (
              <Pressable
                key={name}
                onPress={() => onChoosePlayer(name)}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                style={({ pressed }) => [styles.row, checked && styles.checked, pressed && styles.pressed]}
              >
                <PlayerDot color={getPlayerColor(name)} size={10} />
                <Text size={12} weight={900} upper tracking="widest" color={checked ? tw.slate[900] : tw.slate[400]} style={styles.flex}>
                  {name}
                </Text>
                {checked ? <Check size={16} color={brand} strokeWidth={3} /> : null}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.section}>
          <Label>Rappels</Label>
          <View style={[styles.row, styles.checked]}>
            <View style={styles.flex}>
              <Text size={12} weight={700} color={tw.slate[700]}>
                Avant les qualifs
              </Text>
              <Text size={10} weight={500} color={tw.slate[400]}>
                24 h et 2 h avant, tant que ton prono n&apos;est pas complet
              </Text>
            </View>
            <Switch
              value={reminders}
              onValueChange={onToggleReminders}
              trackColor={{ true: brand, false: tw.slate[200] }}
              thumbColor={white}
              accessibilityLabel="Rappels avant les qualifs"
            />
          </View>
          {permissionDenied ? (
            <>
              <Text size={12} color={tw.slate[500]}>
                Les notifications de F1 Friends sont bloquées sur ce téléphone.
              </Text>
              <Button label="Ouvrir les réglages" variant="outline" onPress={() => void Linking.openSettings()} />
            </>
          ) : null}
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { gap: 24 },
  section: { gap: 8 },
  row: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.xl, borderWidth: 1, borderColor: tw.slate[100], backgroundColor: tw.slate[50] },
  checked: { borderColor: tw.slate[200], backgroundColor: white, boxShadow: shadow.sm },
  pressed: { backgroundColor: tw.slate[100] },
});
