import{Scene,Input,Cameras,GameObjects,Scale,Scenes} from 'phaser';
import { CameraController } from "../objects/CameraController";
import { GridData } from "../objects/GridData";
import { GridHoverRenderer } from "../objects/GridHoverRenderer";
import { Client, Room,Callbacks } from "@colyseus/sdk";
import { Player } from "../objects/Presentation/Player";
import { ChestSpritePool } from '../objects/ObjPools/ChestSpritePool';
import { DefaultPlayerStats, PlayerState } from '../../schemas/PlayerState';
import { MyRoomState } from '../../schemas/MyRoomState';
import { RangeOverlay } from '../objects/RangeOverlay';
import { InputHandlerManager } from '../objects/InputHandler/InputHandlerManager';
import { MoveData, MoveInput } from '../objects/InputHandler/MoveInput';
import { DefaultInputHandler } from '../objects/InputHandler/DefaultInputHandler';
import { DropListView } from '../objects/DropList';
import { LootInput } from '../objects/InputHandler/LootInput';
import {HotBar} from '../objects/HotBar';
import { StatusPanel } from '../objects/StatusPanel';
import { PIXEL_SCALE } from '../art/PixelArt';

export class BattleRoyale extends Scene {
    worldContainer!: GameObjects.Container;
    uiContainer!: GameObjects.Container;
    mapContainer!: GameObjects.Container;
    chestContainer!: GameObjects.Container;
    playerContainer!: GameObjects.Container;
    overlayContainer!: GameObjects.Container;
    uiCamera!: Cameras.Scene2D.Camera;
    player!: Player;
    cameraController!: CameraController;
    gridData!: GridData;
    hoverRenderer!:GridHoverRenderer;
    rangeOverlay!:RangeOverlay;
    client:Client;
    room:Room<MyRoomState>;
    chestSpritePool!: ChestSpritePool;
    inputHandlerManager!: InputHandlerManager<BattleRoyale>;
    dropList!:DropListView;
    hotBar!:HotBar;
    statusPanel!:StatusPanel;



    constructor() {
        super('BattleRoyale');
    }

    // Texture nhân vật, rương, icon được sinh bằng code trong Boot (registerPixelArt), không cần preload ảnh.

    create() {
       this.initMap();
       this.initPlayer();
       this.initCameraAndContainers();
       this.statusPanel=new StatusPanel(this,this.uiContainer);

       this.initChestSpritePool();
       this.initColyseusCallback();
       this.initInputHandlerManager();
       this.initHotBar();
       this.initDropList();
       this.initInput();
       this.hoverRenderer=new GridHoverRenderer(this,this.gridData,this.overlayContainer);
       this.rangeOverlay=new RangeOverlay(this,this.gridData.cellSize,15,this.overlayContainer);
       this.refreshCameraIgnores();

    }

    private refreshCameraIgnores()
    {
        this.cameras.main.ignore(this.uiContainer);
        this.uiCamera.ignore(this.worldContainer);
    }

    private initCameraAndContainers()
    {
        this.worldContainer=this.add.container(0,0).setName('worldContainer');
        this.mapContainer=this.add.container(0,0).setName('mapContainer');
        this.chestContainer=this.add.container(0,0).setName('chestContainer');
        this.playerContainer=this.add.container(0,0).setName('playerContainer');
        this.overlayContainer=this.add.container(0,0).setName('overlayContainer');
        this.worldContainer.add([
            this.mapContainer,
            this.chestContainer,
            this.playerContainer,
            this.overlayContainer,
        ]);
        this.mapContainer.add(this.add.image(0,0,'ground').setOrigin(0).setScale(PIXEL_SCALE));
        this.uiContainer=this.add.container(0,0).setName('uiContainer');

        const worldCamera=this.cameras.main;
        this.uiCamera=this.cameras.add(0,0,this.scale.width,this.scale.height,false,'uiCamera');
        worldCamera.ignore(this.uiContainer);
        this.uiCamera.ignore(this.worldContainer);

        this.playerContainer.add(this.player);

        const cellSize=this.gridData.cellSize;
        const worldWidth=cellSize*this.gridData.width;
        const worldHeight=cellSize*this.gridData.height;
        this.cameraController=new CameraController(this,{
            minZoom:0.5,
            maxZoom:2.5,
            zoomStep:0.1,
            edgeMargin:20,
            panSpeed:300,
            worldWidth,
            worldHeight,
        });
        this.cameraController.centerOn(this.player.x,this.player.y);

        const resizeUiCamera=(gameSize: Phaser.Structs.Size)=>
        {
            this.uiCamera.setViewport(0,0,gameSize.width,gameSize.height);
        };
        this.scale.on(Scale.Events.RESIZE,resizeUiCamera);
        this.events.once(Scenes.Events.SHUTDOWN,()=>
        {
            this.scale.off(Scale.Events.RESIZE,resizeUiCamera);
        });
    }

    update(time: number, delta: number): void {
        this.cameraController.update(delta);
        const mouseWorld = this.cameraController.getPointerWorldPosition();
        this.hoverRenderer.updateHover(mouseWorld.x, mouseWorld.y);
    }

    initInputHandlerManager()
    {
        this.inputHandlerManager=new InputHandlerManager();
        const defaultInput=new DefaultInputHandler("default",this,this.inputHandlerManager);
        this.inputHandlerManager.init(defaultInput,defaultInput);
    }

    initMap()
    {
        // Ảnh nền ground.png được xuất sẵn từ ground.json (npm run art:export) và nạp ở Boot
        this.gridData = new GridData({
    offsetX: 0,
    offsetY: 0,
    width: 90,
    height: 90,
    cellSize: 24,});
    }


    initPlayer()
    {
      const cellSize=this.gridData.cellSize;
      this.player = new Player(this,0*cellSize+cellSize/2,0*cellSize+cellSize/2,100,'ally');
    }
    initInput()
    {
     const AKey = this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.A);
        AKey?.on('down',()=>
        {
            this.cameraController.setZoom(1);
            this.cameraController.centerOn(this.player.x,this.player.y);
            
            console.log("snap");
        })
     const qKey=this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.Q);
     qKey?.on('down',()=>{
        this.cameraController.setZoom(1);
        this.cameraController.centerOn(this.player.x,this.player.y);
        
        this.inputHandlerManager.changeInputHandler(new MoveInput("move",this,this.inputHandlerManager));
     })
     const eKey=this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.E);
     eKey?.on('down',()=>{
          this.inputHandlerManager.changeInputHandler(new LootInput('loot',this,this.inputHandlerManager));
     })

     const xKey=this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.X);
     xKey?.on('down',()=>{
        this.inputHandlerManager.changeInputHandler(new DefaultInputHandler("default",this,this.inputHandlerManager));
     })

     
    }
    initChestSpritePool()
    {
       this.chestSpritePool=new ChestSpritePool(this,'chest',5,0,this.chestContainer,PIXEL_SCALE);
       this.refreshCameraIgnores();
    }

    async initColyseusCallback()
    {
        try{
        this.client=new Client("ws://localhost:2567");
        this.room= await this.client.joinOrCreate<MyRoomState>("my_room");
        this.room.onMessage("welcome", (payload) => {
  console.log("Received welcome:", payload);
});
        const callbacks=Callbacks.get(this.room);
        const cellSize =this.gridData.cellSize;
        const toWorld=(g:number)=>g*cellSize+cellSize/2;
        const views=new Map<string,Player>();
        callbacks.onAdd('players',(player,sessionID)=>
        {
            const isMe=sessionID==this.room.sessionId;
            const view=isMe?this.player:new Player(this,toWorld(player.x),toWorld(player.y),DefaultPlayerStats.stats[3],'foe');
            if(isMe) view.setPosition(toWorld(player.x),toWorld(player.y));
            else { this.playerContainer.add(view); this.refreshCameraIgnores(); }
            views.set(sessionID,view);
            this.statusPanel.setAlive(views.size);
            view.gridPos.x=player.x;
            view.gridPos.y=player.y;
            this.gridData.getCell(player.x,player.y)?.setPlayer(view);
            view.healthBar.setHealth(player.hp);
            if(isMe) this.statusPanel.setHp(player.hp);

            // x và y đến bằng 2 callback riêng; walkTo tự huỷ tween cũ nên gọi 2 lần vẫn đi đúng đích
            const onMove=()=>{
                this.gridData.getCell(view.gridPos.x,view.gridPos.y)?.removePlayer();
                this.gridData.getCell(player.x,player.y)?.setPlayer(view);
                view.gridPos.x=player.x;
                view.gridPos.y=player.y;
                view.walkTo(toWorld(player.x),toWorld(player.y));
                if(isMe) this.cameras.main.pan(toWorld(player.x),toWorld(player.y),400,'Sine.easeInOut',true);
            };
            callbacks.listen(player,'x',onMove);
            callbacks.listen(player,'y',onMove);
            let lastHp=player.hp;
            callbacks.listen(player,'hp',()=>{
                view.healthBar.setHealth(player.hp);
                if(player.hp<lastHp)
                {
                    view.hit(lastHp-player.hp);
                    if(isMe) this.cameras.main.shake(120,0.004);
                }
                lastHp=player.hp;
                if(isMe) this.statusPanel.setHp(player.hp);
            });
        });
        callbacks.onRemove('players',(_player,sessionID)=>
        {
            const view=views.get(sessionID);
            views.delete(sessionID);
            this.statusPanel.setAlive(views.size);
            if(!view||view===this.player) return;
            this.gridData.getCell(view.gridPos.x,view.gridPos.y)?.removePlayer();
            view.destroy();
        });
        callbacks.onAdd('droppedItems',(item,sessionID)=>
        {
            const cell=this.gridData.getCell(item.x,item.y);
            if(cell)
            {
            cell.getChest(this.chestSpritePool);
            cell.pushItem(item);
            }
            
        
            
        });
    }
    catch(e:any)
    {
        console.log('Lỗi kết nối colyseus');
    }

    }
    initDropList()
    {
        this.dropList=new DropListView(this,30,this.uiContainer);
    }

    initHotBar(){
        this.hotBar=new HotBar(this,this.uiContainer);
    }
    
    
}

