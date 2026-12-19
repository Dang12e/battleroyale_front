import * as Phaser from "phaser";

export interface ItemDisplayMeta {
  id: string;
  label: string;
  shortLabel: string;
  statHint: string;
  accentColor: number;
  maxDurability?: number;
}

export const ITEM_CATALOG: Record<string, ItemDisplayMeta> = {
  Sword: {
    id: "Sword",
    label: "Kiếm",
    shortLabel: "Kiếm",
    statHint: "3x1/1x3 • 15 DMG",
    accentColor: 0x38bdf8,
    maxDurability: 30,
  },
  Hammer: {
    id: "Hammer",
    label: "Búa",
    shortLabel: "Búa",
    statHint: "3x3 • 50 DMG",
    accentColor: 0xf97316,
    maxDurability: 25,
  },
  Boots: {
    id: "Boots",
    label: "Giày",
    shortLabel: "Giày",
    statHint: "+2.5 Tốc chạy",
    accentColor: 0x22c55e,
  },
  Necklace: {
    id: "Necklace",
    label: "Vòng cổ",
    shortLabel: "Vòng",
    statHint: "+40 STA • +5 STA/s",
    accentColor: 0x06b6d4,
  },
  Ring: {
    id: "Ring",
    label: "Nhẫn",
    shortLabel: "Nhẫn",
    statHint: "+40 Máu • +1 HP/s",
    accentColor: 0xef4444,
  },
  Armor: {
    id: "Armor",
    label: "Giáp",
    shortLabel: "Giáp",
    statHint: "-30% DMG • 10 bền",
    accentColor: 0x94a3b8,
    maxDurability: 10,
  },
  Medkit: {
    id: "Medkit",
    label: "Medkit",
    shortLabel: "Hồi máu",
    statHint: "+20 HP",
    accentColor: 0xf43f5e,
    maxDurability: 3,
  },
};

export function getItemDisplayMeta(itemTypeId: string): ItemDisplayMeta {
  return (
    ITEM_CATALOG[itemTypeId] ?? {
      id: itemTypeId,
      label: itemTypeId,
      shortLabel: itemTypeId,
      statHint: "",
      accentColor: 0xe2e8f0,
    }
  );
}

/**
 * Tạo icon pixel-art 24x24 cho từng loại item nếu chưa được load từ file PNG.
 */
export class ItemIconGenerator {
  public static ensureTextures(scene: Phaser.Scene): void {
    this.ensureSword(scene);
    this.ensureHammer(scene);
    this.ensureBoots(scene);
    this.ensureNecklace(scene);
    this.ensureRing(scene);
    this.ensureArmorFallback(scene);
    this.ensureMedkitFallback(scene);
  }

  private static makeTexture(
    scene: Phaser.Scene,
    key: string,
    drawFn: (g: Phaser.GameObjects.Graphics) => void
  ): void {
    if (scene.textures.exists(key)) return;
    const g = scene.add.graphics();
    g.setVisible(false);
    drawFn(g);
    g.generateTexture(key, 24, 24);
    g.destroy();
  }

  private static ensureSword(scene: Phaser.Scene): void {
    this.makeTexture(scene, "Sword", (g) => {
      // Lưỡi kiếm chéo màu bạc + ánh sáng xanh
      g.fillStyle(0xe2e8f0, 1);
      g.fillRect(15, 3, 5, 5);
      g.fillRect(12, 6, 5, 5);
      g.fillRect(9, 9, 5, 5);
      g.fillStyle(0x94a3b8, 1);
      g.fillRect(17, 5, 2, 3);
      g.fillRect(14, 8, 2, 3);
      g.fillRect(11, 11, 2, 3);
      // Chắn tay vàng
      g.fillStyle(0xfacc15, 1);
      g.fillRect(6, 12, 8, 3);
      g.fillRect(9, 10, 3, 8);
      // Cán kiếm nâu
      g.fillStyle(0x92400e, 1);
      g.fillRect(5, 16, 4, 4);
      g.fillStyle(0xfacc15, 1);
      g.fillRect(3, 18, 3, 3);
    });
  }

  private static ensureHammer(scene: Phaser.Scene): void {
    this.makeTexture(scene, "Hammer", (g) => {
      // Đầu búa to màu cam đồng / xám
      g.fillStyle(0x7c2d12, 1);
      g.fillRect(8, 3, 13, 9);
      g.fillStyle(0xea580c, 1);
      g.fillRect(9, 4, 11, 7);
      g.fillStyle(0xfdba74, 1);
      g.fillRect(10, 5, 9, 2);
      // Cán gỗ dài
      g.fillStyle(0x78350f, 1);
      g.fillRect(11, 12, 4, 10);
      g.fillStyle(0xb45309, 1);
      g.fillRect(12, 12, 2, 9);
    });
  }

  private static ensureBoots(scene: Phaser.Scene): void {
    this.makeTexture(scene, "Boots", (g) => {
      // Cổ giày + thân giày xanh lá tăng tốc
      g.fillStyle(0x15803d, 1);
      g.fillRect(5, 5, 7, 13);
      g.fillRect(5, 13, 14, 6);
      g.fillStyle(0x4ade80, 1);
      g.fillRect(6, 6, 5, 10);
      g.fillRect(6, 14, 12, 4);
      // Cánh nhỏ màu vàng biểu thị tốc độ
      g.fillStyle(0xfacc15, 1);
      g.fillRect(2, 8, 4, 2);
      g.fillRect(3, 11, 3, 2);
      // Đế giày
      g.fillStyle(0x1e293b, 1);
      g.fillRect(5, 18, 14, 2);
    });
  }

  private static ensureNecklace(scene: Phaser.Scene): void {
    this.makeTexture(scene, "Necklace", (g) => {
      // Dây chuyền vàng
      g.lineStyle(2, 0xfacc15, 1);
      g.strokeCircle(12, 10, 7);
      // Viên ngọc xanh cyan tăng Stamina
      g.fillStyle(0x0284c7, 1);
      g.fillRect(9, 14, 6, 7);
      g.fillStyle(0x38bdf8, 1);
      g.fillRect(10, 15, 4, 5);
      g.fillStyle(0xe0f2fe, 1);
      g.fillRect(11, 16, 2, 2);
    });
  }

  private static ensureRing(scene: Phaser.Scene): void {
    this.makeTexture(scene, "Ring", (g) => {
      // Vòng nhẫn vàng
      g.lineStyle(3, 0xfbbf24, 1);
      g.strokeCircle(12, 14, 6);
      // Viên ruby đỏ tăng HP
      g.fillStyle(0xb91c1c, 1);
      g.fillRect(9, 4, 6, 6);
      g.fillStyle(0xef4444, 1);
      g.fillRect(10, 5, 4, 4);
      g.fillStyle(0xfecaca, 1);
      g.fillRect(10, 5, 2, 2);
    });
  }

  private static ensureArmorFallback(scene: Phaser.Scene): void {
    this.makeTexture(scene, "Armor", (g) => {
      g.fillStyle(0x475569, 1);
      g.fillRect(5, 4, 14, 16);
      g.fillStyle(0x94a3b8, 1);
      g.fillRect(7, 6, 10, 12);
      g.fillStyle(0x38bdf8, 1);
      g.fillRect(10, 9, 4, 5);
    });
  }

  private static ensureMedkitFallback(scene: Phaser.Scene): void {
    this.makeTexture(scene, "Medkit", (g) => {
      g.fillStyle(0xf8fafc, 1);
      g.fillRect(3, 5, 18, 14);
      g.fillStyle(0xef4444, 1);
      g.fillRect(10, 7, 4, 10);
      g.fillRect(7, 10, 10, 4);
    });
  }
}
