import { useLayoutEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import * as Haptics from "expo-haptics";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { GripVertical, X } from "../icons";
import { radius, tw, white } from "../theme";
import Text from "./Text";

export const ROW_HEIGHT = 52;
const MOVE = { duration: 160 };

/** Position de chaque ligne dans la liste, par identifiant. */
type Order = Record<string, number>;

const tick = () => void Haptics.selectionAsync();
const lift = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

/**
 * Identifiants stables : le nom du pilote, ou « vide-n » pour une place libre.
 * Un pilote n'apparaît qu'une fois et les places libres ne se déplacent pas entre elles.
 */
function toIds(positions: string[]): string[] {
  let empty = 0;
  return positions.map((driver) => driver || `vide-${empty++}`);
}

const toOrder = (ids: string[]): Order => Object.fromEntries(ids.map((id, i) => [id, i]));

/** Top 10 modifiable : toucher une ligne ouvre le choix du pilote, la poignée la déplace, la croix la vide. */
export default function DriverList({
  positions,
  locked,
  onPick,
  onReorder,
}: {
  positions: string[];
  locked: boolean;
  onPick: (index: number) => void;
  onReorder: (positions: string[]) => void;
}) {
  const ids = toIds(positions);
  const key = ids.join("|");
  const order = useSharedValue<Order>(toOrder(ids));
  const active = useSharedValue<string | null>(null);
  const top = useSharedValue(0);

  useLayoutEffect(() => {
    order.set(toOrder(key.split("|")));
  }, [key, order]);

  const commit = (next: Order) => {
    const reordered = Array<string>(positions.length).fill("");
    ids.forEach((id, i) => {
      reordered[next[id] ?? i] = positions[i];
    });
    if (reordered.join("|") !== positions.join("|")) onReorder(reordered);
  };

  const clear = (index: number) => onReorder(positions.map((driver, i) => (i === index ? "" : driver)));

  const moveBy = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (locked || target < 0 || target >= positions.length) return;
    const next = [...positions];
    [next[index], next[target]] = [next[target], next[index]];
    onReorder(next);
  };

  return (
    <View style={styles.list}>
      <View>
        {positions.map((_, i) => (
          <View key={i} style={styles.rank}>
            <View style={styles.rankTile}>
              <Text size={10} weight={900} color={tw.slate[400]} maxFontSizeMultiplier={1}>
                {i + 1}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <View style={styles.rows}>
        {ids.map((id, index) => (
          <Row
            key={id}
            id={id}
            index={index}
            count={ids.length}
            driver={positions[index]}
            locked={locked}
            order={order}
            active={active}
            top={top}
            onPick={onPick}
            onClear={clear}
            onMove={moveBy}
            onDrop={commit}
          />
        ))}
      </View>
    </View>
  );
}

function Row({
  id,
  index,
  count,
  driver,
  locked,
  order,
  active,
  top,
  onPick,
  onClear,
  onMove,
  onDrop,
}: {
  id: string;
  index: number;
  count: number;
  driver: string;
  locked: boolean;
  order: SharedValue<Order>;
  active: SharedValue<string | null>;
  top: SharedValue<number>;
  onPick: (index: number) => void;
  onClear: (index: number) => void;
  onMove: (index: number, delta: -1 | 1) => void;
  onDrop: (order: Order) => void;
}) {
  const start = useSharedValue(0);

  const pan = usePanGesture({
    enabled: !locked && driver !== "",
    minDistance: 0,
    onActivate: () => {
      "worklet";
      if (active.get() !== null) return;
      start.set((order.get()[id] ?? index) * ROW_HEIGHT);
      top.set(start.get());
      active.set(id);
      scheduleOnRN(lift);
    },
    onUpdate: (e) => {
      "worklet";
      if (active.get() !== id) return;
      const y = Math.min(Math.max(start.get() + e.translationY, 0), (count - 1) * ROW_HEIGHT);
      top.set(y);
      const from = order.get()[id] ?? index;
      const to = Math.round(y / ROW_HEIGHT);
      if (from === to) return;
      const next: Order = {};
      for (const [other, position] of Object.entries(order.get())) {
        if (other === id) next[other] = to;
        else if (from < to && position > from && position <= to) next[other] = position - 1;
        else if (from > to && position >= to && position < from) next[other] = position + 1;
        else next[other] = position;
      }
      order.set(next);
      scheduleOnRN(tick);
    },
    onFinalize: () => {
      "worklet";
      if (active.get() !== id) return;
      active.set(null);
      scheduleOnRN(onDrop, order.get());
    },
  });

  const position = useAnimatedStyle(() => {
    const dragged = active.get() === id;
    const resting = (order.get()[id] ?? index) * ROW_HEIGHT;
    return {
      zIndex: dragged ? 1 : 0,
      elevation: dragged ? 6 : 0,
      transform: [{ translateY: dragged ? top.get() : withTiming(resting, MOVE) }, { scale: withTiming(dragged ? 1.02 : 1, MOVE) }],
    };
  });

  return (
    <Animated.View style={[styles.row, locked && styles.locked, position]}>
      <Pressable
        style={styles.name}
        disabled={locked}
        onPress={() => onPick(index)}
        accessibilityRole="button"
        accessibilityState={{ disabled: locked }}
        accessibilityLabel={`Position ${index + 1}, ${driver || "choisir un pilote"}`}
        accessibilityActions={
          driver && !locked
            ? [
                { name: "monter", label: "Monter d'une place" },
                { name: "descendre", label: "Descendre d'une place" },
              ]
            : []
        }
        onAccessibilityAction={({ nativeEvent }) => onMove(index, nativeEvent.actionName === "monter" ? -1 : 1)}
      >
        <Text size={12} weight={700} color={tw.slate[700]} numberOfLines={1}>
          {driver || (locked ? "—" : "Pilote...")}
        </Text>
      </Pressable>
      {driver && !locked ? (
        <>
          <Pressable style={styles.clear} onPress={() => onClear(index)} accessibilityRole="button" accessibilityLabel={`Retirer ${driver}`}>
            <X size={14} color={tw.slate[300]} />
          </Pressable>
          <GestureDetector gesture={pan}>
            <View style={styles.handle} testID={`poignee-${index + 1}`} collapsable={false}>
              <GripVertical size={18} color={tw.slate[400]} />
            </View>
          </GestureDetector>
        </>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: "row", gap: 10 },
  rank: { height: ROW_HEIGHT, justifyContent: "center" },
  rankTile: { width: 28, height: 28, alignItems: "center", justifyContent: "center", borderRadius: radius.md, borderWidth: 1, borderColor: tw.slate[100], backgroundColor: tw.slate[50] },
  rows: { flex: 1 },
  row: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 4,
    height: ROW_HEIGHT - 8,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tw.slate[200],
    backgroundColor: white,
    shadowColor: tw.slate[900],
  },
  locked: { backgroundColor: tw.slate[50] },
  name: { flex: 1, height: "100%", justifyContent: "center", paddingLeft: 16, paddingRight: 8 },
  clear: { width: 40, height: "100%", alignItems: "center", justifyContent: "center" },
  handle: { width: 44, height: "100%", alignItems: "center", justifyContent: "center" },
});
