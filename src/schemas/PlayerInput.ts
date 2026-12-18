// shared/input.ts
import { schema, SchemaType, t } from "@colyseus/schema";

export const ActionFlag = {
  NONE: 0,
  WALK: 1 << 0,     // 1 (giữ phím)
  RUN: 1 << 1,      // 2 (giữ phím)
  ROLL: 1 << 2,     // 4 (bấm 1 lần)
  USE_ITEM: 1 << 3, // 8 (bấm 1 lần)
} as const;

export const VALID_ACTION_MASK =
  ActionFlag.WALK |
  ActionFlag.RUN |
  ActionFlag.ROLL |
  ActionFlag.USE_ITEM;

export const PlayerInput = schema(
  {
    moveX: t.int8().default(0),
    moveY: t.int8().default(0),
    targetX:t.int32(),
    targetY:t.int32(),
    selectedSlot: t.uint8().default(0),
    actions: t.uint8(), // 4 flag chỉ cần 1 byte
  },
  "PlayerInput"
);

export type PlayerInputType = SchemaType<typeof PlayerInput>;

export function sanitizeActions(mask: number): number {
  return mask & VALID_ACTION_MASK;
}

export function hasAction(mask: number, flag: number): boolean {
  return (mask & flag) !== 0;
}

export function addAction(mask: number, flag: number): number {
  return (mask | flag) & VALID_ACTION_MASK;
}

export function clearAction(mask: number, flag: number): number {
  return mask & ~flag;
}

export function clearAllAction(): number {
  return ActionFlag.NONE;
}