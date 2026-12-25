import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";
import type { Race } from "@shared/f1-data";
import { getPlayerColor } from "@shared/players";
import type { PlayerSeasonStats } from "@shared/scoring";
import { points } from "../labels";
import { colors, text } from "../theme";
import { PlayerDot } from "./ui";

const HEIGHT = 200;
const PAD = { top: 12, right: 12, bottom: 24, left: 30 };

/** Graduations rondes, de 0 à au moins `max`. */
function ticks(max: number): number[] {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200].find((s) => max / s <= 4) ?? Math.ceil(max / 4);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/**
 * Total cumulé après chaque Grand Prix. Glisser sur la courbe lit un GP précis, toucher un
 * joueur isole sa ligne : l'identité ne repose pas que sur la couleur.
 */
export default function TitleRace({ races, players }: { races: Race[]; players: PlayerSeasonStats[] }) {
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [focus, setFocus] = useState<string | null>(null);

  const last = races.length - 1;
  const index = Math.min(picked ?? last, last);
  const scale = ticks(Math.max(...players.map((p) => p.cumulative[last]), 1));
  const top = scale[scale.length - 1];
  const x = (i: number) => PAD.left + (i / last) * (width - PAD.left - PAD.right);
  const y = (value: number) => PAD.top + (1 - value / top) * (HEIGHT - PAD.top - PAD.bottom);

  // Toucher ou glisser à l'horizontale lit un GP ; un geste vertical fait défiler la page
  const start = useRef(0);
  const sliding = useRef(false);
  const pick = (event: GestureResponderEvent) => {
    const ratio = (event.nativeEvent.locationX - PAD.left) / (width - PAD.left - PAD.right);
    setPicked(Math.max(0, Math.min(last, Math.round(ratio * last))));
  };
  const labelStep = Math.ceil(races.length / 6);
  const faded = (name: string) => (focus === null || focus === name ? 1 : 0.15);
  // La ligne isolée passe au-dessus des autres
  const drawn = [...players].sort((a, b) => Number(a.name === focus) - Number(b.name === focus));

  return (
    <View style={styles.root}>
      <Text style={text.small}>
        Après <Text style={styles.gp}>{races[index].name}</Text>, manche {races[index].round}
      </Text>
      <View style={styles.legend}>
        {players.map((p) => (
          <Pressable
            key={p.name}
            onPress={() => setFocus(focus === p.name ? null : p.name)}
            accessibilityRole="button"
            accessibilityState={{ selected: focus === p.name }}
            accessibilityHint="Isole sa ligne sur la courbe"
            style={[styles.player, focus === p.name && styles.focused]}
          >
            <Text style={styles.value}>{points(p.cumulative[index])}</Text>
            <View style={styles.name}>
              <PlayerDot color={getPlayerColor(p.name)} />
              <Text style={text.small}>{p.name}</Text>
            </View>
          </Pressable>
        ))}
      </View>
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
          if (sliding.current) pick(e);
        }}
        onResponderRelease={pick}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Total de points après chaque Grand Prix"
        accessibilityValue={{ text: `${races[index].name} : ${players.map((p) => `${p.name} ${p.cumulative[index]}`).join(", ")}` }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) =>
          setPicked(Math.max(0, Math.min(last, index + (e.nativeEvent.actionName === "increment" ? 1 : -1))))
        }
      >
        {width > 0 ? (
          <Svg width={width} height={HEIGHT} pointerEvents="none">
            {scale.map((value) => (
              <Line key={value} x1={PAD.left} x2={width - PAD.right} y1={y(value)} y2={y(value)} stroke={colors.line} strokeWidth={1} />
            ))}
            {scale.map((value) => (
              <SvgText key={value} x={PAD.left - 8} y={y(value) + 4} fontSize={11} fill={colors.muted} textAnchor="end">
                {value}
              </SvgText>
            ))}
            {races.map((race, i) =>
              i % labelStep === 0 ? (
                <SvgText key={race.round} x={x(i)} y={HEIGHT - 6} fontSize={11} fill={colors.muted} textAnchor="middle">
                  {race.round}
                </SvgText>
              ) : null
            )}
            <Line x1={x(index)} x2={x(index)} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke={colors.muted} strokeWidth={1} />
            {drawn.map((p) => (
              <Polyline
                key={p.name}
                points={races.map((_, i) => `${x(i)},${y(p.cumulative[i])}`).join(" ")}
                fill="none"
                stroke={getPlayerColor(p.name)}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity={faded(p.name)}
              />
            ))}
            {drawn.map((p) => (
              <Circle
                key={p.name}
                cx={x(index)}
                cy={y(p.cumulative[index])}
                r={5}
                fill={getPlayerColor(p.name)}
                stroke={colors.white}
                strokeWidth={2}
                opacity={faded(p.name)}
              />
            ))}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  gp: { fontWeight: "700", color: colors.ink },
  legend: { flexDirection: "row", gap: 8 },
  player: { flex: 1, minHeight: 48, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.line },
  focused: { backgroundColor: colors.blueSoft, borderColor: colors.blue },
  value: { fontSize: 17, fontWeight: "800", color: colors.ink, fontVariant: ["tabular-nums"] },
  name: { flexDirection: "row", alignItems: "center", gap: 6 },
  plot: { height: HEIGHT },
});
