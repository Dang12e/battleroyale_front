import { Client, Room } from "@colyseus/sdk";
import { MyRoomState } from "../../schemas/MyRoomState";

export class ColyseusClient{
    private client :Client= new Client("http://localhost:2567");
    private room:Room;
    constructor()
    {
        
    }
    public async init(): Promise<Room<MyRoomState>> {
  this.room = await this.client.joinOrCreate<MyRoomState>("my_room");
  return this.room;
}
    
}