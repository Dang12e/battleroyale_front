import { Callbacks, Room } from "@colyseus/sdk";
import { GameObjects, Scene } from "phaser";
import { HitZoneMeta } from "./HitzoneMeta";
import { ItemState } from "../../schemas/ItemState";
import { MyRoomState } from "../../schemas/MyRoomState";
import type { PlayerState } from "../../schemas/PlayerState";
import { GridData } from "../gamedata/GridData";
import { Cell } from "../gamedata/Cell";
import { DataEventEmitter } from "../eventEmitter/EventEmiter";
import { ItemLogicRegistery } from "../items/ItemLogicRegistery";



export interface DropCardView {
  root: GameObjects.Container;
  bg: GameObjects.Image;
  icon: GameObjects.Image;
  label: GameObjects.Text;
  hitZone: GameObjects.Zone;
}

export interface DropListUIOptions {
  scene: Scene;
  room: Room<MyRoomState>;
  bgKey: string;
  iconEmptyKey: string;
  gridData:GridData; // có hàm getCell(x,y), cell có Array<ItemState>
  parent?: GameObjects.Layer; // Layer cha để gắn DropListUI vào
  x?: number;
  y?: number;
  poolSize?: number;
  cardWidth?: number;
  cardHeight?: number;
  gap?: number;
  
}

export class DropListUI extends GameObjects.Container {
  public readonly pool: DropCardView[] = [];
  private readonly bgKey: string;
  private readonly iconEmptyKey: string;
  private readonly cardWidth: number;
  private readonly cardHeight: number;
  private readonly gap: number;
  private readonly gridData:GridData;
  private localPlayerState?:PlayerState;
  private currentCell?:Cell;
  private isDirty:boolean=false;

  public constructor(options: DropListUIOptions) {
    super(options.scene, options.x ?? 0, options.y ?? 0);
    this.bgKey = options.bgKey;
    this.iconEmptyKey = options.iconEmptyKey;
    this.cardWidth = options.cardWidth ?? 180;
    this.cardHeight = options.cardHeight ?? 52;
    this.gap = options.gap ?? 6;
    if (options.parent) {
      options.parent.add(this);
    } else {
      options.scene.add.existing(this);
    }

    this.createPool(options.poolSize ?? 10);
    this.gridData=options.gridData;
    const callbacks = Callbacks.get(options.room);
    callbacks.onAdd("players", (playerState) => {
      if (playerState.sessionId === options.room.sessionId) {
        this.localPlayerState = playerState;
      }
    });
    callbacks.onRemove("players", (playerState) => {
      if (playerState.sessionId === options.room.sessionId) {
        this.localPlayerState = undefined;
      }
    });
  }
  public init()
  {
    DataEventEmitter.emiiter.on('items:add',(item:ItemState)=>
    {
      
      if(this.currentCell&&this.currentCell.col==item.x&&this.currentCell.row==item.y)
        {
          this.isDirty=true;
          console.log('isDirty');
      }
    });
    DataEventEmitter.emiiter.on('items:remove',(item:ItemState)=>
    {
     
      if(this.currentCell&&this.currentCell.col==item.x&&this.currentCell.row==item.y)
        {
          this.isDirty=true;
           console.log('isDirty');
      }
    })
  }
  override update(_time:number,_delta:number): void {
      if(!this.localPlayerState) return;
      const gridPos=this.gridData.getGridPos(this.localPlayerState.x,this.localPlayerState.y);
      const newCell= this.gridData.getCell(gridPos);
      
      if(newCell!=this.currentCell||this.isDirty)
      {
        this.currentCell=newCell;
        this.handleDropListChange(this.currentCell.itemsList);
        this.isDirty=false;
      }
  }

  private handleDropListChange (items: ItemState[]){
    // Nếu server gửi nhiều hơn poolSize thì mở rộng thêm cho đủ
    if (items.length > this.pool.length) {
      this.createPool(items.length - this.pool.length);
    }

    for (let i = 0; i < this.pool.length; i++) {
      const card = this.pool[i];
      const item = items[i];
      const meta = card.hitZone.getData("meta") as HitZoneMeta;

      if (item) {
        // 1. Hiện thẻ và cập nhật hiển thị
        card.root.setVisible(true);
        card.root.setPosition(0, i * (this.cardHeight + this.gap));

        card.icon
          .setTexture(ItemLogicRegistery.getItemLogic(item.code)?.iconKey ?? "")
          .setDisplaySize(this.cardHeight - 12, this.cardHeight - 12)
          .setVisible(true);

        const text =
          item.durability !== undefined
            ? `${ItemLogicRegistery.getItemLogic(item.code)?.iconKey ?? ""} (${item.durability})`
            : ItemLogicRegistery.getItemLogic(item.code)?.iconKey ?? "";
        card.label.setText(text);

        // 2. Cập nhật metadata cho DragController
        meta.tag='droplist';
        meta.index = i;
        meta.itemId = item.itemId;
        meta.textureKey = ItemLogicRegistery.getItemLogic(item.code)?.iconKey;

        // 3. Bật tương tác & kéo
        card.hitZone.setInteractive({ useHandCursor: true });
        this.scene.input.setDraggable(card.hitZone, true);
      } else {
        // Thẻ dư -> cất về pool (ẩn & khóa input)
        card.root.setVisible(false);
        card.icon.setVisible(false);
        card.label.setText("");

        meta.itemId = undefined;
        meta.textureKey = undefined;

        card.hitZone.disableInteractive();
        this.scene.input.setDraggable(card.hitZone, false);
      }
    }
  };

  private createPool(count: number): void {
    const startIndex = this.pool.length;

    for (let i = 0; i < count; i++) {
      const index = startIndex + i;
      const root = this.scene.add.container(0, index * (this.cardHeight + this.gap));
      root.setVisible(false);

      const bg = this.scene.add
        .image(0, 0, this.bgKey)
        .setOrigin(0)
        .setDisplaySize(this.cardWidth, this.cardHeight);

      const icon = this.scene.add
        .image(this.cardHeight / 2, this.cardHeight / 2, this.iconEmptyKey)
        .setOrigin(0.5)
        .setDisplaySize(this.cardHeight - 12, this.cardHeight - 12);

      const label = this.scene.add
        .text(this.cardHeight + 6, this.cardHeight / 2, "", {
          fontSize: "14px",
          color: "#ffffff",
        })
        .setOrigin(0, 0.5);

      const metadata: HitZoneMeta = {
        tag: "droplist",
        index,
      };

      const hitZone = this.scene.add
        .zone(this.cardWidth / 2, this.cardHeight / 2, this.cardWidth, this.cardHeight)
        .setData("meta", metadata)
        .setInteractive({ useHandCursor: true });
      

      // Mặc định khóa khi mới tạo (nằm trong pool chờ)
      hitZone.disableInteractive();
      this.scene.input.setDraggable(hitZone, true);
      this.scene.input.setDraggable(hitZone, false);

      root.add([bg, icon, label, hitZone]);
      this.add(root);
      this.pool.push({ root, bg, icon, label, hitZone });
    }
  }
}