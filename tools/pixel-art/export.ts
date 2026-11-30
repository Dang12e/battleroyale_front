// Xuất toàn bộ pixel art ra file PNG trong public/assets/pixel/.
// Chạy: npm run art:export            (không ghi đè file đã có)
//       npm run art:export -- --force (ghi đè, MẤT các chỉnh sửa vẽ tay trong PNG)
// Không cần thư viện ngoài: tự rasterize bằng fillRect và tự mã hoá PNG bằng zlib của Node.
import { deflateSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { P, CHAR_FW, CHAR_FH, CHAR_PER_DIR, TILE } from '../../src/game/art/PixelArt.ts';

/* ---------- Canvas tối giản (chỉ những gì code vẽ cần) ---------- */
interface ImageDataLike { data: Uint8ClampedArray; width: number; height: number }
function parseColor(s: string): [number, number, number, number] {
    if (s.startsWith('#')) {
        const h = s.length === 4 ? s.slice(1).split('').map(c => c + c).join('') : s.slice(1);
        return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
    }
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (!m) throw new Error(`Màu không hỗ trợ: ${s}`);
    const [r, g, b, a = 1] = m[1].split(',').map(Number);
    return [r, g, b, a];
}
class PixelCanvas {
    data: Uint8ClampedArray;
    width: number;
    height: number;
    fillStyle = '#000';
    private tx = 0; private ty = 0;
    constructor(width: number, height: number) { this.width = width; this.height = height; this.data = new Uint8ClampedArray(width * height * 4); }
    translate(x: number, y: number) { this.tx += x; this.ty += y; }
    private each(x: number, y: number, w: number, h: number, fn: (i: number) => void) {
        const x0 = Math.max(0, Math.round(x + this.tx)), y0 = Math.max(0, Math.round(y + this.ty));
        const x1 = Math.min(this.width, Math.round(x + this.tx + w)), y1 = Math.min(this.height, Math.round(y + this.ty + h));
        for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) fn((py * this.width + px) * 4);
    }
    fillRect(x: number, y: number, w: number, h: number) {
        const [r, g, b, a] = parseColor(this.fillStyle), d = this.data;
        this.each(x, y, w, h, i => { // source-over với alpha thẳng
            const da = d[i + 3] / 255, oa = a + da * (1 - a);
            if (oa === 0) return;
            d[i] = (r * a + d[i] * da * (1 - a)) / oa; d[i + 1] = (g * a + d[i + 1] * da * (1 - a)) / oa;
            d[i + 2] = (b * a + d[i + 2] * da * (1 - a)) / oa; d[i + 3] = oa * 255;
        });
    }
    clearRect(x: number, y: number, w: number, h: number) { this.each(x, y, w, h, i => this.data.fill(0, i, i + 4)); }
    getImageData(): ImageDataLike { return { data: new Uint8ClampedArray(this.data), width: this.width, height: this.height }; }
    putImageData(id: ImageDataLike) { this.data.set(id.data); }
}
type Ctx = PixelCanvas;

/* ---------- PNG ---------- */
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (b: Buffer) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type: string, body: Buffer) {
    const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
    const tb = Buffer.concat([Buffer.from(type, 'ascii'), body]), crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(tb));
    return Buffer.concat([len, tb, crc]);
}
function encodePNG(cv: PixelCanvas): Buffer {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(cv.width, 0); ihdr.writeUInt32BE(cv.height, 4); ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
    const raw = Buffer.alloc((cv.width * 4 + 1) * cv.height);
    for (let y = 0; y < cv.height; y++) Buffer.from(cv.data.buffer, y * cv.width * 4, cv.width * 4).copy(raw, y * (cv.width * 4 + 1) + 1);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/* ---------- Hàm vẽ (port từ bản demo đã duyệt) ---------- */
const R = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const pcirc = (c: Ctx, cx: number, cy: number, r: number, col: string) => {
    c.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy)); c.fillRect(cx - w, cy + dy, w * 2 + 1, 1); }
};
const pell = (c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string) => {
    c.fillStyle = col;
    for (let dy = -ry; dy <= ry; dy++) { const w = Math.round(rx * Math.sqrt(1 - dy * dy / ((ry + .5) ** 2))); c.fillRect(cx - w, cy + dy, w * 2 + 1, 1); }
};
const H = (x: number, y: number, s = 0) => {
    let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const vn = (x: number, y: number, s: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), f = (t: number) => t * t * (3 - 2 * t), u = f(x - xi), v = f(y - yi);
    const a = H(xi, yi, s), b = H(xi + 1, yi, s), c = H(xi, yi + 1, s), d = H(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

// Mặt đất: ground.json dùng chỉ số tile Kenney theo 3 vùng (tím / xanh ngọc / cam) → cỏ / đất / cát
const GRASS = 0, DIRT = 1, SAND = 2;
const REGION_A = new Set([90, 91, 92, 108, 109, 110, 126, 127, 128]);
const REGION_B = new Set([95, 96, 97, 113, 114, 115, 131, 132, 133]);
const classify = (grid: number[][]) => grid.map((row, y) => row.map((v, x) => {
    if (REGION_A.has(v)) return vn(x / 6, y / 6, 3) > .72 ? DIRT : GRASS;
    if (REGION_B.has(v)) return vn(x / 5, y / 5, 9) > .6 ? GRASS : DIRT;
    return SAND;
}));
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const SIDE = (d: number, i: number, k: number) => d === 0 ? [i, k] : d === 1 ? [15 - k, i] : d === 2 ? [i, 15 - k] : [k, i];
function edge(c: Ctx, px: number, py: number, d: number, col: string) {
    c.fillStyle = col;
    for (let i = 0; i < 16; i++) for (let k = 0; k < 3; k++)
        if (k === 0 || (k === 1 && i % 2 === 0) || (k === 2 && i % 4 === 1)) { const [X, Y] = SIDE(d, i, k); c.fillRect(px + X, py + Y, 1, 1); }
}
function tile(c: Ctx, m: number[][], x: number, y: number) {
    const t = m[y][x], px = x * TILE, py = y * TILE;
    if (t === GRASS) {
        R(c, px, py, 16, 16, P.g2);
        for (let i = 0; i < 7; i++) R(c, px + (H(x, y, i + 20) * 15 | 0), py + (H(x, y, i + 40) * 14 | 0), 1, 2, i % 3 ? P.g3 : P.g1);
        if (H(x, y, 9) < .12) R(c, px + 2 + (H(x, y, 10) * 11 | 0), py + 2 + (H(x, y, 11) * 11 | 0), 1, 1, H(x, y, 12) < .5 ? P.gold : '#f2f2f2');
    } else if (t === DIRT) {
        R(c, px, py, 16, 16, P.d1);
        for (let i = 0; i < 6; i++) R(c, px + (H(x, y, i + 20) * 15 | 0), py + (H(x, y, i + 40) * 15 | 0), i % 2 ? 2 : 1, 1, i % 2 ? P.d0 : P.d2);
    } else {
        R(c, px, py, 16, 16, P.s1);
        for (let i = 0; i < 6; i++) R(c, px + (H(x, y, i + 20) * 15 | 0), py + (H(x, y, i + 40) * 15 | 0), 1, 1, i % 2 ? P.s0 : P.s2);
    }
    for (let d = 0; d < 4; d++) {
        const n = m[y + DY[d]]?.[x + DX[d]];
        if (n === undefined || n === t) continue;
        if (t === GRASS) edge(c, px, py, d, n === SAND ? P.s1 : P.d1);
        else if (t === SAND && n === DIRT) edge(c, px, py, d, P.d1);
    }
}

interface CharOpts { dir: number; f?: number; bob?: number; walk?: boolean; shoot?: boolean; team: 'ally' | 'foe' }
function drawChar(c: Ctx, x: number, y: number, o: CharOpts) {
    const dir = o.dir, b = o.bob ?? 0, flip = dir === 3, side = dir === 1 || dir === 3;
    const col = o.team === 'foe' ? P.foe : P.ally, col2 = o.team === 'foe' ? P.foe2 : P.ally2, sk = P.skin, dk = P.out, gn = P.gun;
    pell(c, x + 8, y + 15, 5, 1, 'rgba(0,0,0,.35)');
    const r = (X: number, Y: number, w: number, h: number, cl: string) => R(c, x + (flip ? 16 - X - w : X), y - b + Y, w, h, cl);
    const g = (X: number, Y: number, w: number, h: number, cl: string) => R(c, x + (flip ? 16 - X - w : X), y + Y, w, h, cl);
    const s1 = !!o.walk && o.f! % 2 === 0, s2 = !!o.walk && o.f! % 2 === 1;
    if (dir === 2) { r(11, 5, 2, 6, gn); if (o.shoot) r(11, 1, 2, 4, P.gold); }
    if (side) { g(5 + (s1 ? 1 : 0), 12, 2, 3, dk); g(9 - (s2 ? 1 : 0), 12, 2, 3, dk); }
    else { g(5, 12 + (s1 ? 1 : 0), 2, s1 ? 2 : 3, dk); g(9, 12 + (s2 ? 1 : 0), 2, s2 ? 2 : 3, dk); }
    r(4, 7, 8, 7, dk); r(5, 8, 6, 5, col); r(10, 8, 1, 5, col2); r(5, 12, 6, 1, col2);
    r(4, 1, 8, 8, dk); r(5, 2, 6, 6, sk); r(5, 2, 6, 2, col2);
    if (dir === 0) { r(6, 5, 1, 2, dk); r(9, 5, 1, 2, dk); r(3, 9, 1, 3, sk); r(10, 10, 2, 6, gn); if (o.shoot) r(10, 16, 2, 3, P.gold); }
    else if (side) { r(5, 4, 2, 3, col2); r(9, 5, 1, 2, dk); r(5, 9, 3, 2, P.wd1); r(8, 9, 7, 2, gn); r(13, 8, 1, 1, gn); r(8, 10, 2, 2, sk); if (o.shoot) { r(15, 8, 3, 3, P.gold); r(15, 9, 2, 1, '#fff'); } }
    else { r(5, 4, 6, 4, col2); r(4, 9, 1, 3, sk); }
}

function charSheet(team: 'ally' | 'foe') {
    const c = new PixelCanvas(CHAR_FW * CHAR_PER_DIR, CHAR_FH * 4);
    // Mỗi hướng (hàng) 5 khung: đứng 0-1, đi 2-3, bắn 4. Nhân vật vẽ tại (2,3) trong khung để chừa chỗ cho chớp đầu nòng.
    const frames: Omit<CharOpts, 'dir' | 'team'>[] = [{ bob: 0 }, { bob: 1 }, { walk: true, f: 0, bob: 1 }, { walk: true, f: 1, bob: 0 }, { shoot: true }];
    for (let d = 0; d < 4; d++) frames.forEach((o, i) => drawChar(c, i * CHAR_FW + 2, d * CHAR_FH + 3, { ...o, dir: d, team }));
    return c;
}
function chest() {
    const c = new PixelCanvas(16, 16), col = P.gold;
    pell(c, 8, 15, 7, 1, 'rgba(0,0,0,.35)');
    R(c, 1, 4, 14, 12, P.out); R(c, 2, 5, 12, 10, P.wd1); R(c, 2, 5, 12, 4, P.wd2);
    R(c, 2, 5, 12, 1, '#b88a5c'); R(c, 2, 9, 12, 1, P.wd0);
    R(c, 2, 5, 1, 10, col); R(c, 13, 5, 1, 10, col); R(c, 7, 8, 2, 3, P.gold); R(c, 7, 10, 2, 1, '#a8850a');
    return c;
}
function icon(draw: (r: (x: number, y: number, w: number, h: number, col: string) => void, c: Ctx) => void) {
    const c = new PixelCanvas(18, 18);
    c.translate(1, 1);
    draw((x, y, w, h, col) => R(c, x, y, w, h, col), c);
    const id = c.getImageData(), d = id.data, o = new Uint8ClampedArray(d); // viền tối 1px quanh hình
    for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
        const i = (y * 18 + x) * 4;
        if (d[i + 3]) continue;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const X = x + a, Y = y + b;
            if (X >= 0 && Y >= 0 && X < 18 && Y < 18 && d[(Y * 18 + X) * 4 + 3]) { o[i] = 20; o[i + 1] = 18; o[i + 2] = 28; o[i + 3] = 255; break; }
        }
    }
    id.data.set(o); c.putImageData(id);
    return c;
}
function grassTile() {
    const c = new PixelCanvas(16, 16);
    R(c, 0, 0, 16, 16, P.g2);
    for (let i = 0; i < 7; i++) R(c, (H(1, 1, i + 20) * 15 | 0), (H(1, 1, i + 40) * 14 | 0), 1, 2, i % 3 ? P.g3 : P.g1);
    return c;
}
function ground(grid: number[][]) {
    const m = classify(grid), c = new PixelCanvas(m[0].length * TILE, m.length * TILE);
    for (let y = 0; y < m.length; y++) for (let x = 0; x < m[0].length; x++) tile(c, m, x, y);
    return c;
}

/* ---------- Xuất file ---------- */
const root = resolve(import.meta.dirname, '../..');
const out = resolve(root, 'public/assets/pixel');
const force = process.argv.includes('--force');
mkdirSync(out, { recursive: true });
const grid = JSON.parse(readFileSync(resolve(root, 'public/assets/json/ground.json'), 'utf8')) as number[][];

const files: Record<string, () => PixelCanvas> = {
    'pchar-ally.png': () => charSheet('ally'),
    'pchar-foe.png': () => charSheet('foe'),
    'chest.png': chest,
    'AK36.png': () => icon(r => {
        r(0, 7, 3, 4, P.wd1); r(2, 6, 10, 3, P.gun); r(3, 6, 8, 1, P.gun2); r(12, 7, 4, 1, P.gun2); r(6, 9, 3, 4, P.gun);
        r(7, 9, 1, 4, P.gun2); r(3, 9, 2, 3, P.wd1); r(10, 9, 2, 2, P.wd1); r(13, 5, 1, 2, P.gun);
    }),
    'Kelvet.png': () => icon((r, c) => {
        pcirc(c, 8, 9, 6, '#4f6b3a'); c.clearRect(-1, 10, 18, 8); // giữ nửa trên làm vòm mũ
        r(1, 9, 15, 2, '#3a5029'); r(4, 5, 4, 1, '#6c8c4c'); r(4, 6, 2, 1, '#6c8c4c'); r(7, 11, 2, 3, '#3a5029');
    }),
    'tile-grass.png': grassTile,
    'ground.png': () => ground(grid),
};

for (const [name, make] of Object.entries(files)) {
    const path = resolve(out, name);
    if (existsSync(path) && !force) { console.log(`bỏ qua  ${name} (đã có, thêm --force để ghi đè)`); continue; }
    const cv = make(), png = encodePNG(cv);
    // tự kiểm tra: chữ ký PNG và kích thước ghi đúng
    if (png.readUInt32BE(16) !== cv.width || png.readUInt32BE(20) !== cv.height || png[1] !== 0x50) throw new Error(`PNG lỗi: ${name}`);
    writeFileSync(path, png);
    console.log(`đã ghi  ${name}  ${cv.width}×${cv.height}`);
}
