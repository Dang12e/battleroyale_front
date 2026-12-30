import { Scene, Scenes } from 'phaser';
import { LobbyController } from "../../uicontroller/LobbyController"
import { ApiClient, HttpError } from '../../helpers/ApiClient';
import { accountNameStorage, matchmakingStorage, tokenStorage } from '../../helpers/TokenStorage';
import { Client, Room } from '@colyseus/sdk';
import { GameStateCode, MyRoomState } from '../../schemas/MyRoomState';

const LOBBY_HTML_KEY = 'lobbyHtml';
const LOBBY_HTML_URL = '/assets/ui/lobby.html';
interface IsDisconnectedData {
  isDisconnected: boolean;
}
function getRequestErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpError) {
    if (
      typeof error.data === 'object' &&
      error.data !== null &&
      'message' in error.data &&
      typeof error.data.message === 'string'
    ) {
      return error.data.message;
    }
    return `${fallback} (HTTP ${error.status}).`;
  }

  if (error instanceof Error && error.message) {
    return `${fallback}: ${error.message}`;
  }

  return fallback;
}

export class LobbyScene extends Scene {
  private ui?: LobbyController;
  private apiClient:ApiClient;
  private client:Client;
  private room?:Room<MyRoomState>
  private queueStartedAt?:number;


  constructor() {
    super('LobbyScene');
  }

  preload(): void {
    // Chỉ load nếu chưa có trong cache (tránh tải lại khi restart/quay lại scene)
    if (!this.cache.text.exists(LOBBY_HTML_KEY)) {
      this.load.text(LOBBY_HTML_KEY, LOBBY_HTML_URL);
    }
  }

  create(isDisconnected:IsDisconnectedData): void {
    
    const url=import.meta.env.VITE_SERVER_URL;
    const ticketserver=import.meta.env.VITE_TICKET_SERVER_URL;
    this.apiClient=new ApiClient(ticketserver);
    const parent = this.game.scale.parent;
    if (!(parent instanceof HTMLElement)) {
      throw new Error('LobbyScene requires an HTMLElement scale parent.');
    }

    const html = this.cache.text.get(LOBBY_HTML_KEY);
    if (!html) {
      throw new Error(`Missing cached HTML for key "${LOBBY_HTML_KEY}".`);
    }
    this.client=new Client(url);

    this.ui = new LobbyController(parent, html);
    this.ui.open();

    this.events.on(Scenes.Events.SLEEP, this.onSleep, this);
    this.events.on(Scenes.Events.WAKE, this.onWake, this);
    this.events.once(Scenes.Events.SHUTDOWN, this.onShutdown, this);
    this.bindEvents();

    const token = tokenStorage.get();
    const accountName = accountNameStorage.get();
    if (token && accountName) {
      this.showSignedInAccount(accountName);
    } else if (token) {
      void this.restoreAccountName(token);
    }
    
   if(isDisconnected&&isDisconnected.isDisconnected ===true)
   {
    this.ui.showErrorAlert('Mất kết nối với server.', 'Lỗi kết nối');
   }
  }

  private bindEvents(){
    const refs = this.ui?.refs;
    if (!refs) return;

    refs.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault(); // <-- chặn trang reload

      const email = refs.emailInput.value.trim();
      const password = refs.passwordInput.value;
      refs.loginButton.disabled = true;
      refs.authMessage.classList.remove('error');

      try {
        const res = await this.apiClient.post<{ token: string }>('api/auth/login', {
          body: { email, password },
        });
        const profile = await this.apiClient.get<{ user: { full_name: string } }>(
          'api/auth/me',
          { token: res.token }
        );

        tokenStorage.set(res.token);
        accountNameStorage.set(profile.user.full_name);
        this.showSignedInAccount(profile.user.full_name);
      } catch (err) {
        console.error(err);
        this.ui?.showErrorAlert(
          getRequestErrorMessage(err, 'Không thể đăng nhập.'),
          'Lỗi đăng nhập'
        );
      } finally {
        refs.loginButton.disabled = false;
      }
    });
    refs.logoutButton.addEventListener('click',()=>{
      const refs=this.ui?.refs;
      if(!refs) return;
      if (this.room) {
        void this.room.leave();
        this.room = undefined;
      }
      this.resetMatchmakingUi();
      refs.userSession.hidden=true;
      refs.loginForm.hidden=false;
      refs.quickGameButton.disabled=true;
      refs.authMessage.innerText='log in to join the battle';
      tokenStorage.clear();
      accountNameStorage.clear();
    })
    refs.quickGameButton.addEventListener('click', () => {
      void this.beginMatchmaking();
    });
    refs.cancelButton.addEventListener('click',()=>
    {
        if(this.room && this.room.state.gamestate==GameStateCode.WAITING_CLIENT) return;
       if(this.room) this.room.leave();
       this.room=undefined;
       this.resetMatchmakingUi();
    })
  }

  private onSleep(): void {
    this.ui?.close();
  }

  private onWake(): void {
    this.ui?.open();
  }

  private onShutdown(): void {
    this.events.off(Scenes.Events.SLEEP, this.onSleep, this);
    this.events.off(Scenes.Events.WAKE, this.onWake, this);
    this.ui?.destroy();
    this.ui = undefined;
  }
  private onRoomJoined(room:Room<MyRoomState>)
  {
    this.room=room;
    this.queueStartedAt=performance.now();
    const refs=this.ui?.refs;
    if(!refs) return;
    refs.quickGameButton.disabled=true;
    refs.matchmakingPanel.hidden=false;
    refs.queueClock.innerText='00:00';
    refs.queueStatus.innerText='Searching for players';
     //this.scene.start('BattleRoyale',{room:room});
  }

  private showSignedInAccount(name: string): void {
    const refs = this.ui?.refs;
    if (!refs) return;
    refs.quickGameButton.disabled = false;
    refs.userSession.hidden = false;
    refs.loginForm.hidden = true;
    refs.authMessage.innerText = '';
    refs.currentUsername.innerText = name;
    refs.currentAvatar.innerText = name.trim().charAt(0).toUpperCase() || 'P';
  }

  private async restoreAccountName(token: string): Promise<void> {
    try {
      const profile = await this.apiClient.get<{ user: { full_name: string } }>(
        'api/auth/me',
        { token }
      );
      if (tokenStorage.get() !== token) return;
      accountNameStorage.set(profile.user.full_name);
      this.showSignedInAccount(profile.user.full_name);
    } catch (err) {
      console.error(err);
      this.ui?.showErrorAlert(
        getRequestErrorMessage(err, 'Không thể khôi phục phiên đăng nhập.'),
        'Lỗi đăng nhập'
      );
    }
  }

  private async beginMatchmaking(): Promise<void> {
    const refs = this.ui?.refs;
    const token = tokenStorage.get();
    if (!refs || !token) {
      matchmakingStorage.set(false);
      this.resetMatchmakingUi();
      return;
    }

    matchmakingStorage.set(true);
    this.showMatchmakingPanel('Connecting to matchmaking...');
    try {
      const ticket = await this.apiClient.get<{ ticket: string }>(
        'api/game/ticket',
        { token }
      );
      this.client.auth.token = ticket.ticket;
    } catch (err) {
      console.error(err);
      this.resetMatchmakingUi();
      this.ui?.showErrorAlert(
        getRequestErrorMessage(err, 'Không thể lấy vé game từ server.'),
        'Lỗi ghép trận'
      );
      return;
    }

    try {
      const room = await this.client.joinOrCreate<MyRoomState>(
        'my_room',
        { token: this.client.auth.token }
      );
      this.onRoomJoined(room);
    } catch (err) {
      console.error(err);
      this.resetMatchmakingUi();
      this.ui?.showErrorAlert(
        getRequestErrorMessage(err, 'Không thể kết nối ghép trận.'),
        'Lỗi ghép trận'
      );
    }
  }

  private showMatchmakingPanel(status: string): void {
    const refs = this.ui?.refs;
    if (!refs) return;
    refs.quickGameButton.disabled = true;
    refs.matchmakingPanel.hidden = false;
    refs.queueStatus.innerText = status;
  }

  update(): void {
    if(this.room && this.queueStartedAt !== undefined)
    {
      const elapsedSeconds=Math.floor((performance.now()-this.queueStartedAt)/1000);
      const minutes=String(Math.floor(elapsedSeconds/60)).padStart(2,'0');
      const seconds=String(elapsedSeconds%60).padStart(2,'0');
      if(this.ui?.refs) this.ui.refs.queueClock.innerText=`${minutes}:${seconds}`;
    }
    if(this.room && this.room.state && this.room.state.gamestate===GameStateCode.WAITING_CLIENT)
    {
      matchmakingStorage.set(false);
      this.scene.start('BattleRoyale',{room:this.room} satisfies GameSceneData);
    }
  }

  private resetMatchmakingUi():void
  {
    this.queueStartedAt=undefined;
    matchmakingStorage.set(false);
    const refs=this.ui?.refs;
    if(!refs) return;
    refs.matchmakingPanel.hidden=true;
    refs.quickGameButton.disabled=!tokenStorage.get();
    refs.queueClock.innerText='00:00';
  }
}

export interface GameSceneData{
  room:Room<MyRoomState>
}