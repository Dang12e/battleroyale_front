import { schema, t, type SchemaType } from "@colyseus/schema";
import { DroppedItemsState } from "./DroppedItemsState.js";
import { PlayerState } from "./PlayerState.js";
import { ItemState } from "./ItemState.js";
import {SafeZone} from "./SafeZone.js";
export enum GameStateCode
{
  MATCH_MAKING=0,
  WAITING_CLIENT=1,
  DATA_LOADING=2,
  COUNT_DOWN=3,
  PLAYING=4,
  GAME_END=5,
  
}
export const MyRoomState = schema({
  alive:t.uint16(),
  playernumber:t.uint16(),
  gamestate:t.uint8(),
  safeZone:SafeZone,
  droppedItems: t.map(ItemState),
  players:t.array(PlayerState)

});
export type MyRoomState = SchemaType<typeof MyRoomState>;

