import { ArraySchema, schema, t, type SchemaType } from "@colyseus/schema";
import { ItemState } from "./ItemState.js";
export const StaminaSettings = {
  max: 100,
  idleRecoveryPerSecond: 20,
  walkRecoveryPerSecond: 10,
  rollCost: 40,
  runDrainPerSecond: 10,
} as const;

export const PlayerState = schema({

  sessionId:t.string(),
  name:t.string(),

  x:t.number().default(0),
  y:t.number().default(0),
  hp:t.number().default(100),
  stamina:t.number().default(StaminaSettings.max),
  modifiers:t.array('number'),

});
export type PlayerState = SchemaType<typeof PlayerState>;
//CHỈ SỐ MẶC ĐỊNH
export class DefaultPlayerStats{
  public static stats=new Array<number>(0,1,3,100);
    static speedModifier: any;
}
export enum StatsEnum{
    armor=0,
    speed=1,
    vision=2,
    maxHp=3
}
export const speedModifier={
   run:1.2,
   dash:1.5
}