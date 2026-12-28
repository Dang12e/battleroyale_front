export type ZoneTag = "hotbar" | "droplist";

export interface HitZoneMeta {
  tag: ZoneTag;
  index: number;
  itemId?: string;
  textureKey?: string;
}