// hotbar.ui.ts
import { GameObjects, Scene } from "phaser";
import { HitZoneMeta } from "./HitzoneMeta";
import { DataEventEmitter} from "../eventEmitter/EventEmiter";
import { ItemState, nullItemState } from "../../schemas/ItemState";
import { ItemLogicRegistery } from "../items/ItemLogicRegistery";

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
  slotSize?: number;
  gap?: number;
}

export class HotbarUI extends Phaser.GameObjects.Container {
  public readonly slots: SlotView[] = [];
  private readonly bgKey: string;
  private readonly slotSize: number;
  private readonly gap: number;
  private readonly defaultIconKey: string;


  public constructor(options: HotbarUIOptions) {
    super(options.scene, 0, 0);
    this.bgKey = options.bgKey;
    this.slotSize = options.slotSize ?? 64;
    this.gap = options.gap ?? 8;
    this.defaultIconKey = options.iconEmptyKey;
    options.scene.add.existing(this);
    this.createSlots(5);
  }

  public init(): void {
    DataEventEmitter.emiiter.on("hotbar:change", (slot:number,item:ItemState)=>this.change(slot,item));
    DataEventEmitter.emiiter.on("hotbar:equip", (slot: number | null) => this.equip(slot));
    DataEventEmitter.emiiter.on("hotbar:select", (slot: number | null) => this.select(slot));
  }

  private change(slot:number, item:ItemState)
  {
    const tslot = this.slots[slot];
    if (!tslot) return;

    const metadata = tslot.hitZone.getData("meta") as HitZoneMeta;
    if (item != nullItemState) {
      tslot.durabilityText.setText("" + item.durability);
      tslot.icon
        .setTexture(ItemLogicRegistery.getItemLogic(item.code)?.animKey ?? "")
        .setDisplaySize(this.slotSize * 0.72, this.slotSize * 0.72)
        .setVisible(true);
      metadata.textureKey = ItemLogicRegistery.getItemLogic(item.code)?.animKey;
    } else {
      tslot.durabilityText.setText("");
      tslot.icon.setVisible(false);
      metadata.textureKey = undefined;
    }
  }

  public equip(slot: number | null): void {
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].equipText.setVisible(i === slot);
    }
  }

  public select(slot: number | null): void {
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].selectFrame.setVisible(i === slot);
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
          fontSize: "13px",
          fontStyle: "bold",
          color: "#ffffff",
        })
        .setOrigin(1, 1);

      const equipText = this.scene.add
        .text(4, 2, "E", {
          fontSize: "13px",
          fontStyle: "bold",
          color: "#69db7c",
        })
        .setOrigin(0, 0)
        .setVisible(false);

      const selectFrame = this.scene.add
        .graphics()
        .lineStyle(3, 0xffd43b, 1)
        .strokeRect(1.5, 1.5, this.slotSize - 3, this.slotSize - 3)
        .setVisible(false);

      const metadata: HitZoneMeta = { index: i, tag: "hotbar" };
      const hitZone = this.scene.add
        .zone(this.slotSize / 2, this.slotSize / 2, this.slotSize, this.slotSize)
        .setInteractive({ useHandCursor: true })
        .setData("meta", metadata);
      this.scene.input.setDraggable(hitZone);
      root.add([bg, icon, durabilityText, equipText, selectFrame, hitZone]);
      this.add(root);
      this.slots.push({ root, bg, icon, durabilityText, equipText, selectFrame, hitZone });
    }
  }
}