import { schema, t, type SchemaType } from "@colyseus/schema";

export const SafeZone = schema({
  x:t.number(),
  y:t.number(),
  nextX:t.number(),
  nextY:t.number(),
  Radius:t.number(),
  targetRadius:t.number(),
  timer:t.number()
});
export type SafeZone = SchemaType<typeof SafeZone>;

export enum SafeZoneState{
    WAITING=0,
    SHRINKING=1,
}