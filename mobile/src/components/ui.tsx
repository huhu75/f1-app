import { useEffect, type ComponentType, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Defs, Pattern, Rect } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { PlayerFlairProfile } from "@shared/scoring";
import { LoaderCircle, WifiOff, X } from "../icons";
import { badgeColors, brand, fade, radius, shadow, tw, white } from "../theme";
import Text from "./Text";

type Icon = ComponentType<{ size?: number; color?: string; fill?: string }>;

const VARIANTS = {
  /** « Sauvegarder », « Voir les résultats ». */
  primary: { backgroundColor: brand, boxShadow: shadow.lgOf(tw.blue[200]), color: white },
  /** « Voir son Wrapped ». */
  dark: { backgroundColor: tw.slate[900], boxShadow: undefined, color: white },
  /** « Annuler ». */
  outline: { backgroundColor: white, boxShadow: undefined, color: tw.slate[500] },
};

export function Button({
  label,
  onPress,
  variant = "primary",
  Icon,
  disabled = false,
  large = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: keyof typeof VARIANTS;
  Icon?: Icon;
  disabled?: boolean;
  /** Bouton de bas de page du site : plus haut, lettres plus espacées. */
  large?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { color, ...look } = VARIANTS[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        large && styles.buttonLarge,
        look,
        variant === "outline" && styles.buttonOutline,
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      {Icon ? <Icon size={16} color={color} /> : null}
      <Text size={large ? 12 : 11} weight={900} upper tracking={large ? 0.2 : "widest"} color={color} style={styles.center}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Titre de page : grandes majuscules, trait de couleur et sous-titre espacé. */
export function PageHeader({
  title,
  kicker,
  bar = brand,
  kickerColor = fade(brand, 0.6),
  children,
}: {
  title: string;
  kicker: string;
  bar?: string;
  kickerColor?: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.pageHeader}>
      <View style={styles.pageTitle}>
        <Text size={36} weight={900} upper tracking="tighter" color={tw.slate[900]} accessibilityRole="header">
          {title}
        </Text>
        <View style={styles.kicker}>
          <View style={[styles.bar, { backgroundColor: bar }]} />
          <Text size={10} weight={900} upper tracking={0.3} color={kickerColor} style={styles.shrink}>
            {kicker}
          </Text>
        </View>
      </View>
      {children}
    </View>
  );
}

/** Petit libellé gris en majuscules, au-dessus d'une valeur ou d'un titre. */
export const Label = ({ children, size = 9, color = tw.slate[400] }: { children: ReactNode; size?: number; color?: string }) => (
  <Text size={size} weight={900} upper tracking="widest" color={color}>
    {children}
  </Text>
);

/** Message centré : erreur, calendrier vide… */
export function Notice({
  title,
  children,
  detail,
  Icon = WifiOff,
  action,
}: {
  title: string;
  children?: ReactNode;
  /** Détail technique de l'erreur. */
  detail?: string;
  Icon?: Icon;
  action?: ReactNode;
}) {
  return (
    <View style={styles.notice}>
      <Icon size={40} color={tw.slate[300]} />
      <Text size={14} weight={900} upper tracking="tight" color={tw.slate[900]} style={styles.center}>
        {title}
      </Text>
      {children ? (
        <Text size={12} color={tw.slate[500]} style={styles.center}>
          {children}
        </Text>
      ) : null}
      {detail ? (
        <Text size={10} color={tw.slate[400]} style={[styles.center, styles.mono]}>
          {detail}
        </Text>
      ) : null}
      {action}
    </View>
  );
}

export function Loader({ label = "Chargement..." }: { label?: string }) {
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.set(withRepeat(withTiming(360, { duration: 1000, easing: Easing.linear }), -1));
  }, [turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));
  return (
    <View style={styles.notice}>
      <Animated.View style={spin}>
        <LoaderCircle size={40} color={tw.slate[200]} />
      </Animated.View>
      <Label size={10}>{label}</Label>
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
            <Label size={10} color={selected ? tw.slate[900] : tw.slate[400]}>
              {label}
            </Label>
            {typeof detail === "string" ? (
              <Text size={9} weight={700} tabular color={tw.slate[400]}>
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
export const PlayerDot = ({ color, size = 8 }: { color: string; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
);

/** Profil de pronostiqueur : « 🏁 Le Maître de la Course ». */
export function ProfileBadge({ profile }: { profile: PlayerFlairProfile }) {
  const { bg, text, border } = badgeColors(profile.badgeClass);
  return (
    <View style={[styles.profile, { backgroundColor: bg, borderColor: border }]}>
      <Text size={9}>{profile.icon}</Text>
      <Text size={9} weight={900} upper tracking="wider" color={text}>
        {profile.title}
      </Text>
    </View>
  );
}

/** Damier des cartes sombres, à droite ou en bandeau. À placer dans une carte `overflow: "hidden"`. */
export const Checkers = ({ strip = false, cell = strip ? 6 : 8 }: { strip?: boolean; cell?: number }) => (
  <View style={strip ? styles.checkersStrip : styles.checkers} pointerEvents="none">
    <Svg width="100%" height="100%">
      <Defs>
        <Pattern id="damier" width={cell * 2} height={cell * 2} patternUnits="userSpaceOnUse">
          <Rect x={cell} y={0} width={cell} height={cell} fill={white} />
          <Rect x={0} y={cell} width={cell} height={cell} fill={white} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#damier)" />
    </Svg>
  </View>
);

/** Panneau qui monte du bas de l'écran : les fenêtres du site, adaptées au téléphone. */
export function Sheet({
  visible,
  title,
  subtitle,
  header,
  onClose,
  children,
}: {
  visible: boolean;
  title?: string;
  subtitle?: string;
  /** Remplace le titre dans le bandeau. Sans titre ni bandeau, seule la croix flotte sur le contenu. */
  header?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const banner =
    header ??
    (title ? (
      <View style={styles.flex}>
        <Text size={20} weight={900} upper tracking="tight" color={tw.slate[900]} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Label>{subtitle}</Label> : null}
      </View>
    ) : null);
  const close = (
    <Pressable onPress={onClose} hitSlop={8} style={[styles.close, !banner && styles.closeFloating]} accessibilityRole="button" accessibilityLabel="Fermer">
      <X size={16} color={tw.slate[400]} />
    </Pressable>
  );
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fermer" />
        <View style={[styles.sheet, { marginTop: insets.top + 16 }]}>
          {banner ? (
            <View style={styles.sheetHeader}>
              {banner}
              {close}
            </View>
          ) : null}
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24 }}>{children}</ScrollView>
          {banner ? null : close}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { textAlign: "center" },
  mono: { fontFamily: "monospace" },
  button: { minHeight: 48, flexDirection: "row", gap: 8, borderRadius: radius.xl, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },
  buttonLarge: { minHeight: 56 },
  buttonOutline: { borderWidth: 1, borderColor: tw.slate[200] },
  disabled: { opacity: 0.5, boxShadow: undefined },
  pressed: { opacity: 0.85 },
  pageHeader: { gap: 24, paddingTop: 16, paddingBottom: 32, borderBottomWidth: 1, borderBottomColor: tw.slate[50] },
  pageTitle: { gap: 8 },
  kicker: { flexDirection: "row", alignItems: "center", gap: 8 },
  bar: { width: 48, height: 4, borderRadius: 2 },
  notice: { flex: 1, minHeight: 320, alignItems: "center", justifyContent: "center", gap: 16, padding: 32 },
  segments: { flexDirection: "row", gap: 4, padding: 4, backgroundColor: tw.slate[50], borderWidth: 1, borderColor: tw.slate[100], borderRadius: radius.xl },
  segment: { flex: 1, minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: radius.lg, borderWidth: 1, borderColor: "transparent" },
  segmentSelected: { backgroundColor: white, borderColor: tw.slate[200], boxShadow: shadow.sm },
  profile: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, borderWidth: 1, boxShadow: shadow.xs },
  checkers: { position: "absolute", right: 0, top: 0, bottom: 0, width: 96, opacity: 0.1 },
  checkersStrip: { height: 24, opacity: 0.2 },
  sheetRoot: { flex: 1, justifyContent: "flex-end", backgroundColor: fade(tw.slate[900], 0.3) },
  backdrop: { ...StyleSheet.absoluteFill },
  sheet: { flexShrink: 1, backgroundColor: white, borderTopLeftRadius: radius["3xl"], borderTopRightRadius: radius["3xl"], overflow: "hidden" },
  sheetHeader: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 16, backgroundColor: fade(tw.slate[50], 0.5), borderBottomWidth: 1, borderBottomColor: tw.slate[100] },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: tw.slate[100] },
  closeFloating: { position: "absolute", top: 20, right: 20 },
});
