// hotbar.ui.ts
import { GameObjects, Scale, Scene, Scenes, Structs } from "phaser";
import { HitZoneMeta } from "./HitzoneMeta";
import { DataEventEmitter} from "../eventEmitter/EventEmiter";
import { ItemState } from "../../schemas/ItemState";
import { ItemCode, ItemLogicRegistery } from "../items/ItemLogicRegistery";

export interface SlotView {
  root: GameObjects.Container;
  bg: GameObjects.Image;
  icon: GameObjects.Image;
  durabilityText: GameObjects.Text;
  equipText: GameObjects.Text;
  selectFrame: GameObjects.Graphics;
  hitZone: GameObjects.Zone;
}

export interface HotbarUIOptions {
  scene: Scene;
  bgKey: string;
  iconEmptyKey: string;
  parent?: GameObjects.Layer;
  x?: number;
  y?: number;
  slotSize?: number;
  gap?: number;
}

export class HotbarUI extends GameObjects.Container {
  public readonly slots: SlotView[] = [];
  private readonly bgKey: string;
  private readonly slotSize: number;
  private readonly gap: number;
  private readonly defaultIconKey: string;
  private readonly sceneRef: Scene;
  private selectedSlot: number | null = 0;
  private hoveredSlot: number | null = null;


  public constructor(options: HotbarUIOptions) {
    super(options.scene, options.x ?? 0, options.y ?? 0);
    this.sceneRef = options.scene;
    this.bgKey = options.bgKey;
    this.slotSize = options.slotSize ?? 64;
    this.gap = options.gap ?? 8;
    this.defaultIconKey = options.iconEmptyKey;
    if (options.parent) {
      options.parent.add(this);
    } else {
      options.scene.add.existing(this);
    }
    this.createSlots(5);
    this.resize(options.scene.scale.width, options.scene.scale.height);
    options.scene.scale.on(Scale.Events.RESIZE, this.handleResize, this);
    options.scene.events.once(Scenes.Events.SHUTDOWN, this.removeResizeListener, this);
  }

  public init(): void {
    DataEventEmitter.emiiter.on("hotbar:change", (slot:number,item:ItemState)=>this.change(slot,item));
    DataEventEmitter.emiiter.on("hotbar:equip", (slot: number | null) => this.equip(slot));
    DataEventEmitter.emiiter.on("hotbar:select", (slot: number | null) => this.select(slot));
  }

  public resize(width: number, height: number): void {
    const totalWidth = this.slots.length * this.slotSize + (this.slots.length - 1) * this.gap;
    this.setPosition((width - totalWidth) / 2, height - this.slotSize - 16);
  }

  private readonly handleResize = (size: Structs.Size): void => {
    this.resize(size.width, size.height);
  };

  private removeResizeListener(): void {
    this.sceneRef.scale.off(Scale.Events.RESIZE, this.handleResize, this);
  }

  private change(slot:number, item:ItemState)
  {
    const tslot = this.slots[slot];
    if (!tslot) return;

    const metadata = tslot.hitZone.getData("meta") as HitZoneMeta;
    const itemLogic = item && item.code !== ItemCode.none
      ? ItemLogicRegistery.getItemLogic(item.code)
      : undefined;

    if (!item || item.code === ItemCode.none || !itemLogic) {
      tslot.durabilityText.setText("");
      tslot.icon
        .setTexture(this.defaultIconKey)
        .setDisplaySize(this.slotSize * 0.72, this.slotSize * 0.72)
        .setVisible(true);
      metadata.textureKey = undefined;
      return;
    }

    tslot.durabilityText.setText("" + item.durability);
    tslot.icon
      .setTexture(itemLogic.iconKey)
      .setDisplaySize(this.slotSize * 0.72, this.slotSize * 0.72)
      .setVisible(true);
    metadata.textureKey = itemLogic.iconKey;
  }

  public equip(slot: number | null): void {
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].equipText.setVisible(i === slot);
    }
  }

  public select(slot: number | null): void {
    this.selectedSlot = slot;
    this.updateSelectFrames();
  }

  private updateSelectFrames(): void {
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].selectFrame.setVisible(i === this.selectedSlot || i === this.hoveredSlot);
    }
  }

  private createSlots(count: number): void {
    for (let i = 0; i < count; i++) {
      const x = i * (this.slotSize + this.gap);
      const root = this.scene.add.container(x, 0);

      const bg = this.scene.add.image(0, 0, this.bgKey).setOrigin(0);
      bg.setDisplaySize(this.slotSize, this.slotSize);

      const icon = this.scene.add
        .image(this.slotSize / 2, this.slotSize / 2, this.defaultIconKey)
        .setOrigin(0.5);
      icon.setDisplaySize(this.slotSize * 0.72, this.slotSize * 0.72);
      

      const durabilityText = this.scene.add
        .text(this.slotSize - 4, this.slotSize - 3, "", {
          fontFamily: '"Be Vietnam Pro", system-ui, -apple-system, sans-serif',
          fontSize: "13px",
          fontStyle: "bold",
          color: "#fffcf5",
          stroke: "#1d1411",
          strokeThickness: 3,
          resolution: 2,
        })
        .setOrigin(1, 1);

      const equipText = this.scene.add
        .text(4, 2, "E", {
          fontFamily: '"Be Vietnam Pro", system-ui, -apple-system, sans-serif',
          fontSize: "16px",
          fontStyle: "bold",
          color: "#ffd979",
          stroke: "#8b0d26",
          strokeThickness: 4,
          resolution: 2,
        })
        .setOrigin(0, 0)
        .setVisible(false);

      const selectFrame = this.scene.add
        .graphics()
        .lineStyle(3, 0xffd979, 1)
        .strokeRect(1.5, 1.5, this.slotSize - 3, this.slotSize - 3)
        .setVisible(false);

      const metadata: HitZoneMeta = { index: i, tag: "hotbar" };
      const hitZone = this.scene.add
        .zone(this.slotSize / 2, this.slotSize / 2, this.slotSize, this.slotSize)
        .setInteractive({ useHandCursor: true, dropZone: true })
        .setData("meta", metadata);
      hitZone.on("pointerover", () => {
        this.hoveredSlot = i;
        this.updateSelectFrames();
      });
      hitZone.on("pointerout", () => {
        if (this.hoveredSlot === i) {
          this.hoveredSlot = null;
          this.updateSelectFrames();
        }
      });
      this.scene.input.setDraggable(hitZone);
      root.add([bg, icon, durabilityText, equipText, selectFrame, hitZone]);
      this.add(root);
      this.slots.push({ root, bg, icon, durabilityText, equipText, selectFrame, hitZone });
    }
    this.updateSelectFrames();
  }
}