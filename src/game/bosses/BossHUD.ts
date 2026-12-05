/**
 * BossHUD.ts — Headless-capable Boss HUD controller and event bridge
 *
 * Tracks multi-phase segmented health bars, dynamic enrage gauges,
 * combo windows, and real-time threat alert banners.
 */

import {
  BossState,
  type BossHUDState,
  type BossId,
  type BossThreatAlert,
} from './BossTypes.ts';

export interface IGameEventEmitter {
  events?: {
    emit(event: string, ...args: unknown[]): boolean;
  };
}

export const BOSS_METADATA: Record<
  BossId,
  {
    name: string;
    title: string;
    avatarEmoji: string;
    themeColor: string;
    phaseHpSegments: number[];
  }
> = {
  king_gummy_bear: {
    name: 'King Gummy Bear',
    title: 'Colossus of Gelatin',
    avatarEmoji: '👑🐻',
    themeColor: '#FF1144',
    phaseHpSegments: [3, 3, 3], // 9 HP total
  },
  boss_mutant_flora: {
    name: 'Mutant Flora',
    title: 'Carnivorous Bloom',
    avatarEmoji: '🌺',
    themeColor: '#10b981',
    phaseHpSegments: [6, 5, 4], // 15 HP total (Phase 1: 6, Phase 2: 5, Phase 3: 4)
  },
  mutant_flora: {
    name: 'Mutant Flora',
    title: 'Carnivorous Bloom',
    avatarEmoji: '🌺',
    themeColor: '#10b981',
    phaseHpSegments: [6, 5, 4],
  },
  boss_gummy_bear: {
    name: 'King Gummy Bear',
    title: 'Colossus of Gelatin',
    avatarEmoji: '👑🐻',
    themeColor: '#FF1144',
    phaseHpSegments: [3, 3, 3],
  },
  captain_nibbles: {
    name: 'Captain Nibbles',
    title: 'Mad Rodent Inventor',
    avatarEmoji: '🐹⚙️',
    themeColor: '#00F0FF',
    phaseHpSegments: [3, 3, 4], // 10 HP total
  },
  boss_hamster_nibbles: {
    name: 'Captain Nibbles',
    title: 'Mad Rodent Inventor',
    avatarEmoji: '🐹⚙️',
    themeColor: '#00F0FF',
    phaseHpSegments: [3, 3, 4],
  },
  queen_bee_cupcake: {
    name: 'Queen Bee Cupcake',
    title: 'Sovereign of the Sugar Hive',
    avatarEmoji: '🧁🐝',
    themeColor: '#F59E0B',
    phaseHpSegments: [3, 4, 5], // 12 HP total
  },
  boss_queen_bee: {
    name: 'Queen Bee Cupcake',
    title: 'Sovereign of the Sugar Hive',
    avatarEmoji: '🧁🐝',
    themeColor: '#F59E0B',
    phaseHpSegments: [3, 4, 5],
  },
  steam_toy_titan: {
    name: 'Steam Toy Titan',
    title: 'Clockwork Arch-Inventor',
    avatarEmoji: '🦾',
    themeColor: '#FF6B00',
    phaseHpSegments: [5, 5, 6], // 16 HP total
  },
  boss_steam_toy_titan: {
    name: 'Steam Toy Titan',
    title: 'Clockwork Arch-Inventor',
    avatarEmoji: '🦾',
    themeColor: '#FF6B00',
    phaseHpSegments: [5, 5, 6],
  },
  clockwork_titan: {
    name: 'Steam Toy Titan',
    title: 'Clockwork Arch-Inventor',
    avatarEmoji: '🦾',
    themeColor: '#FF6B00',
    phaseHpSegments: [5, 5, 6],
  },
};

export class BossHUD {
  private game: IGameEventEmitter | null;
  private state: BossHUDState;
  private isDirty: boolean = false;
  private lastEmitTime: number = 0;
  private readonly emitIntervalMs: number = 50; // Throttle to max 20 updates/sec
  private readonly _alertSlot: BossThreatAlert = {
    id: '',
    title: '',
    subtitle: '',
    level: 'info',
    icon: '',
    durationMs: 0,
    remainingMs: 0,
  };

  constructor(game: IGameEventEmitter | null = null) {
    this.game = game;
    this.state = this.createDefaultState();
  }

  public createDefaultState(): BossHUDState {
    return {
      isActive: false,
      bossId: '',
      name: '',
      title: '',
      avatarEmoji: '',
      themeColor: '#EF4444',
      state: BossState.INTRO,
      currentHp: 0,
      maxHp: 0,
      phase: 1,
      maxPhase: 3,
      phaseHpSegments: [3, 3, 3],
      activeSegmentIndex: 0,
      activeSegmentHp: 0,
      activeSegmentMaxHp: 0,
      enrageGauge: 0,
      isEnraged: false,
      isStunned: false,
      stunDurationMs: 0,
      stunRemainingMs: 0,
      stunReason: '',
      comboHits: 0,
      isComboWindowActive: false,
      comboWindowRemainingMs: 0,
      activeAlert: null,
    };
  }

  public initBoss(bossId: BossId, startingHp?: number): void {
    const meta = BOSS_METADATA[bossId] || BOSS_METADATA.king_gummy_bear;
    const defaultTotal = meta.phaseHpSegments.reduce((a, b) => a + b, 0);
    const maxHp = Number.isFinite(startingHp) && (startingHp as number) > 0 ? (startingHp as number) : defaultTotal;

    let phaseHpSegments: number[];
    if (maxHp === defaultTotal || defaultTotal <= 0 || meta.phaseHpSegments.length === 0) {
      phaseHpSegments = [...meta.phaseHpSegments];
    } else {
      const segCount = meta.phaseHpSegments.length;
      if (maxHp >= segCount) {
        phaseHpSegments = new Array<number>(segCount);
        let allocated = 0;
        for (let i = 0; i < segCount - 1; i++) {
          const remainingSegs = segCount - i - 1;
          const maxAllowed = Math.max(1, maxHp - allocated - remainingSegs);
          const scaled = Math.min(
            maxAllowed,
            Math.max(1, Math.round((meta.phaseHpSegments[i] * maxHp) / defaultTotal))
          );
          phaseHpSegments[i] = scaled;
          allocated += scaled;
        }
        phaseHpSegments[segCount - 1] = Math.max(1, maxHp - allocated);
      } else {
        phaseHpSegments = [...meta.phaseHpSegments];
      }
    }

    this.state = {
      ...this.createDefaultState(),
      isActive: true,
      bossId,
      name: meta.name,
      title: meta.title,
      avatarEmoji: meta.avatarEmoji,
      themeColor: meta.themeColor,
      state: BossState.INTRO,
      currentHp: maxHp,
      maxHp,
      phase: 1,
      maxPhase: phaseHpSegments.length,
      phaseHpSegments,
      enrageGauge: 0,
      isEnraged: false,
    };

    this.recomputeSegments();
    this.emitState(true);
  }

  public update(deltaMs: number): void {
    if (!this.state.isActive || !Number.isFinite(deltaMs) || deltaMs <= 0) return;

    let stateChanged = false;

    // 1. Tick Stun Timer
    if (this.state.isStunned && this.state.stunRemainingMs > 0) {
      this.state.stunRemainingMs = Math.max(0, this.state.stunRemainingMs - deltaMs);
      if (this.state.stunRemainingMs === 0) {
        this.state.isStunned = false;
        this.state.stunReason = '';
      }
      stateChanged = true;
    }

    // 2. Tick Combo Window
    if (this.state.isComboWindowActive && this.state.comboWindowRemainingMs > 0) {
      this.state.comboWindowRemainingMs = Math.max(
        0,
        this.state.comboWindowRemainingMs - deltaMs
      );
      if (this.state.comboWindowRemainingMs === 0) {
        this.state.isComboWindowActive = false;
      }
      stateChanged = true;
    }

    // 3. Tick Threat Alert
    if (this.state.activeAlert && this.state.activeAlert.remainingMs > 0) {
      this.state.activeAlert.remainingMs = Math.max(
        0,
        this.state.activeAlert.remainingMs - deltaMs
      );
      if (this.state.activeAlert.remainingMs === 0) {
        this.state.activeAlert = null;
      }
      stateChanged = true;
    }

    // 4. Passive Enrage Gauge Build (0.5% per second)
    if (
      !this.state.isEnraged &&
      this.state.state !== BossState.INTRO &&
      this.state.state !== BossState.DEFEATED
    ) {
      const prevGauge = this.state.enrageGauge;
      this.state.enrageGauge = Math.min(
        100,
        this.state.enrageGauge + (deltaMs / 1000) * 0.5
      );
      if (this.state.enrageGauge >= 100) {
        this.setEnraged(true);
      }
      if (Math.floor(prevGauge) !== Math.floor(this.state.enrageGauge)) {
        stateChanged = true;
      }
    }

    if (stateChanged) {
      this.isDirty = true;
    }

    if (this.isDirty) {
      const now = Date.now();
      if (now - this.lastEmitTime >= this.emitIntervalMs) {
        this.emitState(false, now);
      }
    }
  }

  public setHp(newHp: number): void {
    if (!Number.isFinite(newHp)) return;
    const clampedHp = Math.max(0, Math.min(this.state.maxHp, newHp));
    if (this.state.currentHp !== clampedHp) {
      this.state.currentHp = clampedHp;
      this.recomputeSegments();
      if (this.state.currentHp === 0) {
        this.state.state = BossState.DEFEATED;
      }
      this.emitState(true);
    }
  }

  public setPhase(phase: number): void {
    if (!Number.isFinite(phase) || phase < 1) return;
    const clampedPhase = Math.min(this.state.maxPhase, Math.floor(phase));
    if (this.state.phase !== clampedPhase) {
      this.state.phase = clampedPhase;
      this.recomputeSegments();
      this.emitState(true);
    }
  }

  public setBossState(state: BossState): void {
    if (this.state.state !== state) {
      this.state.state = state;
      if (state === BossState.ENRAGED) {
        this.state.isEnraged = true;
      }
      if (state !== BossState.STUNNED) {
        this.state.isStunned = false;
        this.state.stunRemainingMs = 0;
        this.state.stunReason = '';
      }
      this.emitState(true);
    }
  }

  public setEnrageGauge(value: number): void {
    if (!Number.isFinite(value)) return;
    const clamped = Math.max(0, Math.min(100, value));
    if (this.state.enrageGauge !== clamped) {
      this.state.enrageGauge = clamped;
      if (this.state.enrageGauge >= 100 && !this.state.isEnraged) {
        this.setEnraged(true);
        return;
      }
      this.emitState(false);
    }
  }

  public setEnraged(enraged: boolean): void {
    this.state.isEnraged = enraged;
    if (enraged) {
      this.state.enrageGauge = 100;
      this.state.state = BossState.ENRAGED;
      this._alertSlot.id = 'enrage_trigger';
      this._alertSlot.title = 'BERSERK ENRAGE ACTIVE!';
      this._alertSlot.subtitle = 'Boss speed and attack rates boosted by 60%!';
      this._alertSlot.level = 'critical';
      this._alertSlot.icon = '😡🔥';
      this._alertSlot.durationMs = 3500;
      this._alertSlot.remainingMs = 3500;
      this.state.activeAlert = this._alertSlot;
      this.emitState(true);
      return;
    }
    this.emitState(true);
  }

  public triggerStun(durationSec: number, reason: string): void {
    if (!Number.isFinite(durationSec) || durationSec <= 0) return;
    const stunMs = durationSec * 1000;
    this.state.isStunned = true;
    this.state.stunDurationMs = stunMs;
    this.state.stunRemainingMs = stunMs;
    this.state.stunReason = reason;
    this.state.state = BossState.STUNNED;

    this._alertSlot.id = 'stun_alert';
    this._alertSlot.title = 'TACTICAL STUN WINDOW!';
    this._alertSlot.subtitle = `${reason} (${durationSec.toFixed(1)}s window)`;
    this._alertSlot.level = 'info';
    this._alertSlot.icon = '💫';
    this._alertSlot.durationMs = stunMs;
    this._alertSlot.remainingMs = stunMs;
    this.state.activeAlert = this._alertSlot;
    this.emitState(true);
  }

  public registerComboHit(hits: number, windowMs: number = 150): void {
    if (!Number.isFinite(hits) || hits < 0) return;
    const safeWindow = Number.isFinite(windowMs) && windowMs > 0 ? windowMs : 150;
    this.state.comboHits = Math.floor(hits);
    this.state.isComboWindowActive = true;
    this.state.comboWindowRemainingMs = safeWindow;
    this.emitState(true);
  }

  public postAlert(alert: BossThreatAlert): void {
    this._alertSlot.id = alert.id;
    this._alertSlot.title = alert.title;
    this._alertSlot.subtitle = alert.subtitle;
    this._alertSlot.level = alert.level;
    this._alertSlot.icon = alert.icon;
    this._alertSlot.durationMs = alert.durationMs;
    this._alertSlot.remainingMs = alert.remainingMs;
    this.state.activeAlert = this._alertSlot;
    this.emitState(true);
  }

  public dismissBoss(): void {
    this.state.isActive = false;
    this.emitState(true);
  }

  public destroy(): void {
    this.dismissBoss();
    this.game = null;
  }

  public getState(): Readonly<BossHUDState> {
    return this.state;
  }

  private recomputeSegments(): void {
    const segments = this.state.phaseHpSegments;
    const currentHp = this.state.currentHp;

    let accumulated = 0;
    for (let i = 0; i < segments.length; i++) {
      const segCap = segments[i];
      accumulated += segCap;
      if (currentHp <= accumulated || i === segments.length - 1) {
        this.state.activeSegmentIndex = i;
        const prevCap = accumulated - segCap;
        this.state.activeSegmentHp = Math.min(segCap, Math.max(0, currentHp - prevCap));
        this.state.activeSegmentMaxHp = segCap;
        break;
      }
    }
  }

  private emitState(force: boolean, nowOverride?: number): void {
    const now = nowOverride !== undefined ? nowOverride : Date.now();
    if (!force && now - this.lastEmitTime < this.emitIntervalMs) {
      this.isDirty = true;
      return;
    }
    this.lastEmitTime = now;
    this.isDirty = false;
    if (this.game && this.game.events) {
      const eventsObj = this.game.events as {
        emit: (event: string, ...args: unknown[]) => boolean;
        listenerCount?: (event: string) => number;
      };
      if (
        typeof eventsObj.listenerCount === 'function' &&
        eventsObj.listenerCount('boss-hud-update') === 0
      ) {
        return;
      }
      eventsObj.emit('boss-hud-update', { ...this.state });
    }
  }
}
