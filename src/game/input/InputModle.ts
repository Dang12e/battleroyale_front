import { Scene } from "phaser";
import { PlayerInputType } from "../../schemas/PlayerInput";
import { Room } from "@colyseus/sdk";

export abstract class InputModule
{
  constructor(scene:Scene,protected lastestInput:PlayerInputType,protected room:Room)
  {

  }
  public abstract update():void;

}