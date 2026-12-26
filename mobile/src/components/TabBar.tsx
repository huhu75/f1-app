import { useEffect, useState } from "react";
import { Keyboard, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChartLine, ListOrdered, Trophy } from "../icons";
import { brand, tw, white } from "../theme";
import Text from "./Text";

export type AppTab = "predictions" | "results" | "champions";

const TABS = [
  { id: "predictions", label: "Pronostics", Icon: ListOrdered },
  { id: "results", label: "Résultats", Icon: ChartLine },
  { id: "champions", label: "Palmarès", Icon: Trophy },
] as const;

/** Menu du site, en bas de l'écran. */
export default function TabBar({ tab, onChange }: { tab: AppTab; onChange: (tab: AppTab) => void }) {
  const insets = useSafeAreaInsets();
  const [typing, setTyping] = useState(false);

  // Clavier ouvert, la barre laisse sa place à la saisie
  useEffect(() => {
    const subscriptions = [
      Keyboard.addListener("keyboardDidShow", () => setTyping(true)),
      Keyboard.addListener("keyboardDidHide", () => setTyping(false)),
    ];
    return () => subscriptions.forEach((s) => s.remove());
  }, []);

  if (typing) return null;
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]} accessibilityRole="tablist">
      {TABS.map(({ id, label, Icon }) => {
        const selected = id === tab;
        const color = selected ? brand : tw.slate[400];
        return (
          <Pressable key={id} onPress={() => onChange(id)} accessibilityRole="tab" accessibilityState={{ selected }} style={styles.tab}>
            <Icon size={20} color={color} strokeWidth={selected ? 2.5 : 2} />
            <Text size={9} weight={900} upper tracking="widest" color={color}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", borderTopWidth: 1, borderTopColor: tw.slate[200], backgroundColor: white },
  tab: { flex: 1, minHeight: 56, alignItems: "center", justifyContent: "center", gap: 4 },
});
