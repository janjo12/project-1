import { PixelSprite } from "@/components/Common/PixelSprite";
import { type Ref } from "react";
import { Pressable, StyleSheet, Text, View, type ViewInstance } from "react-native";

import { type ThemeColors, useThemeColors } from "@/components/Common/theme";

type ItemControlProps = {
  itemLabel?: string | null;
  itemSprite?: string | null;
  onPress?: () => void;
  onUseNow?: () => void;
  showUseNow?: boolean;
  useNowDisabled?: boolean;
  handedness?: "left" | "right";
  targetRef?: Ref<ViewInstance>;
};

export function ItemControl({
  itemLabel = null,
  itemSprite = null,
  onPress,
  onUseNow,
  showUseNow = false,
  useNowDisabled = false,
  handedness = "right",
  targetRef,
}: ItemControlProps) {
  const styles = createStyles(useThemeColors());

  if (!itemLabel) return <View ref={targetRef} accessible={false} pointerEvents="none" style={{ flex: 1, minWidth: 0, height: 72, opacity: 0 }} testID="item-flight-target" />;

  return <View style={[styles.controlCluster, handedness === "left" && styles.controlClusterLeft]}>
    {showUseNow && handedness === "left" ? <SideAction label="Use" accessibilityLabel="Use item now" disabled={useNowDisabled} onPress={onUseNow} /> : null}
    <Pressable accessibilityRole="button" accessibilityLabel={itemLabel} accessibilityHint="Open item details" onPress={onPress} style={styles.itemPanel}>
      <View ref={targetRef} style={styles.slotContents} testID="item-status">
        {itemSprite ? <PixelSprite sprite={itemSprite} label={itemLabel} size={32} /> : null}
        <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.78} style={styles.label}>{itemLabel}</Text>
      </View>
    </Pressable>
    {showUseNow && handedness !== "left" ? <SideAction label="Use" accessibilityLabel="Use item now" disabled={useNowDisabled} onPress={onUseNow} /> : null}
  </View>;
}

export function EquipmentControl({ label, sprite, onPress, onDrop, dropDisabled = false, disabled = false, handedness = "right", targetRef }: {
  label?: string | null; sprite?: string | null; onPress?: () => void; onDrop?: () => void; dropDisabled?: boolean; disabled?: boolean; handedness?: "left" | "right"; targetRef?: Ref<ViewInstance>;
}) {
  const colors = useThemeColors();
  const styles = createStyles(colors);
  if (!label) return <View ref={targetRef} accessible={false} pointerEvents="none" style={{ flex: 1, alignItems: "center", justifyContent: "center", height: 72, opacity: 0 }} testID="equipment-flight-target" />;
  return <View style={[styles.controlCluster, handedness === "left" && styles.controlClusterLeft]}>
    {handedness === "left" ? <SideAction label="Drop" accessibilityLabel="Drop equipment" disabled={dropDisabled || disabled} onPress={onDrop} /> : null}
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Open equipment details" disabled={disabled} onPress={onPress}
        testID="equipment-slot" style={[styles.equipmentPanel, { backgroundColor: colors.paperLight,
        borderColor: colors.sepia, opacity: disabled ? 0.5 : 1 }]}>
      <View ref={targetRef} style={styles.slotContents} testID="equipment-status">
        {sprite ? <PixelSprite sprite={sprite} label={label} size={32} /> : null}
        <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.78} style={[styles.label, { color: colors.ink }]}>{label}</Text>
      </View>
    </Pressable>
    {handedness !== "left" ? <SideAction label="Drop" accessibilityLabel="Drop equipment" disabled={dropDisabled || disabled} onPress={onDrop} /> : null}
  </View>;
}

function SideAction({ label, accessibilityLabel, disabled, onPress }: { label: string; accessibilityLabel: string; disabled: boolean; onPress?: () => void }) {
  const colors = useThemeColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} testID={`side-action-${label.toLowerCase()}`}
    style={({ pressed }) => ({ minWidth: 42, height: 72, borderRadius: 12, paddingHorizontal: 3, borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.paperLight, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.45 : pressed ? 0.65 : 1 })}>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ color: colors.ink, fontSize: 12, fontWeight: "900" }}>{label}</Text>
  </Pressable>;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    controlCluster: { alignItems: "stretch", flex: 1, flexDirection: "row", gap: 4, minWidth: 0 },
    controlClusterLeft: { flexDirection: "row-reverse" },
    itemPanel: {
      alignItems: "center",
      backgroundColor: colors.paperLight,
      borderColor: colors.sepia,
      borderRadius: 12,
      borderWidth: 2,
      flex: 1,
      minWidth: 0,
      height: 72,
      justifyContent: "center",
      overflow: "hidden",
      padding: 2,
    },
    equipmentPanel: { flex: 1, alignItems: "center", justifyContent: "center", borderWidth: 2, borderRadius: 12, height: 72, padding: 2, overflow: "hidden" },
    slotContents: { alignItems: "center", flexDirection: "column", gap: 1, justifyContent: "center", width: "100%" },
    label: {
      color: colors.ink,
      flexShrink: 1,
      fontSize: 13,
      fontWeight: "900",
      lineHeight: 15,
      textAlign: "center",
    },
  });
}
