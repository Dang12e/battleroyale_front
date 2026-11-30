import { BattleRoyale } from "../../scenes/BattleRoyale";
import { InputHandler } from "./InputHandler";

export class LootInput extends InputHandler<BattleRoyale> {
  public onEnter(): void {
    const playergridPos = this.context.player.gridPos;
    const items = this.context.gridData.getCell(
      playergridPos.x,
      playergridPos.y
    )?.itemsList;

    if (items) {
      this.context.dropList.onEnter(playergridPos.x, playergridPos.y, items);
    }

    // Bật chế độ kéo thả giữa DropList và HotBar
    this.context.itemDragController.setEnabled(true);
  }

  public onExit(): void {
    // Tắt kéo thả (hủy ghost nếu đang kéo dở) rồi đóng bảng DropList
    this.context.itemDragController.setEnabled(false);
    this.context.dropList.onExit();
  }
}