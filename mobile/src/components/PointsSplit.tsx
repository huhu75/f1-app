import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import type { PlayerSeasonStats } from "@shared/scoring";
import { AxisLabels, CHART, ChartHeader, ChartTooltip, GridLines, yOf } from "./chart";

const TICKS = [0, 25, 50, 75, 100];
const BAR = 34;

/** Couleurs du site : dégradé vertical des barres, puis dégradé des légendes. */
const SESSIONS = [
  { key: "qualiPoints", label: "Qualifs", bar: ["#6366f1", "#818cf8"], legend: ["#615fff", "#ad46ff"] },
  { key: "racePoints", label: "Course", bar: ["#2563eb", "#38bdf8"], legend: ["#2b7fff", "#00b8db"] },
  { key: "betPoints", label: "Paris", bar: ["#f59e0b", "#fbbf24"], legend: ["#fe9a00", "#f0b100"] },
] as const;

/** Part de chaque session dans les points d'un joueur, en % (le reste d'arrondi va aux paris). */
function shares(p: PlayerSeasonStats): number[] {
  const sum = p.qualiPoints + p.racePoints + p.betPoints;
  if (sum === 0) return [0, 0, 0];
  const quali = Number(((p.qualiPoints / sum) * 100).toFixed(1));
  const race = Number(((p.racePoints / sum) * 100).toFixed(1));
  return [quali, race, Number((100 - quali - race).toFixed(1))];
}

/** Segment de barre, arrondi en haut s'il termine la pile. */
function segment(x: number, top: number, bottom: number, rounded: boolean): string {
  const r = rounded ? Math.min(6, bottom - top) : 0;
  return `M${x},${bottom}V${top + r}Q${x},${top} ${x + r},${top}H${x + BAR - r}Q${x + BAR},${top} ${x + BAR},${top + r}V${bottom}Z`;
}

/** Répartition des points de chacun entre qualifs, course et paris. Toucher une barre affiche les points. */
export default function PointsSplit({ players }: { players: PlayerSeasonStats[] }) {
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const band = (width - CHART.left - CHART.right) / players.length;
  const center = (i: number) => CHART.left + band * (i + 0.5);
  const index = players.findIndex((p) => p.name === picked);

  return (
    <View style={styles.root}>
      <ChartHeader
        kicker="Équilibre des Forces"
        title="Répartition des Points"
        legend={SESSIONS.map(({ label, legend }) => ({ label, color: legend[0], to: legend[1] }))}
      />
      <View style={styles.plot} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <>
            <Svg width={width} height={CHART.height} pointerEvents="none">
              <Defs>
                {SESSIONS.map(({ key, bar }) => (
                  <LinearGradient key={key} id={key} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={bar[0]} />
                    <Stop offset="1" stopColor={bar[1]} />
                  </LinearGradient>
                ))}
              </Defs>
              <GridLines ticks={TICKS} width={width} />
              {players.flatMap((p, i) => {
                const parts = shares(p);
                const highest = parts.findLastIndex((part) => part > 0);
                return parts.map((part, s) => {
                  if (part <= 0) return null;
                  const below = parts.slice(0, s).reduce((sum, v) => sum + v, 0);
                  const path = segment(center(i) - BAR / 2, yOf(below + part, 100), yOf(below, 100), s === highest);
                  return <Path key={`${p.name}-${SESSIONS[s].key}`} d={path} fill={`url(#${SESSIONS[s].key})`} />;
                });
              })}
            </Svg>
            <AxisLabels ticks={TICKS} unit="%" xs={players.map((p, i) => ({ x: center(i), label: p.name }))} />
            {players.map((p, i) => (
              <Pressable
                key={p.name}
                onPress={() => setPicked(picked === p.name ? null : p.name)}
                accessibilityRole="button"
                accessibilityLabel={`${p.name} : ${SESSIONS.map(({ key, label }, s) => `${label} ${p[key]} points, ${shares(p)[s]} %`).join(", ")}`}
                style={[styles.target, { left: CHART.left + band * i, width: band }]}
              />
            ))}
            {index !== -1 ? (
              <ChartTooltip
                title={players[index].name}
                aside={`Total : ${players[index].points} pts`}
                rows={SESSIONS.map(({ key, label, legend }, s) => ({
                  label,
                  color: legend[0],
                  to: legend[1],
                  value: `${players[index][key]} pts (${shares(players[index])[s]}%)`,
                }))}
                x={center(index)}
                gap={24}
                size={196}
                width={width}
              />
            ) : null}
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 24 },
  plot: { height: CHART.height },
  target: { position: "absolute", top: 0, bottom: 0 },
});
