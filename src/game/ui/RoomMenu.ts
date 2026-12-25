import { Callbacks, Room } from "@colyseus/sdk";
import { Scene, Scenes } from "phaser";
import { GameStateCode, type MyRoomState } from "../../schemas/MyRoomState";
import type { PlayerState } from "../../schemas/PlayerState";

export interface WelcomePayload {
  message?: string;
}

export interface JoinRoomRequest {
  playerName: string;
  roomId?: string;
}

export interface CreateRoomRequest {
  playerName: string;
  maxPlayers: number;
}

export interface RoomMenuCallbacks {
  /** Gọi khi bấm "Tham gia phòng" (nếu có roomId thì joinById, bỏ trống thì joinOrCreate). */
  onJoin?: (req: JoinRoomRequest) => Promise<Room<MyRoomState> | null> | void;
  /** Gọi khi bấm "Tạo phòng" (client.create("my_room")). */
  onCreate?: (req: CreateRoomRequest) => Promise<Room<MyRoomState> | null> | void;
  /** Gọi khi bấm "Quay lại trang chủ". */
  onBackHome?: () => void;
  /** Gọi khi sẵn sàng chuyển từ Lobby sang BattleRoyale với room đang hoạt động. */
  onEnterBattle?: (room: Room<MyRoomState>) => void;
  /** Gọi khi backend gửi message "welcome" ở MyRoom.onJoin. */
  onWelcome?: (payload: WelcomePayload) => void;
  /** Gọi khi state.gamestate thay đổi. */
  onGameStateChange?: (gameState: number) => void;
  /** Gọi khi rời phòng hoặc server đóng kết nối. */
  onLeave?: (code: number, reason?: string) => void;
  /** Gọi khi nhận bất kỳ message nào được lắng nghe trong RoomMenu. */
  onMessage?: (type: string, payload: unknown) => void;
  /** Gọi khi xảy ra lỗi phòng. */
  onError?: (code: number, message?: string) => void;
}

export interface RoomMenuOptions {
  /** Room Colyseus đã join sẵn (hoặc null nếu đang ở màn Menu chính). */
  room?: Room<MyRoomState> | null;
  isHost?: boolean;
  maxPlayers?: number;
  defaultPlayerName?: string;
  /** Bật animation phóng to mượt màn hình Lobby từ tâm (khi bấm "Về sảnh" từ trận đấu). */
  animateEnter?: boolean;
  callbacks?: RoomMenuCallbacks;
}

interface LobbyPlayerView {
  id: string;
  name: string;
  isHost: boolean;
  isLocal: boolean;
  ready: boolean;
  colorIdx: number;
}

interface Flake {
  x: number;
  y: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swayPhase: number;
  swaySpeed: number;
  kind: 0 | 1 | 2;
}

interface MiniFighter {
  id: number;
  name: string;
  body: string;
  scarf: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  dir: number;
  cd: number;
  hurtTimer: number;
  step: number;
}

interface MiniParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const STYLE_ELEMENT_ID = "kma-noel-room-menu-styles";
const MAX_CLIENTS_DEFAULT = 4;

const GAME_STATE_TEXT: Record<number, string> = {
  [GameStateCode.MATCH_MAKING]: "Đang mở phòng chờ",
  [GameStateCode.WAITING_CLIENT]: "Chờ xác nhận vào trận",
  [GameStateCode.DATA_LOADING]: "Đang khởi tạo bản đồ...",
  [GameStateCode.COUNT_DOWN]: "Đang đếm ngược...",
  [GameStateCode.PLAYING]: "Đang trong trận",
  [GameStateCode.GAME_END]: "Trận đấu kết thúc",
};

const AVATAR_COLORS = [
  { body: "#9c3743", scarf: "#f0d284" },
  { body: "#35639c", scarf: "#cde4ff" },
  { body: "#2f6e4e", scarf: "#f5d78c" },
  { body: "#724b8f", scarf: "#e9d5ff" },
] as const;

const ARENA_FIGHTER_PALETTES = [
  { name: "CT09", body: "#9c3743", scarf: "#f0d284" },
  { name: "AT18", body: "#35639c", scarf: "#cde4ff" },
  { name: "DT07", body: "#2f6e4e", scarf: "#f5d78c" },
  { name: "KMA1", body: "#724b8f", scarf: "#e9d5ff" },
  { name: "KMA2", body: "#b55d34", scarf: "#fde2b8" },
  { name: "KMA3", body: "#2b7a85", scarf: "#ccf2f4" },
  { name: "KMA4", body: "#9c7c2c", scarf: "#fff2bd" },
  { name: "KMA5", body: "#9e476e", scarf: "#fbd5e5" },
] as const;

const LOBBY_STAGE_SPOTS = [
  { x: 42, y: 58, dir: 1 },
  { x: 118, y: 58, dir: -1 },
  { x: 58, y: 78, dir: 1 },
  { x: 102, y: 78, dir: -1 },
] as const;

interface TiledTileLayerJson {
  type?: string;
  visible?: boolean;
  opacity?: number;
  width?: number;
  height?: number;
  data?: number[];
}

interface TiledTilesetJson {
  firstgid?: number;
  columns?: number;
  tilewidth?: number;
  tileheight?: number;
  margin?: number;
  spacing?: number;
}

interface TiledMapAssetJson {
  width?: number;
  height?: number;
  tilewidth?: number;
  tileheight?: number;
  layers?: TiledTileLayerJson[];
  tilesets?: TiledTilesetJson[];
}

const CSS_TEXT = `
.kma-rm-overlay {
  position: fixed;
  inset: 0;
  z-index: 9990;
  width: 100vw;
  height: 100vh;
  display: flex;
  align-items: stretch;
  justify-content: stretch;
  padding: 0;
  background: #120b0e;
  overflow: hidden;
  font-family: "Courier New", Consolas, "Lucida Console", monospace;
  letter-spacing: 0.015em;
  color: #1c2430;
  box-sizing: border-box;
}
.kma-rm-overlay *, .kma-rm-overlay *::before, .kma-rm-overlay *::after {
  box-sizing: border-box;
}
.kma-rm-frame {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 100vh;
  max-width: none;
  display: flex;
  flex-direction: column;
  border: 3px solid #2b1419;
  box-shadow: inset 0 0 0 2px #d8be84;
  background: #e6eef6;
  overflow: hidden;
  transform-origin: center center;
}
.kma-rm-frame-enter {
  will-change: clip-path, transform;
  animation: kmaRmIrisOpen 420ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
/* Nắp hộp quà xanh lục bảo + đèn nổi + nơ lắc lư */
.kma-rm-lid {
  position: relative;
  z-index: 30;
  flex-shrink: 0;
  width: 100%;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 clamp(16px, 3vw, 48px);
  background-color: #1d633e;
  background-image: repeating-linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.045) 0px,
    rgba(255, 255, 255, 0.045) 4px,
    transparent 4px,
    transparent 12px
  );
  border-bottom: 3px solid #0f301e;
  box-shadow: inset 0 3px 0 #3fb573, inset 0 -3px 0 #13442a, 0 4px 0 rgba(20, 12, 16, 0.24);
  user-select: none;
  overflow: hidden;
}
.kma-rm-ribbon-h {
  pointer-events: none;
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  height: 6px;
  background: #b82e3e;
  border-top: 1px solid #ffd65c;
  border-bottom: 1px solid #ffd65c;
}
.kma-rm-ribbon-v {
  pointer-events: none;
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 32px;
  background: #b82e3e;
  border-left: 2px solid #ffd65c;
  border-right: 2px solid #ffd65c;
}
.kma-rm-bulbs {
  position: relative;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: clamp(20px, 4.5vw, 68px);
}
.kma-rm-bulb {
  position: relative;
  display: inline-block;
  width: 11px;
  height: 11px;
  border: 2px solid #0d2216;
}
.kma-rm-bulb::after {
  content: "";
  position: absolute;
  top: 1px;
  left: 1px;
  width: 2px;
  height: 2px;
  background: #ffffff;
}
.kma-rm-bulb-gold { background: #ffe135; box-shadow: 0 0 10px 3px rgba(255, 225, 53, 0.92); }
.kma-rm-bulb-ice { background: #38d6ff; box-shadow: 0 0 10px 3px rgba(56, 214, 255, 0.92); }
.kma-rm-bulb-red { background: #ff3b5c; box-shadow: 0 0 10px 3px rgba(255, 59, 92, 0.9); }
.kma-rm-bulb-amber { background: #ff9c2a; box-shadow: 0 0 10px 3px rgba(255, 156, 42, 0.9); }
.kma-rm-fairy-a { animation: kmaFairyA 1.4s steps(1) infinite; }
.kma-rm-fairy-b { animation: kmaFairyB 1.4s steps(1) infinite; }
.kma-rm-bow {
  position: relative;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  transform-origin: center center;
  animation: kmaBowSway 2.4s ease-in-out infinite;
}
.kma-rm-bow-loop-l { transform-origin: 31px 12px; animation: kmaBowLoopL 2.4s ease-in-out infinite; }
.kma-rm-bow-loop-r { transform-origin: 33px 12px; animation: kmaBowLoopR 2.4s ease-in-out infinite; }
.kma-rm-bow-tail-l { transform-origin: 29px 15px; animation: kmaBowTailL 2.4s ease-in-out infinite; }
.kma-rm-bow-tail-r { transform-origin: 35px 15px; animation: kmaBowTailR 2.4s ease-in-out infinite; }

/* Thân 2 cột */
.kma-rm-split {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.kma-rm-split.kma-rm-lobby-mode {
  grid-template-columns: 5fr 7fr;
}
@media (max-width: 820px), (max-height: 620px) {
  .kma-rm-overlay {
    overflow-y: auto;
  }
  .kma-rm-frame {
    height: auto;
    overflow: visible;
  }
}
@media (max-width: 820px) {
  .kma-rm-split, .kma-rm-split.kma-rm-lobby-mode {
    grid-template-columns: 1fr;
  }
  .kma-rm-bulbs { gap: 16px; }
  .kma-rm-bulb-hide-sm { display: none; }
}
.kma-rm-snow {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 20;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}

/* Cột trái: Đỏ trầm KMA */
.kma-rm-left {
  position: relative;
  padding: clamp(20px, 3vh, 40px) clamp(24px, 3.6vw, 52px);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: clamp(14px, 2vh, 24px);
  min-height: 0;
  color: #fcf6ee;
  background-color: #4c1f27;
  background-image:
    radial-gradient(circle at 50% 42%, rgba(110, 46, 56, 0.5) 0%, rgba(54, 21, 28, 0.95) 74%),
    repeating-linear-gradient(0deg, rgba(255, 244, 232, 0.025) 0px, rgba(255, 244, 232, 0.025) 2px, transparent 2px, transparent 8px),
    repeating-linear-gradient(90deg, rgba(255, 244, 232, 0.025) 0px, rgba(255, 244, 232, 0.025) 2px, transparent 2px, transparent 8px);
  border-right: 2px solid #2b1419;
}
@media (max-width: 820px) {
  .kma-rm-left { border-right: 0; border-bottom: 2px solid #2b1419; }
}
.kma-rm-layer { position: relative; z-index: 10; min-height: 0; }
.kma-rm-row-between {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.kma-rm-brand { display: flex; align-items: center; gap: 10px; }
.kma-rm-brand-title { font-size: clamp(15px, 1.3vw, 18px); font-weight: 700; color: #fffaf2; line-height: 1.2; }
.kma-rm-brand-sub { font-size: 11px; color: #d9bec2; margin-top: 2px; }
.kma-rm-dark-chip {
  background: rgba(42, 18, 24, 0.88);
  border: 2px solid #75424b;
  box-shadow: 2px 2px 0 #1e0c10;
  padding: 5px 11px;
  font-size: 11px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #fcf6ee;
}
.kma-rm-online-dot {
  width: 8px;
  height: 8px;
  background: #4ade80;
  display: inline-block;
  animation: kmaBlink 1.1s steps(1) infinite;
}
.kma-rm-arena-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.kma-rm-arena-meta {
  width: 100%;
  max-width: clamp(212px, min(28vh, 24vw), 260px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.kma-rm-arena-box {
  position: relative;
  padding: 6px;
  background: #251015;
  border: 2px solid #d6b877;
  box-shadow: 0 0 0 2px #3d1820, 0 4px 0 #1a0a0d;
}
.kma-rm-arena-canvas {
  display: block;
  width: clamp(192px, min(26vh, 22vw), 240px);
  height: clamp(192px, min(26vh, 22vw), 240px);
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}
.kma-rm-stage-canvas {
  display: block;
  width: clamp(200px, min(24vw, 28vh), 256px);
  height: auto;
  aspect-ratio: 160 / 112;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}
.kma-rm-tag-overlay {
  position: absolute;
  bottom: 10px;
  padding: 2px 5px;
  background: rgba(30, 13, 17, 0.9);
  border: 1px solid #7c464f;
  font-size: 10px;
  font-weight: 700;
}
.kma-rm-hero-kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #e9cb82;
}
.kma-rm-hero-title {
  margin: 4px 0 6px;
  font-size: clamp(20px, 2vw, 28px);
  font-weight: 700;
  line-height: 1.3;
  color: #fffaf2;
}
.kma-rm-hero-desc {
  margin: 0;
  font-size: clamp(12px, 1vw, 14px);
  line-height: 1.5;
  color: #dfd0d2;
}
.kma-rm-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.kma-rm-tag {
  padding: 3px 9px;
  font-size: 11px;
  background: #38161d;
  border: 1px solid #78434c;
  color: #edd8c0;
}
.kma-rm-tag-green {
  background: #244935;
  border-color: #54916f;
  color: #d5f4e1;
}
.kma-rm-summary-card {
  width: 100%;
  max-width: clamp(220px, min(26vw, 32vh), 280px);
  background: rgba(42, 18, 24, 0.88);
  border: 2px solid #75424b;
  box-shadow: 2px 2px 0 #1e0c10;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}
.kma-rm-progress-track {
  width: 100%;
  height: 8px;
  background: #1c0a0e;
  border: 1px solid #6e3a43;
}
.kma-rm-progress-fill {
  height: 100%;
  background: #4ade80;
  transition: width 150ms linear;
}

/* Cột phải: Trắng băng sạch (thấy rõ tuyết rơi) */
.kma-rm-right {
  position: relative;
  padding: clamp(20px, 3vh, 40px) clamp(26px, 4vw, 60px);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 20px;
  min-height: 0;
  background-color: #e6eef6;
  background-image: linear-gradient(180deg, #ebf2f8 0%, #e1eaf3 100%);
  color: #1c2430;
}
.kma-rm-body-center {
  width: 100%;
  max-width: 480px;
  margin: auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.kma-rm-lobby-inner {
  width: 100%;
  max-width: 680px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 20px;
  height: 100%;
}
.kma-rm-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 4px;
  background: #d8e3ee;
  border: 2px solid #c1d0df;
}
.kma-rm-tab {
  padding: 8px 10px;
  border: 0;
  background: transparent;
  color: #384a5e;
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.kma-rm-tab.active {
  background: #7d2d36;
  color: #ffffff;
}
.kma-rm-heading {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #1a222d;
}
.kma-rm-heading span { color: #7d2d36; }
.kma-rm-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: #516377;
}
.kma-rm-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.kma-rm-label {
  font-size: 12px;
  font-weight: 700;
  color: #2b3a4a;
}
.kma-rm-input {
  width: 100%;
  padding: 10px 12px;
  background: #ffffff;
  border: 2px solid #c3d2e0;
  color: #1c2430;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
}
.kma-rm-input:focus {
  outline: none;
  border-color: #7d2d36;
}
.kma-rm-input::placeholder { color: #8b9cb0; font-weight: 400; }

/* Nút pixel */
.kma-rm-btn {
  font-family: inherit;
  font-weight: 700;
  cursor: pointer;
  transition: transform 60ms steps(2), background-color 60ms steps(2);
}
.kma-rm-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.kma-rm-btn-primary {
  width: 100%;
  padding: 11px 16px;
  font-size: 14px;
  background: #7d2d36;
  color: #ffffff;
  border: 2px solid #47171d;
  box-shadow: inset 0 2px 0 #9d454f, 0 3px 0 #47171d;
}
.kma-rm-btn-primary:hover:not(:disabled) { background: #8e3640; }
.kma-rm-btn-primary:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 #47171d; }
.kma-rm-btn-pine {
  width: 100%;
  padding: 11px 16px;
  font-size: 14px;
  background: #2f6349;
  color: #ffffff;
  border: 2px solid #1b3d2c;
  box-shadow: inset 0 2px 0 #448263, 0 3px 0 #1b3d2c;
}
.kma-rm-btn-pine:hover:not(:disabled) { background: #387557; }
.kma-rm-btn-pine:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 #1b3d2c; }
.kma-rm-btn-white {
  padding: 6px 12px;
  font-size: 12px;
  background: #ffffff;
  color: #2c3a4b;
  border: 2px solid #c3d2e0;
  box-shadow: 0 2px 0 #b7c8d8;
}
.kma-rm-btn-white:hover:not(:disabled) { background: #f7fafd; border-color: #8fa6bc; }
.kma-rm-btn-danger {
  width: 100%;
  padding: 11px 14px;
  font-size: 14px;
  background: #ffffff;
  color: #8c2f39;
  border: 2px solid #c97c84;
  box-shadow: 0 3px 0 #dfb2b7;
}
.kma-rm-btn-danger:hover:not(:disabled) { background: #fdf4f5; border-color: #8c2f39; }
.kma-rm-link {
  border: 0;
  background: transparent;
  padding: 0;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  color: #7d2d36;
  text-decoration: underline;
  cursor: pointer;
}

/* Slot người chơi trong Lobby */
.kma-rm-slots { display: flex; flex-direction: column; gap: 12px; margin: auto 0; }
.kma-rm-slot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.92);
  border: 2px solid #c8d6e4;
  box-shadow: 0 2px 0 rgba(162, 181, 201, 0.45);
  font-size: 13px;
}
.kma-rm-slot.is-me { border-color: #7d2d36; background: #ffffff; }
.kma-rm-slot-empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: rgba(244, 248, 252, 0.72);
  border: 2px dashed #bfd0e0;
  color: #6d8196;
  font-size: 13px;
}
.kma-rm-badge {
  padding: 3px 8px;
  font-size: 11px;
  font-weight: 700;
  border: 1px solid;
  white-space: nowrap;
}
.kma-rm-badge-host { background: #fef7e6; color: #8a550c; border-color: #d9b252; }
.kma-rm-badge-ready { background: #edf7f1; color: #1f5739; border-color: #7fc19c; }
.kma-rm-badge-wait { background: #f1f5f9; color: #5c6f84; border-color: #cbd5e1; }
.kma-rm-actions-grid {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 10px;
}
.kma-rm-hint {
  min-height: 18px;
  margin: 0;
  font-size: 12px;
  text-align: center;
  color: #4a5d73;
}
.kma-rm-footer {
  padding-top: 12px;
  border-top: 1px solid #ccd8e5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: #60748a;
}
.kma-rm-hidden { display: none !important; }

@keyframes kmaBlink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0.4; } }
@keyframes kmaFairyA {
  0%, 49% { opacity: 1; filter: brightness(1.3) saturate(1.25); }
  50%, 100% { opacity: 0.62; filter: brightness(0.85) saturate(1); }
}
@keyframes kmaFairyB {
  0%, 49% { opacity: 0.62; filter: brightness(0.85) saturate(1); }
  50%, 100% { opacity: 1; filter: brightness(1.3) saturate(1.25); }
}
@keyframes kmaBowSway {
  0%, 100% { transform: rotate(-3.5deg); }
  25% { transform: rotate(0.5deg) translateY(-1px); }
  50% { transform: rotate(3.5deg); }
  75% { transform: rotate(-0.5deg) translateY(-1px); }
}
@keyframes kmaBowLoopL { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(4deg); } }
@keyframes kmaBowLoopR { 0%, 100% { transform: rotate(5deg); } 50% { transform: rotate(-4deg); } }
@keyframes kmaBowTailL { 0%, 100% { transform: rotate(4deg); } 50% { transform: rotate(-6deg); } }
@keyframes kmaBowTailR { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(6deg); } }
@keyframes kmaRmIrisOpen {
  0% {
    clip-path: circle(0% at 50% 50%);
    transform: scale(0.94);
  }
  100% {
    clip-path: circle(75% at 50% 50%);
    transform: scale(1);
  }
}
`;

/**
 * Giao diện Menu Phòng + Phòng Chờ (Lobby) KMA BattleRoyale (Noel Pixel Edition):
 * - Độc lập hoàn toàn trong 1 file (CSS scoped + Canvas pixel + toàn bộ listener Colyseus).
 * - Khớp trực tiếp với backend:
 *   + Client -> Server: `room.send("ready")`, `room.leave(true)` (và `onJoin` / `onCreate` từ Scene).
 *   + Server -> Client: `room.onMessage("welcome" | "matchmaking success" | "countdown" | "playing")`.
 *   + Schema Callbacks: `Callbacks.get(room)` nghe `playernumber`, `gamestate`, `players`.
 */
export class RoomMenu {
  private readonly scene: Scene;
  private readonly callbacks: RoomMenuCallbacks;
  private readonly maxPlayers: number;

  private room: Room<MyRoomState> | null = null;
  private isHost = false;
  private localPlayerName: string;
  private localReady = false;
  private hostRequestedStart = false;
  private hasEnteredBattle = false;
  private isBusy = false;
  private isDestroyed = false;

  private playerCount = 0;
  private gameState: number | undefined;
  private statusHint = "";
  private readonly syncedPlayers = new Map<string, { name: string }>();

  private readonly roomUnsubs: Array<() => void> = [];
  private readonly playerUnsubs = new Map<string, Array<() => void>>();

  // DOM elements
  private readonly overlayEl: HTMLDivElement;
  private readonly splitEl: HTMLDivElement;
  private readonly rightPanelEl: HTMLElement;
  private readonly snowCanvas: HTMLCanvasElement;
  private readonly arenaCanvas: HTMLCanvasElement;
  private readonly lobbyStageCanvas: HTMLCanvasElement;

  private readonly leftMenuViewEl: HTMLDivElement;
  private readonly leftLobbyViewEl: HTMLDivElement;
  private readonly rightMenuViewEl: HTMLDivElement;
  private readonly rightLobbyViewEl: HTMLDivElement;

  private readonly onlineBadgeEl: HTMLSpanElement;
  private readonly phaseChipEl: HTMLSpanElement;
  private readonly radiusChipEl: HTMLSpanElement;
  private readonly aliveChipEl: HTMLSpanElement;
  private readonly killFeedChipEl: HTMLDivElement;

  private readonly tabJoinBtn: HTMLButtonElement;
  private readonly tabCreateBtn: HTMLButtonElement;
  private readonly joinFormEl: HTMLDivElement;
  private readonly createFormEl: HTMLDivElement;
  private readonly joinNameInput: HTMLInputElement;
  private readonly joinCodeInput: HTMLInputElement;
  private readonly createNameInput: HTMLInputElement;
  private readonly actionJoinBtn: HTMLButtonElement;
  private readonly actionCreateBtn: HTMLButtonElement;
  private readonly backHomeBtn: HTMLButtonElement;
  private readonly menuHintEl: HTMLParagraphElement;

  private readonly copyRoomBtn: HTMLButtonElement;
  private readonly stageCountTagEl: HTMLDivElement;
  private readonly hostSummaryNameEl: HTMLSpanElement;
  private readonly readyProgressTextEl: HTMLSpanElement;
  private readonly readyProgressBarEl: HTMLDivElement;
  private readonly lobbyRoomTitleEl: HTMLSpanElement;
  private readonly lobbySubtitleEl: HTMLParagraphElement;
  private readonly viewerRoleBadgeEl: HTMLSpanElement;
  private readonly playerSlotsEl: HTMLDivElement;
  private readonly primaryActionBtn: HTMLButtonElement;
  private readonly leaveLobbyBtn: HTMLButtonElement;
  private readonly lobbyHintEl: HTMLParagraphElement;

  // Animation loop state
  private rafId: number | null = null;
  private resizeObserver?: ResizeObserver;
  private snowW = 480;
  private snowH = 300;
  private rightBox = { x: 240, y: 0, w: 240, h: 300 };
  private readonly flakes: Flake[] = [];

  private readonly mapCanvas: HTMLCanvasElement;
  private readonly lobbyMapCanvas: HTMLCanvasElement;
  private fighters: MiniFighter[] = [];
  private particles: MiniParticle[] = [];
  private slashes: Array<{ x: number; y: number; life: number }> = [];
  private skulls: Array<{ x: number; y: number; life: number }> = [];
  private zone = { x: 80, y: 80, r: 92, maxR: 92, targetX: 80, targetY: 80, targetR: 16, phase: 1 };
  private roundTimer = 0;
  private victoryTimer = 0;
  private totalElapsed = 0;
  private lastTs = 0;

  constructor(scene: Scene, options: RoomMenuOptions = {}) {
    this.scene = scene;
    this.callbacks = options.callbacks ?? {};
    this.maxPlayers = options.maxPlayers ?? MAX_CLIENTS_DEFAULT;
    this.localPlayerName = options.defaultPlayerName?.trim() || "CT09_Noel";
    this.isHost = Boolean(options.isHost);

    ensureStyleTag();

    this.overlayEl = document.createElement("div");
    this.overlayEl.className = "kma-rm-overlay";
    this.overlayEl.innerHTML = buildTemplateHtml(this.localPlayerName, this.maxPlayers);

    const mountTarget = scene.game.canvas?.parentElement ?? document.body;
    mountTarget.appendChild(this.overlayEl);

    if (options.animateEnter) {
      const frameEl = this.overlayEl.querySelector<HTMLDivElement>(".kma-rm-frame");
      if (frameEl) {
        frameEl.classList.add("kma-rm-frame-enter");
        frameEl.addEventListener(
          "animationend",
          () => {
            frameEl.classList.remove("kma-rm-frame-enter");
            this.resizeSnowCanvas();
          },
          { once: true }
        );
      }
    }

    this.splitEl = this.q<HTMLDivElement>("[data-el='split']");
    this.rightPanelEl = this.q<HTMLElement>("[data-el='rightPanel']");
    this.snowCanvas = this.q<HTMLCanvasElement>("[data-el='snowCanvas']");
    this.arenaCanvas = this.q<HTMLCanvasElement>("[data-el='arenaCanvas']");
    this.lobbyStageCanvas = this.q<HTMLCanvasElement>("[data-el='lobbyStageCanvas']");

    this.leftMenuViewEl = this.q<HTMLDivElement>("[data-el='leftMenu']");
    this.leftLobbyViewEl = this.q<HTMLDivElement>("[data-el='leftLobby']");
    this.rightMenuViewEl = this.q<HTMLDivElement>("[data-el='rightMenu']");
    this.rightLobbyViewEl = this.q<HTMLDivElement>("[data-el='rightLobby']");

    this.onlineBadgeEl = this.q<HTMLSpanElement>("[data-el='onlineBadge']");
    this.phaseChipEl = this.q<HTMLSpanElement>("[data-el='phaseChip']");
    this.radiusChipEl = this.q<HTMLSpanElement>("[data-el='radiusChip']");
    this.aliveChipEl = this.q<HTMLSpanElement>("[data-el='aliveChip']");
    this.killFeedChipEl = this.q<HTMLDivElement>("[data-el='killFeedChip']");

    this.tabJoinBtn = this.q<HTMLButtonElement>("[data-el='tabJoin']");
    this.tabCreateBtn = this.q<HTMLButtonElement>("[data-el='tabCreate']");
    this.joinFormEl = this.q<HTMLDivElement>("[data-el='joinForm']");
    this.createFormEl = this.q<HTMLDivElement>("[data-el='createForm']");
    this.joinNameInput = this.q<HTMLInputElement>("[data-el='joinName']");
    this.joinCodeInput = this.q<HTMLInputElement>("[data-el='joinCode']");
    this.createNameInput = this.q<HTMLInputElement>("[data-el='createName']");
    this.actionJoinBtn = this.q<HTMLButtonElement>("[data-el='actionJoin']");
    this.actionCreateBtn = this.q<HTMLButtonElement>("[data-el='actionCreate']");
    this.backHomeBtn = this.q<HTMLButtonElement>("[data-el='backHome']");
    this.menuHintEl = this.q<HTMLParagraphElement>("[data-el='menuHint']");

    this.copyRoomBtn = this.q<HTMLButtonElement>("[data-el='copyRoom']");
    this.stageCountTagEl = this.q<HTMLDivElement>("[data-el='stageCount']");
    this.hostSummaryNameEl = this.q<HTMLSpanElement>("[data-el='hostSummaryName']");
    this.readyProgressTextEl = this.q<HTMLSpanElement>("[data-el='readyProgressText']");
    this.readyProgressBarEl = this.q<HTMLDivElement>("[data-el='readyProgressBar']");
    this.lobbyRoomTitleEl = this.q<HTMLSpanElement>("[data-el='lobbyRoomTitle']");
    this.lobbySubtitleEl = this.q<HTMLParagraphElement>("[data-el='lobbySubtitle']");
    this.viewerRoleBadgeEl = this.q<HTMLSpanElement>("[data-el='viewerRoleBadge']");
    this.playerSlotsEl = this.q<HTMLDivElement>("[data-el='playerSlots']");
    this.primaryActionBtn = this.q<HTMLButtonElement>("[data-el='primaryAction']");
    this.leaveLobbyBtn = this.q<HTMLButtonElement>("[data-el='leaveLobby']");
    this.lobbyHintEl = this.q<HTMLParagraphElement>("[data-el='lobbyHint']");

    this.mapCanvas = document.createElement("canvas");
    this.mapCanvas.width = 160;
    this.mapCanvas.height = 160;
    this.lobbyMapCanvas = document.createElement("canvas");
    this.lobbyMapCanvas.width = 160;
    this.lobbyMapCanvas.height = 112;
    this.buildGameMiniMaps();
    this.initArenaRound();

    this.bindDomEvents();
    this.initSnowCanvas();
    this.startAnimationLoop();

    this.scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);

    if (options.room) {
      this.setRoom(options.room, { isHost: options.isHost });
    } else {
      this.renderUI();
    }
  }

  /**
   * Gắn room Colyseus vừa tạo/tham gia vào Lobby (hoặc truyền `null` để quay về Menu chính).
   * Toàn bộ `room.onMessage`, `Callbacks.get(room)`, `onStateChange`, `onLeave`, `onError`
   * đều đăng ký và tự dọn dẹp tại đây.
   */
  public setRoom(room: Room<MyRoomState> | null, meta?: { isHost?: boolean; playerName?: string }): void {
    if (this.isDestroyed) return;
    if (meta?.playerName && meta.playerName.trim()) {
      this.localPlayerName = meta.playerName.trim();
    }
    if (this.room === room) {
      if (room) {
        this.syncSnapshot(room.state);
        this.renderUI();
      }
      return;
    }

    this.unbindRoom();
    this.room = room;
    this.syncedPlayers.clear();
    this.playerCount = 0;
    this.gameState = undefined;
    this.localReady = false;
    this.hostRequestedStart = false;
    this.hasEnteredBattle = false;

    if (!room) {
      this.isHost = false;
      this.renderUI();
      this.resizeSnowCanvas();
      return;
    }

    const initialCount = room.state?.playernumber ?? 1;
    this.isHost = meta?.isHost ?? initialCount <= 1;
    this.statusHint = `Đã kết nối phòng #${shortId(room.roomId)}.`;

    this.bindRoomListeners(room);
    this.bindMessageListeners(room);
    this.bindStateCallbacks(room);
    this.syncSnapshot(room.state);
    this.renderUI();
    this.resizeSnowCanvas();
  }

  public getRoom(): Room<MyRoomState> | null {
    return this.room;
  }

  public setHint(text: string): void {
    this.statusHint = text;
    this.menuHintEl.textContent = text;
    this.lobbyHintEl.textContent = text;
  }

  /**
   * Thành viên bấm Sẵn sàng:
   * - Nếu phòng đang WAITING_CLIENT: chuyển vào BattleRoyale để scene bind đủ callback rồi tự gửi "ready".
   * - Nếu phòng vẫn đang MATCH_MAKING: đánh dấu localReady và chờ phòng sang WAITING_CLIENT sẽ vào trận.
   */
  public sendReady(): void {
    if (!this.room || this.isDestroyed) return;
    this.localReady = true;
    const gs = this.gameState ?? this.room.state?.gamestate;
    if (gs !== undefined && gs >= GameStateCode.WAITING_CLIENT) {
      this.statusHint = "Đang vào trận và đồng bộ dữ liệu...";
      this.renderUI();
      this.enterBattleScene(this.room);
      return;
    }
    this.statusHint = "Đã sẵn sàng — chờ phòng chốt để vào trận...";
    this.renderUI();
    this.checkAutoTransitionToBattle();
  }

  /**
   * Chủ phòng bấm Bắt đầu:
   * Không gửi "ready" sớm khi chưa tạo BattleRoyale để tránh server chạy DATA_LOADING
   * trước khi scene kịp bind PlayerCallBacks / ItemStateCallback / DragController.
   * Khi phòng sang WAITING_CLIENT -> chuyển ngay sang BattleRoyale để BattleRoyale gửi "ready".
   */
  public requestStartMatch(): void {
    if (!this.room || !this.isHost || this.isDestroyed) return;
    this.hostRequestedStart = true;
    this.localReady = true;
    this.statusHint = "Đã xác nhận bắt đầu — chờ server chốt phòng...";
    this.renderUI();
    this.checkAutoTransitionToBattle();
  }

  /** Rời phòng hiện tại và quay về màn Menu chính. */
  public async leaveRoom(): Promise<void> {
    if (!this.room || this.isBusy || this.isDestroyed) return;
    this.isBusy = true;
    this.setHint("Đang rời phòng...");
    this.renderUI();

    const target = this.room;
    try {
      await target.leave(true);
    } finally {
      this.isBusy = false;
      if (!this.isDestroyed && this.room === target) {
        this.handleRoomLeft(1000, "Bạn đã rời phòng.");
      }
    }
  }

  /** Gỡ toàn bộ listener, vòng lặp animation và phần tử DOM khỏi trang. */
  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    this.unbindRoom();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener("resize", this.handleWindowResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    this.scene.events.off(Scenes.Events.SHUTDOWN, this.destroy, this);
    this.overlayEl.remove();
  }

  // ---------------------------------------------------------------------------
  // Listeners cho Backend: room.onMessage & Callbacks.get(room) & Lifecycle
  // ---------------------------------------------------------------------------

  private bindMessageListeners(room: Room<MyRoomState>): void {
    // 1. MyRoom.ts -> onJoin: client.send("welcome", { message })
    this.roomUnsubs.push(
      room.onMessage<WelcomePayload>("welcome", (payload) => {
        if (this.isDestroyed || this.room !== room) return;
        this.statusHint = payload?.message?.trim() || "Chào mừng bạn vào phòng!";
        this.callbacks.onWelcome?.(payload);
        this.callbacks.onMessage?.("welcome", payload);
        this.renderUI();
      })
    );

    // 2. Loading.ts -> exit: broadcast("matchmaking success", {})
    this.roomUnsubs.push(
      room.onMessage("matchmaking success", (payload) => {
        if (this.isDestroyed || this.room !== room) return;
        this.statusHint = "Khởi tạo trận đấu thành công!";
        this.callbacks.onMessage?.("matchmaking success", payload);
        this.enterBattleScene(room);
      })
    );

    // 3. Countdown.ts -> broadcast("countdown", { timeleft })
    this.roomUnsubs.push(
      room.onMessage<{ timeleft?: number }>("countdown", (payload) => {
        if (this.isDestroyed || this.room !== room) return;
        this.callbacks.onMessage?.("countdown", payload);
        this.enterBattleScene(room);
      })
    );

    // 4. Playing.ts -> enter: broadcast("playing", {})
    this.roomUnsubs.push(
      room.onMessage("playing", (payload) => {
        if (this.isDestroyed || this.room !== room) return;
        this.callbacks.onMessage?.("playing", payload);
        this.enterBattleScene(room);
      })
    );
  }

  private bindStateCallbacks(room: Room<MyRoomState>): void {
    const cb = Callbacks.get(room);

    this.roomUnsubs.push(
      cb.listen("playernumber", (count) => {
        if (this.isDestroyed || this.room !== room) return;
        this.playerCount = count;
        // Nếu chỉ còn 1 người duy nhất trong phòng (VD chủ phòng cũ rời), nâng thành chủ phòng
        if (count === 1 && !this.isHost) {
          this.isHost = true;
        }
        this.renderUI();
      })
    );

    this.roomUnsubs.push(
      cb.listen("gamestate", (state) => {
        if (this.isDestroyed || this.room !== room) return;
        this.gameState = state;
        this.callbacks.onGameStateChange?.(state);
        this.renderUI();
        this.checkAutoTransitionToBattle();
      })
    );

    this.roomUnsubs.push(
      cb.onAdd(
        "players",
        (player) => {
          if (this.isDestroyed || this.room !== room || !player) return;
          this.trackPlayer(cb, room, player);
          this.renderUI();
        },
        false
      )
    );

    this.roomUnsubs.push(
      cb.onRemove("players", (player) => {
        if (this.isDestroyed || this.room !== room || !player) return;
        this.untrackPlayer(player.sessionId);
        this.renderUI();
      })
    );
  }

  private bindRoomListeners(room: Room<MyRoomState>): void {
    const onStateChange = (state: MyRoomState) => {
      if (this.isDestroyed || this.room !== room) return;
      this.syncSnapshot(state);
      this.renderUI();
      this.checkAutoTransitionToBattle();
    };
    room.onStateChange(onStateChange);
    this.roomUnsubs.push(() => room.onStateChange.remove(onStateChange));

    const onLeave = (code: number, reason?: string) => {
      if (this.isDestroyed || this.room !== room || this.hasEnteredBattle) return;
      this.handleRoomLeft(code, reason);
    };
    room.onLeave(onLeave);
    this.roomUnsubs.push(() => room.onLeave.remove(onLeave));

    const onError = (code: number, message?: string) => {
      if (this.isDestroyed || this.room !== room) return;
      this.statusHint = message ? `Lỗi phòng (${code}): ${message}` : `Lỗi phòng (${code}).`;
      this.callbacks.onError?.(code, message);
      this.renderUI();
    };
    room.onError(onError);
    this.roomUnsubs.push(() => room.onError.remove(onError));
  }

  private checkAutoTransitionToBattle(): void {
    if (!this.room || this.hasEnteredBattle || this.isDestroyed) return;
    const gs = this.gameState ?? this.room.state?.gamestate;
    if (gs === undefined) return;

    // Khi server đã bước sang DATA_LOADING / COUNT_DOWN / PLAYING -> vào BattleRoyale ngay
    if (gs >= GameStateCode.DATA_LOADING) {
      this.enterBattleScene(this.room);
      return;
    }

    // Khi server đang WAITING_CLIENT và người chơi đã bấm Bắt đầu (chủ phòng) hoặc Sẵn sàng (thành viên)
    // -> chuyển vào BattleRoyale ngay để BattleRoyale đăng ký đủ listener rồi mới gửi "ready" lên server
    if (gs === GameStateCode.WAITING_CLIENT && (this.hostRequestedStart || this.localReady)) {
      this.enterBattleScene(this.room);
    }
  }

  private enterBattleScene(room: Room<MyRoomState>): void {
    if (this.hasEnteredBattle || this.isDestroyed) return;
    this.hasEnteredBattle = true;
    this.unbindRoom();
    this.callbacks.onEnterBattle?.(room);
  }

  private trackPlayer(
    cb: ReturnType<typeof Callbacks.get<MyRoomState>>,
    room: Room<MyRoomState>,
    player: PlayerState
  ): void {
    const id = player.sessionId;
    if (!id) return;
    this.syncedPlayers.set(id, { name: player.name || shortId(id) });
    this.detachPlayerListeners(id);

    const unsubName = cb.listen(player, "name", (name) => {
      if (this.isDestroyed || this.room !== room) return;
      this.syncedPlayers.set(id, { name: name || shortId(id) });
      this.renderUI();
    });
    this.playerUnsubs.set(id, [unsubName]);
  }

  private untrackPlayer(sessionId: string): void {
    this.detachPlayerListeners(sessionId);
    this.syncedPlayers.delete(sessionId);
  }

  private detachPlayerListeners(sessionId: string): void {
    const fns = this.playerUnsubs.get(sessionId);
    if (!fns) return;
    for (const fn of fns) fn();
    this.playerUnsubs.delete(sessionId);
  }

  private syncSnapshot(state: MyRoomState | undefined): void {
    if (!state || !this.room) return;
    this.playerCount = state.playernumber ?? 0;
    this.gameState = state.gamestate;
    if (this.playerCount === 1 && !this.isHost) {
      this.isHost = true;
    }

    if (state.players) {
      const cb = Callbacks.get(this.room);
      const seen = new Set<string>();
      for (const player of state.players) {
        if (!player) continue;
        seen.add(player.sessionId);
        if (!this.syncedPlayers.has(player.sessionId)) {
          this.trackPlayer(cb, this.room, player);
        }
      }
      for (const id of Array.from(this.syncedPlayers.keys())) {
        if (!seen.has(id)) this.untrackPlayer(id);
      }
    }
  }

  private handleRoomLeft(code: number, reason?: string): void {
    this.unbindRoom();
    this.room = null;
    this.isHost = false;
    this.localReady = false;
    this.hostRequestedStart = false;
    this.playerCount = 0;
    this.gameState = undefined;
    this.syncedPlayers.clear();
    this.statusHint = reason || `Đã rời phòng (${code}).`;
    this.callbacks.onLeave?.(code, reason);
    this.renderUI();
    this.resizeSnowCanvas();
  }

  private unbindRoom(): void {
    for (const id of Array.from(this.playerUnsubs.keys())) {
      this.detachPlayerListeners(id);
    }
    while (this.roomUnsubs.length > 0) {
      this.roomUnsubs.pop()?.();
    }
  }

  // ---------------------------------------------------------------------------
  // Sự kiện DOM & Render UI (Menu Noel v10 ↔ Lobby Phòng Chờ)
  // ---------------------------------------------------------------------------

  private bindDomEvents(): void {
    const setTab = (tab: "join" | "create") => {
      const joinActive = tab === "join";
      this.tabJoinBtn.classList.toggle("active", joinActive);
      this.tabCreateBtn.classList.toggle("active", !joinActive);
      this.joinFormEl.classList.toggle("kma-rm-hidden", !joinActive);
      this.createFormEl.classList.toggle("kma-rm-hidden", joinActive);
      this.setHint("");
    };

    this.tabJoinBtn.addEventListener("click", () => setTab("join"));
    this.tabCreateBtn.addEventListener("click", () => setTab("create"));
    this.q<HTMLButtonElement>("[data-el='switchToCreate']").addEventListener("click", () => setTab("create"));
    this.q<HTMLButtonElement>("[data-el='switchToJoin']").addEventListener("click", () => setTab("join"));

    this.actionJoinBtn.addEventListener("click", () => {
      void this.handleJoinClick();
    });
    this.actionCreateBtn.addEventListener("click", () => {
      void this.handleCreateClick();
    });
    this.backHomeBtn.addEventListener("click", () => {
      this.callbacks.onBackHome?.();
    });

    this.copyRoomBtn.addEventListener("click", () => {
      void this.copyRoomId();
    });
    this.primaryActionBtn.addEventListener("click", () => {
      if (this.isHost) {
        this.requestStartMatch();
      } else {
        this.sendReady();
      }
    });
    this.leaveLobbyBtn.addEventListener("click", () => {
      void this.leaveRoom();
    });
  }

  private async handleJoinClick(): Promise<void> {
    if (this.isBusy || this.isDestroyed) return;
    const playerName = this.joinNameInput.value.trim() || this.localPlayerName;
    const roomId = this.joinCodeInput.value.trim();
    this.localPlayerName = playerName;

    if (!this.callbacks.onJoin) {
      this.setHint("Chưa kết nối hàm tham gia phòng.");
      return;
    }

    this.isBusy = true;
    this.setHint(roomId ? `Đang vào phòng #${shortId(roomId)}...` : "Đang ghép phòng...");
    this.renderUI();
    try {
      const joined = await this.callbacks.onJoin({
        playerName,
        roomId: roomId || undefined,
      });
      if (!this.isDestroyed && joined) {
        this.setRoom(joined, {
          isHost: !roomId && (joined.state?.playernumber ?? 1) <= 1,
          playerName,
        });
      }
    } catch (err) {
      if (!this.isDestroyed) {
        this.setHint(`Tham gia thất bại: ${formatErr(err)}`);
      }
    } finally {
      if (!this.isDestroyed) {
        this.isBusy = false;
        this.renderUI();
      }
    }
  }

  private async handleCreateClick(): Promise<void> {
    if (this.isBusy || this.isDestroyed) return;
    const playerName = this.createNameInput.value.trim() || this.localPlayerName;
    this.localPlayerName = playerName;

    if (!this.callbacks.onCreate) {
      this.setHint("Chưa kết nối hàm tạo phòng.");
      return;
    }

    this.isBusy = true;
    this.setHint("Đang tạo phòng mới...");
    this.renderUI();
    try {
      const created = await this.callbacks.onCreate({
        playerName,
        maxPlayers: this.maxPlayers,
      });
      if (!this.isDestroyed && created) {
        this.setRoom(created, { isHost: true, playerName });
      }
    } catch (err) {
      if (!this.isDestroyed) {
        this.setHint(`Tạo phòng thất bại: ${formatErr(err)}`);
      }
    } finally {
      if (!this.isDestroyed) {
        this.isBusy = false;
        this.renderUI();
      }
    }
  }

  private async copyRoomId(): Promise<void> {
    if (!this.room) return;
    const id = this.room.roomId;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(id);
        this.setHint(`Đã copy mã phòng: ${id}`);
      } else {
        this.setHint(`Mã phòng: ${id}`);
      }
    } catch {
      this.setHint(`Mã phòng: ${id}`);
    }
  }

  private buildLobbyPlayers(): LobbyPlayerView[] {
    if (!this.room) return [];

    // Nếu server đã khởi tạo state.players (giai đoạn DATA_LOADING trở đi), dùng danh sách thật
    if (this.syncedPlayers.size > 0) {
      const list: LobbyPlayerView[] = [];
      let index = 0;
      for (const [sessionId, info] of this.syncedPlayers.entries()) {
        const isLocal = sessionId === this.room.sessionId;
        const isHost = isLocal ? this.isHost : !this.isHost && index === 0;
        list.push({
          id: sessionId,
          name: isLocal ? this.localPlayerName : info.name,
          isHost,
          isLocal,
          ready: isLocal ? this.localReady : true,
          colorIdx: index % AVATAR_COLORS.length,
        });
        index++;
      }
      return list;
    }

    // Trong pha MATCH_MAKING / WAITING_CLIENT, backend đồng bộ số người qua state.playernumber
    const total = Math.max(1, Math.min(this.maxPlayers, this.playerCount || 1));
    const list: LobbyPlayerView[] = [];

    if (this.isHost) {
      list.push({
        id: this.room.sessionId,
        name: this.localPlayerName,
        isHost: true,
        isLocal: true,
        ready: this.localReady,
        colorIdx: 0,
      });
      for (let i = 1; i < total; i++) {
        list.push({
          id: `slot-${i}`,
          name: `Người chơi #${i + 1}`,
          isHost: false,
          isLocal: false,
          ready: false,
          colorIdx: i % AVATAR_COLORS.length,
        });
      }
    } else {
      list.push({
        id: "host-slot",
        name: "Chủ phòng",
        isHost: true,
        isLocal: false,
        ready: true,
        colorIdx: 0,
      });
      list.push({
        id: this.room.sessionId,
        name: this.localPlayerName,
        isHost: false,
        isLocal: true,
        ready: this.localReady,
        colorIdx: 1,
      });
      for (let i = 2; i < total; i++) {
        list.push({
          id: `slot-${i}`,
          name: `Người chơi #${i + 1}`,
          isHost: false,
          isLocal: false,
          ready: false,
          colorIdx: i % AVATAR_COLORS.length,
        });
      }
    }

    return list;
  }

  private renderUI(): void {
    if (this.isDestroyed) return;
    const inRoom = Boolean(this.room);

    this.splitEl.classList.toggle("kma-rm-lobby-mode", inRoom);
    this.leftMenuViewEl.classList.toggle("kma-rm-hidden", inRoom);
    this.rightMenuViewEl.classList.toggle("kma-rm-hidden", inRoom);
    this.leftLobbyViewEl.classList.toggle("kma-rm-hidden", !inRoom);
    this.rightLobbyViewEl.classList.toggle("kma-rm-hidden", !inRoom);

    this.actionJoinBtn.disabled = this.isBusy;
    this.actionCreateBtn.disabled = this.isBusy;
    this.leaveLobbyBtn.disabled = this.isBusy;

    this.menuHintEl.textContent = this.statusHint;
    this.lobbyHintEl.textContent = this.statusHint;

    if (!this.room) {
      this.onlineBadgeEl.textContent = "SERVER ONLINE";
      return;
    }

    const players = this.buildLobbyPlayers();
    const count = Math.max(players.length, this.playerCount);
    const gs = this.gameState ?? this.room.state?.gamestate;
    const gsLabel = gs !== undefined ? GAME_STATE_TEXT[gs] ?? `State ${gs}` : "Đang đồng bộ...";

    this.copyRoomBtn.textContent = `#${shortId(this.room.roomId)} · COPY`;
    this.lobbyRoomTitleEl.textContent = `#${shortId(this.room.roomId)}`;
    this.stageCountTagEl.textContent = `${count}/${this.maxPlayers} NGƯỜI`;

    const host = players.find((p) => p.isHost);
    this.hostSummaryNameEl.textContent = host ? host.name : "—";
    this.readyProgressTextEl.textContent = `${count}/${this.maxPlayers} · ${gsLabel}`;
    this.readyProgressBarEl.style.width = `${Math.min(100, Math.round((count / this.maxPlayers) * 100))}%`;

    if (this.isHost) {
      this.viewerRoleBadgeEl.textContent = "CHỦ PHÒNG";
      this.viewerRoleBadgeEl.className = "kma-rm-badge kma-rm-badge-host";
      this.lobbySubtitleEl.textContent = this.hostRequestedStart
        ? "Đã gửi lệnh bắt đầu — đang chờ server chốt phòng..."
        : `Trạng thái: ${gsLabel}. Bấm Bắt đầu khi sẵn sàng vào trận.`;
    } else {
      this.viewerRoleBadgeEl.textContent = "NGƯỜI CHƠI";
      this.viewerRoleBadgeEl.className = "kma-rm-badge kma-rm-badge-ready";
      this.lobbySubtitleEl.textContent = this.localReady
        ? "Bạn đã sẵn sàng! Đang chờ chủ phòng và các thành viên khác..."
        : `Trạng thái: ${gsLabel}. Hãy bấm Sẵn sàng khi chuẩn bị xong.`;
    }

    // Render 4 slot người chơi
    this.playerSlotsEl.innerHTML = "";
    for (let i = 0; i < this.maxPlayers; i++) {
      const p = players[i];
      const row = document.createElement("div");

      if (!p) {
        row.className = "kma-rm-slot-empty";
        row.innerHTML = `
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:32px;height:32px;border:2px dashed #c5d4e2;background:#e9f0f7;display:flex;align-items:center;justify-content:center;font-weight:700;color:#94a8bd;">+</div>
            <span>Ô trống #${i + 1} · Đang chờ người chơi tham gia...</span>
          </div>
          <span style="color:#94a8bd;font-weight:700;">TRỐNG</span>
        `;
        this.playerSlotsEl.appendChild(row);
        continue;
      }

      row.className = `kma-rm-slot${p.isLocal ? " is-me" : ""}`;
      const badgeClass = p.isHost
        ? "kma-rm-badge-host"
        : p.ready
          ? "kma-rm-badge-ready"
          : "kma-rm-badge-wait";
      const badgeLabel = p.isHost ? "CHỦ PHÒNG" : p.ready ? "SẴN SÀNG" : "ĐANG CHỜ";
      const roleDesc = p.isHost
        ? "Chủ phòng · Bấm Bắt đầu để vào trận"
        : p.ready
          ? "Đã gửi tín hiệu sẵn sàng"
          : "Đang chờ bấm Sẵn sàng...";

      row.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <div style="border:2px solid #b9cadb;overflow:hidden;flex-shrink:0;">${createAvatarSvg(p.colorIdx, p.isHost)}</div>
          <div style="min-width:0;">
            <div style="font-weight:700;color:#1a222d;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              ${escapeHtml(p.name)}${p.isLocal ? ' <span style="color:#7d2d36;">(Bạn)</span>' : ""}
            </div>
            <div style="color:#64788d;font-size:11px;">${roleDesc}</div>
          </div>
        </div>
        <span class="kma-rm-badge ${badgeClass}">${badgeLabel}</span>
      `;
      this.playerSlotsEl.appendChild(row);
    }

    // Cập nhật nút hành động chính: Bắt đầu (Chủ phòng) / Sẵn sàng (Người chơi)
    if (this.isHost) {
      this.primaryActionBtn.className = "kma-rm-btn kma-rm-btn-primary";
      this.primaryActionBtn.disabled = this.isBusy || this.hostRequestedStart;
      this.primaryActionBtn.textContent = this.hostRequestedStart
        ? "Đang chờ bắt đầu..."
        : "Bắt đầu trận đấu";
    } else {
      this.primaryActionBtn.className = this.localReady
        ? "kma-rm-btn kma-rm-btn-white"
        : "kma-rm-btn kma-rm-btn-pine";
      this.primaryActionBtn.disabled = this.isBusy || this.localReady;
      this.primaryActionBtn.textContent = this.localReady ? "Đã sẵn sàng ✔" : "Sẵn sàng";
    }
  }

  // ---------------------------------------------------------------------------
  // Animation Canvas: Tuyết rơi 2 bên + Bản đồ vòng bo 2D + Sảnh chờ Lobby 2D
  // ---------------------------------------------------------------------------

  private initSnowCanvas(): void {
    this.resizeSnowCanvas();
    this.flakes.length = 0;
    for (let i = 0; i < 76; i++) {
      this.flakes.push({
        x: Math.random() * this.snowW,
        y: Math.random() * this.snowH,
        vy: 10 + Math.random() * 14,
        vx: -3 + Math.random() * 6,
        swayAmp: 3 + Math.random() * 5,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.9 + Math.random() * 1.1,
        kind: i % 5 === 0 ? 2 : i % 2 === 0 ? 1 : 0,
      });
    }

    window.addEventListener("resize", this.handleWindowResize);
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.resizeSnowCanvas());
      this.resizeObserver.observe(this.splitEl);
    }
  }

  private readonly handleWindowResize = (): void => {
    this.resizeSnowCanvas();
  };

  private resizeSnowCanvas(): void {
    if (this.isDestroyed) return;
    const scale = 2;
    const splitW = this.splitEl.offsetWidth;
    const splitH = this.splitEl.offsetHeight;
    if (splitW <= 0 || splitH <= 0) return;

    this.snowW = Math.max(120, Math.round(splitW / scale));
    this.snowH = Math.max(120, Math.round(splitH / scale));
    if (this.snowCanvas.width !== this.snowW || this.snowCanvas.height !== this.snowH) {
      this.snowCanvas.width = this.snowW;
      this.snowCanvas.height = this.snowH;
    }
    this.rightBox = {
      x: this.rightPanelEl.offsetLeft / scale,
      y: this.rightPanelEl.offsetTop / scale,
      w: this.rightPanelEl.offsetWidth / scale,
      h: this.rightPanelEl.offsetHeight / scale,
    };
  }

  private startAnimationLoop(): void {
    this.lastTs = performance.now();
    const step = (ts: number) => {
      if (this.isDestroyed) return;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.totalElapsed += dt;

      this.updateAndDrawSnow(dt);
      if (this.room) {
        this.drawLobbyStage(this.totalElapsed);
      } else {
        this.updateArena(dt);
        this.drawArena();
      }
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  private updateAndDrawSnow(dt: number): void {
    const sctx = this.snowCanvas.getContext("2d");
    if (!sctx) return;
    sctx.clearRect(0, 0, this.snowW, this.snowH);

    for (const fl of this.flakes) {
      fl.swayPhase += fl.swaySpeed * dt;
      fl.y += fl.vy * dt;
      fl.x += (fl.vx + Math.sin(fl.swayPhase) * fl.swayAmp) * dt;
      if (fl.y > this.snowH + 4) {
        fl.y = -4;
        fl.x = Math.random() * this.snowW;
      }
      if (fl.x < -4) fl.x = this.snowW + 4;
      if (fl.x > this.snowW + 4) fl.x = -4;

      const onLightSide =
        fl.x >= this.rightBox.x &&
        fl.x <= this.rightBox.x + this.rightBox.w &&
        fl.y >= this.rightBox.y &&
        fl.y <= this.rightBox.y + this.rightBox.h;

      const px = Math.round(fl.x);
      const py = Math.round(fl.y);
      const shadowCol = onLightSide ? "rgba(125, 160, 194, 0.72)" : null;
      const coreCol = onLightSide ? "#ffffff" : "rgba(255, 251, 245, 0.88)";
      const accentCol = onLightSide ? "#cfe3f5" : "rgba(219, 238, 255, 0.65)";

      if (fl.kind === 0) {
        if (shadowCol) {
          sctx.fillStyle = shadowCol;
          sctx.fillRect(px + 1, py + 1, 1, 1);
        }
        sctx.fillStyle = coreCol;
        sctx.fillRect(px, py, 1, 1);
      } else if (fl.kind === 1) {
        if (shadowCol) {
          sctx.fillStyle = shadowCol;
          sctx.fillRect(px, py + 1, 1, 1);
          sctx.fillRect(px + 1, py, 1, 1);
          sctx.fillRect(px + 1, py + 2, 1, 1);
          sctx.fillRect(px + 2, py + 1, 1, 1);
        }
        sctx.fillStyle = coreCol;
        sctx.fillRect(px, py - 1, 1, 3);
        sctx.fillRect(px - 1, py, 3, 1);
      } else {
        if (shadowCol) {
          sctx.fillStyle = shadowCol;
          sctx.fillRect(px + 1, py - 1, 1, 5);
          sctx.fillRect(px - 1, py + 1, 5, 1);
        }
        sctx.fillStyle = accentCol;
        sctx.fillRect(px - 1, py - 1, 1, 1);
        sctx.fillRect(px + 1, py - 1, 1, 1);
        sctx.fillRect(px - 1, py + 1, 1, 1);
        sctx.fillRect(px + 1, py + 1, 1, 1);
        sctx.fillStyle = coreCol;
        sctx.fillRect(px, py - 2, 1, 5);
        sctx.fillRect(px - 2, py, 5, 1);
      }
    }
  }

  /**
   * Render trực tiếp bản đồ thật của game (`map` = BYmap50x50x16.json + `terrain-img`)
   * thu nhỏ vào `mapCanvas` (160×160 cho Live Arena) và `lobbyMapCanvas` (160×112 cho Lobby Stage).
   */
  private buildGameMiniMaps(): void {
    const rendered = this.renderTilemapSourceCanvas();
    if (!rendered) {
      this.buildFallbackGrassMap(this.mapCanvas);
      this.buildFallbackGrassMap(this.lobbyMapCanvas);
      return;
    }

    const mctx = this.mapCanvas.getContext("2d");
    if (mctx) {
      mctx.clearRect(0, 0, this.mapCanvas.width, this.mapCanvas.height);
      mctx.imageSmoothingEnabled = true;
      mctx.imageSmoothingQuality = "high";
      mctx.drawImage(rendered, 0, 0, rendered.width, rendered.height, 0, 0, 160, 160);
    }

    const lctx = this.lobbyMapCanvas.getContext("2d");
    if (lctx) {
      // Cắt khung giữa đúng tỉ lệ 160:112 để không bị kéo méo map 50×50
      const targetAspect = this.lobbyMapCanvas.width / this.lobbyMapCanvas.height;
      const cropW = rendered.width;
      const cropH = Math.min(rendered.height, Math.round(cropW / targetAspect));
      const cropY = Math.max(0, Math.floor((rendered.height - cropH) / 2));

      lctx.clearRect(0, 0, this.lobbyMapCanvas.width, this.lobbyMapCanvas.height);
      lctx.imageSmoothingEnabled = true;
      lctx.imageSmoothingQuality = "high";
      lctx.drawImage(
        rendered,
        0,
        cropY,
        cropW,
        cropH,
        0,
        0,
        this.lobbyMapCanvas.width,
        this.lobbyMapCanvas.height
      );
    }
  }

  private renderTilemapSourceCanvas(): HTMLCanvasElement | null {
    const cacheEntry = this.scene.cache.tilemap.get("map") as { data?: TiledMapAssetJson } | undefined;
    const mapJson = cacheEntry?.data;
    if (!mapJson?.width || !mapJson?.height || !mapJson.layers?.length || !mapJson.tilesets?.length) {
      return null;
    }
    if (!this.scene.textures.exists("terrain-img")) {
      return null;
    }
    const sourceImg = this.scene.textures.get("terrain-img").getSourceImage() as
      | HTMLImageElement
      | HTMLCanvasElement
      | null;
    if (!sourceImg || !sourceImg.width || !sourceImg.height) {
      return null;
    }

    const mapW = mapJson.width;
    const mapH = mapJson.height;
    const mapTw = mapJson.tilewidth ?? 16;
    const mapTh = mapJson.tileheight ?? 16;

    const fullCanvas = document.createElement("canvas");
    fullCanvas.width = mapW * mapTw;
    fullCanvas.height = mapH * mapTh;
    const ctx = fullCanvas.getContext("2d");
    if (!ctx) return null;

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#5c8c58";
    ctx.fillRect(0, 0, fullCanvas.width, fullCanvas.height);

    const tileset = mapJson.tilesets[0];
    const firstGid = tileset.firstgid ?? 1;
    const tw = tileset.tilewidth ?? mapTw;
    const th = tileset.tileheight ?? mapTh;
    const margin = tileset.margin ?? 0;
    const spacing = tileset.spacing ?? 0;
    const columns =
      tileset.columns ?? Math.max(1, Math.floor((sourceImg.width - margin * 2 + spacing) / (tw + spacing)));

    const FLIP_MASK = 0x1fffffff;
    for (const layer of mapJson.layers) {
      if (layer.type !== "tilelayer" || layer.visible === false || !layer.data) continue;
      const lw = layer.width ?? mapW;
      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = layer.opacity ?? 1;

      for (let i = 0; i < layer.data.length; i++) {
        const rawGid = layer.data[i];
        if (!rawGid) continue;
        const gid = rawGid & FLIP_MASK;
        const localId = gid - firstGid;
        if (localId < 0) continue;

        const sx = margin + (localId % columns) * (tw + spacing);
        const sy = margin + Math.floor(localId / columns) * (th + spacing);
        const dx = (i % lw) * mapTw;
        const dy = Math.floor(i / lw) * mapTh;

        ctx.drawImage(sourceImg, sx, sy, tw, th, dx, dy, mapTw, mapTh);
      }

      ctx.globalAlpha = prevAlpha;
    }

    return fullCanvas;
  }

  private buildFallbackGrassMap(target: HTMLCanvasElement): void {
    const ctx = target.getContext("2d");
    if (!ctx) return;
    const grass = ["#639b57", "#6da660", "#5b914f", "#73ad66"];
    for (let y = 0; y < target.height; y += 8) {
      for (let x = 0; x < target.width; x += 8) {
        const hash = ((x * 17 + y * 31) ^ (x * y)) & 3;
        ctx.fillStyle = grass[hash];
        ctx.fillRect(x, y, 8, 8);
      }
    }
  }

  private initArenaRound(): void {
    this.particles = [];
    this.slashes = [];
    this.skulls = [];
    this.roundTimer = 0;
    this.victoryTimer = 0;
    this.zone = {
      x: 80,
      y: 80,
      r: 92,
      maxR: 92,
      targetX: 64 + Math.floor(Math.random() * 32),
      targetY: 64 + Math.floor(Math.random() * 32),
      targetR: 16,
      phase: 1,
    };
    this.fighters = ARENA_FIGHTER_PALETTES.map((pal, i) => {
      const ang = (i / ARENA_FIGHTER_PALETTES.length) * Math.PI * 2 + 0.35;
      const dist = 46 + (i % 2) * 14;
      return {
        id: i,
        name: pal.name,
        body: pal.body,
        scarf: pal.scarf,
        x: 80 + Math.cos(ang) * dist,
        y: 80 + Math.sin(ang) * dist,
        vx: 0,
        vy: 0,
        hp: 100,
        maxHp: 100,
        alive: true,
        dir: Math.cos(ang) > 0 ? -1 : 1,
        cd: 0.4 + Math.random() * 0.8,
        hurtTimer: 0,
        step: Math.random() * 10,
      };
    });
    if (this.killFeedChipEl) this.killFeedChipEl.textContent = "8 chiến binh đổ bộ!";
  }

  private spawnArenaParticles(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 12 + Math.random() * 30;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.28 + Math.random() * 0.24,
        color,
      });
    }
  }

  private updateArena(dt: number): void {
    this.roundTimer += dt;

    if (this.zone.r > this.zone.targetR) {
      this.zone.r = Math.max(this.zone.targetR, this.zone.r - 4.6 * dt);
      this.zone.x += (this.zone.targetX - this.zone.x) * Math.min(1, dt * 0.45);
      this.zone.y += (this.zone.targetY - this.zone.y) * Math.min(1, dt * 0.45);
    }

    const ratio = this.zone.r / this.zone.maxR;
    this.zone.phase = ratio > 0.7 ? 1 : ratio > 0.45 ? 2 : ratio > 0.25 ? 3 : 4;

    const alive = this.fighters.filter((f) => f.alive);
    if (alive.length <= 1) {
      if (this.victoryTimer === 0) {
        const w = alive[0];
        this.killFeedChipEl.textContent = `${w ? w.name : "BO"} CHIẾN THẮNG!`;
        if (w) this.spawnArenaParticles(w.x, w.y, "#f3d078", 14);
      }
      this.victoryTimer += dt;
      if (this.victoryTimer >= 2.6) {
        this.initArenaRound();
        return;
      }
    }

    for (const f of alive) {
      f.cd = Math.max(0, f.cd - dt);
      f.hurtTimer = Math.max(0, f.hurtTimer - dt);
      f.step += dt * 10;

      const dxZ = this.zone.x - f.x;
      const dyZ = this.zone.y - f.y;
      const distZ = Math.hypot(dxZ, dyZ);
      if (distZ > this.zone.r - 1) f.hp -= 16 * dt;

      let nearest: MiniFighter | null = null;
      let nearestDist = Infinity;
      for (const o of alive) {
        if (o.id === f.id) continue;
        const d = Math.hypot(o.x - f.x, o.y - f.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = o;
        }
      }

      let mx = 0;
      let my = 0;
      if (distZ > Math.max(6, this.zone.r - 8)) {
        mx = dxZ / (distZ || 1);
        my = dyZ / (distZ || 1);
      } else if (nearest) {
        const tx = nearest.x - f.x;
        const ty = nearest.y - f.y;
        const len = nearestDist || 1;
        if (nearestDist > 11) {
          mx = tx / len;
          my = ty / len;
        } else {
          mx = (-ty / len) * 0.65;
          my = (tx / len) * 0.65;
        }
        if (nearestDist <= 14 && f.cd <= 0) {
          f.cd = 0.55 + Math.random() * 0.4;
          nearest.hp -= 18 + Math.floor(Math.random() * 14);
          nearest.hurtTimer = 0.16;
          nearest.vx += (tx / len) * 26;
          nearest.vy += (ty / len) * 26;
          this.slashes.push({ x: (f.x + nearest.x) / 2, y: (f.y + nearest.y) / 2, life: 0.16 });
          this.spawnArenaParticles(nearest.x, nearest.y, "#f7e08a", 5);
          if (nearest.hp <= 0 && nearest.alive) {
            nearest.alive = false;
            this.skulls.push({ x: nearest.x, y: nearest.y, life: 5 });
            this.spawnArenaParticles(nearest.x, nearest.y, "#e58972", 9);
            this.killFeedChipEl.textContent = `${f.name} hạ ${nearest.name}`;
          }
        }
      }

      if (f.hp <= 0 && f.alive) {
        f.alive = false;
        this.skulls.push({ x: f.x, y: f.y, life: 5 });
        this.killFeedChipEl.textContent = `${f.name} dính bo!`;
        continue;
      }

      f.vx *= Math.pow(0.05, dt);
      f.vy *= Math.pow(0.05, dt);
      f.x = Math.max(8, Math.min(152, f.x + (mx * 18 + f.vx) * dt));
      f.y = Math.max(8, Math.min(152, f.y + (my * 18 + f.vy) * dt));
      if (Math.abs(mx) > 0.1) f.dir = mx >= 0 ? 1 : -1;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.skulls.length - 1; i >= 0; i--) {
      this.skulls[i].life -= dt;
      if (this.skulls[i].life <= 0) this.skulls.splice(i, 1);
    }

    this.phaseChipEl.textContent = `BO #${this.zone.phase}`;
    this.radiusChipEl.textContent = `Bán kính ${Math.round((this.zone.r / this.zone.maxR) * 100)}%`;
    this.aliveChipEl.textContent = `${this.fighters.filter((f) => f.alive).length}/8`;
  }

  private drawArena(): void {
    const ctx = this.arenaCanvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 160, 160);
    ctx.drawImage(this.mapCanvas, 0, 0);

    for (const s of this.skulls) {
      const sx = Math.round(s.x);
      const sy = Math.round(s.y);
      ctx.fillStyle = "#9c3440";
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
      ctx.fillStyle = "#f0d284";
      ctx.fillRect(sx, sy - 2, 1, 4);
      ctx.fillRect(sx - 2, sy, 4, 1);
    }

    drawPixelCircle(ctx, this.zone.targetX, this.zone.targetY, this.zone.targetR, "rgba(60, 32, 40, 0.55)", true);

    const sorted = this.fighters.filter((f) => f.alive).sort((a, b) => a.y - b.y);
    for (const f of sorted) {
      const x = Math.round(f.x);
      const y = Math.round(f.y);
      const bob = Math.floor(f.step) % 2 === 0 ? 0 : -1;
      ctx.fillStyle = "rgba(30, 41, 59, 0.35)";
      ctx.fillRect(x - 3, y + 3, 6, 2);
      ctx.fillStyle = "#1f1215";
      ctx.fillRect(x - 3, y - 4 + bob, 6, 7);
      ctx.fillStyle = f.hurtTimer > 0 ? "#ffffff" : f.body;
      ctx.fillRect(x - 2, y - 1 + bob, 4, 3);
      ctx.fillStyle = f.hurtTimer > 0 ? "#ffffff" : f.scarf;
      ctx.fillRect(x - 2, y - 2 + bob, 4, 1);
      ctx.fillStyle = f.hurtTimer > 0 ? "#ffffff" : "#f5d7b8";
      ctx.fillRect(x - 2, y - 4 + bob, 4, 2);
      ctx.fillStyle = "#a63640";
      ctx.fillRect(x - 2, y - 6 + bob, 4, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x - 3, y - 5 + bob, 6, 1);
      const hpW = Math.max(1, Math.round((f.hp / f.maxHp) * 8));
      ctx.fillStyle = "#241115";
      ctx.fillRect(x - 4, y - 9 + bob, 8, 2);
      ctx.fillStyle = f.hp > 50 ? "#4ade80" : f.hp > 25 ? "#facc15" : "#e06c75";
      ctx.fillRect(x - 4, y - 9 + bob, hpW, 2);
    }

    for (const sl of this.slashes) {
      ctx.fillStyle = "#f3d078";
      ctx.fillRect(Math.round(sl.x) - 2, Math.round(sl.y) - 1, 4, 2);
    }
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 160, 160);
    ctx.arc(this.zone.x, this.zone.y, this.zone.r, 0, Math.PI * 2, true);
    ctx.fillStyle = "rgba(42, 24, 52, 0.5)";
    ctx.fill("evenodd");
    ctx.restore();

    drawPixelCircle(
      ctx,
      this.zone.x,
      this.zone.y,
      this.zone.r,
      Math.floor(this.roundTimer * 3) % 2 === 0 ? "#f0d284" : "#93c5fd",
      false
    );
  }

  private drawLobbyStage(t: number): void {
    const lctx = this.lobbyStageCanvas.getContext("2d");
    if (!lctx) return;
    lctx.clearRect(0, 0, 160, 112);
    lctx.drawImage(this.lobbyMapCanvas, 0, 0);

    const lobbyPlayers = this.buildLobbyPlayers();
    lobbyPlayers.forEach((p, i) => {
      const spot = LOBBY_STAGE_SPOTS[i];
      if (!spot) return;
      const pal = AVATAR_COLORS[p.colorIdx % AVATAR_COLORS.length];
      const bob = Math.floor(t * 4 + i) % 2 === 0 ? 0 : -1;
      const x = spot.x;
      const y = spot.y;

      lctx.fillStyle = p.isLocal ? "rgba(125, 45, 54, 0.65)" : "rgba(15, 23, 42, 0.45)";
      lctx.fillRect(x - 6, y + 3, 12, 4);
      lctx.fillStyle = "#211014";
      lctx.fillRect(x - 4, y - 8 + bob, 8, 12);
      lctx.fillStyle = pal.body;
      lctx.fillRect(x - 3, y - 3 + bob, 6, 6);
      lctx.fillStyle = pal.scarf;
      lctx.fillRect(x - 3, y - 4 + bob, 6, 1);
      lctx.fillStyle = "#f5d7b8";
      lctx.fillRect(x - 3, y - 7 + bob, 6, 3);

      if (p.isHost) {
        lctx.fillStyle = "#ffd65c";
        lctx.fillRect(x - 3, y - 11 + bob, 6, 2);
        lctx.fillRect(x, y - 13 + bob, 1, 2);
      } else {
        lctx.fillStyle = "#a83642";
        lctx.fillRect(x - 3, y - 10 + bob, 6, 2);
        lctx.fillStyle = "#ffffff";
        lctx.fillRect(x - 4, y - 9 + bob, 8, 1);
        if (p.ready) {
          lctx.fillStyle = "#166534";
          lctx.fillRect(x - 3, y - 16 + bob, 6, 4);
          lctx.fillStyle = "#4ade80";
          lctx.fillRect(x - 2, y - 15 + bob, 4, 2);
        }
      }
    });
  }

  private q<T extends Element>(selector: string): T {
    const el = this.overlayEl.querySelector<T>(selector);
    if (!el) {
      throw new Error(`[RoomMenu] Missing DOM element: ${selector}`);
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

function drawPixelCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  dashed: boolean
): void {
  const steps = Math.max(24, Math.floor(radius * 5));
  ctx.fillStyle = color;
  for (let i = 0; i < steps; i++) {
    if (dashed && Math.floor(i / 3) % 2 === 0) continue;
    const a = (i / steps) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * radius);
    const py = Math.round(cy + Math.sin(a) * radius);
    if (px >= 0 && px < 160 && py >= 0 && py < 160) {
      ctx.fillRect(px, py, 2, 2);
    }
  }
}

function createAvatarSvg(colorIdx: number, isHost: boolean): string {
  const pal = AVATAR_COLORS[colorIdx % AVATAR_COLORS.length];
  const crown = isHost
    ? `<rect x="4" y="0" width="2" height="2" fill="#f3c948"/><rect x="7" y="0" width="2" height="2" fill="#f3c948"/><rect x="10" y="0" width="2" height="2" fill="#f3c948"/><rect x="4" y="2" width="8" height="2" fill="#d9a528"/>`
    : `<rect x="5" y="1" width="6" height="2" fill="#a83642"/><rect x="4" y="3" width="8" height="1" fill="#ffffff"/>`;
  return `<svg width="32" height="32" viewBox="0 0 16 16" style="display:block;image-rendering:pixelated;"><rect x="0" y="0" width="16" height="16" fill="#eef4f9"/>${crown}<rect x="4" y="4" width="8" height="9" fill="#231215"/><rect x="5" y="5" width="6" height="3" fill="#f5d7b8"/><rect x="6" y="6" width="1" height="1" fill="#1e1214"/><rect x="9" y="6" width="1" height="1" fill="#1e1214"/><rect x="5" y="8" width="6" height="1" fill="${pal.scarf}"/><rect x="5" y="9" width="6" height="4" fill="${pal.body}"/></svg>`;
}

function shieldSvg(): string {
  return `<svg width="36" height="36" viewBox="0 0 20 20" style="display:block;flex-shrink:0;image-rendering:pixelated;"><rect x="3" y="4" width="14" height="2" fill="#dfc07b"/><rect x="2" y="6" width="16" height="6" fill="#dfc07b"/><rect x="3" y="12" width="14" height="3" fill="#dfc07b"/><rect x="5" y="15" width="10" height="2" fill="#dfc07b"/><rect x="7" y="17" width="6" height="2" fill="#dfc07b"/><rect x="9" y="19" width="2" height="1" fill="#dfc07b"/><rect x="4" y="5" width="12" height="7" fill="#6b252f"/><rect x="5" y="12" width="10" height="3" fill="#6b252f"/><rect x="7" y="15" width="6" height="2" fill="#6b252f"/><rect x="9" y="6" width="2" height="2" fill="#f3d892"/><rect x="6" y="9" width="2" height="2" fill="#f7f1e6"/><rect x="8" y="11" width="4" height="2" fill="#f7f1e6"/><rect x="12" y="9" width="2" height="2" fill="#f7f1e6"/><rect x="4" y="1" width="6" height="2" fill="#b53d47"/><rect x="2" y="3" width="9" height="2" fill="#9c2f39"/><rect x="10" y="1" width="2" height="2" fill="#9c2f39"/><rect x="11" y="2" width="2" height="2" fill="#ffffff"/><rect x="1" y="4" width="10" height="2" fill="#ffffff"/></svg>`;
}

function bowSvg(): string {
  return `<svg width="64" height="26" viewBox="0 0 64 26" style="display:block;image-rendering:pixelated;"><g class="kma-rm-bow-tail-l"><rect x="20" y="15" width="7" height="3" fill="#471119"/><rect x="17" y="18" width="8" height="4" fill="#471119"/><rect x="15" y="22" width="4" height="2" fill="#471119"/><rect x="21" y="22" width="4" height="2" fill="#471119"/><rect x="21" y="16" width="5" height="2" fill="#c23344"/><rect x="18" y="18" width="6" height="4" fill="#a82636"/><rect x="16" y="22" width="2" height="1" fill="#c23344"/><rect x="22" y="22" width="2" height="1" fill="#c23344"/><rect x="20" y="18" width="2" height="4" fill="#ffd65c"/></g><g class="kma-rm-bow-tail-r"><rect x="37" y="15" width="7" height="3" fill="#471119"/><rect x="39" y="18" width="8" height="4" fill="#471119"/><rect x="39" y="22" width="4" height="2" fill="#471119"/><rect x="45" y="22" width="4" height="2" fill="#471119"/><rect x="38" y="16" width="5" height="2" fill="#c23344"/><rect x="40" y="18" width="6" height="4" fill="#a82636"/><rect x="40" y="22" width="2" height="1" fill="#c23344"/><rect x="46" y="22" width="2" height="1" fill="#c23344"/><rect x="42" y="18" width="2" height="4" fill="#ffd65c"/></g><g class="kma-rm-bow-loop-l"><rect x="11" y="3" width="13" height="2" fill="#471119"/><rect x="7" y="5" width="20" height="9" fill="#471119"/><rect x="11" y="14" width="15" height="2" fill="#471119"/><rect x="11" y="5" width="13" height="2" fill="#e05263"/><rect x="9" y="7" width="17" height="6" fill="#c23344"/><rect x="11" y="13" width="14" height="2" fill="#911e2d"/><rect x="10" y="7" width="9" height="2" fill="#f06e7d"/><rect x="12" y="9" width="8" height="2" fill="#ffd65c"/></g><g class="kma-rm-bow-loop-r"><rect x="40" y="3" width="13" height="2" fill="#471119"/><rect x="37" y="5" width="20" height="9" fill="#471119"/><rect x="38" y="14" width="15" height="2" fill="#471119"/><rect x="40" y="5" width="13" height="2" fill="#e05263"/><rect x="38" y="7" width="17" height="6" fill="#c23344"/><rect x="39" y="13" width="14" height="2" fill="#911e2d"/><rect x="45" y="7" width="9" height="2" fill="#f06e7d"/><rect x="44" y="9" width="8" height="2" fill="#ffd65c"/></g><rect x="26" y="7" width="12" height="10" fill="#471119"/><rect x="28" y="9" width="8" height="6" fill="#d13c4e"/><rect x="28" y="9" width="8" height="2" fill="#f06e7d"/><rect x="30" y="11" width="4" height="2" fill="#ffd65c"/><rect x="28" y="13" width="8" height="2" fill="#911e2d"/></svg>`;
}

function buildTemplateHtml(defaultName: string, maxPlayers: number): string {
  const safeName = escapeHtml(defaultName);
  return `
  <div class="kma-rm-frame">
    <div class="kma-rm-lid" aria-hidden="true">
      <div class="kma-rm-ribbon-h"></div>
      <div class="kma-rm-ribbon-v"></div>
      <div class="kma-rm-bulbs">
        <span class="kma-rm-bulb kma-rm-bulb-gold kma-rm-fairy-a"></span>
        <span class="kma-rm-bulb kma-rm-bulb-ice kma-rm-fairy-b"></span>
        <span class="kma-rm-bulb kma-rm-bulb-red kma-rm-fairy-a kma-rm-bulb-hide-sm"></span>
        <span class="kma-rm-bulb kma-rm-bulb-amber kma-rm-fairy-b kma-rm-bulb-hide-sm"></span>
      </div>
      <div class="kma-rm-bow">${bowSvg()}</div>
      <div class="kma-rm-bulbs">
        <span class="kma-rm-bulb kma-rm-bulb-amber kma-rm-fairy-a kma-rm-bulb-hide-sm"></span>
        <span class="kma-rm-bulb kma-rm-bulb-red kma-rm-fairy-b kma-rm-bulb-hide-sm"></span>
        <span class="kma-rm-bulb kma-rm-bulb-ice kma-rm-fairy-a"></span>
        <span class="kma-rm-bulb kma-rm-bulb-gold kma-rm-fairy-b"></span>
      </div>
    </div>

    <div class="kma-rm-split" data-el="split">
      <canvas class="kma-rm-snow" data-el="snowCanvas"></canvas>

      <section class="kma-rm-left">
        <!-- Cột trái: Chế độ MENU CHÍNH -->
        <div class="kma-rm-layer" data-el="leftMenu" style="display:flex;flex-direction:column;justify-content:space-between;gap:16px;height:100%;">
          <div class="kma-rm-row-between">
            <div class="kma-rm-brand">
              ${shieldSvg()}
              <div>
                <div class="kma-rm-brand-title">KMA BattleRoyale</div>
                <div class="kma-rm-brand-sub">Đấu trường sinh tồn · Mùa Đông KMA</div>
              </div>
            </div>
            <div class="kma-rm-dark-chip">
              <span class="kma-rm-online-dot"></span>
              <span style="font-weight:700;color:#bbf7d0;" data-el="onlineBadge">SERVER ONLINE</span>
            </div>
          </div>

          <div class="kma-rm-arena-wrap">
            <div class="kma-rm-arena-meta">
              <div class="kma-rm-dark-chip">
                <span style="background:#7d2d36;color:#f9e4ad;padding:1px 6px;font-weight:700;" data-el="phaseChip">BO #1</span>
                <span style="color:#e6cfd2;" data-el="radiusChip">Bán kính 100%</span>
              </div>
              <div class="kma-rm-dark-chip">
                <span style="color:#d6b8bc;">Còn sống</span>
                <span style="color:#a7f3d0;font-weight:700;" data-el="aliveChip">8/8</span>
              </div>
            </div>
            <div class="kma-rm-arena-box">
              <canvas class="kma-rm-arena-canvas" width="160" height="160" data-el="arenaCanvas"></canvas>
              <div class="kma-rm-tag-overlay" style="left:10px;color:#f3d485;">LIVE ARENA</div>
              <div class="kma-rm-tag-overlay" style="right:10px;color:#f2d0d3;max-width:116px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" data-el="killFeedChip">8 chiến binh đổ bộ!</div>
            </div>
          </div>

          <div>
            <div class="kma-rm-hero-kicker">── GIÁNG SINH SINH VIÊN KMA</div>
            <h1 class="kma-rm-hero-title">Đón Noel <span style="color:#f0d284;">chạy vòng bo</span><br/>cùng KMA BattleRoyale.</h1>
            <p class="kma-rm-hero-desc">Rủ bạn cùng lớp tạo phòng, nhặt hộp quà Noel và sống sót giữa bão tuyết thu hẹp.</p>
            <div class="kma-rm-tags">
              <span class="kma-rm-tag">Vòng bo bão tuyết</span>
              <span class="kma-rm-tag kma-rm-tag-green">Hộp quà Noel</span>
              <span class="kma-rm-tag">Pixel 2D</span>
            </div>
          </div>
        </div>

        <!-- Cột trái: Chế độ PHÒNG CHỜ (LOBBY) -->
        <div class="kma-rm-layer kma-rm-hidden" data-el="leftLobby" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;height:100%;">
          <div class="kma-rm-row-between">
            <div class="kma-rm-brand">
              ${shieldSvg()}
              <div>
                <div class="kma-rm-brand-title">KMA BattleRoyale</div>
                <div class="kma-rm-brand-sub">Phòng chờ trận đấu</div>
              </div>
            </div>
            <button type="button" class="kma-rm-dark-chip kma-rm-btn" style="color:#f3d485;font-weight:700;" data-el="copyRoom">#ROOM · COPY</button>
          </div>

          <div class="kma-rm-arena-wrap">
            <div class="kma-rm-arena-box">
              <canvas class="kma-rm-stage-canvas" width="160" height="112" data-el="lobbyStageCanvas"></canvas>
              <div class="kma-rm-tag-overlay" style="left:10px;color:#f3d485;">LOBBY STAGE</div>
              <div class="kma-rm-tag-overlay" style="right:10px;color:#bbf7d0;" data-el="stageCount">1/${maxPlayers} NGƯỜI</div>
            </div>

            <div class="kma-rm-summary-card">
              <div class="kma-rm-row-between">
                <span style="color:#d6b8bc;">Chủ phòng</span>
                <span style="font-weight:700;color:#f3d485;" data-el="hostSummaryName">—</span>
              </div>
              <div class="kma-rm-row-between">
                <span style="color:#d6b8bc;">Bản đồ</span>
                <span style="font-weight:700;color:#fffaf2;">Sunny 50×50</span>
              </div>
              <div class="kma-rm-row-between">
                <span style="color:#d6b8bc;">Trạng thái</span>
                <span style="font-weight:700;color:#a7f3d0;" data-el="readyProgressText">1/${maxPlayers}</span>
              </div>
              <div class="kma-rm-progress-track">
                <div class="kma-rm-progress-fill" data-el="readyProgressBar" style="width:25%;"></div>
              </div>
            </div>
          </div>

          <div style="font-size:12px;color:#dfd0d2;line-height:1.45;border-top:1px solid #6e3942;padding-top:10px;">
            <strong style="color:#f0d284;">Lưu ý:</strong> Chủ phòng bấm <strong style="color:#fffaf2;">Bắt đầu</strong>, thành viên khác bấm <strong style="color:#a7f3d0;">Sẵn sàng</strong> để vào trận.
          </div>
        </div>
      </section>

      <section class="kma-rm-right" data-el="rightPanel">
        <!-- Cột phải: Chế độ MENU CHÍNH -->
        <div class="kma-rm-layer" data-el="rightMenu" style="display:flex;flex-direction:column;justify-content:space-between;gap:20px;height:100%;">
          <div class="kma-rm-row-between">
            <div style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#2b3a4a;">
              <svg width="20" height="16" viewBox="0 0 10 8" style="display:block;image-rendering:pixelated;"><rect x="0" y="3" width="3" height="2" fill="#2f6748"/><rect x="2" y="2" width="2" height="3" fill="#3f855e"/><rect x="6" y="2" width="2" height="3" fill="#3f855e"/><rect x="7" y="3" width="3" height="2" fill="#2f6748"/><rect x="4" y="3" width="2" height="2" fill="#9c3440"/><rect x="3" y="5" width="2" height="2" fill="#7d2d36"/><rect x="5" y="5" width="2" height="2" fill="#9c3440"/></svg>
              <span>Noel 2026</span>
            </div>
            <button type="button" class="kma-rm-btn kma-rm-btn-white" data-el="backHome">← Quay lại trang chủ</button>
          </div>

          <div class="kma-rm-body-center">
            <div class="kma-rm-tabs">
              <button type="button" class="kma-rm-tab active" data-el="tabJoin">Tham gia phòng</button>
              <button type="button" class="kma-rm-tab" data-el="tabCreate">Tạo phòng</button>
            </div>

            <div data-el="joinForm" style="display:flex;flex-direction:column;gap:14px;">
              <div>
                <h2 class="kma-rm-heading">Tham gia <span>phòng đấu</span></h2>
                <p class="kma-rm-sub">Nhập mã phòng từ bạn bè hoặc bỏ trống để ghép trận nhanh.</p>
              </div>
              <label class="kma-rm-field">
                <span class="kma-rm-label">Tên hiển thị</span>
                <input type="text" class="kma-rm-input" data-el="joinName" value="${safeName}" maxlength="24" />
              </label>
              <label class="kma-rm-field">
                <span class="kma-rm-label">Mã phòng <span style="font-weight:400;color:#6b7f96;">(tuỳ chọn)</span></span>
                <input type="text" class="kma-rm-input" data-el="joinCode" placeholder="Bỏ trống = ghép trận nhanh" />
              </label>
              <button type="button" class="kma-rm-btn kma-rm-btn-primary" data-el="actionJoin">Tham gia phòng</button>
              <div style="text-align:center;font-size:12px;color:#516377;">
                Chưa có phòng? <button type="button" class="kma-rm-link" data-el="switchToCreate">Tạo phòng mới</button>
              </div>
            </div>

            <div data-el="createForm" class="kma-rm-hidden" style="display:flex;flex-direction:column;gap:14px;">
              <div>
                <h2 class="kma-rm-heading">Tạo phòng <span>mới</span></h2>
                <p class="kma-rm-sub">Tạo phòng sinh tồn (${maxPlayers} người) rồi chia sẻ mã phòng cho bạn bè.</p>
              </div>
              <label class="kma-rm-field">
                <span class="kma-rm-label">Tên chủ phòng</span>
                <input type="text" class="kma-rm-input" data-el="createName" value="${safeName}" maxlength="24" />
              </label>
              <button type="button" class="kma-rm-btn kma-rm-btn-primary" data-el="actionCreate">Tạo phòng</button>
              <div style="text-align:center;font-size:12px;color:#516377;">
                Đã có mã phòng? <button type="button" class="kma-rm-link" data-el="switchToJoin">Tham gia ngay</button>
              </div>
            </div>

            <p class="kma-rm-hint" data-el="menuHint"></p>
          </div>

          <div class="kma-rm-footer">
            <span>Merry Christmas KMA</span>
            <span style="color:#4a5d73;">© 2026 KMA BattleRoyale</span>
          </div>
        </div>

        <!-- Cột phải: Chế độ PHÒNG CHỜ (LOBBY) -->
        <div class="kma-rm-layer kma-rm-lobby-inner kma-rm-hidden" data-el="rightLobby">
          <div class="kma-rm-row-between">
            <div>
              <h2 class="kma-rm-heading">Phòng chờ <span data-el="lobbyRoomTitle">#ROOM</span></h2>
              <p class="kma-rm-sub" data-el="lobbySubtitle">Đang đồng bộ danh sách người chơi...</p>
            </div>
            <span class="kma-rm-badge kma-rm-badge-host" data-el="viewerRoleBadge">CHỦ PHÒNG</span>
          </div>

          <div class="kma-rm-slots" data-el="playerSlots"></div>

          <div style="display:flex;flex-direction:column;gap:10px;padding-top:12px;border-top:2px solid #cad7e5;">
            <div class="kma-rm-actions-grid">
              <button type="button" class="kma-rm-btn kma-rm-btn-primary" data-el="primaryAction">Bắt đầu trận đấu</button>
              <button type="button" class="kma-rm-btn kma-rm-btn-danger" data-el="leaveLobby">Rời phòng</button>
            </div>
            <p class="kma-rm-hint" data-el="lobbyHint"></p>
          </div>
        </div>
      </section>
    </div>
  </div>
  `;
}

function shortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 6)}…${id.slice(-4)}` : id;
}

function formatErr(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return String(err);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
