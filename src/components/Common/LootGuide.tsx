import { StyleSheet, View } from "react-native";

import { Container, Row, StyledText } from "@/components/Common/Displays";
import { PixelSprite } from "@/components/Common/PixelSprite";
import { getEquipmentDescription, getInventoryItemActivationDescription } from "@/game/actions/items";
import { POSSIBLE_EQUIPMENT, POSSIBLE_ITEMS } from "@/game/entities/items";

export function LootGuide() {
  return (
    <Container>
      <StyledText style={styles.heading}>Items</StyledText>
      <StyledText style={styles.description}>Items are consumed on use. In single-player, you can also choose Use Item Now for the Clock or for a Health Potion or Stamina Meal when the matching stat is below its maximum.</StyledText>
      {POSSIBLE_ITEMS.map(item => (
        <LootEntry key={item.id} label={item.label} sprite={item.sprite}>
          {getInventoryItemActivationDescription(item.id)}
        </LootEntry>
      ))}
      <StyledText style={styles.heading}>Equipment</StyledText>
      {POSSIBLE_EQUIPMENT.map(equipment => (
        <LootEntry key={equipment.id} label={equipment.label} sprite={equipment.sprite}>
          {getEquipmentDescription(equipment.id)}
        </LootEntry>
      ))}
    </Container>
  );
}

function LootEntry({ label, sprite, children }: { label: string; sprite?: string; children: React.ReactNode }) {
  return (
    <Row style={styles.entry}>
      {sprite ? <PixelSprite sprite={sprite} label={`${label} sprite`} /> : null}
      <View style={styles.details}>
        <StyledText style={styles.name}>{label}</StyledText>
        <StyledText style={styles.description}>{children}</StyledText>
      </View>
    </Row>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 20, fontWeight: "700", marginTop: 6 },
  entry: { alignItems: "flex-start", paddingBottom: 4 },
  details: { flex: 1, gap: 2 },
  name: { fontWeight: "700" },
  description: { fontSize: 15 },
});
