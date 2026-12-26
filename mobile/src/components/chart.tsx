import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Line } from "react-native-svg";
import { fade, radius, shadow, tw, white } from "../theme";
import Text from "./Text";
import { Label } from "./ui";

/** Zone de dessin des graphiques du site (Recharts, 212 px de haut). */
export const CHART = { height: 212, top: 10, right: 15, bottom: 30, left: 40 };
const plotBottom = CHART.height - CHART.bottom;

/** Ordonnée d'une valeur, sur une échelle de 0 à `max`. */
export const yOf = (value: number, max: number): number => CHART.top + (1 - value / max) * (plotBottom - CHART.top);

/** Lignes horizontales pointillées ; à placer dans un `Svg`. */
export const GridLines = ({ ticks, width }: { ticks: number[]; width: number }) => {
  const max = ticks[ticks.length - 1];
  return ticks.map((tick) => (
    <Line
      key={tick}
      x1={CHART.left}
      x2={width - CHART.right}
      y1={yOf(tick, max)}
      y2={yOf(tick, max)}
      stroke={tw.slate[100]}
      strokeWidth={1}
      strokeDasharray="4 4"
    />
  ));
};

/** Graduations : en `Text` plutôt qu'en SVG, pour garder la police Inter. */
export function AxisLabels({ ticks, unit = "", xs }: { ticks: number[]; unit?: string; xs: { x: number; label: string }[] }) {
  const max = ticks[ticks.length - 1];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {ticks.map((tick) => (
        <View key={tick} style={[styles.yLabel, { top: yOf(tick, max) - 7 }]}>
          <Text size={9} weight={900} leading={14} color={tw.slate[400]} maxFontSizeMultiplier={1}>
            {tick}
            {unit}
          </Text>
        </View>
      ))}
      {xs.map(({ x, label }) => (
        <View key={label} style={[styles.xLabel, { left: x - 40 }]}>
          <Text size={10} weight={900} color={tw.slate[500]} maxFontSizeMultiplier={1}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Titre d'un graphique : petit libellé gris puis grand titre, et sa légende. */
export const ChartHeader = ({ kicker, title, legend }: { kicker: string; title: string; legend: { label: string; color: string; to?: string }[] }) => (
  <View style={styles.header}>
    <View>
      <Text size={9} weight={900} upper tracking={0.2} color={tw.slate[400]}>
        {kicker}
      </Text>
      <Text size={18} weight={900} upper tracking="tight" color={tw.slate[900]} accessibilityRole="header">
        {title}
      </Text>
    </View>
    <View style={styles.legend}>
      {legend.map(({ label, color, to = color }) => (
        <View key={label} style={styles.pill}>
          <View style={[styles.dot, { backgroundImage: `linear-gradient(to right, ${color}, ${to})` }]} />
          <Text size={9} weight={900} upper tracking="wider" color={tw.slate[600]}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  </View>
);

/** Bulle de détail affichée quand on touche un graphique, à côté du point `x` et sans sortir de la zone. */
export const ChartTooltip = ({
  title,
  aside,
  rows,
  x,
  gap,
  width,
  size,
}: {
  title: string;
  aside: string;
  rows: { label: string; color: string; to?: string; value: ReactNode }[];
  x: number;
  /** Écart entre le point et la bulle. */
  gap: number;
  /** Largeur du graphique. */
  width: number;
  /** Largeur de la bulle : assez étroite pour ne pas cacher le point touché. */
  size: number;
}) => {
  const side = x > width / 2 ? x - gap - size : x + gap;
  const left = Math.max(0, Math.min(side, width - size));
  return (
    <View style={[styles.tooltip, { left, width: size }]} pointerEvents="none">
      <View style={styles.tooltipHeader}>
        <Text size={12} weight={900} upper tracking="wider" color={tw.slate[800]} style={styles.shrink}>
          {title}
        </Text>
        <Label>{aside}</Label>
      </View>
      {rows.map(({ label, color, to = color, value }) => (
        <View key={label} style={styles.tooltipRow}>
          <View style={[styles.swatch, { backgroundImage: `linear-gradient(to right, ${color}, ${to})` }]} />
          <Text size={11} weight={700} upper color={tw.slate[700]} style={styles.flex}>
            {label}
          </Text>
          <Text size={12} weight={900} tabular color={tw.slate[900]}>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  yLabel: { position: "absolute", left: 0, width: CHART.left - 8, alignItems: "flex-end" },
  xLabel: { position: "absolute", top: plotBottom + 8, width: 80, alignItems: "center" },
  header: { gap: 12 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: tw.slate[50], borderWidth: 1, borderColor: tw.slate[100], borderRadius: radius.lg },
  dot: { width: 8, height: 8, borderRadius: 4, boxShadow: shadow.xs },
  tooltip: { position: "absolute", top: 0, padding: 14, gap: 6, borderRadius: radius["2xl"], borderWidth: 1, borderColor: fade(tw.slate[200], 0.5), backgroundColor: fade(white, 0.95), boxShadow: shadow.xl },
  tooltipHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingBottom: 8, marginBottom: 2, borderBottomWidth: 1, borderBottomColor: tw.slate[100] },
  tooltipRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
});
