import * as Phaser from "phaser";
import { FONT, HEX, P } from "../art/PixelArt";

// Bảng góc trái trên: máu và số người còn sống (chỉ những số backend đã có).
export class StatusPanel {
  private readonly hpText: Phaser.GameObjects.Text;
  private readonly hpBar: Phaser.GameObjects.Rectangle;
  private readonly aliveText: Phaser.GameObjects.Text;
  private readonly barWidth = 170;

  constructor(scene: Phaser.Scene, parent: Phaser.GameObjects.Container) {
    const style = { fontFamily: FONT, fontSize: "20px", color: "#f2f2f2" };
    const root = scene.add.container(12, 12).setDepth(50);
    const bg = scene.add.rectangle(0, 0, 190, 66, 0x11151c, 0.86).setOrigin(0).setStrokeStyle(2, 0x4b586e);
    const label = scene.add.text(10, 4, "Máu", style);
    this.hpText = scene.add.text(180, 4, "100", style).setOrigin(1, 0);
    const barBg = scene.add.rectangle(10, 28, this.barWidth, 8, HEX(P.out)).setOrigin(0);
    this.hpBar = scene.add.rectangle(10, 28, this.barWidth, 8, HEX(P.green)).setOrigin(0);
    this.aliveText = scene.add.text(10, 40, "", style);
    root.add([bg, label, this.hpText, barBg, this.hpBar, this.aliveText]);
    parent.add(root);
  }

  public setHp(hp: number, max = 100): void {
    const f = Phaser.Math.Clamp(hp / max, 0, 1);
    this.hpText.setText(`${Math.max(0, Math.round(hp))}`);
    this.hpBar.width = this.barWidth * f;
    this.hpBar.setFillStyle(HEX(f > 0.5 ? P.green : f > 0.25 ? P.gold : P.red));
  }

  public setAlive(n: number): void {
    this.aliveText.setText(`Còn sống ${n}`);
  }
}
