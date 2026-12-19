import { schema, t, type SchemaType } from "@colyseus/schema";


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
 
  state:t.int8(),
  itemcode:t.int8(),
  x:t.number().default(0),
  y:t.number().default(0),
  hp:t.number().default(100),
  selectedSlot:t.number().default(0),
  stamina:t.number().default(StaminaSettings.max),
  modifiers:t.array('number'),

});
export type PlayerState = SchemaType<typeof PlayerState>;
//CHỈ SỐ MẶC ĐỊNH
export class DefaultPlayerStats{
  public static stats=new Array<number>(0,1,3,100);
    static speedModifier: any;
}
export enum StateCode{
 idle=0,
 walk=1,
 run=2,
 useItem=3,
 dash=4,
 death=5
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
export const timming={
  dash:0.5
}
