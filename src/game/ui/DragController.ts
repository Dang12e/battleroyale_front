import { GameObjects, Input, Scene } from "phaser";
import { HitZoneMeta } from "./HitzoneMeta";
import { MyRoomState } from "../../schemas/MyRoomState";
import { Room } from "@colyseus/sdk";

export interface DragIntent {
  from: HitZoneMeta | undefined;
  to: HitZoneMeta | undefined;
}

export class DragController {
  private dragIntent: DragIntent = { from: undefined, to: undefined };
  private ghost: GameObjects.Image | null = null;

  constructor(
    public scene: Scene,
    public room:Room<MyRoomState>,
    private readonly uiContainer:GameObjects.Layer
  ) {}

  public init(): void {
    // 1. Bắt đầu kéo: lưu `from` và tạo ghost
    this.scene.input.on(
      Input.Events.DRAG_START,
      (pointer: Input.Pointer, gameObject: GameObjects.GameObject) => {
        
        const meta = gameObject.getData("meta") as HitZoneMeta | undefined;
        if (!meta?.textureKey) return; // ô trống hoặc không có icon thì bỏ qua

        this.dragIntent.from = meta;
        this.dragIntent.to = undefined;

        this.ghost?.destroy();
        this.ghost = this.scene.add
          .image(pointer.x, pointer.y, meta.textureKey)
          .setDisplaySize(46, 46)
          .setAlpha(0.75)
          .setDepth(9999);
        this.uiContainer.add(this.ghost);
      }
    );

    // 2. Đang kéo: cho ghost chạy theo con trỏ
    this.scene.input.on(Input.Events.DRAG, (pointer: Input.Pointer) => {
      
      if (!this.ghost) return;
      this.ghost.setPosition(pointer.x, pointer.y);
    });

    // 3. Thả trúng một dropZone: lưu `to`
    this.scene.input.on(
      Input.Events.DROP,
      (
        _pointer: Input.Pointer,
        _gameObject: GameObjects.GameObject,
        dropZone: GameObjects.GameObject
      ) => {
        
        this.dragIntent.to = dropZone.getData("meta") as HitZoneMeta | undefined;
      }
    );

    // 4. Kết thúc kéo (trúng dropZone hay thả ra ngoài đều chạy vào đây)
    this.scene.input.on(Input.Events.DRAG_END, () => {
      if (this.dragIntent.from) {
        this.onIntent();
      }
      this.cleanup();
    });
  }

  private cleanup(): void {
    this.ghost?.destroy();
    this.ghost = null;
    this.dragIntent = { from: undefined, to: undefined };
  }
  private onIntent()
  {
    const from=this.dragIntent.from;
    const to=this.dragIntent.to;
    
    if(from&&from.tag=='hotbar'&& !this.dragIntent.to)
    {
      this.room.send('drop',{index:from.index});
      
      return;
    }
    if(from&&to&&from.tag=='droplist'&& this.dragIntent.to &&to.tag=='hotbar'&&typeof from.itemId==='string')
    {
      this.room.send('pickup',{index:to.index,id:from.itemId});
      
      return;
    }
    
  }
}