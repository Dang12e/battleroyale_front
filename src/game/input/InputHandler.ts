import { Scene, Input, Math as PhaserMath, GameObjects } from "phaser";
import { Trigger } from "./Trigger";

export interface InputBuffer {
    move_x: number;
    move_y: number;
    selectedSlot: number; // Chỉ có ý nghĩa / được cập nhật gửi đi khi có thao tác chuột
    action: boolean;
    dash: boolean;
    run: boolean;
    target: { x: number; y: number };
}

export class InputHandler {
    private keys!: {
        W: Input.Keyboard.Key;
        A: Input.Keyboard.Key;
        S: Input.Keyboard.Key;
        D: Input.Keyboard.Key;
        SPACE: Input.Keyboard.Key;
        SHIFT: Input.Keyboard.Key;
        ONE: Input.Keyboard.Key;
        TWO: Input.Keyboard.Key;
        THREE: Input.Keyboard.Key;
        FOUR: Input.Keyboard.Key;
        FIVE: Input.Keyboard.Key;
    };

    private moveVector: PhaserMath.Vector2 = new PhaserMath.Vector2(0, 0);
    private selectedSlot: number = 0; // Lưu cục bộ ở Client (0 -> 4)
    private target: PhaserMath.Vector2 = new PhaserMath.Vector2(0, 0);

    private action: Trigger<boolean> = new Trigger(false, true, false, 70);
    private dash: Trigger<boolean> = new Trigger(false, true, false, 70);
    private run: Trigger<boolean> = new Trigger(false, true, false, 70);

    private inputbuffer: InputBuffer = {
        move_x: 0,
        move_y: 0,
        selectedSlot: 0,
        action: false,
        dash: false,
        run: false,
        target: { x: 0, y: 0 }
    };

    constructor(
        private scene: Scene,
        private onSend: (buffer: InputBuffer) => void,
        private onSlotChanged?: (slot: number) => void // Callback tùy chọn để cập nhật UI Hotbar ở Client
    ) {}

    public init(): void {
        this.scene.input.mouse?.disableContextMenu();

        if (this.scene.input.keyboard) {
            this.keys = this.scene.input.keyboard.addKeys(
                'W,A,S,D,SPACE,SHIFT,ONE,TWO,THREE,FOUR,FIVE'
            ) as any;
        } else {
            console.error("[InputHandler] Keyboard input not available in this scene.");
        }

        const triggerSend = () => this.send();
        this.action.getCallBackStateChange(triggerSend);
        this.dash.getCallBackStateChange(triggerSend);
        this.run.getCallBackStateChange(triggerSend);

        // Chỉ đồng bộ và gửi selectedSlot khi người chơi click chuột
        this.scene.input.on('pointerdown', (
            pointer: Input.Pointer,
            currentlyOver: GameObjects.GameObject[]
        ) => {
            const isBlocked = currentlyOver.some(obj => {
                const type = obj.getData('type');
                return type === 'ui' || type === 'pickup';
            });
            if (isBlocked) return;

            if (pointer.leftButtonDown()) {
                pointer.updateWorldPoint(this.scene.cameras.main);
                this.target.set(Math.round(pointer.worldX), Math.round(pointer.worldY));

                // Cập nhật slot đang chọn vào buffer ngay lúc click chuột
                this.inputbuffer.selectedSlot = this.selectedSlot;

                // Bắn trigger -> tự động gọi this.send()
                this.action.fire();
            }
        });
    }

    public update(delta: number): void {
        if (!this.keys) return;

        let isDirty = false;

        // 1. Cập nhật hướng di chuyển (Gửi mạng ngay khi đổi hướng / dừng)
        let mx = 0;
        let my = 0;
        if (this.keys.A.isDown) mx -= 1;
        if (this.keys.D.isDown) mx += 1;
        if (this.keys.W.isDown) my -= 1;
        if (this.keys.S.isDown) my += 1;

        if (mx !== this.moveVector.x || my !== this.moveVector.y) {
            this.moveVector.set(mx, my);
            isDirty = true;
        }

        // 2. Đổi 5 Slot đồ (CHỈ cập nhật biến cục bộ và UI, KHÔNG set isDirty để gửi mạng)
        let nextSlot = this.selectedSlot;
        if (Input.Keyboard.JustDown(this.keys.ONE)) nextSlot = 0;
        else if (Input.Keyboard.JustDown(this.keys.TWO)) nextSlot = 1;
        else if (Input.Keyboard.JustDown(this.keys.THREE)) nextSlot = 2;
        else if (Input.Keyboard.JustDown(this.keys.FOUR)) nextSlot = 3;
        else if (Input.Keyboard.JustDown(this.keys.FIVE)) nextSlot = 4;

        if (nextSlot !== this.selectedSlot) {
            this.selectedSlot = nextSlot;
            this.onSlotChanged?.(this.selectedSlot); // Báo cho UI thanh đồ đổi ô sáng
        }

        // 3. Kích hoạt các trigger 1 chạm bằng phím
        if (Input.Keyboard.JustDown(this.keys.SPACE)) {
            this.dash.fire();
        }
        if (Input.Keyboard.JustDown(this.keys.SHIFT)) {
            this.run.fire();
        }

        // 4. Cập nhật bộ đếm ngược Trigger
        this.dash.update(delta);
        this.run.update(delta);
        this.action.update(delta);

        // 5. Chỉ gửi khi di chuyển thay đổi
        if (isDirty) {
            this.send();
        }
    }

    public send(): void {
        this.inputbuffer.move_x = this.moveVector.x;
        this.inputbuffer.move_y = this.moveVector.y;
        // Lưu ý: Không ghi đè this.inputbuffer.selectedSlot ở đây,
        // giữ nguyên giá trị đã chốt ở lần click chuột gần nhất.
        this.inputbuffer.action = this.action.getValue();
        this.inputbuffer.dash = this.dash.getValue();
        this.inputbuffer.run = this.run.getValue();
        this.inputbuffer.target.x = this.target.x;
        this.inputbuffer.target.y = this.target.y;

        this.onSend({
            ...this.inputbuffer,
            target: { ...this.inputbuffer.target }
        });
    }
}