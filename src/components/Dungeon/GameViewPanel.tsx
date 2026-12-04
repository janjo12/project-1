import type { SceneFrameStore } from "@/game/state/sceneFrameStore";
import type { SupportEffectStore } from "@/game/state/supportEffectStore";
import type { CombatActionTarget } from "@/components/Dungeon/CombatActionPopover";
import { memo, useEffect, useState, type ReactNode } from "react";
import { Animated, Platform, StyleSheet, Text, View } from "react-native";

import { useThemeColors, type ThemeColors } from "@/components/Common/theme";
import {
  RoomScene,
  type RoomDoorways,
  type RoomSceneActor,
  type ScenePosition,
  type ScreenPoint,
} from "@/components/Dungeon/Room";
import {
  type CombatAnimationFrame,
} from "@/game/entities";
export type { RoomDoorways, RoomSceneActor, ScenePosition, ScreenPoint };

type GameViewPanelProps = {
  canUnlockDoors?: boolean;
  canPassBlockedDoorways?: boolean;
  animationFrame?: CombatAnimationFrame;
  sceneFrameStore?: SceneFrameStore;
  floorLayer?: ReactNode;
  enemyHealthLossAmount?: number;
  /** A turn count shows the limited objective; null shows the unlimited objective. */
  hardTurnCounter?: number | null;
  isMultiplayerGhost?: boolean;
  showMoveHints?: boolean;
  showAttackHints?: boolean;
  showGetHint?: boolean;
  completedTutorialHints?: ("Attack" | "Get")[];
  supportEffectStore?: SupportEffectStore;
  waitingForPlayers?: boolean;
  playerPosition?: ScenePosition;
  playerLabel?: string;
  playerSprite?: string;
  playerAuraColor?: string;
  roomDoorways?: RoomDoorways;
  roomSceneActors?: RoomSceneActor[];
  playerEnergyLossAmount?: number;
  playerHealthLossAmount?: number;
  disabled?: boolean;
  onActorPress?: (actor: RoomSceneActor, source?: ScreenPoint) => void;
  onCombatActionPress?: (target: CombatActionTarget, charged: boolean) => void;
  canChargeActions?: boolean;
  supportIcon?: string;
  onDoorwayPress?: (position: Exclude<ScenePosition, "center">) => void;
  roomId?: string;
  reducedMotion?: boolean;
  pauseAnimations?: boolean;
};

const PLAYER_SPRITE = "warrior_graphic";
const defaultRoomDoorways: RoomDoorways = {
  bottom: "wall",
  left: "wall",
  right: "wall",
  top: "wall",
};

export const GameViewPanel = memo(function GameViewPanel({
  canUnlockDoors = false,
  canPassBlockedDoorways = false,
  floorLayer,
  animationFrame: suppliedFrame,
  sceneFrameStore,
  enemyHealthLossAmount = 0,
  hardTurnCounter = null,
  isMultiplayerGhost = false,
  showMoveHints = false,
  showAttackHints = false,
  showGetHint = false,
  completedTutorialHints = [],
  supportEffectStore,
  waitingForPlayers = false,
  playerPosition = "center",
  playerLabel = "Player",
  playerSprite = PLAYER_SPRITE,
  playerAuraColor,
  roomDoorways = defaultRoomDoorways,
  roomSceneActors,
  playerEnergyLossAmount = 0,
  playerHealthLossAmount = 0,
  disabled = false,
  onActorPress,
  onCombatActionPress,
  canChargeActions = false,
  supportIcon,
  onDoorwayPress,
  roomId,
  reducedMotion,
  pauseAnimations = false,
}: GameViewPanelProps) {
  const colors = useThemeColors();
  const styles = createStyles(colors);
  const visibleActors = roomSceneActors ?? [];
  const [sceneBoxHeight, setSceneBoxHeight] = useState(0);
  const sceneScale = 1;
  const [panelOpacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const animation = Animated.timing(panelOpacity, {
      toValue: pauseAnimations ? 0.16 : 1,
      duration: 180,
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start();
    return () => animation.stop();
  }, [panelOpacity, pauseAnimations]);

  return (
    <Animated.View style={[styles.panel, { opacity: panelOpacity }]}>
      <View style={[styles.sceneBox, Platform.OS === "web" && styles.webSceneBox]} onLayout={event => setSceneBoxHeight(event.nativeEvent.layout.height)}>
        <View testID="game-scene-content" style={[styles.sceneContent, waitingForPlayers ? styles.waitingScene : undefined, { gap: 12 }]}>
        <Text
          accessibilityLabel={isMultiplayerGhost ? "Party objective" : "Level objective"}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
          numberOfLines={1}
          style={styles.turnCounter}
          testID={hardTurnCounter !== null && !isMultiplayerGhost ? "hard-turn-counter" : "stairs-objective"}
        >
          {isMultiplayerGhost
            ? "Help your party reach the stairs"
            : hardTurnCounter !== null
              ? `Find the stairs within ${hardTurnCounter} ${hardTurnCounter === 1 ? "turn" : "turns"}`
              : "Find the stairs to reach the next level"}
        </Text>

        <RoomScene
          actors={visibleActors}
          roomId={roomId}
          maxHeight={sceneBoxHeight ? Math.max(0, sceneBoxHeight - 30) : undefined}
          reducedMotion={reducedMotion}
          animationsPaused={pauseAnimations}
          floorLayer={floorLayer}
          animationFrame={suppliedFrame}
          sceneFrameStore={sceneFrameStore}
          doorways={roomDoorways}
          enemyHealthLossAmount={enemyHealthLossAmount}
          playerEnergyLossAmount={playerEnergyLossAmount}
          playerHealthLossAmount={playerHealthLossAmount}
          playerPosition={playerPosition}
          playerLabel={playerLabel}
          playerSprite={playerSprite}
          playerAuraColor={playerAuraColor}
          sceneScale={sceneScale}
          canUnlockDoors={canUnlockDoors}
          canPassBlockedDoorways={canPassBlockedDoorways}
          disabled={disabled}
          onActorPress={onActorPress}
          onCombatActionPress={onCombatActionPress}
          canChargeActions={canChargeActions}
          supportIcon={supportIcon}
          onDoorwayPress={onDoorwayPress}
          showMoveHints={showMoveHints}
          showAttackHints={showAttackHints}
          showGetHint={showGetHint}
          completedTutorialHints={completedTutorialHints}
          supportEffectStore={supportEffectStore}
        />
        </View>
        {waitingForPlayers ? (
          <Text accessibilityRole="text" pointerEvents="none" style={styles.waitingLabel}>
            Waiting for other players…
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
});

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    panel: {
      backgroundColor: "transparent",
      flex: 1,
      minHeight: 0,
      gap: 2,
      justifyContent: "center",
    },
    sceneBox: {
      alignItems: "center",
      backgroundColor: "transparent",
      gap: 8,
      justifyContent: "center",
      minHeight: 0,
      flex: 1,
      padding: 4,
      position: "relative",
    },
    sceneContent: {
      alignItems: "center",
      flex: 1,
      justifyContent: "center",
      width: "100%",
    },
    webSceneBox: {
      paddingBottom: 24,
    },
    waitingScene: {
      opacity: 0.28,
    },
    waitingLabel: {
      position: "absolute",
      alignSelf: "center",
      zIndex: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.paper,
      color: colors.ink,
      fontSize: 16,
      fontWeight: "900",
      textAlign: "center",
      overflow: "hidden",
    },
    turnCounter: {
      color: colors.ink,
      fontSize: 14,
      fontVariant: ["tabular-nums"],
      fontWeight: "900",
      flexShrink: 0,
      height: 20,
      lineHeight: 20,
      maxWidth: "100%",
      minHeight: 20,
      paddingHorizontal: 4,
      textAlign: "center",
      width: "100%",
    },
  });
}
