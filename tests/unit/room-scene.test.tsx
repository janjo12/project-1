import React from "react";
import { act, fireEvent, render, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { PixelSprite } from "@/components/Common/PixelSprite";

import { RoomScene, type RoomDoorways } from "@/components/Dungeon/Room";
import { GameViewPanel } from "@/components/Dungeon/GameViewPanel";
import { CombatantSprite } from "@/components/Enemy/Enemy";
import { createCombatAnimationFrame } from "@/game/entities";
import { createSupportEffectStore } from "@/game/state/supportEffectStore";
import { GAME_PARAMETERS } from "@/game/config/gameparameters";

const doorways: RoomDoorways = {
  bottom: "open",
  left: "wall",
  right: "wall",
  top: "wall",
};

function scene(roomId: string, playerPosition: "top" | "right" | "bottom" | "left" | "center" = "center", sceneDoorways = doorways) {
  return (
    <RoomScene
      actors={[]}
      animationFrame={createCombatAnimationFrame()}
      doorways={sceneDoorways}
      enemyHealthLossAmount={0}
      playerEnergyLossAmount={0}
      playerHealthLossAmount={0}
      playerPosition={playerPosition}
      playerSprite="🛡️"
      roomId={roomId}
      sceneScale={1}
    />
  );
}

test("the outer room border has doorway gaps while guarded-doorway markers stay on the display map", async () => {
  const screen = await render(scene("A1", "center", {
    top: "guarded",
    right: "locked",
    bottom: "open",
    left: "wall",
  }));

  expect(screen.getByTestId("room-frame-gap-top")).toBeTruthy();
  expect(screen.getByTestId("room-frame-gap-right")).toBeTruthy();
  expect(screen.getByTestId("room-frame-gap-bottom")).toBeTruthy();
  expect(screen.queryByTestId("room-frame-gap-left")).toBeNull();
  expect(screen.getByRole("button", { name: "top guarded doorway" })).toBeTruthy();
  expect(screen.queryByText("×")).toBeNull();
  const lockIcon = screen.getByText("🔒");
  expect(lockIcon).toBeTruthy();
  expect(StyleSheet.flatten(lockIcon.props.style)).toMatchObject({ fontSize: 24, lineHeight: 28 });
  expect(screen.getByText("⬇︎")).toBeTruthy();
  const arrowStyle = StyleSheet.flatten(screen.getByText("⬇︎").props.style);
  expect(arrowStyle).toMatchObject({ fontSize: 42, fontWeight: "900", letterSpacing: -2, lineHeight: 48 });
  const arrowMotion = StyleSheet.flatten(screen.getByTestId("doorway-arrow-position-bottom").props.style);
  expect(arrowMotion.animationDuration).toBe("1000ms");
  expect(arrowMotion.animationIterationCount).toBe("infinite");
  expect(arrowMotion.animationName).toEqual({
    from: { transform: [{ translateY: 12 - 2.5 }] },
    to: { transform: [{ translateY: 12 + 2.5 }] },
  });
});

test.each(["top", "right", "bottom", "left"] as const)(
  "keeps the open %s doorway arrow visible when the player enters from that side",
  async (playerPosition) => {
    const allOpenDoorways: RoomDoorways = { top: "open", right: "open", bottom: "open", left: "open" };
    const screen = await render(scene("A1", playerPosition, allOpenDoorways));

    expect(screen.getByTestId(`doorway-arrow-${playerPosition}`)).toBeTruthy();
    expect(["top", "right", "bottom", "left"].map(position => screen.getByTestId(`doorway-arrow-${position}`))).toHaveLength(4);
  },
);

test.each(["top", "right", "bottom", "left"] as const)(
  "moves the %s arrow outward without shifting or overlapping the entering player's clickable target",
  async playerPosition => {
    const screen = await render(scene("A1", playerPosition, { top: "open", right: "open", bottom: "open", left: "open" }));
    const playerTarget = StyleSheet.flatten(screen.getByTestId("local-player-actor").props.style);
    const expectedPlayerPosition = {
      top: { left: 152, top: 64 },
      right: { left: 240, top: 104 },
      bottom: { left: 152, top: 144 },
      left: { left: 64, top: 104 },
    }[playerPosition];
    expect(playerTarget).toMatchObject(expectedPlayerPosition);
    expect(playerTarget.width).toBe(80);
    expect(playerTarget.height).toBe(80);

    const arrowOffset = StyleSheet.flatten(screen.getByTestId(`doorway-arrow-position-${playerPosition}`).props.style);
    expect(arrowOffset.transform).toEqual([{
      [playerPosition === "top" || playerPosition === "bottom" ? "translateY" : "translateX"]:
        playerPosition === "top" || playerPosition === "left" ? -12 : 12,
    }]);
    expect(arrowOffset.animationDuration).toBe("1000ms");
    expect(arrowOffset.animationIterationCount).toBe("infinite");
    expect(arrowOffset.animationName.to).toBeDefined();
    expect(screen.getByRole("button", { name: `Tap ${playerPosition} doorway to move` })).toBeTruthy();
    const doorwayTarget = StyleSheet.flatten(screen.getByTestId(`doorway-pressable-${playerPosition}`).props.style);
    const arrowStyle = StyleSheet.flatten(screen.getByTestId(`doorway-arrow-${playerPosition}`).props.style);
    expect(doorwayTarget.width).toBe(64);
    expect(doorwayTarget.height).toBe(64);
    expect(arrowStyle.fontSize).toBeLessThanOrEqual(doorwayTarget.width);
    expect(Math.abs(arrowOffset.transform[0][playerPosition === "top" || playerPosition === "bottom" ? "translateY" : "translateX"])).toBeLessThan(doorwayTarget.width / 2);
  },
);

test.each(["top", "right", "bottom", "left"] as const)(
  "pressing the visible %s movement arrow activates its aligned doorway target",
  async position => {
    const onDoorwayPress = jest.fn();
    const screen = await render(
      <RoomScene
        actors={[]}
        doorways={{ top: "open", right: "open", bottom: "open", left: "open" }}
        enemyHealthLossAmount={0}
        onDoorwayPress={onDoorwayPress}
        playerEnergyLossAmount={0}
        playerHealthLossAmount={0}
        playerPosition="center"
        playerSprite="warrior_graphic"
        roomId="A1"
        sceneScale={1}
      />,
    );

    const arrow = screen.getByTestId(`doorway-arrow-${position}`);
    const arrowPosition = screen.getByTestId(`doorway-arrow-position-${position}`);
    const target = screen.getByTestId(`doorway-pressable-${position}`);
    expect(arrowPosition.props.pointerEvents).toBe("none");
    await fireEvent.press(target);
    expect(onDoorwayPress).toHaveBeenCalledWith(position);
  },
);

test("a Werewolf hit with no damage shows No Effect in the floating damage position", async () => {
  const animationFrame = { ...createCombatAnimationFrame(), enemyHealthLossElapsed: 40 };
  const screen = await render(
    <RoomScene
      actors={[{ id: "werewolf", currentHealth: 1, isWerewolf: true, kind: "enemy", label: "Werewolf", maxHealth: 1, sprite: "werewolf_graphic" }]}
      animationFrame={animationFrame}
      doorways={doorways}
      enemyHealthLossAmount={0}
      playerEnergyLossAmount={0}
      playerHealthLossAmount={0}
      playerPosition="center"
      playerSprite="warrior_graphic"
      roomId="A1"
      sceneScale={1}
    />,
  );

  expect(screen.getByTestId("werewolf-no-effect")).toHaveTextContent("No Effect!");
  expect(screen.queryByTestId("enemy-health-loss")).toBeNull();
});

test("support feedback is shown over the selected ally", async () => {
  const supportEffectStore = createSupportEffectStore();
  supportEffectStore.trigger({ targetId: "ally", emoji: "🛡️", label: "Vanguard" });
  const screen = await render(
    <RoomScene
      actors={[{ id: "ally", kind: "player", label: "Cleric · ally", sprite: "cleric_graphic", position: "center" }]}
      doorways={doorways}
      enemyHealthLossAmount={0}
      playerEnergyLossAmount={0}
      playerHealthLossAmount={0}
      playerPosition="center"
      playerSprite="warrior_graphic"
      roomId="A1"
      sceneScale={1}
      supportEffectStore={supportEffectStore}
    />,
  );

  expect(within(screen.getByRole("button", { name: "Cleric · ally" })).getByText("Vanguard")).toBeTruthy();
  expect(screen.getAllByTestId("support-feedback")).toHaveLength(1);
});

test("moving from an already aligned position still animates the player toward the doorway", async () => {
  const screen = await render(scene("A1", "center"));

  await act(async () => {
    await screen.rerender(scene("A1", "bottom"));
  });

  const exitAnimation = screen.getByTestId("player-room-exit-animation");
  expect(exitAnimation.props.style.animationDuration).toBe(`${GAME_PARAMETERS.animation.roomExitDurationMs}ms`);
  expect(exitAnimation.props.style.animationName.to).toEqual({ transform: [{ translateY: 34 }] });
});

test("player sprite scale stays constant when moving from the room center to a doorway", async () => {
  const screen = await render(scene("A1", "center"));
  const initialScale = screen.getByTestId("player-sprite-envelope").props.style.transform;

  await screen.rerender(scene("A2", "top"));

  expect(screen.getByTestId("player-sprite-envelope").props.style.transform).toEqual(initialScale);
});

test("shows the new room directly without replaying the previous room snapshot", async () => {
  jest.useFakeTimers();
  try {
    const screen = await render(scene("A1"));

    await act(async () => {
      await screen.rerender(scene("A2"));
      await Promise.resolve();
    });

    expect(screen.queryByTestId("room-transition-snapshot")).toBeNull();
    const incomingRoom = screen.getByTestId("room-incoming-snapshot");
    expect(incomingRoom.props.style.animationName).toBeDefined();
    expect(within(incomingRoom).getByTestId("tiled-room-floor")).toBeTruthy();
    expect(screen.getAllByTestId("tiled-room-floor")).toHaveLength(1);
    expect(screen.getByTestId("room-incoming-snapshot").props.style.transform).toBeUndefined();

    await act(async () => {
      jest.advanceTimersByTime(GAME_PARAMETERS.animation.roomTransitionDurationMs);
    });
    expect(screen.queryByTestId("room-transition-snapshot")).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});

test("pauses player idle bob until the room-entry slide reaches its spot", async () => {
  jest.useFakeTimers();
  try {
    const screen = await render(scene("A1"));
    const idleLayer = screen.getByTestId("combatant-sprite-idle-layer");
    expect(idleLayer.props.style[1].animationPlayState).toBe("running");

    await act(async () => {
      await screen.rerender(scene("A2"));
      await Promise.resolve();
    });
    expect(screen.getByTestId("combatant-sprite-idle-layer").props.style[1].animationPlayState).toBe("paused");

    await act(async () => {
      jest.advanceTimersByTime(GAME_PARAMETERS.animation.roomTransitionDurationMs);
    });
    expect(screen.getByTestId("combatant-sprite-idle-layer").props.style[1].animationPlayState).toBe("running");
  } finally {
    jest.useRealTimers();
  }
});

test("werewolf uses the shared room-entry animation and pauses idle bob while entering", async () => {
  const screen = await render(
    <RoomScene
      actors={[{ id: "werewolf", currentHealth: 4, isWerewolf: true, isEntering: true, entryPosition: "left", kind: "enemy", label: "Werewolf", maxHealth: 4, sprite: "werewolf_graphic" }]}
      doorways={doorways}
      enemyHealthLossAmount={0}
      playerEnergyLossAmount={0}
      playerHealthLossAmount={0}
      playerPosition="center"
      playerSprite="warrior_graphic"
      roomId="A1"
      sceneScale={1}
    />,
  );

  const entryAnimation = screen.getByTestId("werewolf-room-entry-animation");
  expect(entryAnimation.props.style.animationDuration).toBe(`${GAME_PARAMETERS.animation.roomEntryDurationMs}ms`);
  expect(entryAnimation.props.style.animationName.from.transform).toEqual([{ translateX: -22 }, { translateY: 0 }]);
  const idleLayers = screen.getAllByTestId("combatant-sprite-idle-layer");
  expect(idleLayers[0].props.style[1].animationPlayState).toBe("paused");
});

test("pressing an enemy opens combat actions and attack sends that actor to the game handler", async () => {
  const onActorPress = jest.fn();
  const zombie = {
    id: "zombie",
    kind: "enemy" as const,
    label: "Zombie",
    sprite: "🧟",
    position: "center" as const,
  };
  const screen = await render(
    <GameViewPanel
      animationFrame={createCombatAnimationFrame()}
      onCombatActionPress={onActorPress}
      roomDoorways={doorways}
      roomSceneActors={[zombie]}
    />,
  );

  await fireEvent.layout(screen.getByTestId("room-scene-container"), { width: 394, height: 298 });

  await fireEvent.press(screen.getByRole("button", { name: "Zombie" }));
  expect(screen.getByRole("button", { name: "Attack" })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Attack" }));
  expect(onActorPress).toHaveBeenCalledWith({ kind: "enemy", id: "zombie" }, false);
  expect(screen.queryByText("Zombie")).toBeNull();
  expect(screen.queryByText("Player")).toBeNull();
});

test("waiting for other players displays a message while dimming the room", async () => {
  const screen = await render(
    <GameViewPanel
      animationFrame={createCombatAnimationFrame()}
      roomDoorways={doorways}
      waitingForPlayers
    />,
  );

  expect(screen.getByText("Waiting for other players…")).toBeTruthy();
  expect(StyleSheet.flatten(screen.getByTestId("game-scene-content").props.style).opacity).toBe(0.28);
  expect(screen.queryByText(/Help your party reach the stairs/)).toBeNull();
});

test("player and enemy press targets cover the full actor sprite envelope", async () => {
  const enemy = { id: "zombie-hitbox", kind: "enemy" as const, label: "Zombie", sprite: "zombie_graphic", position: "center" as const };
  const screen = await render(
    <RoomScene
      actors={[enemy]}
      doorways={doorways}
      enemyHealthLossAmount={0}
      playerEnergyLossAmount={0}
      playerHealthLossAmount={0}
      playerPosition="center"
      playerSprite="warrior_graphic"
      roomId="A1"
      sceneScale={1}
    />,
  );

  for (const testID of ["local-player-actor", "room-actor-enemy-zombie-hitbox"]) {
    const pressable = screen.getByTestId(testID);
    const styles = Array.isArray(pressable.props.style) ? pressable.props.style : [pressable.props.style];
    const dimensions = Object.assign({}, ...styles.filter(style => style && typeof style === "object"));
    expect(dimensions.width).toBe(80);
    expect(dimensions.height).toBe(80);
  }
});

test("pressing a clickable ally sprite invokes the actor handler with that player", async () => {
  const ally = { id: "ally", kind: "player" as const, label: "Cleric · ally", sprite: "cleric_graphic", position: "right" as const };
  const onActorPress = jest.fn();
  const screen = await render(
    <RoomScene
      actors={[ally]}
      doorways={doorways}
      enemyHealthLossAmount={0}
      onCombatActionPress={onActorPress}
      playerEnergyLossAmount={0}
      playerHealthLossAmount={0}
      playerPosition="center"
      playerSprite="warrior_graphic"
      roomId="A1"
      sceneScale={1}
    />,
  );

  await fireEvent.layout(screen.getByTestId("room-scene-container"), { width: 394, height: 298 });
  await fireEvent.press(screen.getByRole("button", { name: "Cleric · ally" }));
  expect(screen.getByRole("button", { name: "Support" })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Support" }));
  expect(onActorPress).toHaveBeenCalledWith({ kind: "player", id: "ally" }, false);
});

test("pressing the local player sprite opens the combat action selector", async () => {
  const screen = await render(
    <RoomScene
      actors={[]}
      doorways={doorways}
      enemyHealthLossAmount={0}
      playerEnergyLossAmount={0}
      playerHealthLossAmount={0}
      playerPosition="center"
      playerSprite="warrior_graphic"
      roomId="A1"
      sceneScale={1}
    />,
  );

  await fireEvent.layout(screen.getByTestId("room-scene-container"), { width: 394, height: 298 });
  await fireEvent.press(screen.getByRole("button", { name: "Player" }));
  expect(screen.getByRole("button", { name: "Support" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Charged support" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Cancel combat action" })).toBeTruthy();
});

test("loot chests render only the chest sprite while keeping an accessible pickup name", async () => {
  const chest = {
    id: "health-potion-room-item",
    kind: "item" as const,
    label: "Chest containing Health Potion",
    sprite: "chest_closed_graphic",
    contentSprite: "health_potion_graphic",
    isChest: true,
    position: "center" as const,
  };
  const screen = await render(
    <GameViewPanel
      animationFrame={createCombatAnimationFrame()}
      roomDoorways={doorways}
      roomSceneActors={[chest]}
    />,
  );

  expect(screen.getByRole("button", { name: "Chest containing Health Potion" })).toBeTruthy();
  expect(screen.queryByText("Chest containing Health Potion")).toBeNull();
  expect(screen.queryByText("Player")).toBeNull();
  expect(screen.getAllByTestId("pixel-sprite-image").length).toBeGreaterThan(0);
});

test("a failed sprite image falls back, and switching sprites retries the new image", async () => {
  const screen = await render(<PixelSprite label="Warrior" size={24} sprite="warrior_graphic" />);

  await fireEvent(screen.getByTestId("pixel-sprite-image"), "error");
  expect(screen.getByText("❔")).toBeTruthy();

  await screen.rerender(<PixelSprite label="Zombie" size={24} sprite="zombie_graphic" />);
  expect(screen.getByTestId("pixel-sprite-image")).toBeTruthy();

  await screen.rerender(<PixelSprite label="Warrior" size={24} sprite="warrior_graphic" />);
  expect(screen.getByTestId("pixel-sprite-image")).toBeTruthy();
});

test("player idle animation style stays stable as combat progress updates", async () => {
  const sprite = (attackProgress: number | null, animationsPaused = false) => (
    <CombatantSprite
      accessibilityLabel="Player"
      attackDirection="left"
      attackProgress={attackProgress}
      damageProgress={null}
      animationsPaused={animationsPaused}
      idleAnimationPaused={false}
      sprite="warrior_graphic"
      size={56}
    />
  );
  const screen = await render(sprite(null));
  const idleLayer = screen.getByTestId("combatant-sprite-idle-layer");
  const idleStyle = idleLayer.props.style;

  await screen.rerender(sprite(0.5, true));

  expect(screen.getByTestId("combatant-sprite-idle-layer").props.style).toBe(idleStyle);
});

test("idle bob web animation styles survive the Animated.View style boundary", async () => {
  const screen = await render(
    <CombatantSprite
      accessibilityLabel="Warrior"
      animationsPaused
      damageProgress={null}
      idleAnimationPaused
      sprite="warrior_graphic"
    />,
  );
  const idleStyle = screen.getByTestId("combatant-sprite-idle-layer").props.style[1];

  expect(idleStyle).toEqual({
    animationName: {
      from: { transform: [{ translateY: -GAME_PARAMETERS.animation.bounceDistance }] },
      to: { transform: [{ translateY: GAME_PARAMETERS.animation.bounceDistance }] },
    },
    animationDuration: `${GAME_PARAMETERS.animation.bounceDurationMs / 2}ms`,
    animationDirection: "alternate",
    animationIterationCount: "infinite",
    animationTimingFunction: "ease-in-out",
    animationPlayState: "paused",
  });
});

test("player idle bob keeps running while gameplay effects are paused", async () => {
  const screen = await render(
    <RoomScene
      actors={[]}
      animationsPaused
      animationFrame={createCombatAnimationFrame()}
      doorways={doorways}
      enemyHealthLossAmount={0}
      playerEnergyLossAmount={0}
      playerHealthLossAmount={0}
      playerPosition="center"
      playerSprite="warrior_graphic"
      roomId="A1"
      sceneScale={1}
    />,
  );

  const idleLayer = screen.getByTestId("combatant-sprite-idle-layer");
  expect(idleLayer.props.style[1].animationPlayState).toBe("running");
});

test("a solo player enters near the center of the selected room edge", async () => {
  const screen = await render(scene("A1", "left"));
  const playerStyle = screen.getByTestId("local-player-actor").props.style;
  const flattened = Array.isArray(playerStyle) ? Object.assign({}, ...playerStyle.filter(value => typeof value === "object")) : playerStyle;

  expect(flattened.left).toBe(64);
  expect(flattened.top).toBe((288 - 80) / 2);
});

test("doorway guards render beside the doorway they block, centered along that edge", async () => {
  const positions = ["top", "right", "bottom", "left"] as const;
  const screen = await render(
    <RoomScene
      actors={positions.map(position => ({
        id: `${position}-guard`,
        kind: "enemy" as const,
        isDoorwayGuard: true,
        label: `${position} guard`,
        position,
        sprite: "werewolf_graphic",
      }))}
      doorways={{ top: "guarded", right: "guarded", bottom: "guarded", left: "guarded" }}
      enemyHealthLossAmount={0}
      playerEnergyLossAmount={0}
      playerHealthLossAmount={0}
      playerPosition="center"
      playerSprite="warrior_graphic"
      roomId="A1"
      sceneScale={1}
    />,
  );
  const expected: Record<typeof positions[number], { left: number; top: number }> = {
    top: { left: 152, top: -8 },
    right: { left: 312, top: 104 },
    bottom: { left: 152, top: 216 },
    left: { left: -8, top: 104 },
  };

  for (const position of positions) {
    const guard = StyleSheet.flatten(screen.getByTestId(`room-actor-enemy-${position}-guard`).props.style);
    expect(guard).toMatchObject(expected[position]);
    expect(guard.left + guard.width / 2).toBe(position === "left" ? 32 : position === "right" ? 352 : 192);
    expect(guard.top + guard.height / 2).toBe(position === "top" ? 32 : position === "bottom" ? 256 : 144);
    const visual = StyleSheet.flatten(screen.getByTestId(`doorway-guard-visual-${position}`).props.style);
    expect(visual.width).toBe(80);
    expect(visual.transform).toBeUndefined();
  }
});

test("scaled doorway guards stay centered on their doorway axes in crowded rooms", async () => {
  const positions = ["top", "right", "bottom", "left"] as const;
  const screen = await render(
    <RoomScene
      actors={[
        ...Array.from({ length: 12 }, (_, index) => ({
          id: `center-enemy-${index}`,
          kind: "enemy" as const,
          label: `Enemy ${index}`,
          position: "center" as const,
          sprite: "zombie_graphic",
        })),
        ...positions.map(position => ({
          id: `${position}-guard`,
          kind: "enemy" as const,
          isDoorwayGuard: true,
          label: `${position} guard`,
          position,
          sprite: "werewolf_graphic",
        })),
      ]}
      doorways={{ top: "guarded", right: "guarded", bottom: "guarded", left: "guarded" }}
      enemyHealthLossAmount={0}
      playerEnergyLossAmount={0}
      playerHealthLossAmount={0}
      playerPosition="center"
      playerSprite="warrior_graphic"
      roomId="A1"
      sceneScale={1}
    />,
  );
  const expected: Record<typeof positions[number], { left: number; top: number }> = {
    top: { left: 152, top: -8 },
    right: { left: 312, top: 104 },
    bottom: { left: 152, top: 216 },
    left: { left: -8, top: 104 },
  };

  for (const position of positions) {
    const guard = screen.getByTestId(`room-actor-enemy-${position}-guard`);
    const style = StyleSheet.flatten(guard.props.style);
    expect(style).toMatchObject(expected[position]);
    expect(style.width).toBe(80);
    expect(style.height).toBe(80);
    expect(style.left + style.width / 2).toBe(position === "left" ? 32 : position === "right" ? 352 : 192);
    expect(style.top + style.height / 2).toBe(position === "top" ? 32 : position === "bottom" ? 256 : 144);
    const visual = StyleSheet.flatten(screen.getByTestId(`doorway-guard-visual-${position}`).props.style);
    expect(visual.width).toBe(80);
    expect(visual.transform).toBeUndefined();
  }
});
