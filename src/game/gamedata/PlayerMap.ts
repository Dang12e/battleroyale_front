import { Player } from "../entities/Player";

export class PlayerMap
{
    public localPlayer?:Player;
    public players:Map<string,Player>=new Map<string,Player>();
}