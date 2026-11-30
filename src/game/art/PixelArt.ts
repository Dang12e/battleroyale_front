import type { Scene } from 'phaser';

// Hằng số và cách nạp pixel art. Ảnh nằm ở public/assets/pixel/ (xem README.md cùng thư mục).
// Ảnh gốc được sinh bởi tools/pixel-art/export.ts; sau đó có thể sửa tay trong Aseprite/Photoshop.

export const TILE = 16;
export const PIXEL_SCALE = 1.5; // ô logic 24px = tile 16px × 1.5

export const P = {
    out: '#14121c', g0: '#24452f', g1: '#2f5d3a', g2: '#3f7a45', g3: '#5c9e4f', g4: '#8cc36a',
    d0: '#5a3f2e', d1: '#7a5a3f', d2: '#9c7a52', s0: '#b89a62', s1: '#d9c38a', s2: '#efe0aa',
    st0: '#3a3a4a', st1: '#5a5a6e', st2: '#8a8aa0', st3: '#b8b8cc', wd0: '#4a3326', wd1: '#6e4a33', wd2: '#946646',
    skin: '#f1c09a', ally: '#4cc9f0', ally2: '#2a86b8', foe: '#f72585', foe2: '#a8175c',
    gun: '#2a2a38', gun2: '#555568', gold: '#facc15', red: '#e43b44', green: '#5bd36a',
};
export const HEX = (c: string) => parseInt(c.slice(1), 16);

export const RARITY = ['#b8b8c8', '#5bd36a', '#3d8bff', '#b14cff', '#ff9f1c'];
// shortcut: backend chưa có độ hiếm, gán cứng theo loại item; khi backend thêm field rarity thì đọc từ ItemState.
const ITEM_RARITY: Record<string, number> = { AK36: 3, Kelvet: 2 };
export const rarityColor = (itemTypeId: string) => HEX(RARITY[ITEM_RARITY[itemTypeId] ?? 0]);

export const FONT = 'VT323, monospace';

export type Team = 'ally' | 'foe';
// Spritesheet nhân vật: mỗi hàng là một hướng (xuống, phải, lên, trái), mỗi hàng 5 khung: đứng 0-1, đi 2-3, bắn 4.
export const CHAR_FW = 20, CHAR_FH = 22, CHAR_PER_DIR = 5;
export const charKey = (team: Team) => `pchar-${team}`;
export const animKey = (team: Team, kind: 'idle' | 'walk', dir: number) => `${charKey(team)}-${kind}-${dir}`;

const BASE = 'assets/pixel/';

/** Gọi trong preload() của Boot. Tên texture = tên file (bỏ .png). */
export function preloadPixelArt(scene: Scene) {
    for (const team of ['ally', 'foe'] as Team[]) {
        scene.load.spritesheet(charKey(team), `${BASE}${charKey(team)}.png`, { frameWidth: CHAR_FW, frameHeight: CHAR_FH });
    }
    scene.load.spritesheet('chest', `${BASE}chest.png`, { frameWidth: 16, frameHeight: 16 });
    for (const key of ['AK36', 'Kelvet', 'tile-grass', 'ground']) scene.load.image(key, `${BASE}${key}.png`);
}

/** Gọi trong create() của Boot, sau khi ảnh đã nạp xong. */
export function createPixelAnims(scene: Scene) {
    for (const team of ['ally', 'foe'] as Team[]) for (let d = 0; d < 4; d++) {
        const key = charKey(team), base = d * CHAR_PER_DIR;
        if (scene.anims.exists(animKey(team, 'idle', d))) continue;
        scene.anims.create({ key: animKey(team, 'idle', d), frames: scene.anims.generateFrameNumbers(key, { frames: [base, base + 1] }), frameRate: 2, repeat: -1 });
        scene.anims.create({ key: animKey(team, 'walk', d), frames: scene.anims.generateFrameNumbers(key, { frames: [base + 2, base + 3] }), frameRate: 8, repeat: -1 });
    }
}
