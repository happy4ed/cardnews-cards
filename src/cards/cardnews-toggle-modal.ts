import { LitElement, css, html, nothing, unsafeCSS, type CSSResultGroup, type TemplateResult } from 'lit';
import { property, state, customElement } from 'lit/decorators.js';
import type { HomeAssistant } from '../base/types.js';

const PRETENDARD_HREF =
  'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';
const FONT_IMPORT = unsafeCSS(`@import url('${PRETENDARD_HREF}');`);
const FONT_STACK = `'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', system-ui, sans-serif`;

export interface ToggleModalRow {
  entity: string;
  label?: string;
  icon?: string;
  on_label?: string;
  off_label?: string;
}

/** v0.18 — small modal with on/off rows, opened from the hero status chip
 *  (`status_modal`). Keeps rarely-used manual overrides off the card face. */
@customElement('cardnews-toggle-modal')
export class CardnewsToggleModal extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public rows: ToggleModalRow[] = [];
  @property({ type: String }) public modalTitle = '';
  @property({ type: String }) public note = '';

  @state() private _closing = false;

  private _keydownHandler = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') this._close();
  };

  connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener('keydown', this._keydownHandler);
    document.body.style.overflow = 'hidden';
  }

  disconnectedCallback(): void {
    document.removeEventListener('keydown', this._keydownHandler);
    document.body.style.overflow = '';
    super.disconnectedCallback();
  }

  private _close(): void {
    if (this._closing) return;
    this._closing = true;
    setTimeout(() => {
      this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
      if (this.parentElement) this.parentElement.removeChild(this);
    }, 180);
  }

  private _onBackdrop(ev: MouseEvent): void {
    if ((ev.target as HTMLElement).classList.contains('cn-modal__backdrop')) this._close();
  }

  private _toggle(entityId: string): void {
    if (!this.hass) return;
    this.hass.callService('homeassistant', 'toggle', { entity_id: entityId });
  }

  private _renderRow(row: ToggleModalRow): TemplateResult {
    const st = this.hass?.states[row.entity];
    const available = !!st && st.state !== 'unavailable' && st.state !== 'unknown';
    const on = st?.state === 'on';
    const name = row.label ?? (st?.attributes.friendly_name as string | undefined) ?? row.entity;
    const stateText = !available ? '확인 불가' : on ? (row.on_label ?? '켜짐') : (row.off_label ?? '꺼짐');
    return html`
      <button
        class="cn-tg-row"
        role="switch"
        aria-checked=${on ? 'true' : 'false'}
        aria-label=${`${name} ${stateText}`}
        ?disabled=${!available}
        @click=${() => this._toggle(row.entity)}
      >
        ${row.icon
          ? html`<ha-icon class="cn-tg-row__icon" .icon=${row.icon} style="--mdc-icon-size:20px;width:20px;height:20px"></ha-icon>`
          : nothing}
        <span class="cn-tg-row__text">
          <span class="cn-tg-row__name">${name}</span>
          <span class="cn-tg-row__state ${on ? 'cn-tg-row__state--on' : ''}">${stateText}</span>
        </span>
        <span class="cn-tg ${on ? 'cn-tg--on' : ''}" aria-hidden="true"><span class="cn-tg__handle"></span></span>
      </button>
    `;
  }

  render(): TemplateResult {
    const title = this.modalTitle || '설정';
    return html`
      <div class="cn-modal__backdrop ${this._closing ? 'cn-modal__backdrop--closing' : ''}" @click=${this._onBackdrop}>
        <div class="cn-modal ${this._closing ? 'cn-modal--closing' : ''}" role="dialog" aria-modal="true" aria-label=${title}>
          <div class="cn-modal__head">
            <div class="cn-modal__title">
              <span class="cn-modal__title-txt">${title}</span>
            </div>
            <button class="cn-modal__close" @click=${() => this._close()} aria-label="닫기">
              <ha-icon .icon=${'mdi:close'} style="--mdc-icon-size:20px;width:20px;height:20px"></ha-icon>
            </button>
          </div>
          <div class="cn-modal__body">
            ${this.note ? html`<div class="cn-tg-note">${this.note}</div>` : nothing}
            ${this.rows.map((r) => this._renderRow(r))}
          </div>
        </div>
      </div>
    `;
  }

  static styles: CSSResultGroup = css`
    ${FONT_IMPORT}
    :host {
      position: fixed;
      inset: 0;
      z-index: 999999;
      font-family: ${unsafeCSS(FONT_STACK)};
      -webkit-font-smoothing: antialiased;
      --cn-accent: #22d3ee;
      --cn-text: #f4f6fb;
      --cn-text-dim: rgba(244, 246, 251, 0.62);
      --cn-text-muted: rgba(244, 246, 251, 0.42);
      --cn-border: rgba(255, 255, 255, 0.10);
      --cn-border-strong: rgba(255, 255, 255, 0.18);
    }
    @keyframes cn-fade-in { from { opacity: 0; } to { opacity: 1; } }
    @keyframes cn-fade-out { from { opacity: 1; } to { opacity: 0; } }
    @keyframes cn-scale-in {
      from { opacity: 0; transform: translateY(12px) scale(0.96); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes cn-scale-out {
      from { opacity: 1; transform: translateY(0) scale(1); }
      to { opacity: 0; transform: translateY(8px) scale(0.98); }
    }
    .cn-modal__backdrop {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: radial-gradient(80% 60% at 50% 40%, rgba(20,22,28,0.55), rgba(0,0,0,0.75));
      backdrop-filter: blur(14px) saturate(140%);
      -webkit-backdrop-filter: blur(14px) saturate(140%);
      animation: cn-fade-in 180ms ease;
    }
    .cn-modal__backdrop--closing { animation: cn-fade-out 180ms ease forwards; }
    .cn-modal {
      position: relative;
      width: min(440px, 100%);
      max-height: min(84vh, 720px);
      overflow: hidden;
      border-radius: 22px;
      color: var(--cn-text);
      background: linear-gradient(180deg, rgba(30, 32, 40, 0.92) 0%, rgba(18, 20, 26, 0.94) 100%);
      border: 1px solid var(--cn-border-strong);
      box-shadow:
        0 40px 100px rgba(0,0,0,0.55),
        0 6px 20px rgba(0,0,0,0.35),
        inset 0 1px 0 rgba(255,255,255,0.08);
      backdrop-filter: blur(20px) saturate(140%);
      -webkit-backdrop-filter: blur(20px) saturate(140%);
      animation: cn-scale-in 220ms cubic-bezier(0.34, 1.56, 0.64, 1);
      display: flex;
      flex-direction: column;
    }
    .cn-modal--closing { animation: cn-scale-out 180ms ease forwards; }
    .cn-modal__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 18px 14px;
      border-bottom: 1px solid var(--cn-border);
    }
    .cn-modal__title {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      flex: 1;
    }
    .cn-modal__title-txt {
      font-weight: 700;
      font-size: 17px;
      letter-spacing: -0.01em;
      line-height: 1.3;
      color: var(--cn-text);
      overflow-wrap: anywhere;
    }
    .cn-modal__close {
      flex: 0 0 auto;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border-radius: 999px;
      border: 1px solid var(--cn-border);
      background: rgba(255,255,255,0.05);
      color: var(--cn-text);
      cursor: pointer;
      transition: background 120ms ease;
    }
    .cn-modal__close:hover { background: rgba(255,255,255,0.12); }
    .cn-modal__body {
      padding: 14px 18px 20px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .cn-modal__body { gap: 8px; }
    .cn-modal__close { width: 44px; height: 44px; margin: -6px -6px -6px 0; }
    .cn-tg-note {
      font-size: 13px;
      line-height: 1.45;
      color: var(--cn-text-dim);
      padding-bottom: 4px;
    }
    .cn-tg-row {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      min-height: 56px;
      padding: 8px 12px;
      border-radius: 12px;
      border: 1px solid var(--cn-border);
      background: rgba(255,255,255,0.04);
      color: var(--cn-text);
      font-family: inherit;
      text-align: left;
      cursor: pointer;
      transition: background 120ms ease;
      -webkit-tap-highlight-color: transparent;
    }
    .cn-tg-row:hover { background: rgba(255,255,255,0.08); }
    .cn-tg-row:focus-visible { outline: 2px solid var(--cn-accent); outline-offset: 2px; }
    .cn-tg-row:disabled { opacity: 0.5; cursor: default; }
    .cn-tg-row__icon { flex: 0 0 auto; color: var(--cn-text-dim); }
    .cn-tg-row__text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
    .cn-tg-row__name { font-size: 15px; font-weight: 600; line-height: 1.2; }
    .cn-tg-row__state { font-size: 13px; font-weight: 500; line-height: 1.2; color: var(--cn-text-dim); }
    .cn-tg-row__state--on { color: var(--cn-accent); }
    .cn-tg {
      position: relative;
      flex: 0 0 auto;
      width: 44px;
      height: 26px;
      border-radius: 13px;
      background: rgba(255,255,255,0.14);
      transition: background 200ms ease;
    }
    .cn-tg--on { background: var(--cn-accent); }
    .cn-tg__handle {
      position: absolute;
      top: 3px;
      left: 3px;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: #fff;
      box-shadow: 0 1px 3px rgba(0,0,0,0.35);
      transition: transform 200ms ease;
    }
    .cn-tg--on .cn-tg__handle { transform: translateX(18px); }
    @media (prefers-reduced-motion: reduce) {
      .cn-modal, .cn-modal__backdrop, .cn-tg, .cn-tg__handle { animation: none; transition: none; }
    }
  `;
}

export function openToggleModal(opts: {
  hass: HomeAssistant;
  rows: ToggleModalRow[];
  title?: string;
  note?: string;
}): CardnewsToggleModal {
  const el = document.createElement('cardnews-toggle-modal') as CardnewsToggleModal;
  el.hass = opts.hass;
  el.rows = opts.rows;
  el.modalTitle = opts.title ?? '';
  el.note = opts.note ?? '';
  document.body.appendChild(el);
  return el;
}

declare global {
  interface HTMLElementTagNameMap {
    'cardnews-toggle-modal': CardnewsToggleModal;
  }
}
