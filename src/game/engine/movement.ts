import { getNeighborInGrid, getRoomId, getGridPosition, type Direction, type DungeonMap, type GridPosition } from "@/game/dungeon/types";
import { getRoom, hasRoomStairs, moveCurrentPosition, revealRooms, unlockDoor } from "@/game/dungeon/rooms";

export type RoomMovement = { map: DungeonMap; roomId: string; nextRoomId: string; openedLock: boolean; usedKey: boolean; startingPosition: GridPosition | null };

/** Resolves one doorway action without mutating the source map. */
export function resolveRoomMovement({
  canUseKey,
  direction,
  isThief,
  map,
  revealAdjacent,
  roomId,
}: {
  canUseKey: boolean;
  direction: Direction;
  isThief: boolean;
  map: DungeonMap;
  revealAdjacent: boolean;
  roomId: string;
}): RoomMovement | null {
  const room = getRoom(map, roomId);
  const boundary = room[direction];
  if (boundary === "wall" || boundary === "guarded") return null;

  const neighbor = getNeighborInGrid(map.rooms, room, direction);
  if (!neighbor) return null;
  const nextRoomId = getRoomId(neighbor);
  getRoom(map, nextRoomId);

  const openedLock = boundary === "locked";
  if (openedLock && !isThief && !canUseKey) return null;
  const unlockedMap = openedLock ? unlockDoor(map, roomId, direction) : map;
  const destinationId = nextRoomId;
  const destination = getRoom(unlockedMap, destinationId);
  const movedMap = moveCurrentPosition(unlockedMap, destinationId);
  const positionedMap = {
    ...movedMap,
    rooms: movedMap.rooms.map((row) => row.map((candidate) => ({
      ...candidate,
      isCurrentPosition: candidate.id === destinationId,
    }))),
  };
  return {
    map: revealRooms(positionedMap, destinationId, revealAdjacent),
    roomId: destinationId,
    nextRoomId: destinationId,
    openedLock,
    usedKey: openedLock && canUseKey && !isThief,
    startingPosition: hasRoomStairs(destination) ? getGridPosition(destinationId) : null,
  };
}
