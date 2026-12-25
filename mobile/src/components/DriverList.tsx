import { useLayoutEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { GripVertical, Plus } from "../icons";
import { colors, text } from "../theme";

export const ROW_HEIGHT = 50;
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

/** Top 10 modifiable : toucher une ligne ouvre le choix du pilote, la poignée la déplace. */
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
            <Text style={styles.rankText}>{i + 1}</Text>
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
    <Animated.View style={[styles.row, driver ? styles.filled : styles.empty, locked && styles.locked, position]}>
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
        <Text style={driver ? [text.strong, locked && { color: colors.muted }] : styles.placeholder} numberOfLines={1}>
          {driver || (locked ? "Non renseigné" : "Choisir un pilote")}
        </Text>
        {!driver && !locked ? <Plus size={18} color={colors.blue} /> : null}
      </Pressable>
      {driver && !locked ? (
        <GestureDetector gesture={pan}>
          <View style={styles.handle} testID={`poignee-${index + 1}`} collapsable={false}>
            <GripVertical size={20} color={colors.muted} />
          </View>
        </GestureDetector>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: "row", gap: 10 },
  rank: { width: 26, height: ROW_HEIGHT, alignItems: "center", justifyContent: "center" },
  rankText: { fontSize: 15, fontWeight: "800", color: colors.muted, fontVariant: ["tabular-nums"] },
  rows: { flex: 1 },
  row: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 3,
    height: ROW_HEIGHT - 6,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: colors.white,
    shadowColor: colors.ink,
  },
  filled: { borderColor: colors.line },
  empty: { borderColor: "#cbd5e1", borderStyle: "dashed" },
  locked: { backgroundColor: colors.surface },
  name: { flex: 1, height: "100%", flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  placeholder: { fontSize: 15, color: colors.muted },
  handle: { width: 48, height: "100%", alignItems: "center", justifyContent: "center" },
});
