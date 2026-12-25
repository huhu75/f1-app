import { StyleSheet } from "react-native";

/** Palette du site (Tailwind slate + bleu F1 Friends). */
export const colors = {
  blue: "#2b62e3",
  blueSoft: "#eff4ff",
  ink: "#0f172a",
  body: "#334155",
  muted: "#64748b",
  line: "#e2e8f0",
  surface: "#f8fafc",
  white: "#ffffff",
  amber: "#b45309",
  amberSoft: "#fef3c7",
  rose: "#be123c",
  roseSoft: "#fff1f2",
  green: "#047857",
  greenSoft: "#ecfdf5",
  gold: "#fbbf24",
  goldInk: "#451a03",
};

/** Précision d'un prono, du plus juste au plus loin (une seule teinte, contrastes vérifiés). */
export const accuracyColors = ["#1e3a8a", "#2b62e3", "#6f9bf0", "#9fb6e6"];

export const text = StyleSheet.create({
  title: { fontSize: 26, fontWeight: "900", letterSpacing: -0.8, color: colors.ink },
  heading: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3, color: colors.ink },
  body: { fontSize: 15, lineHeight: 21, color: colors.muted },
  strong: { fontSize: 15, fontWeight: "700", color: colors.ink },
  small: { fontSize: 13, color: colors.muted },
});

/** Colonnes étroites : le texte y grandit peu avec les réglages du téléphone, sinon il serait coupé. */
export const compact = { maxFontSizeMultiplier: 1.1 };
