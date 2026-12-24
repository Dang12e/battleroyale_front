import EventEmitter from 'eventemitter3';
import { ItemState } from '../../schemas/ItemState';
import { PlayerState } from '../../schemas/PlayerState';
import { Cell } from '../gamedata/Cell';



type dataEvents={
  "hotbar:change":(slot:number,item:ItemState)=>void;
  "hotbar:select":(slot:number)=>void;
  "hotbar:equip":(slot:number)=>void;
  "inventory:change":(slot:number,item:ItemState)=>void;
  "items:add":(item:ItemState)=>void;
  "items:remove":(item:ItemState)=>void;
  "hp:change":(value:number,maxValue:number)=>void;
  "stamina:change":(value:number,maxValue:number)=>void;
  "dir:change":(dir:boolean)=>void;
}


class DataEmitter extends EventEmitter<dataEvents>{}
export const data=new DataEmitter();
export class DataEventEmitter{
  public static readonly emiiter=new DataEmitter();
  public static reset()
  {
    this.emiiter.removeAllListeners();
  }

}