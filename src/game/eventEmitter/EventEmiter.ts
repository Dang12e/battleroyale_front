import EventEmitter from 'eventemitter3';
import { ItemState } from '../../schemas/ItemState';
import { PlayerState } from '../../schemas/PlayerState';

type UIEvents = {
  "droplist:add": (item: ItemState) => void;
  "droplist:remove": (itemId: string) => void;
  "droplist:clear": () => void;
  "hotbar:select": (slot: number) => void;
  "hotbar:change": (slot: number, item: ItemState) => void;
  "hotbar:remove": (slot: number) => void;
  "hotbar:equip": (itemId: string) => void;
  "healthbar:change": (value: number, maxValue?: number) => void;
  "staminabar:change": (value: number, maxValue?: number) => void;
};
type RenderEvents={
    "item:add": (item:ItemState)=>void;
    "item:remove":(item:ItemState)=>void;
    "player:add":(playerstate:PlayerState)=>void;
    "player:remove":(PlayerState:PlayerState)=>void;
}

class RenderEventEmitter extends EventEmitter<RenderEvents>{}
class UIEventEmitter extends EventEmitter<UIEvents> {}

export const render=new RenderEventEmitter();
export const ui=new UIEventEmitter();
