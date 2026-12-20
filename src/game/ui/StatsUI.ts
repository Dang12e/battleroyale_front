import { GameObjects, Scene,Math as PhaserMath } from "phaser";
import { DataEventEmitter } from "../eventEmitter/EventEmiter";


export interface StatusBarsUIOptions {
  scene: Scene;
  parent?: GameObjects.Layer;
  x?: number;
  y?: number;
  width?: number;
  hpHeight?: number;
  staminaHeight?: number;
  gap?: number;
  ghostDelayMs?: number;
}

export class StatusBarsUI extends GameObjects.Container {
  private readonly barWidth: number;
  private readonly hpHeight: number;
  private readonly staminaHeight: number;
  private readonly gap: number;
  private readonly ghostDelayMs: number;

  private readonly hpBg: GameObjects.Graphics;
  private readonly hpGhost: GameObjects.Graphics;
  private readonly hpFill: GameObjects.Graphics;

  private readonly staminaBg: GameObjects.Graphics;
  private readonly staminaFill: GameObjects.Graphics;

  private hp = 100;
  private maxHp = 100;
  private ghostRatio = 1;

  private stamina = 100;
  private maxStamina = 100;

  public constructor(options: StatusBarsUIOptions) {
    super(options.scene, options.x ?? 0, options.y ?? 0);

    this.barWidth = options.width ?? 220;
    this.hpHeight = options.hpHeight ?? 18;
    this.staminaHeight = options.staminaHeight ?? 11;
    this.gap = options.gap ?? 6;
    this.ghostDelayMs = options.ghostDelayMs ?? 350;

    const staminaY = this.hpHeight + this.gap;

    this.hpBg = this.scene.add.graphics();
    this.hpGhost = this.scene.add.graphics();
    this.hpFill = this.scene.add.graphics();
    this.drawFrame(this.hpBg, 0, 0, this.barWidth, this.hpHeight, 0x1a1d24);

    this.staminaBg = this.scene.add.graphics();
    this.staminaFill = this.scene.add.graphics();
    this.drawFrame(this.staminaBg, 0, staminaY, this.barWidth, this.staminaHeight, 0x1a1d24);

    this.add([
      this.hpBg,
      this.hpGhost,
      this.hpFill,
      this.staminaBg,
      this.staminaFill,
    ]);

    if (options.parent) {
      options.parent.add(this);
    } else {
      options.scene.add.existing(this);
    }

    this.redrawHp();
    this.redrawStamina();
  }
  public init()
  {
    DataEventEmitter.emiiter.on("hp:change",(hp:number,maxHp:number)=>
    {
      this.setHp(hp,maxHp);
    })
    DataEventEmitter.emiiter.on("stamina:change",(value:number,maxValue:number)=>
    {
        this.setStamina(value,maxValue);
    })
  }

  public setHp(hp: number, maxHp = this.maxHp): void {
    const prevRatio = this.maxHp > 0 ? this.hp / this.maxHp : 1;

    this.maxHp = Math.max(1, maxHp);
    this.hp = PhaserMath.Clamp(hp, 0, this.maxHp);
    const nextRatio = this.hp / this.maxHp;

    this.redrawHp();

    if (nextRatio < prevRatio) {
      this.ghostRatio = Math.max(this.ghostRatio, prevRatio);
      this.redrawHpGhost();

      this.scene.tweens.killTweensOf(this);
      this.scene.tweens.add({
        targets: this,
        ghostRatio: nextRatio,
        duration: 260,
        delay: this.ghostDelayMs,
        ease: "Cubic.easeOut",
        onUpdate: () => this.redrawHpGhost(),
      });
    } else {
      this.scene.tweens.killTweensOf(this);
      this.ghostRatio = nextRatio;
      this.redrawHpGhost();
    }
  }

  public setStamina(stamina: number, maxStamina = this.maxStamina): void {
    this.maxStamina = Math.max(1, maxStamina);
    this.stamina = PhaserMath.Clamp(stamina, 0, this.maxStamina);
    this.redrawStamina();
  }

  public setStats(
    hp: number,
    maxHp: number,
    stamina: number,
    maxStamina: number
  ): void {
    this.setHp(hp, maxHp);
    this.setStamina(stamina, maxStamina);
  }

  private drawFrame(
    g: GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    bgColor: number
  ): void {
    g.clear();
    g.fillStyle(bgColor, 0.9);
    g.fillRoundedRect(x, y, w, h, 4);
    g.lineStyle(1, 0x3b4252, 1);
    g.strokeRoundedRect(x, y, w, h, 4);
  }

  private redrawHpGhost(): void {
    const pad = 2;
    const innerW = Math.max(0, this.barWidth - pad * 2);
    const innerH = Math.max(0, this.hpHeight - pad * 2);

    this.hpGhost.clear();
    if (this.ghostRatio > 0) {
      this.hpGhost.fillStyle(0xf59e0b, 0.75);
      this.hpGhost.fillRoundedRect(pad, pad, innerW * this.ghostRatio, innerH, 3);
    }
  }

  private redrawHp(): void {
    const ratio = this.hp / this.maxHp;
    const pad = 2;
    const innerW = Math.max(0, this.barWidth - pad * 2);
    const innerH = Math.max(0, this.hpHeight - pad * 2);

    this.hpFill.clear();
    if (ratio > 0) {
      const color = ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xeab308 : 0xef4444;
      this.hpFill.fillStyle(color, 1);
      this.hpFill.fillRoundedRect(pad, pad, innerW * ratio, innerH, 3);
    }
  }

  private redrawStamina(): void {
    const ratio = this.stamina / this.maxStamina;
    const y = this.hpHeight + this.gap;
    const pad = 2;
    const innerW = Math.max(0, this.barWidth - pad * 2);
    const innerH = Math.max(0, this.staminaHeight - pad * 2);

    this.staminaFill.clear();
    if (ratio > 0) {
      const color = ratio > 0.2 ? 0x38bdf8 : 0x64748b;
      this.staminaFill.fillStyle(color, 1);
      this.staminaFill.fillRoundedRect(pad, y + pad, innerW * ratio, innerH, 2);
    }
  }

  public override destroy(fromScene?: boolean): void {
    this.scene.tweens.killTweensOf(this);
    super.destroy(fromScene);
  }
}