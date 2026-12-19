import { schema, t, type SchemaType } from "@colyseus/schema";

export const DEFAULT_PLAYER_LIVES = 3;

export const StaminaSettings = {
  max: 200,
  idleRecoveryPerSecond: 20,
  walkRecoveryPerSecond: 10,
  rollCost: 40,
  runDrainPerSecond: 10,
  attackCost: 12,
} as const;

export const speedModifier = {
  run: 1.5,
  dash: 2.0,
} as const;

export const PlayerState = schema({
  sessionId: t.string(),
  name: t.string().default("player"),

  x: t.number().default(0),
  y: t.number().default(0),
  hp: t.number().default(200),
  stamina: t.number().default(StaminaSettings.max),
  lives: t.uint8().default(DEFAULT_PLAYER_LIVES),
  moveSpeed: t.number().default(4),
  armorDurability: t.number().default(0),
  armorMaxDurability: t.number().default(0),
  hpRegen: t.number().default(0),
  staminaRegen: t.number().default(0),
  actionState: t.string().default("idle"),
  modifiers: t.array("number"),
});

export type PlayerState = SchemaType<typeof PlayerState>;

// CHỈ SỐ MẶC ĐỊNH: [armor, speed (tiles/sec), vision, maxHp, maxStamina]
export class DefaultPlayerStats {
  public static readonly stats = new Array<number>(0, 4, 3, 200, StaminaSettings.max);
  public static readonly speedModifier = speedModifier;
}

export enum StatsEnum {
  armor = 0,
  speed = 1,
  vision = 2,
  maxHp = 3,
  maxStamina = 4,
}
