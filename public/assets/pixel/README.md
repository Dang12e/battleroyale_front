# Pixel art: Battle Royale

Toàn bộ hình pixel của game nằm trong thư mục này. Game nạp các file ở `src/game/art/PixelArt.ts` (hàm `preloadPixelArt`, gọi trong `Boot`). Tên texture trong Phaser chính là tên file, bỏ đuôi `.png`.

## Danh sách file

| File | Kích thước | Nội dung |
|---|---|---|
| `pchar-ally.png` | 100×88 | Spritesheet nhân vật phe mình (xanh lam) |
| `pchar-foe.png` | 100×88 | Spritesheet nhân vật đối thủ (hồng) |
| `chest.png` | 16×16 | Rương, 1 khung (frame 0) |
| `AK36.png` | 18×18 | Icon súng AK36 |
| `Kelvet.png` | 18×18 | Icon mũ Kelvet |
| `tile-grass.png` | 16×16 | Ô cỏ lặp lại, dùng làm nền Menu |
| `ground.png` | 1440×1440 | Bản đồ 90×90 ô, mỗi ô 16 px |

Tên icon phải trùng `itemTypeId` mà backend gửi về. Muốn thêm item mới, ví dụ `Medkit`, thì:
1. Vẽ `Medkit.png` cỡ 18×18.
2. Thêm `'Medkit'` vào danh sách `scene.load.image` trong `preloadPixelArt`.

## Spritesheet nhân vật

Mỗi khung rộng 20 px, cao 22 px. Ảnh có 4 hàng × 5 cột = 20 khung, đánh số từ trái sang phải, từ trên xuống dưới:

| Hàng | Hướng | Đứng 1 | Đứng 2 | Đi 1 | Đi 2 | Bắn |
|---|---|---|---|---|---|---|
| 1 | Xuống | 0 | 1 | 2 | 3 | 4 |
| 2 | Phải | 5 | 6 | 7 | 8 | 9 |
| 3 | Lên | 10 | 11 | 12 | 13 | 14 |
| 4 | Trái | 15 | 16 | 17 | 18 | 19 |

Animation tạo trong `createPixelAnims`:

| Tên animation | Khung | Tốc độ |
|---|---|---|
| `pchar-ally-idle-0` … `pchar-ally-idle-3` | Đứng 1, Đứng 2 | 2 khung/giây, lặp |
| `pchar-ally-walk-0` … `pchar-ally-walk-3` | Đi 1, Đi 2 | 8 khung/giây, lặp |

Số cuối tên animation là hướng: 0 xuống, 1 phải, 2 lên, 3 trái. Bộ của đối thủ giống hệt, đổi `ally` thành `foe`. Khung "Bắn" (cột 5) đã vẽ sẵn nhưng chưa được dùng, vì backend chưa gửi sự kiện bắn.

Trong mỗi khung, nhân vật 16×16 nằm ở vị trí (2, 3). Phần trống xung quanh chừa chỗ cho chớp đầu nòng. Game hiển thị ở tỉ lệ ×1.5 vì ô logic là 24 px.

## Quy tắc khi sửa ảnh

- Mở bằng Aseprite, Photoshop hoặc Piskel; đặt lưới đúng kích thước khung (20×22 với nhân vật).
- **Giữ nguyên kích thước file và kích thước khung.** Đổi kích thước thì phải sửa `CHAR_FW` / `CHAR_FH` trong `PixelArt.ts`.
- Nền trong suốt, lưu PNG RGBA, **tắt khử răng cưa** (anti-aliasing). Pixel phải sắc cạnh.
- Dùng đúng bảng màu: các mã màu nằm trong object `P` ở `PixelArt.ts`. Viền tối là `#14121c`.
- Muốn thêm khung (ví dụ animation chết): thêm cột vào mỗi hàng, tăng `CHAR_PER_DIR` và thêm animation trong `createPixelAnims`.

## Sinh lại ảnh bằng script

Các ảnh này được tạo lần đầu bởi `tools/pixel-art/export.ts`:

```
npm run art:export            # chỉ tạo file còn thiếu, không đụng file đã có
npm run art:export -- --force # ghi đè TẤT CẢ, mất mọi chỉnh sửa vẽ tay
```

Khi `public/assets/json/ground.json` thay đổi, hãy xoá `ground.png` rồi chạy `npm run art:export` để vẽ lại bản đồ. Các file khác được giữ nguyên.
