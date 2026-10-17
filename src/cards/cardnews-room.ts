import { nothing, type TemplateResult } from 'lit';
import { state } from 'lit/decorators.js';
import { HeroCardBase } from '../base/HeroCardBase.js';
import type {
  CardNewsRoomConfig,
  HeroConfig,
  ListItem,
  SwitchRow,
  ValueRow,
} from '../base/types.js';

/**
 * cardnews-room — room-oriented tile.
 * v0.8: passes `room` and `glow_entities` through to HeroCardBase.
 */
export class CardNewsRoom extends HeroCardBase {
  declare _config: CardNewsRoomConfig;
  @state() private _hasConfig = false;
  private _occTimer?: ReturnType<typeof setInterval>;

  public override setConfig(config: unknown): void {
    super.setConfig(config);
    const cfg = config as Partial<CardNewsRoomConfig> | null;
    if (!cfg || typeof cfg !== 'object') {
      this._configError = 'Invalid config';
      return;
    }
    if (!cfg.name) {
      this._configError = 'cardnews-room: `name` is required';
      return;
    }
    this._config = {
      type: 'custom:cardnews-room',
      ...cfg,
    } as CardNewsRoomConfig;
    this._hasConfig = true;
  }

  /** HA UI Visual Editor. */
  public static async getConfigElement(): Promise<HTMLElement> {
    await import('../editors/cardnews-room-editor.js');
    return document.createElement('cardnews-room-editor');
  }

  public static getStubConfig(): Partial<CardNewsRoomConfig> {
    return {
      name: '거실',
      category: 'LIVING ROOM',
      category_icon: 'mdi:sofa',
      switches: [],
    };
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this._hasConfig || !this._config) return nothing;
    const cfg = this._config;

    const tempState = cfg.temp_entity ? this._entityState(cfg.temp_entity, '') : '';
    const humState = cfg.humidity_entity ? this._entityState(cfg.humidity_entity, '') : '';
    const subtitleBits: string[] = [];
    if (tempState) subtitleBits.push(`${Math.round(Number(tempState) * 10) / 10}°`);
    if (humState) subtitleBits.push(`${Math.round(Number(humState))}%`);

    const heroCfg: HeroConfig = {
      category: cfg.category,
      category_icon: cfg.category_icon,
      title: cfg.name,
      subtitle: subtitleBits.join(' · ') || undefined,
      hero_image: cfg.hero_image,
      hero_image_entity: cfg.hero_image_entity,
      room: cfg.room,
      hero_theme: cfg.hero_theme,
      status_entity: cfg.status_entity,
      ...this._occupancyStatus(cfg),
      glow_entities: cfg.glow_entities,
      glow_position: cfg.glow_position,
      glow_color: cfg.glow_color,
    };

    const rows: ListItem[] = [];

    if (cfg.temp_entity) {
      rows.push({
        type: 'value',
        icon: 'mdi:thermometer',
        label: '온도',
        entity: cfg.temp_entity,
        unit: '°C',
      } as ValueRow);
    }
    if (cfg.humidity_entity) {
      rows.push({
        type: 'value',
        icon: 'mdi:water-percent',
        label: '습도',
        entity: cfg.humidity_entity,
        unit: '%',
      } as ValueRow);
    }

    if (cfg.list && cfg.list.length) {
      rows.push(...cfg.list);
    }

    if (cfg.switches && cfg.switches.length) {
      for (const sw of cfg.switches) {
        rows.push({
          type: 'switch',
          entity: sw.entity,
          label: sw.label,
          icon: sw.icon ?? this._defaultIconFor(sw.entity),
          light_entity: (sw as any).light_entity,
          light_entities: (sw as any).light_entities,
          light_labels: (sw as any).light_labels,
        } as SwitchRow);
      }
    }

    const hero = this.renderHero(heroCfg);
    const list = this.renderList(rows);
    return this.renderCard(hero, list);
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._stopOccTimer();
  }

  private _stopOccTimer(): void {
    if (this._occTimer) { clearInterval(this._occTimer); this._occTimer = undefined; }
  }

  /**
   * 재실 자동화 상태 → 히어로 왼쪽 상단 상태 표시.
   * 재실 off 가 된 순간부터 off_delay 초 뒤 자동화가 소등하므로, 그 남은 시간을 1초 단위로 센다.
   */
  private _occupancyStatus(cfg: CardNewsRoomConfig): { status_text?: string; status_color?: CardNewsRoomConfig['status_color'] } {
    const occ = cfg.occupancy;
    if (!occ) { this._stopOccTimer(); return { status_text: cfg.status_text, status_color: cfg.status_color }; }
    const pres = this._entity(occ.presence_entity);
    const lightOn = this._entityState(occ.light_entity, 'off') === 'on';
    const motionOn = occ.motion_entity ? this._entityState(occ.motion_entity, 'off') === 'on' : false;
    let text: string; let color: CardNewsRoomConfig['status_color']; let ticking = false;
    if (!pres || pres.state === 'unavailable' || pres.state === 'unknown') {
      text = '센서 오프라인'; color = 'red';
    } else if (motionOn) {
      text = '움직임 감지됨'; color = 'green';
    } else if (pres.state === 'on') {
      text = lightOn ? '재실 중' : '재실 중 · 조명 꺼짐'; color = lightOn ? 'green' : 'blue';
    } else if (lightOn) {
      const left = Math.ceil((occ.off_delay ?? 90) - (Date.now() - (Date.parse(pres.last_changed ?? "") || 0)) / 1000);
      if (left > 0) {
        const m = Math.floor(left / 60); const s = left % 60;
        text = `움직임 없음 · ${m}:${String(s).padStart(2, '0')} 후 소등`; ticking = true;
      } else {
        text = '움직임 없음 · 소등 대기';
      }
      color = 'amber';
    } else {
      text = '비어 있음'; color = 'gray';
    }
    if (ticking && !this._occTimer) this._occTimer = setInterval(() => this.requestUpdate(), 1000);
    if (!ticking) this._stopOccTimer();
    return { status_text: text, status_color: color };
  }

  private _defaultIconFor(entityId: string): string {
    const [domain] = entityId.split('.');
    if (domain === 'light') return 'mdi:lightbulb-outline';
    if (domain === 'switch') return 'mdi:toggle-switch-outline';
    if (domain === 'fan') return 'mdi:fan';
    return 'mdi:power';
  }
}

if (!customElements.get('cardnews-room')) {
  customElements.define('cardnews-room', CardNewsRoom);
}
