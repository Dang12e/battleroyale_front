import EventEmitter from 'eventemitter3';
import { ItemState } from '../../schemas/ItemState';
import { PlayerState } from '../../schemas/PlayerState';
import { Cell } from '../gamedata/Cell';

type UIEvents = {
  "droplist:change": (cell:Cell) => void;
  "hotbar:select":(slot:number)=>void;
  "hotbar:change":(slot:number,item:ItemState)=>void;
  "hotbar:remove":(slot:number)=>void;
  "hotbar:equip":(slot:number)=>void;
  "healthbar:change":(value:number,maxValue:number)=>void;
  "staminabar:change":(value:number,maxValue:number)=>void;
};
type RenderEvents={
    "item:add": (item:ItemState)=>void;
    "item:remove":(item:ItemState)=>void;
    "player:add":(playerstate:PlayerState)=>void;
    "player:remove":(PlayerState:PlayerState)=>void;
}
type dataEvents={
  "hotbar:change":(slot:number,item:ItemState)=>void;
  "hotbar:select":(slot:number)=>void;
  
}

class RenderEventEmitter extends EventEmitter<RenderEvents>{}
class UIEventEmitter extends EventEmitter<UIEvents> {}
class DataEmitter extends EventEmitter<dataEvents>{}
export const render=new RenderEventEmitter();
export const ui=new UIEventEmitter();
export const data=new DataEmitter();