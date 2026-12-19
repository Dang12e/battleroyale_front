import * as Phaser from "phaser";
import { ui } from "../eventEmitter/EventEmiter";

export class PlayerStatsHUD {
  private readonly scene: Phaser.Scene;
  private readonly root: Phaser.GameObjects.Container;
  private readonly statusText: Phaser.GameObjects.Text;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly hpText: Phaser.GameObjects.Text;
  private readonly staminaFill: Phaser.GameObjects.Rectangle;
  private readonly staminaText: Phaser.GameObjects.Text;
  private readonly stateText: Phaser.GameObjects.Text;
  private readonly livesText: Phaser.GameObjects.Text;
  private readonly bonusText: Phaser.GameObjects.Text;
  private readonly noticeText: Phaser.GameObjects.Text;
  private noticeTimer?: Phaser.Time.TimerEvent;

  private readonly barWidth = 200;
  private readonly barHeight = 14;
  private currentMaxHp = 200;
  private currentMaxStamina = 200;

  private readonly onHealthBarChange = (hp: number, maxHp?: number) => {
    if (typeof maxHp === "number" && maxHp > 0) {
      this.currentMaxHp = maxHp;
    }
    this.setHealth(hp, this.currentMaxHp);
  };

  private readonly onStaminaBarChange = (stamina: number, maxStamina?: number) => {
    if (typeof maxStamina === "number" && maxStamina > 0) {
      this.currentMaxStamina = maxStamina;
    }
    this.setStamina(stamina, this.currentMaxStamina);
  };

  constructor(scene: Phaser.Scene, parent?: Phaser.GameObjects.Container) {
    this.scene = scene;
    this.root = scene.add.container(16, 16).setDepth(100);
    parent?.add(this.root);

    const panelBg = scene.add
      .rectangle(0, 0, 310, 148, 0x0f172a, 0.84)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0x334155, 1);

    this.statusText = scene.add.text(12, 8, "Đang kết nối Colyseus...", {
      fontFamily: "monospace",
      fontSize: "12px",
      color: "#facc15",
    });

    // Health bar
    const hpLabel = scene.add.text(12, 28, "HP", {
      fontFamily: "monospace",
      fontSize: "12px",
      color: "#f8fafc",
    });
    const hpBg = scene.add
      .rectangle(46, 29, this.barWidth, this.barHeight, 0x1e293b, 1)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0x475569, 1);
    this.hpFill = scene.add
      .rectangle(46, 29, this.barWidth, this.barHeight, 0x22c55e, 1)
      .setOrigin(0, 0);
    this.hpText = scene.add
      .text(46 + this.barWidth / 2, 36, "200 / 200", {
        fontFamily: "monospace",
        fontSize: "11px",
        color: "#ffffff",
      })
      .setOrigin(0.5, 0.5);

    // Stamina bar
    const staLabel = scene.add.text(12, 50, "STA", {
      fontFamily: "monospace",
      fontSize: "12px",
      color: "#f8fafc",
    });
    const staBg = scene.add
      .rectangle(46, 51, this.barWidth, this.barHeight, 0x1e293b, 1)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0x475569, 1);
    this.staminaFill = scene.add
      .rectangle(46, 51, this.barWidth, this.barHeight, 0x38bdf8, 1)
      .setOrigin(0, 0);
    this.staminaText = scene.add
      .text(46 + this.barWidth / 2, 58, "200 / 200", {
        fontFamily: "monospace",
        fontSize: "11px",
        color: "#ffffff",
      })
      .setOrigin(0.5, 0.5);

    this.stateText = scene.add.text(12, 72, "State: idle", {
      fontFamily: "monospace",
      fontSize: "11px",
      color: "#cbd5e1",
    });

    this.livesText = scene.add.text(145, 72, "Mạng: ∞", {
      fontFamily: "monospace",
      fontSize: "11px",
      color: "#4ade80",
    });

    this.bonusText = scene.add.text(12, 88, "SPD: 4.0  |  ARM: 0%", {
      fontFamily: "monospace",
      fontSize: "11px",
      color: "#4ade80",
    });

    const controlsHint = scene.add.text(
      12,
      106,
      "WASD: Di | Shift: Chay | Space: Dash\n1-7: Chon o | Z: Doi VK(o1) | E: Nhat | Q: Tha\nClick/J: Danh (dung im) | R: Hoi sinh",
      {
        fontFamily: "monospace",
        fontSize: "10px",
        color: "#94a3b8",
      }
    );

    this.noticeText = scene.add
      .text(12, 154, "", {
        fontFamily: "monospace",
        fontSize: "12px",
        color: "#f87171",
        backgroundColor: "#0f172acc",
        padding: { x: 6, y: 3 },
      })
      .setVisible(false);

    this.root.add([
      panelBg,
      this.statusText,
      hpLabel,
      hpBg,
      this.hpFill,
      this.hpText,
      staLabel,
      staBg,
      this.staminaFill,
      this.staminaText,
      this.stateText,
      this.livesText,
      this.bonusText,
      controlsHint,
      this.noticeText,
    ]);

    // Đăng ký lắng nghe sự kiện thanh máu & stamina từ EventEmitter chung
    ui.on("healthbar:change", this.onHealthBarChange);
    ui.on("staminabar:change", this.onStaminaBarChange);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      ui.off("healthbar:change", this.onHealthBarChange);
      ui.off("staminabar:change", this.onStaminaBarChange);
    });
  }

  public setStatus(text: string, color = "#4ade80"): void {
    this.statusText.setText(text).setColor(color);
  }

  public setHealth(hp: number, maxHp: number): void {
    const safeMax = Math.max(1, maxHp);
    this.currentMaxHp = safeMax;
    const clamped = Phaser.Math.Clamp(hp, 0, safeMax);
    const ratio = clamped / safeMax;
    this.hpFill.setSize(Math.round(this.barWidth * ratio), this.barHeight);
    const color = ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444;
    this.hpFill.setFillStyle(color, 1);
    this.hpText.setText(`${Math.round(clamped)} / ${Math.round(safeMax)}`);
  }

  public setStamina(stamina: number, maxStamina: number): void {
    const safeMax = Math.max(1, maxStamina);
    this.currentMaxStamina = safeMax;
    const clamped = Phaser.Math.Clamp(stamina, 0, safeMax);
    const ratio = clamped / safeMax;
    this.staminaFill.setSize(Math.round(this.barWidth * ratio), this.barHeight);
    const color = ratio > 0.3 ? 0x38bdf8 : 0xfacc15;
    this.staminaFill.setFillStyle(color, 1);
    this.staminaText.setText(`${Math.round(clamped)} / ${Math.round(safeMax)}`);
  }

  public setActionState(actionState: string): void {
    this.stateText.setText(`State: ${actionState}`);
  }

  public setLives(_lives: number, _maxLives = 3): void {
    this.livesText.setText("Mạng: ∞").setColor("#4ade80");
  }

  public setCombatStats(
    speed: number,
    armorRatio: number,
    armorDurability = 0,
    armorMaxDurability = 0,
    hpRegen = 0,
    staminaRegen = 0
  ): void {
    const armorPct = Math.round(armorRatio * 100);
    const durSuffix =
      armorMaxDurability > 0 ? ` (${Math.round(armorDurability)}/${Math.round(armorMaxDurability)})` : "";
    const hpRegenSuffix = hpRegen > 0 ? ` | +${hpRegen}HP/s` : "";
    const staRegenSuffix = staminaRegen > 0 ? ` | +${staminaRegen}STA/s` : "";
    this.bonusText.setText(
      `SPD: ${speed.toFixed(1)} | ARM: ${armorPct}%${durSuffix}${hpRegenSuffix}${staRegenSuffix}`
    );
  }

  public showNotice(text: string, color = "#fca5a5", durationMs = 2000): void {
    this.noticeText.setText(text).setColor(color).setVisible(true);
    this.noticeTimer?.remove(false);
    this.noticeTimer = this.scene.time.delayedCall(durationMs, () => {
      this.noticeText.setVisible(false);
    });
  }
}
