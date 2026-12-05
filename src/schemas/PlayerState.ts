import { schema, t, type SchemaType } from "@colyseus/schema";

export const PlayerState = schema({

  sessionId:t.string(),
  name:t.string().default("player"),

  x:t.number().default(0),
  y:t.number().default(0),
  hp:t.number().default(100),
  

});
export type PlayerState = SchemaType<typeof PlayerState>;
//CHỈ SỐ MẶC ĐỊNH
export class DefaultPlayerStats{
  public static stats=new Array<number>(0,100,3,100);
}