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
  loadingOverlay: HTMLDivElement;
  loadingMessage: HTMLParagraphElement;
}

const LOBBY_CSS_HREF = '/assets/ui/lobby2.css';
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
  private loadingDepth = 0;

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
      loadingOverlay: queryRequired<HTMLDivElement>(wrapper, '#loading-overlay'),
      loadingMessage: queryRequired<HTMLParagraphElement>(wrapper, '#loading-message'),
    };

    root.hidden = true;
    // Thứ tự append: loading trước error để error luôn nổi lên trên
    this.container.appendChild(root);
    this.container.appendChild(this.refs.loadingOverlay);
    this.container.appendChild(this.refs.errorAlert);

    this.refs.alertCloseButton.addEventListener('click', () => this.closeErrorAlert());
    this.refs.alertOkButton.addEventListener('click', () => this.closeErrorAlert());
    this.refs.errorAlert.addEventListener('click', (event) => {
      if (event.target === this.refs.errorAlert) this.closeErrorAlert();
    });
  }

  /** Hiển thị loading overlay (hỗ trợ gọi lồng nhau qua bộ đếm). */
  showLoading(message = 'Đang xử lý...'): void {
    if (this.isDestroyed) return;
    this.loadingDepth++;
    this.refs.loadingMessage.textContent = message;
    this.refs.loadingOverlay.hidden = false;
  }

  /** Ẩn loading overlay (giảm bộ đếm). */
  hideLoading(): void {
    if (this.isDestroyed) return;
    this.loadingDepth = Math.max(0, this.loadingDepth - 1);
    if (this.loadingDepth === 0) {
      this.refs.loadingOverlay.hidden = true;
    }
  }

  /** Cập nhật message khi đang loading mà không cần ẩn/hiện lại. */
  setLoadingMessage(message: string): void {
    if (this.isDestroyed) return;
    this.refs.loadingMessage.textContent = message;
  }

  /** Buộc ẩn loading, reset bộ đếm — dùng khi close/destroy. */
  forceHideLoading(): void {
    if (this.isDestroyed) return;
    this.loadingDepth = 0;
    this.refs.loadingOverlay.hidden = true;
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
    this.forceHideLoading();
    this.refs.root.classList.remove('is-open');
    this.refs.root.hidden = true;
  }

  destroy(): void {
    if (this.isDestroyed) return;
    this.close();
    this.isDestroyed = true;
    this.refs.root.remove();
    this.refs.errorAlert.remove();
    this.refs.loadingOverlay.remove();
  }
}