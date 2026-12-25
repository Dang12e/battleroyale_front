import { Callbacks, Room } from "@colyseus/sdk";
import { Scene, Scenes } from "phaser";
import { GameStateCode, type MyRoomState } from "../../schemas/MyRoomState";
import { StateCode, type PlayerState } from "../../schemas/PlayerState";

export interface WinnerBannerOptions {
  /** Room Colyseus để tự phát hiện còn 1 người sống sót hoặc nhận message "victory" / GAME_END. */
  room?: Room<MyRoomState> | null;
  /** Gọi ngay khi phát hiện có Winner để scene dừng game state hiện tại. */
  onMatchEnded?: (info: { winnerName: string; winnerId?: string; isLocal: boolean }) => void;
  /** Gọi khi người chơi bấm nút "Về sảnh". */
  onReturnLobby?: () => void;
}

interface VictoryPayload {
  winnerId?: string;
  winnerName?: string;
}

const STYLE_ELEMENT_ID = "kma-winner-banner-styles";

const CSS_TEXT = `
.kma-wb-root {
  position: fixed;
  top: 66px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9980;
  width: min(90vw, 448px);
  pointer-events: none;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  box-sizing: border-box;
}
.kma-wb-root *, .kma-wb-root *::before, .kma-wb-root *::after {
  box-sizing: border-box;
}
.kma-wb-box {
  position: relative;
  width: 100%;
  padding: 9px 14px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  pointer-events: auto;
  overflow: hidden;
  /* Tông vàng kem nhạt dịu, ánh kim tinh tế */
  background: linear-gradient(
    180deg,
    rgba(254, 245, 206, 0.94) 0%,
    rgba(242, 211, 126, 0.92) 55%,
    rgba(224, 184, 86, 0.92) 100%
  );
  border: 1.5px solid rgba(255, 250, 224, 0.92);
  box-shadow:
    0 0 14px 2px rgba(248, 218, 126, 0.56),
    0 0 28px 6px rgba(235, 194, 86, 0.28),
    0 6px 18px rgba(0, 0, 0, 0.36),
    inset 0 1px 0 rgba(255, 253, 240, 0.85),
    inset 0 -2px 0 rgba(154, 108, 28, 0.32);
  animation: kmaWbPopIn 360ms cubic-bezier(0.16, 1, 0.3, 1) forwards,
             kmaWbGlow 2.8s ease-in-out 360ms infinite;
}
.kma-wb-sheen {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  border-radius: inherit;
}
.kma-wb-sheen::after {
  content: "";
  position: absolute;
  top: -20%;
  bottom: -20%;
  left: -35%;
  width: 26%;
  transform: skewX(-24deg);
  background: linear-gradient(90deg, rgba(255, 255, 255, 0), rgba(255, 253, 240, 0.42), rgba(255, 255, 255, 0));
  animation: kmaWbSheen 3.8s ease-in-out infinite;
}
.kma-wb-left {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}
.kma-wb-emblem {
  width: 40px;
  height: 40px;
  border-radius: 5px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, #47300e 0%, #261805 100%);
  border: 1.5px solid rgba(255, 246, 206, 0.92);
  box-shadow: 0 0 10px rgba(255, 232, 150, 0.38), inset 0 1px 0 rgba(255, 240, 180, 0.25);
}
.kma-wb-info {
  min-width: 0;
}
.kma-wb-title-row {
  display: flex;
  align-items: center;
  gap: 7px;
}
.kma-wb-title {
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #301e07;
  line-height: 1.2;
}
.kma-wb-top1 {
  padding: 2px 6px;
  border-radius: 3px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.04em;
  line-height: 1.1;
  background: rgba(54, 34, 9, 0.86);
  color: #fce9a8;
}
.kma-wb-sub {
  margin-top: 2px;
  font-size: 12px;
  font-weight: 700;
  color: #4d320d;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.kma-wb-btn {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  padding: 6px 12px;
  border-radius: 4px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  color: #fef0bc;
  background: linear-gradient(180deg, #442c0c 0%, #281805 100%);
  border: 1px solid rgba(255, 244, 198, 0.85);
  transition: filter 120ms ease, transform 80ms ease;
}
.kma-wb-btn:hover {
  filter: brightness(1.12);
}
.kma-wb-btn:active {
  transform: scale(0.96);
}
.kma-wb-hidden {
  display: none !important;
}

@keyframes kmaWbPopIn {
  0%   { opacity: 0; transform: translateY(-10px) scale(0.95); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes kmaWbGlow {
  0%, 100% {
    box-shadow:
      0 0 14px 2px rgba(248, 218, 126, 0.54),
      0 0 28px 6px rgba(235, 194, 86, 0.26),
      0 6px 18px rgba(0, 0, 0, 0.36),
      inset 0 1px 0 rgba(255, 253, 240, 0.85),
      inset 0 -2px 0 rgba(154, 108, 28, 0.32);
  }
  50% {
    box-shadow:
      0 0 20px 4px rgba(255, 228, 140, 0.74),
      0 0 38px 10px rgba(242, 202, 96, 0.38),
      0 6px 18px rgba(0, 0, 0, 0.36),
      inset 0 1px 0 rgba(255, 253, 240, 0.92),
      inset 0 -2px 0 rgba(154, 108, 28, 0.32);
  }
}
@keyframes kmaWbSheen {
  0%, 58%  { left: -35%; }
  100%     { left: 120%; }
}
`;

/**
 * UI Winner dạng hộp dài nằm ngang căn giữa phía dưới thanh máu & stamina:
 * - Nền vàng kem nhạt dịu + glow vàng tỏa quanh viền ngoài hộp + vương miện sắc nét (không pixel).
 * - Tự lắng nghe room Colyseus (không cần sửa backend):
 *   + Nhận `room.onMessage("victory")` hoặc `gamestate === GameStateCode.GAME_END`.
 *   + Hoặc trong trận có >= 2 người, khi chỉ còn đúng 1 người sống sót (`state !== StateCode.death`)
 *     -> lập tức hiện Winner và gọi `onMatchEnded` để dừng game state hiện tại trên client.
 */
export class WinnerBanner {
  private readonly scene: Scene;
  private readonly onMatchEnded?: WinnerBannerOptions["onMatchEnded"];
  private readonly onReturnLobby?: () => void;

  private readonly rootEl: HTMLDivElement;
  private readonly boxEl: HTMLDivElement;
  private readonly subEl: HTMLDivElement;
  private readonly lobbyBtn: HTMLButtonElement;

  private room: Room<MyRoomState> | null = null;
  private readonly roomUnsubs: Array<() => void> = [];
  private readonly playerUnsubs = new Map<string, Array<() => void>>();

  private maxPlayersSeen = 0;
  private hasTriggeredWinner = false;
  private isDestroyed = false;

  constructor(scene: Scene, options: WinnerBannerOptions = {}) {
    this.scene = scene;
    this.onMatchEnded = options.onMatchEnded;
    this.onReturnLobby = options.onReturnLobby;

    ensureStyleTag();

    this.rootEl = document.createElement("div");
    this.rootEl.className = "kma-wb-root kma-wb-hidden";
    this.rootEl.innerHTML = buildTemplateHtml();

    const mountTarget = scene.game.canvas?.parentElement ?? document.body;
    mountTarget.appendChild(this.rootEl);

    this.boxEl = this.q<HTMLDivElement>("[data-el='box']");
    this.subEl = this.q<HTMLDivElement>("[data-el='sub']");
    this.lobbyBtn = this.q<HTMLButtonElement>("[data-el='lobbyBtn']");

    this.lobbyBtn.addEventListener("click", () => {
      if (this.isDestroyed) return;
      this.lobbyBtn.disabled = true;
      this.subEl.textContent = "Đang quay lại sảnh...";
      this.onReturnLobby?.();
    });

    scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);

    if (options.room) {
      this.setRoom(options.room);
    }
  }

  public setRoom(room: Room<MyRoomState> | null): void {
    if (this.isDestroyed || this.room === room) return;

    this.unbindRoom();
    this.room = room;
    this.maxPlayersSeen = 0;
    this.hasTriggeredWinner = false;
    this.hide();

    if (!room) return;
    this.bindRoom(room);
  }

  /** Hiển thị hộp Winner và thông báo dừng game state hiện tại. */
  public show(winnerName: string, options: { isLocal?: boolean; winnerId?: string } = {}): this {
    if (this.isDestroyed) return this;

    const cleanName = winnerName.trim() || "Player";
    const isLocal = Boolean(options.isLocal);
    this.subEl.textContent = isLocal
      ? `${cleanName} (Bạn) · Người sống sót cuối cùng`
      : `${cleanName} · Người sống sót cuối cùng`;

    this.lobbyBtn.disabled = false;
    this.rootEl.classList.remove("kma-wb-hidden");

    // Reset nhẹ animation pop-in nếu gọi lại
    this.boxEl.style.transition = "";
    this.boxEl.style.transform = "";
    this.boxEl.style.opacity = "";
    this.boxEl.style.animation = "none";
    void this.boxEl.offsetWidth;
    this.boxEl.style.animation = "";

    if (!this.hasTriggeredWinner) {
      this.hasTriggeredWinner = true;
      this.onMatchEnded?.({
        winnerName: cleanName,
        winnerId: options.winnerId,
        isLocal,
      });
    }

    return this;
  }

  public hide(): this {
    if (this.isDestroyed) return this;
    this.rootEl.classList.add("kma-wb-hidden");
    return this;
  }

  /** Thu nhỏ và làm mờ mượt hộp Winner khi người chơi bấm "Về sảnh". */
  public playExitShrink(durationMs = 230): this {
    if (this.isDestroyed) return this;
    this.boxEl.style.animation = "none";
    this.boxEl.style.willChange = "transform, opacity";
    this.boxEl.style.transition = `transform ${durationMs}ms cubic-bezier(0.42, 0, 0.2, 1), opacity ${Math.round(durationMs * 0.85)}ms ease`;
    void this.boxEl.offsetWidth;
    this.boxEl.style.transform = "scale(0.52) translateY(10px)";
    this.boxEl.style.opacity = "0";
    return this;
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    this.unbindRoom();
    this.scene.events.off(Scenes.Events.SHUTDOWN, this.destroy, this);
    this.rootEl.remove();
  }

  // ---------------------------------------------------------------------------
  // Lắng nghe Colyseus room (không chỉnh sửa backend)
  // ---------------------------------------------------------------------------

  private bindRoom(room: Room<MyRoomState>): void {
    const cb = Callbacks.get(room);

    // 1. Backend DamageApplier.ts gửi "victory" cho người thắng
    this.roomUnsubs.push(
      room.onMessage<VictoryPayload | undefined>("victory", (payload) => {
        if (this.isDestroyed || this.room !== room) return;
        const localPlayer = this.findPlayerBySessionId(room, room.sessionId);
        const name =
          payload?.winnerName?.trim() ||
          localPlayer?.name?.trim() ||
          shortId(room.sessionId);
        this.show(name, { isLocal: true, winnerId: payload?.winnerId ?? room.sessionId });
      })
    );

    // 2. Hỗ trợ thêm message "game:end" nếu server broadcast
    this.roomUnsubs.push(
      room.onMessage<VictoryPayload | undefined>("game:end", (payload) => {
        if (this.isDestroyed || this.room !== room) return;
        const winner = this.findSoleSurvivor(room);
        const winnerId = payload?.winnerId ?? winner?.sessionId;
        const name =
          payload?.winnerName?.trim() ||
          winner?.name?.trim() ||
          (winnerId ? shortId(winnerId) : "Player");
        this.show(name, { isLocal: winnerId === room.sessionId, winnerId });
      })
    );

    // 3. Theo dõi gamestate chuyển sang GAME_END
    this.roomUnsubs.push(
      cb.listen(
        "gamestate",
        (gs) => {
          if (this.isDestroyed || this.room !== room || this.hasTriggeredWinner) return;
          if (gs === GameStateCode.GAME_END) {
            const winner = this.findSoleSurvivor(room);
            if (winner) {
              this.show(winner.name?.trim() || shortId(winner.sessionId), {
                isLocal: winner.sessionId === room.sessionId,
                winnerId: winner.sessionId,
              });
            }
          }
        },
        false
      )
    );

    // 4. Theo dõi danh sách players & trạng thái sống/chết để bắt đúng lúc còn 1 người chơi
    this.roomUnsubs.push(
      cb.onAdd(
        "players",
        (player) => {
          if (this.isDestroyed || this.room !== room || !player) return;
          this.trackPlayer(cb, room, player);
          this.updateMaxPlayers(room);
        },
        false
      )
    );

    this.roomUnsubs.push(
      cb.onRemove("players", (player) => {
        if (this.isDestroyed || this.room !== room || !player) return;
        this.untrackPlayer(player.sessionId);
        this.checkSingleSurvivor(room);
      })
    );

    const onStateChange = (state: MyRoomState) => {
      if (this.isDestroyed || this.room !== room || !state?.players) return;
      for (const player of state.players) {
        if (player && !this.playerUnsubs.has(player.sessionId)) {
          this.trackPlayer(cb, room, player);
        }
      }
      this.updateMaxPlayers(room);
      if (state.gamestate === GameStateCode.GAME_END && !this.hasTriggeredWinner) {
        const winner = this.findSoleSurvivor(room);
        if (winner) {
          this.show(winner.name?.trim() || shortId(winner.sessionId), {
            isLocal: winner.sessionId === room.sessionId,
            winnerId: winner.sessionId,
          });
        }
      }
    };
    room.onStateChange(onStateChange);
    this.roomUnsubs.push(() => room.onStateChange.remove(onStateChange));

    if (room.state?.players) {
      for (const player of room.state.players) {
        if (player) this.trackPlayer(cb, room, player);
      }
      this.updateMaxPlayers(room);
    }
  }

  private trackPlayer(
    cb: ReturnType<typeof Callbacks.get<MyRoomState>>,
    room: Room<MyRoomState>,
    player: PlayerState
  ): void {
    const id = player.sessionId;
    if (!id) return;
    this.untrackPlayer(id);

    const unsubState = cb.listen(
      player,
      "state",
      (cur, prev) => {
        if (this.isDestroyed || this.room !== room || this.hasTriggeredWinner) return;
        if (cur === StateCode.death && prev !== StateCode.death) {
          this.checkSingleSurvivor(room);
        }
      },
      false
    );

    this.playerUnsubs.set(id, [unsubState]);
  }

  private untrackPlayer(sessionId: string): void {
    const fns = this.playerUnsubs.get(sessionId);
    if (!fns) return;
    for (const fn of fns) fn();
    this.playerUnsubs.delete(sessionId);
  }

  private updateMaxPlayers(room: Room<MyRoomState>): void {
    const count = room.state?.players?.length ?? 0;
    if (count > this.maxPlayersSeen) {
      this.maxPlayersSeen = count;
    }
  }

  private checkSingleSurvivor(room: Room<MyRoomState>): void {
    if (this.hasTriggeredWinner || this.isDestroyed) return;
    // Chỉ kích hoạt khi trận có ít nhất 2 người (tránh tự báo thắng ngay lúc test 1 mình)
    if (this.maxPlayersSeen < 2) return;

    const alive = this.getAlivePlayers(room);
    if (alive.length === 1) {
      const winner = alive[0];
      this.show(winner.name?.trim() || shortId(winner.sessionId), {
        isLocal: winner.sessionId === room.sessionId,
        winnerId: winner.sessionId,
      });
    }
  }

  private getAlivePlayers(room: Room<MyRoomState>): PlayerState[] {
    const res: PlayerState[] = [];
    const players = room.state?.players;
    if (!players) return res;
    for (const p of players) {
      if (p && p.state !== StateCode.death) {
        res.push(p);
      }
    }
    return res;
  }

  private findSoleSurvivor(room: Room<MyRoomState>): PlayerState | undefined {
    const alive = this.getAlivePlayers(room);
    if (alive.length >= 1) return alive[0];
    return this.findPlayerBySessionId(room, room.sessionId);
  }

  private findPlayerBySessionId(room: Room<MyRoomState>, sessionId: string): PlayerState | undefined {
    const players = room.state?.players;
    if (!players) return undefined;
    for (const p of players) {
      if (p && p.sessionId === sessionId) return p;
    }
    return undefined;
  }

  private unbindRoom(): void {
    for (const id of Array.from(this.playerUnsubs.keys())) {
      this.untrackPlayer(id);
    }
    while (this.roomUnsubs.length > 0) {
      this.roomUnsubs.pop()?.();
    }
  }

  private q<T extends Element>(selector: string): T {
    const el = this.rootEl.querySelector<T>(selector);
    if (!el) {
      throw new Error(`[WinnerBanner] Missing DOM element: ${selector}`);
    }
    return el;
  }
}

function ensureStyleTag(): void {
  if (document.getElementById(STYLE_ELEMENT_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ELEMENT_ID;
  style.textContent = CSS_TEXT;
  document.head.appendChild(style);
}

function buildTemplateHtml(): string {
  return `
  <div class="kma-wb-box" data-el="box">
    <div class="kma-wb-sheen" aria-hidden="true"></div>

    <div class="kma-wb-left">
      <div class="kma-wb-emblem" aria-hidden="true">
        <svg width="26" height="20" viewBox="0 0 74 54" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="kmaWbCrownGold" x1="37" y1="6" x2="37" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#FFF9DF" />
              <stop offset="48%" stop-color="#F6D57C" />
              <stop offset="100%" stop-color="#D19A32" />
            </linearGradient>
          </defs>
          <path d="M12 41L7 17L23 27L37 9L51 27L67 17L62 41H12Z"
            fill="url(#kmaWbCrownGold)" stroke="#FFF6D1" stroke-width="2" stroke-linejoin="round" />
          <rect x="12" y="40" width="50" height="7" rx="2.5" fill="#F4D070" stroke="#FFF6D1" stroke-width="1.6" />
          <circle cx="7" cy="15" r="3" fill="#FFF9DF" />
          <circle cx="37" cy="7.5" r="3.6" fill="#FFFBEC" />
          <circle cx="67" cy="15" r="3" fill="#FFF9DF" />
        </svg>
      </div>

      <div class="kma-wb-info">
        <div class="kma-wb-title-row">
          <span class="kma-wb-title">WINNER</span>
          <span class="kma-wb-top1">TOP 1</span>
        </div>
        <div class="kma-wb-sub" data-el="sub">Người sống sót cuối cùng</div>
      </div>
    </div>

    <button type="button" class="kma-wb-btn" data-el="lobbyBtn">Về sảnh</button>
  </div>
  `;
}

function shortId(id: string): string {
  return id.length > 10 ? `${id.slice(0, 6)}…` : id;
}
