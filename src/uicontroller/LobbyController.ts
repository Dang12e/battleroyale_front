export interface LobbyRefs {
  root: HTMLDivElement;
  loginForm: HTMLFormElement;
  emailInput: HTMLInputElement;
  passwordInput: HTMLInputElement;
  userSession: HTMLDivElement;
  currentAvatar: HTMLElement;
  currentUsername: HTMLElement;
  logoutButton: HTMLButtonElement;
  authMessage: HTMLParagraphElement;
  quickGameButton: HTMLButtonElement;
  matchmakingPanel: HTMLElement;
  queueClock: HTMLElement;
  queueStatus: HTMLElement;
  cancelButton: HTMLButtonElement;
  loginButton: HTMLButtonElement;
  errorAlert: HTMLDivElement;
  alertTitle: HTMLHeadingElement;
  alertMessage: HTMLParagraphElement;
  alertCloseButton: HTMLButtonElement;
  alertOkButton: HTMLButtonElement;
}

const LOBBY_CSS_HREF = '/assets/ui/lobby.css';
const LOBBY_CSS_ATTR = 'data-lobby-style';

function ensureLobbyStylesheet(): void {
  if (document.querySelector(`link[${LOBBY_CSS_ATTR}="true"]`)) return;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = LOBBY_CSS_HREF;
  link.setAttribute(LOBBY_CSS_ATTR, 'true');
  document.head.appendChild(link);
}

function queryRequired<T extends Element>(parent: ParentNode, selector: string): T {
  const el = parent.querySelector<T>(selector);
  if (!el) throw new Error(`LobbyController missing element: ${selector}`);
  return el;
}

export class LobbyController {
  private readonly container: HTMLElement;
  public readonly refs: LobbyRefs;
  private isDestroyed = false;
  

  constructor(container: HTMLElement, html: string) {
    this.container = container;
    ensureLobbyStylesheet();

    const wrapper = document.createElement('div');
    wrapper.innerHTML = html.trim();
    const root = queryRequired<HTMLDivElement>(wrapper, '.lobby-root');

    this.refs = {
      root,
      loginForm: queryRequired<HTMLFormElement>(root, '#login-form'),
      emailInput: queryRequired<HTMLInputElement>(root, '#email'),
      passwordInput: queryRequired<HTMLInputElement>(root, '#password'),
      userSession: queryRequired<HTMLDivElement>(root, '#user-session'),
      currentAvatar: queryRequired<HTMLElement>(root, '#current-avatar'),
      currentUsername: queryRequired<HTMLElement>(root, '#current-username'),
      logoutButton: queryRequired<HTMLButtonElement>(root, '#logout-button'),
      authMessage: queryRequired<HTMLParagraphElement>(root, '#auth-message'),
      quickGameButton: queryRequired<HTMLButtonElement>(root, '#quick-game-button'),
      matchmakingPanel: queryRequired<HTMLElement>(root, '#matchmaking-panel'),
      queueClock: queryRequired<HTMLElement>(root, '#queue-clock'),
      queueStatus: queryRequired<HTMLElement>(root, '#queue-status'),
      cancelButton: queryRequired<HTMLButtonElement>(root, '#cancel-button'),
      loginButton: queryRequired<HTMLButtonElement>(root, '#login-button'),
      errorAlert: queryRequired<HTMLDivElement>(wrapper, '#error-alert'),
      alertTitle: queryRequired<HTMLHeadingElement>(wrapper, '#alert-title'),
      alertMessage: queryRequired<HTMLParagraphElement>(wrapper, '#alert-message'),
      alertCloseButton: queryRequired<HTMLButtonElement>(wrapper, '#alert-close'),
      alertOkButton: queryRequired<HTMLButtonElement>(wrapper, '#alert-ok'),
    };

    root.hidden = true;
    this.container.appendChild(root);
    this.container.appendChild(this.refs.errorAlert);

    this.refs.alertCloseButton.addEventListener('click', () => this.closeErrorAlert());
    this.refs.alertOkButton.addEventListener('click', () => this.closeErrorAlert());
    this.refs.errorAlert.addEventListener('click', (event) => {
      if (event.target === this.refs.errorAlert) this.closeErrorAlert();
    });
  }

  showErrorAlert(message: string, title = 'Lỗi'): void {
    if (this.isDestroyed) return;
    this.refs.alertTitle.textContent = title;
    this.refs.alertMessage.textContent = message;
    this.refs.errorAlert.hidden = false;
    this.refs.alertOkButton.focus();
  }

  closeErrorAlert(): void {
    this.refs.errorAlert.hidden = true;
  }

  open(): void {
    if (this.isDestroyed) return;
    this.refs.root.hidden = false;
    this.refs.root.classList.add('is-open');
    
  }

  close(): void {
    if (this.isDestroyed) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && this.refs.root.contains(active)) {
      active.blur();
    }
    this.closeErrorAlert();
    this.refs.root.classList.remove('is-open');
    this.refs.root.hidden = true;
  }

  destroy(): void {
    if (this.isDestroyed) return;
    this.close();
    this.isDestroyed = true;
    this.refs.root.remove();
    this.refs.errorAlert.remove();
  }
}