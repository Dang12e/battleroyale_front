export class Trigger<TData> {
    private active: boolean = false;
    private timer: number = 0;
    private onStateChange?: () => void;

    constructor(
        private offValue: TData,
        private onValue: TData,
        private value: TData,
        private duration: number
    ) {}

    public getValue(): TData {
        return this.value;
    }

    // Đăng ký callback chạy mỗi khi trạng thái đổi từ off -> on hoặc on -> off
    public getCallBackStateChange(callback: () => void): void {
        this.onStateChange = callback;
    }

    public fire(): void {
        const wasOff = !this.active;
        this.timer = this.duration;
        this.active = true;
        this.value = this.onValue;

        // Chỉ báo gửi gói tin nếu trước đó đang tắt
        if (wasOff) {
            this.onStateChange?.();
        }
    }

    public update(delta: number): void {
        if (this.active) {
            this.timer -= delta;
            if (this.timer <= 0) {
                this.timer = 0;
                this.active = false;
                this.value = this.offValue;

                // Hết 70ms -> tự động báo gửi gói tin reset trạng thái về false
                this.onStateChange?.();
            }
        }
    }
}