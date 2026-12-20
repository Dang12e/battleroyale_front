import { Predict, Room } from "@colyseus/sdk";
import { Scene } from "phaser";
import { ClientPrediction } from "../ClientPrediction/ClientPrediction";
import { ColyseusClient } from "../colyseusCallback/ColyseusClient";
import { AnimRegistry } from "../Animation/AnimRegistery";
import { PlayerMap } from "../gamedata/PlayerMap";
import { InputHandler } from "../input/InputHandler";
import { PlayerCallBacks } from "../colyseusCallback/schema-callbacks/PlayerstateCallback";
import { ItemStateCallback } from "../colyseusCallback/schema-callbacks/ItemStateCallback";
import { GridData } from "../gamedata/GridData";
import { ItemRenderer } from "../Render/Items/ItemRenderer";
import { PlayerRenderer } from "../Render/Player/PlayerRender";
import { ChestSpritePool } from "../SpritePools/ChestSpritePool";
import { MyRoomState } from "../../schemas/MyRoomState";
import { StatusBarsUI } from "../ui/StatsUI";
import { DropListUI } from "../ui/DropList";
import { HotbarData } from "../gamedata/HotbarData";
import { HotbarUI } from "../ui/HotbarUI";
import { DragController } from "../ui/DragController";
import { ExplosionVfxPool } from "../Render/vfx/VFXRenderer";
import { StateMachine } from "../LocalSimulation/StateMachine";
import { IdleState } from "../LocalSimulation/IdleState";
import { MoveState } from "../LocalSimulation/MoveState";
import { Run } from "../LocalSimulation/Run";
import { DashState } from "../LocalSimulation/DashState";
import { UseItemState } from "../LocalSimulation/UseItemState";
import { DeathState } from "../LocalSimulation/DeathState";
import { MessageHandler } from "../colyseusCallback/message-handlers/MessageHandler";
import { GameLayers } from "../cameras-and-containers/GameLayers";
import { SpriteFlipper } from "../Animation/SpriteFlipper";
import { TileMapLoader } from "../Tilemap/TilemapLoader";

export class BattleRoyale extends Scene {
  private clientPredict!:ClientPrediction;
  private colyseusClient!:ColyseusClient;
  private animRegister!:AnimRegistry;
  private playerMap:PlayerMap=new PlayerMap();
  private predict!:Predict;
  private InputHandler!:InputHandler;
  private map!:GridData;
  private itemrenderer!:ItemRenderer;
  private playerRenderer!:PlayerRenderer;
  private room!:Room<MyRoomState>;
  private statsUI!:StatusBarsUI;
  private droplistUI!:DropListUI;
  private hotbarUI!:HotbarUI;
  private dragController!:DragController;
  private vfxRenderer!:ExplosionVfxPool;

  private stateMachine!:StateMachine;
  private hotBarData!:HotbarData;
  private gamelayers:GameLayers;

  private tilemapLoader!:TileMapLoader;
  constructor() {
    super("BattleRoyale");
  }

  preload() {
        this.load.tilemapTiledJSON('map','assets/Map/BYmap50x50x16.json');
        this.load.image('terrain-img','assets/Map/mapTileSets.png');
        this.load.atlas('goblin','assets/goblin/goblin.png','assets/goblin/goblin.json');
        this.load.image('chest','assets/pixel/chest.png');
        this.load.image('slot',"assets/itemicon/itemdisc_01.png");
        this.load.image('none',"assets/itemicon/slot00.png");
        this.load.image('sword','assets/itemicon/sword.png')
        this.load.image('medkit','assets/itemicon/medkit.png')
        this.load.image('armor','assets/itemicon/armor.png')
        this.load.spritesheet('vfx-explosion','assets/vfx/impact_fireclouds_med_sheet.png',{frameWidth:100,frameHeight:100});

  }

  create() {
    const animConfig: Phaser.Types.Animations.Animation = {
      key: 'explosion',
      frames: this.anims.generateFrameNumbers('vfx-explosion', { start: 0, end: 7 }),
      frameRate: 25,
      repeat: 0,
    };
    this.anims.create(animConfig);
    


    this.gamelayers=new GameLayers(this,'UI',{zoom:3});
    this.tilemapLoader=new TileMapLoader(this,this.gamelayers.getWorldRoot());
    this.tilemapLoader.init('map','terrain-img','sunny_side');
    
    this.hotBarData=new HotbarData();
    this.hotBarData.init();
   
    const hotbarWidth=64*5+8*4;
    this.hotbarUI=new HotbarUI({
      scene:this,
      bgKey:'slot',
      iconEmptyKey:'none',
      parent:this.gamelayers.getUiRoot(),
      x:(this.scale.width-hotbarWidth)/2,
      y:this.scale.height-72
    });
    this.hotbarUI.init();
    this.statsUI=new StatusBarsUI({
      scene:this,
      parent:this.gamelayers.getUiRoot(),
      x:16,
      y:16
    });
    this.statsUI.init();
    this.map=new GridData({
      width:50,height:50,cellSize:16
    })
    this.itemrenderer=new ItemRenderer(this.map,new ChestSpritePool(
      this,
      'chest',
      10,
      undefined,
      this.gamelayers.getWorldRoot()
    ));
    this.animRegister=new AnimRegistry(this.game);
    this.animRegister.load();
    this.colyseusClient=new ColyseusClient();
    this.colyseusClient.init().then((room) => {
    this.dragController=new DragController(this,room,this.gamelayers.getUiRoot());
    this.dragController.init();
    
    this.clientPredict=new ClientPrediction(room,(state,cmd,dt)=>{
      this.stateMachine.update(state,cmd,dt);
    })
    this.room=room;
    
    ItemStateCallback.init(this.map,room);
    PlayerCallBacks.init(
      room,
      this.playerMap,
      this,
      this.clientPredict,
      this.gamelayers,
      (localPlayer,playerState)=>{
        
        
        const idleState=new IdleState();
        this.stateMachine=new StateMachine(
          idleState,
          idleState,
          {
            input:this.clientPredict.getRoomInput().data,
            state:playerState,
            player:localPlayer,
            hotbar:this.hotBarData
          },
          [idleState,new MoveState(),new Run(),new DashState(),new UseItemState(),new DeathState()]
        );
        this.vfxRenderer=new ExplosionVfxPool(
          'explosion',
          'vfx-explosion',
          16,
          this,
          localPlayer,
          16,
          this.map.cellSize * 5 * Math.SQRT2,
          this.gamelayers.getWorldRoot()
        );
        MessageHandler.init(room,this.hotBarData,this.vfxRenderer);
        this.droplistUI=new DropListUI({
          scene:this,
          bgKey:'none',
          iconEmptyKey:'none',
          gridData:this.map,
          localPlayer,
          parent:this.gamelayers.getUiRoot(),
          x:this.scale.width-196,
          y:16
        });
        this.droplistUI.init();
      }
    );
    this.predict=this.clientPredict.getPredict();
    this.playerRenderer=new PlayerRenderer(room,this.predict,this.clientPredict,this.playerMap,this.map);
    this.InputHandler=new InputHandler(this,room,this.clientPredict.getRoomInput(),this.predict);
    this.InputHandler.init();
    
  }).catch((err) => {
    console.error("Không thể vào phòng:", err);
  })
  }

  
  update(_time: number, delta: number): void {
    
    this.InputHandler?.update(_time,delta);
    this.playerRenderer?.update();
    this.droplistUI?.update(_time,delta);
    
    this.vfxRenderer?.update(_time);

  }

  
}