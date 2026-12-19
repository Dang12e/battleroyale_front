import * as Phaser from "phaser";
import { ItemState } from "../../schemas/ItemState";

export type UIHitZoneType =
  | "hotbar_slot"
  | "hotbar_panel"
  | "droplist_panel"
  | "droplist_item"
  | "world_drop";

export interface UIHitZoneMeta {
  zoneType: UIHitZoneType;
  slotIndex?: number;
  item?: ItemState;
}

export const UI_HITZONE_DATA_KEY = "uiHitZone";

/**
 * Gắn metadata HitZone lên Phaser.GameObjects.Zone để phân biệt rõ
 * giữa từng ô HotBar, panel HotBar, từng dòng DropList, panel DropList và vùng thả ngoài.
 */
export function tagUIHitZone(
  zone: Phaser.GameObjects.Zone,
  meta: UIHitZoneMeta
): Phaser.GameObjects.Zone {
  zone.setData(UI_HITZONE_DATA_KEY, meta);
  return zone;
}

export function getUIHitZoneMeta(
  obj: Phaser.GameObjects.GameObject | null | undefined
): UIHitZoneMeta | null {
  if (!obj) return null;
  const meta = obj.getData(UI_HITZONE_DATA_KEY) as UIHitZoneMeta | undefined;
  return meta ?? null;
}

/**
 * Kiểm tra tọa độ màn hình (screenX, screenY) có nằm trong bounds của Zone hay không
 * (tính đúng cả khi Zone nằm bên trong Container có tọa độ dịch chuyển).
 */
export function isScreenPointInsideZone(
  zone: Phaser.GameObjects.Zone,
  screenX: number,
  screenY: number
): boolean {
  if (!zone.active) return false;
  const mat = zone.getWorldTransformMatrix();
  const worldX = mat.tx;
  const worldY = mat.ty;
  const left = worldX - zone.width * zone.originX;
  const top = worldY - zone.height * zone.originY;
  return (
    screenX >= left &&
    screenX <= left + zone.width &&
    screenY >= top &&
    screenY <= top + zone.height
  );
}
