import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "../icons";
import { colors, compact, text } from "../theme";

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  busy = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "quiet";
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const primary = variant === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.primary : styles.quiet,
        (disabled || pressed) && styles.dimmed,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={primary ? colors.white : colors.blue} />
      ) : (
        <Text style={[styles.buttonLabel, { color: primary ? colors.white : colors.blue }]}>{label}</Text>
      )}
    </Pressable>
  );
}

/** Message centré plein écran : erreur, saison terminée, calendrier vide… */
export function Notice({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <View style={styles.notice}>
      <Text style={[text.title, styles.center]}>{title}</Text>
      {children ? <Text style={[text.body, styles.center]}>{children}</Text> : null}
      {action}
    </View>
  );
}

export function Loader() {
  return (
    <View style={styles.notice}>
      <ActivityIndicator size="large" color={colors.blue} accessibilityLabel="Chargement" />
    </View>
  );
}

/** Choix entre quelques vues, sur une ligne. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; detail?: ReactNode }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <View style={styles.segments} accessibilityRole="tablist">
      {options.map(({ id, label, detail }) => {
        const selected = id === value;
        return (
          <Pressable
            key={id}
            onPress={() => onChange(id)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.segment, selected && styles.segmentSelected]}
          >
            <Text {...compact} style={[styles.segmentLabel, selected && { color: colors.ink }]}>
              {label}
            </Text>
            {typeof detail === "string" ? (
              <Text {...compact} style={styles.segmentDetail}>
                {detail}
              </Text>
            ) : (
              detail
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Pastille de la couleur d'un joueur. */
export const PlayerDot = ({ color, size = 10 }: { color: string; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
);

/** Panneau qui monte du bas de l'écran. */
export function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fermer" />
        <View style={[styles.sheet, { marginTop: insets.top + 24 }]}>
          <View style={styles.sheetHeader}>
            <Text style={[text.heading, styles.flex]} accessibilityRole="header">
              {title}
            </Text>
            <Pressable onPress={onClose} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel="Fermer">
              <X size={20} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 16 }}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: "center" },
  button: { minHeight: 48, borderRadius: 12, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" },
  primary: { backgroundColor: colors.blue },
  quiet: { backgroundColor: colors.blueSoft },
  dimmed: { opacity: 0.5 },
  buttonLabel: { fontSize: 15, fontWeight: "800" },
  notice: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 32 },
  segments: { flexDirection: "row", backgroundColor: "#f1f5f9", borderRadius: 12, padding: 3 },
  segment: { flex: 1, minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, borderRadius: 10 },
  segmentSelected: { backgroundColor: colors.white, elevation: 1, shadowColor: colors.ink, shadowOpacity: 0.08, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  segmentLabel: { fontSize: 14, fontWeight: "800", color: colors.muted },
  segmentDetail: { fontSize: 12, fontWeight: "700", color: colors.muted, fontVariant: ["tabular-nums"] },
  sheetRoot: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(15, 23, 42, 0.45)" },
  backdrop: { ...StyleSheet.absoluteFill },
  sheet: { flexShrink: 1, backgroundColor: colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  sheetHeader: { flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 8, paddingVertical: 8 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
