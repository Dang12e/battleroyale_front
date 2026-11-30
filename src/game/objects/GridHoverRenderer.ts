
import { Cell } from "./Cell";
import { GridData } from "./GridData";
import {Scene,GameObjects,Scenes} from 'phaser';

export class GridHoverRenderer {
    private readonly scene: Scene;
    private readonly gridData: GridData;
    private readonly graphics: GameObjects.Graphics;
    private lastCell: Cell | null = null;

    constructor(scene: Phaser.Scene, gridData: GridData,parent: Phaser.GameObjects.Container) {
        this.scene = scene;
        this.gridData = gridData;
        this.graphics = scene.add.graphics();
        parent.add(this.graphics);
        this.graphics.setDepth(10);

        const cleanup = () => this.destroy();
        this.scene.events.once(Scenes.Events.SHUTDOWN, cleanup);
        this.scene.events.once(Scenes.Events.DESTROY, cleanup);
    }

    public updateHover(worldX: number, worldY: number): Cell | null {
        const hoveredCell = this.gridData.getCellAtWorld(worldX, worldY);

        // Skip redrawing if the pointer is still on the exact same cell
        if (hoveredCell === this.lastCell) {
            return hoveredCell;
        }

        this.lastCell = hoveredCell;
        this.graphics.clear();

        if (!hoveredCell) {
            return null;
        }

        // 4 góc trắng kiểu pixel thay cho ô tô kín
        const { x, y, size } = hoveredCell, len = 6, th = 2;
        this.graphics.fillStyle(0xffffff, 0.9);
        for (const [cx, cy] of [[x, y], [x + size - len, y], [x, y + size - th], [x + size - len, y + size - th]]) {
            this.graphics.fillRect(cx, cy, len, th);
        }
        for (const [cx, cy] of [[x, y], [x + size - th, y], [x, y + size - len], [x + size - th, y + size - len]]) {
            this.graphics.fillRect(cx, cy, th, len);
        }

        return hoveredCell;
    }

    public clear(): void {
        this.lastCell = null;
        this.graphics.clear();
    }

    public destroy(): void {
        this.graphics.destroy();
    }
}