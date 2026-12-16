export type Direction = "up" | "down" | "left" | "right";

export class DirectionHelper {
  /**
   * Chuyển vector hướng (x, y) thành chuỗi hướng.
   * Quy ước hệ tọa độ chuẩn (y dương hướng lên); nếu dùng hệ tọa độ màn hình (y dương hướng xuống),
   * truyền invertY = true.
   */
  static fromVector(
    x: number,
    y: number,
    options: { invertY?: boolean; deadzone?: number } = {}
  ): Direction | null {
    const { invertY = false, deadzone = 0 } = options;
    const adjustedY = invertY ? -y : y;

    if (Math.abs(x) <= deadzone && Math.abs(adjustedY) <= deadzone) {
      return null;
    }

    if (Math.abs(x) >= Math.abs(adjustedY)) {
      return x >= 0 ? "right" : "left";
    }

    return adjustedY >= 0 ? "up" : "down";
  }

  static fromPoint(
    from: { x: number; y: number },
    to: { x: number; y: number },
    options?: { invertY?: boolean; deadzone?: number }
  ): Direction | null {
    return this.fromVector(to.x - from.x, to.y - from.y, options);
  }
}

// Ví dụ sử dụng:
// DirectionHelper.fromVector(0, 1);                  // "up"
// DirectionHelper.fromVector(0, -1);                 // "down"
// DirectionHelper.fromVector(-5, 2);                 // "left"
// DirectionHelper.fromVector(0, 1, { invertY: true }); // "down" (hệ tọa độ màn hình)