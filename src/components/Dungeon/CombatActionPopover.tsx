import { useEffect, useState } from "react";
import { Animated, Platform, Pressable, Text, View } from "react-native";

import { useThemeColors } from "@/components/Common/theme";
import { SCENE_HEIGHT, SCENE_WIDTH } from "@/utils/coordinates";

const BUTTON_SIZE = 52;
const GAP = 8;
const ROW_WIDTH = BUTTON_SIZE * 3 + GAP * 2;
const COLUMN_HEIGHT = ROW_WIDTH;

export type CombatActionTarget = { kind: "enemy" | "player"; id: string | null };

export function CombatActionPopover({
  anchor,
  orientation,
  targetKind,
  supportIcon,
  canCharge,
  onAction,
  onDismiss,
}: {
  anchor: { x: number; y: number };
  orientation: "row" | "column";
  targetKind: "enemy" | "player";
  supportIcon: string;
  canCharge: boolean;
  onAction: (charged: boolean) => void;
  onDismiss: () => void;
}) {
  const colors = useThemeColors();
  const [progress] = useState(() => new Animated.Value(0));
  const actionIcon = targetKind === "player" ? (supportIcon || "shield-alt") : "crosshairs";
  const rowLeft = clamp(anchor.x - ROW_WIDTH / 2, 3, SCENE_WIDTH - ROW_WIDTH - 3);
  const rowTop = clamp(anchor.y < SCENE_HEIGHT / 2 ? anchor.y + 18 : anchor.y - BUTTON_SIZE - 18, 3, SCENE_HEIGHT - BUTTON_SIZE - 3);
  const columnLeft = clamp(anchor.x < SCENE_WIDTH / 2 ? anchor.x + 26 : anchor.x - BUTTON_SIZE - 26, 3, SCENE_WIDTH - BUTTON_SIZE - 3);
  const columnTop = clamp(anchor.y - COLUMN_HEIGHT / 2, 3, SCENE_HEIGHT - COLUMN_HEIGHT - 3);
  const left = orientation === "row" ? rowLeft : columnLeft;
  const top = orientation === "row" ? rowTop : columnTop;
  const getOffset = (index: number) => orientation === "row"
    ? { x: anchor.x - (left + index * (BUTTON_SIZE + GAP) + BUTTON_SIZE / 2), y: anchor.y - (top + BUTTON_SIZE / 2) }
    : { x: anchor.x - (left + BUTTON_SIZE / 2), y: anchor.y - (top + index * (BUTTON_SIZE + GAP) + BUTTON_SIZE / 2) };

  useEffect(() => {
    const frame = requestAnimationFrame(() => Animated.spring(progress, {
      toValue: 1,
      damping: 15,
      stiffness: 240,
      mass: 0.72,
      useNativeDriver: Platform.OS !== "web",
    }).start());
    return () => cancelAnimationFrame(frame);
  }, [progress]);

  const dismiss = (action?: () => void) => {
    Animated.spring(progress, {
      toValue: 0,
      damping: 17,
      stiffness: 260,
      mass: 0.68,
      useNativeDriver: Platform.OS !== "web",
    }).start(({ finished }) => {
      if (!finished) return;
      action?.();
      onDismiss();
    });
  };

  const actionName = targetKind === "player" ? "Support" : "Attack";
  const buttons = [
    { label: actionName, icon: actionIcon, charged: false, cancel: false },
    { label: `Charged ${actionName.toLowerCase()}`, icon: actionIcon, charged: true, cancel: false },
    { label: "Cancel combat action", icon: "cancel", charged: false, cancel: true },
  ] as const;

  return <View pointerEvents="box-none" style={{ position: "absolute", left: 0, top: 0, width: SCENE_WIDTH, height: SCENE_HEIGHT, zIndex: 50 }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss combat actions" onPress={() => dismiss()} testID="combat-action-dismiss-layer"
      style={{ position: "absolute", left: -SCENE_WIDTH * 2, top: -SCENE_HEIGHT * 3, width: SCENE_WIDTH * 5, height: SCENE_HEIGHT * 7, zIndex: 50 }} />
    {buttons.map((button, index) => {
      const offset = getOffset(index);
      const disabled = button.charged && !canCharge;
      const x = orientation === "row" ? left + index * (BUTTON_SIZE + GAP) : left;
      const y = orientation === "row" ? top : top + index * (BUTTON_SIZE + GAP);
      return <Animated.View key={button.label} style={{
        position: "absolute", left: x, top: y, width: BUTTON_SIZE, height: BUTTON_SIZE, zIndex: 51,
        opacity: progress,
        transform: [
          { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [offset.x, 0] }) },
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [offset.y, 0] }) },
          { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.18, 1] }) },
        ],
      }}>
        <Pressable accessibilityRole="button" accessibilityLabel={button.label} accessibilityState={{ disabled }} disabled={disabled}
          onPress={() => { if (!button.cancel) onAction(button.charged); dismiss(); }} testID={`combat-action-${button.charged ? "charged" : button.cancel ? "cancel" : targetKind}`} style={({ pressed }) => ({
            alignItems: "center", justifyContent: "center", width: BUTTON_SIZE, height: BUTTON_SIZE, borderRadius: BUTTON_SIZE / 2,
            borderWidth: 2, borderColor: button.icon === "cancel" ? colors.health : colors.ink,
            backgroundColor: button.icon === "cancel" ? colors.paper : colors.paperLight,
            opacity: disabled ? 0.4 : pressed ? 0.72 : 1,
          })}>
          {button.cancel ? <Text accessible={false} style={{ color: colors.health, fontSize: 42, fontWeight: "900", lineHeight: 46 }}>×</Text> : (
            <View style={{ position: "relative", alignItems: "center", justifyContent: "center" }}>
              <Text accessible={false} style={{ color: colors.ink, fontSize: 21, fontWeight: "900" }}>{button.icon === "crosshairs" ? "⚔" : iconGlyph(button.icon)}</Text>
              {button.charged ? <Text accessible={false} style={{ position: "absolute", right: -10, top: -8, color: colors.energy, fontSize: 15, fontWeight: "900" }}>ϟ</Text> : null}
            </View>
          )}
        </Pressable>
      </Animated.View>;
    })}
  </View>;
}

export function getCombatActionIconForClass(classId: string) {
  switch (classId) {
    case "cleric": return "plus";
    case "thief": return "gift";
    case "archer": return "bullseye";
    case "wizard": return "magic";
    case "ghost": return "heart";
    default: return "shield-alt";
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function iconGlyph(icon: string) {
  switch (icon) {
    case "plus": return "+";
    case "gift": return "♜";
    case "bullseye": return "◎";
    case "magic": return "✦";
    case "heart": return "♥";
    default: return "◈";
  }
}
