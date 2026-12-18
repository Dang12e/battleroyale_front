import { Predict } from "@colyseus/sdk";
import { Scene } from "phaser";
import { ClientPrediction } from "../ClientPrediction/ClientPrediction";
import { ColyseusClient } from "../colyseusCallback/ColyseusClient";
import { PlayerState } from "../../schemas/PlayerState";
import { PlayerInputType } from "../../schemas/PlayerInput";
import { AnimRegistry } from "../Animation/AnimRegistery";
import { PlayerMap } from "../gamedata/PlayerMap";
import { InputHandler } from "../input/InputHandler";

export class BattleRoyale extends Scene {
  private clientPredict!:ClientPrediction;
  private colyseusClient!:ColyseusClient;
  private animRegister!:AnimRegistry;
  private playerMap:PlayerMap=new PlayerMap();
  private predict:Predict;
  private InputHandler:InputHandler;
  constructor() {
    super("BattleRoyale");
  }

  preload() {
        this.load.atlas('goblin','assets/goblin/goblin.png','assets/goblin/goblin.json')
    
  }

  create() {
    
    this.animRegister=new AnimRegistry(this.game);
    this.animRegister.load();
    this.colyseusClient=new ColyseusClient();
    this.colyseusClient.init().then((room) => {
    this.clientPredict=new ClientPrediction(room,(state:PlayerState,cmd:PlayerInputType,dt:number)=>{
      console.error("[BattleRoyal] no applyInput call back called");
    })
    this.predict=this.clientPredict.getPredict();

  }).catch((err) => {
    console.error("Không thể vào phòng:", err);
  })
  }

  
  update(_time: number, delta: number): void {
    this.predict?.tick(_time);
  }

  
}