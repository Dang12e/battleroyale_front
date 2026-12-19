import { Animations, GameObjects } from "phaser";
import { HealthBar } from "../ui/Healthbar";
import { StaminaBar } from "../ui/StaminaBar";
import { GridPos } from "../gamedata/GridData";
import { StaminaSettings } from "../../schemas/PlayerState";

export interface PlayerViewState {
  x: number;
  y: number;
  hp: number;
  maxHp?: number;
  stamina?: number;
  maxStamina?: number;
  facingLeft?: boolean;
}

const LOGICAL_ANIM_PREFIX: Record<string, Record<string, string>> = {
  human: {
    idle: "human_idle_",
    move: "human_walking_",
    walk: "human_walking_",
    run: "human_run_",
    dash: "human_run_",
    attack: "human_attack_",
    hammer: "human_hammer_",
    hurt: "human_hurt_",
    death: "human_death_",
  },
  goblin: {
    idle: "goblin_idle_",
    move: "goblin_walk_",
    walk: "goblin_walk_",
    run: "goblin_run_",
    dash: "goblin_roll_",
  },
};

export class Player extends GameObjects.Container {
  public sprite: GameObjects.Sprite;
  public healthBar: HealthBar;
  public staminaBar: StaminaBar;
  public nameLabel?: GameObjects.Text;
  public gridPos: GridPos = { x: 0, y: 0 };
  public gridPositionInitialized = false;
  public readonly textureKey: string;
  private baseTint: number | null = null;
  private isHurtPlaying = false;
  private isAttackPlaying = false;
  private deathAnimPlayed = false;
  private attackResetTimer?: Phaser.Time.TimerEvent;
  private onAttackComplete?: (anim: Animations.Animation) => void;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    maxHp = 200,
    textureKey = "human",
    depth = 10,
    scale = 0.65,
    maxStamina: number = StaminaSettings.max
  ) {
    super(scene, x, y);
    this.textureKey = textureKey;

    const frameNames = scene.textures.exists(textureKey)
      ? scene.textures.get(textureKey).getFrameNames()
      : [];
    const initialFrame = frameNames.find((f) => f.startsWith("idle_")) ?? frameNames[0];

    this.sprite = scene.add
      .sprite(0, 0, textureKey, initialFrame)
      .setOrigin(0.5, 39 / 64)
      .setScale(scale);

    const barWidth = Math.round(22 * scale);
    const hpY = -Math.round(24 * scale) - 4;
    this.healthBar = new HealthBar(scene, 0, hpY, barWidth, 2, maxHp);
    this.staminaBar = new StaminaBar(scene, 0, hpY + 4, barWidth, 2, maxStamina);

    this.add([this.sprite, this.healthBar, this.staminaBar]);
    this.setDepth(depth);
    scene.add.existing(this);

    this.playAnim("idle");
  }

  public setBaseTint(tint: number | null): void {
    this.baseTint = tint;
    this.restoreTint();
  }

  public restoreTint(): void {
    if (this.baseTint !== null) {
      this.sprite.setTint(this.baseTint);
    } else {
      this.sprite.clearTint();
    }
  }

  public setNameLabel(label: string, color = "#fde047"): void {
    if (!this.nameLabel) {
      this.nameLabel = this.scene.add
        .text(0, this.healthBar.y - 6, label, {
          fontFamily: "monospace",
          fontSize: "6px",
          color,
          stroke: "#000000",
          strokeThickness: 2,
        })
        .setOrigin(0.5, 1);
      this.add(this.nameLabel);
    } else {
      this.nameLabel.setText(label).setColor(color);
    }
  }

  public setHealth(hp: number, maxHp?: number): void {
    if (maxHp !== undefined) {
      this.healthBar.setMaxHealth(maxHp);
    }
    this.healthBar.setHealth(hp);
  }

  public setStamina(stamina: number, maxStamina?: number): void {
    if (maxStamina !== undefined) {
      this.staminaBar.setMaxStamina(maxStamina);
    }
    this.staminaBar.setStamina(stamina);
  }

  public playAttackAnim(dirX?: number, weaponType?: string): boolean {
    if (weaponType !== "Sword" && weaponType !== "Hammer") {
      return false;
    }

    if (dirX !== undefined && dirX !== 0) {
      this.setFacingByDelta(dirX);
    }

    const logicalAnim = weaponType === "Hammer" ? "hammer" : "attack";
    const attackKey = this.resolveAnimKey(logicalAnim);
    if (!attackKey) {
      return false;
    }

    this.isAttackPlaying = true;
    this.attackResetTimer?.remove(false);

    if (this.onAttackComplete) {
      this.sprite.off(Animations.Events.ANIMATION_COMPLETE, this.onAttackComplete);
    }

    this.onAttackComplete = (anim: Animations.Animation) => {
      if (anim.key === attackKey) {
        this.isAttackPlaying = false;
        this.attackResetTimer?.remove(false);
      }
    };

    this.sprite.once(Animations.Events.ANIMATION_COMPLETE, this.onAttackComplete);
    this.sprite.play(attackKey, false);

    // Fallback: Sword ~333ms (10f @ 30fps), Hammer ~1150ms (23f @ 20fps)
    const fallbackMs = weaponType === "Hammer" ? 1200 : 400;
    this.attackResetTimer = this.scene.time.delayedCall(fallbackMs, () => {
      this.isAttackPlaying = false;
    });

    return true;
  }

  public playHurtFlash(): void {
    this.sprite.setTint(0xff6b6b);
    this.isHurtPlaying = true;
    const hurtKey = this.resolveAnimKey("hurt");
    if (hurtKey && !this.isAttackPlaying) {
      this.sprite.play(hurtKey, true);
    }
    this.scene.time.delayedCall(180, () => {
      if (!this.scene || !this.sprite.active) return;
      this.restoreTint();
      this.isHurtPlaying = false;
    });
  }

  public playHealFlash(): void {
    this.sprite.setTint(0x4ade80);
    this.scene.time.delayedCall(220, () => {
      if (!this.scene || !this.sprite.active) return;
      this.restoreTint();
    });
  }

  public playDeathOnce(): void {
    this.isAttackPlaying = false;
    this.isHurtPlaying = false;
    if (this.deathAnimPlayed) return;
    this.deathAnimPlayed = true;

    const deathKey = this.resolveAnimKey("death");
    if (deathKey) {
      this.sprite.play(deathKey, false);
    }
  }

  public resetFromDeath(): void {
    this.deathAnimPlayed = false;
    this.isAttackPlaying = false;
    this.isHurtPlaying = false;
    this.restoreTint();
    this.playAnim("idle");
  }

  public applyActionState(actionState: string, isMoving: boolean, speedRatio = 1): void {
    if (actionState === "death") {
      this.sprite.anims.timeScale = 1;
      this.playDeathOnce();
      return;
    }
    this.deathAnimPlayed = false;
    if (this.isAttackPlaying || this.isHurtPlaying) {
      this.sprite.anims.timeScale = 1;
      return;
    }

    if (actionState === "dash") {
      this.sprite.anims.timeScale = Math.min(1.6, Math.max(1, speedRatio));
      this.playAnim("dash");
    } else if (actionState === "run") {
      this.sprite.anims.timeScale = Math.min(1.6, Math.max(1, speedRatio));
      this.playAnim("run");
    } else if (actionState === "move" || isMoving) {
      this.sprite.anims.timeScale = Math.min(1.5, Math.max(1, speedRatio));
      this.playAnim("move");
    } else {
      this.sprite.anims.timeScale = 1;
      this.playAnim("idle");
    }
  }

  public playAnim(animKey: string): void {
    const resolvedKey = this.resolveAnimKey(animKey);
    if (!resolvedKey) return;

    if (this.sprite.anims.currentAnim?.key === resolvedKey && this.sprite.anims.isPlaying) {
      return;
    }
    this.sprite.play(resolvedKey, true);
  }

  public setFacingByDelta(dx: number): void {
    if (dx < -0.01) {
      this.sprite.setFlipX(true);
    } else if (dx > 0.01) {
      this.sprite.setFlipX(false);
    }
  }

  private resolveAnimKey(animKey: string): string | null {
    if (this.scene.anims.exists(animKey)) {
      return animKey;
    }

    const mapped = LOGICAL_ANIM_PREFIX[this.textureKey]?.[animKey];
    if (mapped && this.scene.anims.exists(mapped)) {
      return mapped;
    }

    const prefixed = `${this.textureKey}_${animKey}_`;
    if (this.scene.anims.exists(prefixed)) {
      return prefixed;
    }

    return null;
  }
}
