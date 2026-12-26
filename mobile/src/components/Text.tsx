import { Text as NativeText, type ColorValue, type TextProps } from "react-native";

/** Interlignes Tailwind des tailles nommées (`text-xs`, `text-xl`…). Les autres héritent de 1,5. */
const LEADING: Record<number, number> = { 12: 16, 14: 20, 16: 24, 18: 28, 20: 28, 24: 32, 30: 36, 36: 40, 48: 48 };

/** `tracking-tighter`, `tracking-widest`… en fraction de la taille du texte. */
export const TRACKING = { tighter: -0.05, tight: -0.025, wider: 0.05, widest: 0.1 } as const;

export interface TypeProps {
  /** Taille en px du site. À omettre dans un texte imbriqué, qui hérite de son parent. */
  size?: number;
  /** `font-medium` 500, `font-bold` 700, `font-black` 900. */
  weight?: 400 | 500 | 700 | 900;
  color?: ColorValue;
  /** `uppercase`. */
  upper?: boolean;
  /** Espacement des lettres : nom Tailwind ou valeur en em. Demande `size`. */
  tracking?: keyof typeof TRACKING | number;
  /** Interligne en px, si ce n'est pas celui de la taille. */
  leading?: number;
  /** `tabular-nums`. */
  tabular?: boolean;
}

/** Texte du site : police Inter, avec les réglages des classes Tailwind. */
export default function Text({ size, weight, color, upper, tracking, leading, tabular, style, ...props }: TextProps & TypeProps) {
  const em = typeof tracking === "string" ? TRACKING[tracking] : tracking;
  return (
    <NativeText
      // Les libellés du site sont petits et serrés : au-delà, ils seraient coupés
      maxFontSizeMultiplier={1.2}
      {...props}
      style={[
        { fontFamily: "Inter", includeFontPadding: false },
        size !== undefined && { fontSize: size, lineHeight: leading ?? LEADING[size] ?? Math.round(size * 1.5) },
        weight !== undefined && { fontWeight: weight },
        color !== undefined && { color },
        upper && { textTransform: "uppercase" },
        em !== undefined && size !== undefined && { letterSpacing: em * size },
        tabular && { fontVariant: ["tabular-nums"] },
        style,
      ]}
    />
  );
}
