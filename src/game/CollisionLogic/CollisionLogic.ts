import { PlayerState } from "../../schemas/PlayerState";
import { GridData } from "../gamedata/GridData";

export class CollisionLogic{
    public static movePlayerWithCollisionLogic(playerstate:PlayerState,speed:number,moveX:number,moveY:number,delta:number,map:GridData)
    {
      const toX= playerstate.x+moveX*speed*delta;
      const toY=playerstate.y+moveY*speed*delta;
      const cell=map.getCellbyWorldPos(toX,toY);
      if(cell&&!cell.isWall)
      {
        playerstate.x=toX;
        playerstate.y=toY;
      }
    }
}