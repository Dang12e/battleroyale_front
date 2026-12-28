
import { Callbacks, Room } from '@colyseus/sdk';
import { MyRoomState } from '../../../schemas/MyRoomState';
import { KillAliveDisplay } from './KillAliveDisplay';
import { PlayerState } from '../../../schemas/PlayerState';

interface EliminatePayload {
    player: string;
    victim: string;
    by: string;
}

export class KillAliveController {
    private display: KillAliveDisplay;
    private room: Room<MyRoomState>;

    private localPlayer: PlayerState | null = null;
    private localPlayerName: string | null = null;
    private killCount = 0;

    // Cache để tránh setText lại mỗi frame khi giá trị không đổi
    private lastAliveCount = -1;

    constructor(display: KillAliveDisplay, room: Room<MyRoomState>) {
        this.display = display;
        this.room = room;
        this.registerEvents();
    }

    private registerEvents(): void {
        const callback=Callbacks.get(this.room);
        callback.onAdd('players',(p) => {
            if (p.sessionId === this.room.sessionId) {
                this.localPlayer = p;
                this.localPlayerName = p.name;
               
            }
        });

        // Đếm kill nếu playername trùng local
        this.room.onMessage('eliminate', (data: EliminatePayload) => {
            if (data.player === this.localPlayerName) {
                this.killCount++;
                this.display.setKill(this.killCount);
            }
        });
    }

    /**
     * Gọi mỗi frame trong scene.update().
     * Đếm số player còn sống bằng cách duyệt room.state.players,
     * đếm các player có `alive === true`, rồi gọi display.setAlive(count).
     */
    update(): void {
        const players = this.room.state?.players;
        if (!players) return;

        let aliveCount = 0;
        players.forEach((p: any) => {
            if (p.alive) aliveCount++;
        });

        if (aliveCount !== this.lastAliveCount) {
            this.lastAliveCount = aliveCount;
            this.display.setAlive(aliveCount);
        }
    }
}