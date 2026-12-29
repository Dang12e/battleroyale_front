import htmlTemplate from './result-overlay.html?raw';
import './result_overlay.css';

// ResultOverlay.ts
export type MatchResultStatus = 'win' | 'eliminated';

export interface ResultViewData {
  status: MatchResultStatus;
  reason?: string;
}

export interface ResultOverlayElements {
  root: HTMLElement;
  titleEl: HTMLElement | null;
  reasonEl: HTMLElement | null;
  backLobbyBtn: HTMLButtonElement | null;
}

export class ResultOverlay {
  private readonly container: HTMLElement;
  private elements: ResultOverlayElements | null = null;

  constructor(container: HTMLElement = document.body) {
    this.container = container;
  }

  /**
   * Mount HTML vào container và trả về tham chiếu các element để Controller bắt sự kiện.
   */
  public mount(): ResultOverlayElements {
    this.unmount();

    const wrapper = document.createElement('div');
    wrapper.className = 'result-overlay-host is-hidden';
    wrapper.setAttribute('role', 'dialog');
    wrapper.setAttribute('aria-modal', 'true');
    wrapper.innerHTML = htmlTemplate;

    this.container.appendChild(wrapper);

    this.elements = {
      root: wrapper,
      titleEl: wrapper.querySelector('[data-role="title"]'),
      reasonEl: wrapper.querySelector('[data-role="reason"]'),
      backLobbyBtn: wrapper.querySelector<HTMLButtonElement>('[data-action="back-lobby"]'),
    };

    return this.elements;
  }

  /**
   * Hiển thị theo tham chiếu elements (nếu chưa mount thì tự mount).
   */
  public show(data: ResultViewData, target?: ResultOverlayElements): void {
    const view = target ?? this.elements ?? this.mount();

    if (view.titleEl) {
      view.titleEl.textContent = data.status === 'win' ? 'THẮNG CUỘC' : 'BỊ LOẠI';
    }
    if (view.reasonEl) {
      view.reasonEl.textContent = data.reason ?? '';
    }
    const isEliminated = data.status === 'eliminated';
    view.root.classList.toggle('is-eliminated', isEliminated);
    const cardEl = view.root.querySelector('.ro-card');
    cardEl?.classList.toggle('is-eliminated', isEliminated);

    view.root.classList.remove('is-hidden');
  }

  public hide(target?: ResultOverlayElements): void {
    const view = target ?? this.elements;
    view?.root.classList.add('is-hidden');
  }

  public unmount(): void {
    this.elements?.root.remove();
    this.elements = null;
  }
}
