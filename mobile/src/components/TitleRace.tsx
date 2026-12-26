import { useRef, useState } from "react";
import { StyleSheet, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import type { Race } from "@shared/f1-data";
import { getPlayerColor } from "@shared/players";
import type { PlayerSeasonStats } from "@shared/scoring";
import { white } from "../theme";
import { AxisLabels, CHART, ChartHeader, ChartTooltip, GridLines, yOf } from "./chart";

type Point = readonly [x: number, y: number];

/** Graduations rondes, de 0 à au moins `max`. */
function ticksTo(max: number): number[] {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200].find((s) => max / s <= 4) ?? Math.ceil(max / 4);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** Courbe lissée sans dépassement, comme `type="monotone"` de Recharts (Fritsch-Carlson). */
function monotonePath(points: Point[]): string {
  const last = points.length - 1;
  const slope = (i: number) => (points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]);
  const inner = (i: number) => {
    const [before, after] = [slope(i - 1), slope(i)];
    return before * after <= 0 ? 0 : Math.sign(before) * Math.min(Math.abs(before), Math.abs(after), Math.abs(before + after) / 4) * 2;
  };
  const edge = (i: number, neighbour: number) => (3 * slope(i) - neighbour) / 2;
  const tangents = points.map((_, i) => (i > 0 && i < last ? inner(i) : 0));
  tangents[0] = last === 1 ? slope(0) : edge(0, tangents[1]);
  tangents[last] = last === 1 ? slope(0) : edge(last - 1, tangents[last - 1]);

  return points.reduce((path, [x, y], i) => {
    if (i === 0) return `M${x},${y}`;
    const [px, py] = points[i - 1];
    const third = (x - px) / 3;
    return `${path}C${px + third},${py + third * tangents[i - 1]},${x - third},${y - third * tangents[i]},${x},${y}`;
  }, "");
}

/**
 * Total cumulé après chaque Grand Prix. Toucher ou glisser sur la courbe affiche le détail
 * d'un GP ; toucher de nouveau le referme.
 */
export default function TitleRace({ races, rounds, players }: { races: Race[]; rounds: number[]; players: PlayerSeasonStats[] }) {
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  // Comme sur le site : le premier GP, puis ceux où quelqu'un a marqué
  const shown = races.filter((r, i) => i === 0 || players.some((p) => p.roundScores[rounds.indexOf(r.round)] > 0));
  const last = shown.length - 1;
  const total = (p: PlayerSeasonStats, i: number) => p.cumulative[rounds.indexOf(shown[i].round)] ?? 0;
  const ticks = ticksTo(Math.max(...players.map((p) => (last >= 0 ? total(p, last) : 0)), 1));
  const max = ticks[ticks.length - 1];
  const plot = width - CHART.left - CHART.right;
  const x = (i: number) => CHART.left + (last > 0 ? (i / last) * plot : 0);

  // Un geste vertical fait défiler la page, seul un geste horizontal parcourt la courbe
  const start = useRef(0);
  const sliding = useRef(false);
  const nearest = (event: GestureResponderEvent) =>
    Math.max(0, Math.min(last, Math.round(((event.nativeEvent.locationX - CHART.left) / plot) * last)));

  // Une étiquette sur deux ou plus selon la place, en gardant toujours le dernier GP
  const labelStep = Math.max(1, Math.ceil((shown.length * 28) / Math.max(plot, 1)));
  const xs = shown.flatMap((race, i) => ((last - i) % labelStep === 0 ? [{ x: x(i), label: `R${race.round}` }] : []));

  return (
    <View style={styles.root}>
      <ChartHeader kicker="Course au Titre" title="Évolution des Points" legend={players.map((p) => ({ label: p.name, color: getPlayerColor(p.name) }))} />
      <View
        style={styles.plot}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => {
          start.current = e.nativeEvent.pageX;
          sliding.current = false;
        }}
        onResponderMove={(e) => {
          sliding.current ||= Math.abs(e.nativeEvent.pageX - start.current) > 8;
          if (sliding.current) setPicked(nearest(e));
        }}
        onResponderRelease={(e) => {
          if (!sliding.current) setPicked(picked === null ? nearest(e) : null);
        }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Total de points après chaque Grand Prix"
        accessibilityValue={{
          text: last < 0 ? "" : `${shown[picked ?? last].name} : ${players.map((p) => `${p.name} ${total(p, picked ?? last)}`).join(", ")}`,
        }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) =>
          setPicked(Math.max(0, Math.min(last, (picked ?? last) + (e.nativeEvent.actionName === "increment" ? 1 : -1))))
        }
      >
        {width > 0 && last >= 0 ? (
          <>
            <Svg width={width} height={CHART.height} pointerEvents="none">
              <GridLines ticks={ticks} width={width} />
              {players.map((p) => {
                const color = getPlayerColor(p.name);
                const points = shown.map((_, i): Point => [x(i), yOf(total(p, i), max)]);
                return (
                  <G key={p.name}>
                    {points.length > 1 ? <Path d={monotonePath(points)} fill="none" stroke={color} strokeWidth={3} /> : null}
                    {points.map(([cx, cy], i) => (
                      <Circle key={i} cx={cx} cy={cy} r={i === picked ? 6 : 3.5} fill={white} stroke={color} strokeWidth={2} />
                    ))}
                  </G>
                );
              })}
            </Svg>
            <AxisLabels ticks={ticks} xs={xs} />
            {picked !== null && picked <= last ? (
              <ChartTooltip
                title={shown[picked].name}
                aside={`R${shown[picked].round}`}
                rows={[...players]
                  .sort((a, b) => total(b, picked) - total(a, picked))
                  .map((p) => ({ label: p.name, color: getPlayerColor(p.name), value: `${total(p, picked)} pts` }))}
                x={x(picked)}
                gap={14}
                size={166}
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
});
