/**
 * ULTIMATE SKILLS (필살기), CAMERA TRAUMA, PROCEDURAL WEB AUDIO, AND HIGH-IMPACT VFX
 *
 * Provides:
 * - 5 Distinct Ultimate Skills (Meteor Strike, Super Nova, Chrono Freeze, Nuclear Barrage, Aegis Overdrive)
 * - 100-Point Resource Gauge Engine with 6,000ms Anti-Snowball Lockout Window
 * - Square-Law Camera Trauma Decay Model (lambda = 1.4 s^-1, maxOffset = 18px, maxAngle = 3.5 deg)
 * - Zero-Dependency Procedural Web Audio Synthesizer (WebAudioSynth)
 * - Canvas/Phaser Procedural VFX Generation Helpers
 */

import type Phaser from 'phaser';
import { RENDER_DEPTH } from './entities/types.ts';

/* ==============================================================================
 * ULTIMATE SKILLS SPECIFICATION & REGISTRY
 * ============================================================================== */

export type UltimateSkillId =
  | 'METEOR_STRIKE'
  | 'SUPER_NOVA'
  | 'CHRONO_FREEZE'
  | 'NUCLEAR_BARRAGE'
  | 'AEGIS_OVERDRIVE';

export interface UltimateSkillDefinition {
  id: UltimateSkillId;
  name: string;
  koreanName: string;
  archetype: string;
  cost: number;
  lockoutMs: number;
  warningMs?: number;
  impactRadius?: number;
  meteorCountMin?: number;
  meteorCountMax?: number;
  meteorCount?: number;
  traumaPerImpact?: number;
  scorchDecalMs?: number;
  implosionMs?: number;
  hitStopMs?: number;
  maxRadiusTiles?: number;
  tileWaveDelayMs?: number;
  trauma?: number;
  durationMs?: number;
  playerSpeedMultiplier?: number;
  traumaOnResume?: number;
  maxWarheads?: number;
  maxDepthPerArm?: number;
  fuseMs?: number;
  cascadeStepDelayMs?: number;
  traumaPerStep?: number;
  maxDurationMs?: number;
  absorbBonusMs?: number;
  absorbDurationBonusMs?: number;
  speedBonus?: number;
  reflectKnockbackTiles?: number;
  reflectDamage?: number;
}

export const ULTIMATE_SKILLS: Record<UltimateSkillId, UltimateSkillDefinition> = {
  METEOR_STRIKE: {
    id: 'METEOR_STRIKE',
    name: 'Meteor Strike',
    koreanName: '유성 폭격',
    archetype: 'Heavy Artillery',
    cost: 100,
    lockoutMs: 6000,
    warningMs: 600,
    impactRadius: 1, // 3x3 footprint
    meteorCountMin: 8,
    meteorCountMax: 10,
    meteorCount: 8,
    trauma: 0.35,
    traumaPerImpact: 0.35,
    scorchDecalMs: 2000,
  },
  SUPER_NOVA: {
    id: 'SUPER_NOVA',
    name: 'Super Nova',
    koreanName: '초신성 대폭발',
    archetype: 'Radial Shock',
    cost: 100,
    lockoutMs: 6000,
    implosionMs: 300,
    hitStopMs: 60,
    maxRadiusTiles: 5,
    tileWaveDelayMs: 40,
    trauma: 1.0, // Max saturation
  },
  CHRONO_FREEZE: {
    id: 'CHRONO_FREEZE',
    name: 'Chrono Freeze',
    koreanName: '시간 정지',
    archetype: 'Spatiotemporal',
    cost: 100,
    lockoutMs: 6000,
    durationMs: 5000,
    playerSpeedMultiplier: 1.20,
    traumaOnResume: 0.60,
  },
  NUCLEAR_BARRAGE: {
    id: 'NUCLEAR_BARRAGE',
    name: 'Nuclear Barrage',
    koreanName: '카펫 바밍',
    archetype: 'Cross Carpet',
    cost: 100,
    lockoutMs: 6000,
    maxWarheads: 16,
    maxDepthPerArm: 4,
    fuseMs: 1200,
    cascadeStepDelayMs: 70,
    traumaPerStep: 0.15,
  },
  AEGIS_OVERDRIVE: {
    id: 'AEGIS_OVERDRIVE',
    name: 'Aegis Overdrive',
    koreanName: '이지스 오버드라이브',
    archetype: 'Defensive Counter',
    cost: 100,
    lockoutMs: 6000,
    durationMs: 6000,
    maxDurationMs: 8000,
    absorbBonusMs: 300,
    absorbDurationBonusMs: 300,
    speedBonus: 40,
    reflectKnockbackTiles: 2,
    reflectDamage: 100,
  },
};

export const CHARGE_VALUES = {
  BLOCK_DESTROYED: 2,
  ENEMY_DEFEATED: 15,
  TRACKER_DEFEATED: 25,
  ENERGY_SPARK: 10,
  CLOSE_CALL: 5,
  SURVIVAL_TICK: 1, // Awarded every 3000ms
} as const;

/* ==============================================================================
 * CAMERA TRAUMA MODEL (SQUARE-LAW DECAY)
 * ============================================================================== */

/**
 * Camera Trauma Model (Square-Law Decay)
 * Trauma in [0.0, 1.0]
 * Offset = Trauma^2 * MaxOffset
 * Angle = Trauma^2 * MaxAngle
 * Decay rate = 1.4 s^-1
 */
export interface CameraOffsets {
  x: number;
  y: number;
  angle: number;
}

export interface ShakeMagnitude {
  trauma: number;
  offsetPx: number;
  angleDeg: number;
}

export class CameraTraumaSimulator {
  public trauma: number = 0.0;
  public maxOffset: number;
  public maxAngle: number;
  public decayRate: number;

  private readonly _scratchOffsets: CameraOffsets = { x: 0, y: 0, angle: 0 };
  private readonly _scratchMagnitude: ShakeMagnitude = { trauma: 0, offsetPx: 0, angleDeg: 0 };

  constructor(maxOffset: number = 18, maxAngle: number = 3.5, decayRate: number = 1.4) {
    this.trauma = 0.0;
    this.maxOffset = maxOffset;
    this.maxAngle = maxAngle;
    this.decayRate = decayRate; // per second (1.4 s^-1)
  }

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1.0, Math.max(0.0, this.trauma + amount));
  }

  public reset(): void {
    this.trauma = 0.0;
    this._scratchOffsets.x = 0;
    this._scratchOffsets.y = 0;
    this._scratchOffsets.angle = 0;
    this._scratchMagnitude.trauma = 0;
    this._scratchMagnitude.offsetPx = 0;
    this._scratchMagnitude.angleDeg = 0;
  }

  public update(deltaSec: number): void {
    if (this.trauma > 0) {
      this.trauma = Math.max(0.0, this.trauma - this.decayRate * deltaSec);
    }
  }

  public getShakeMagnitude(out?: ShakeMagnitude): ShakeMagnitude {
    // Non-linear square law: Trauma^2
    const target = out ?? this._scratchMagnitude;
    const factor = this.trauma * this.trauma;
    target.trauma = this.trauma;
    target.offsetPx = factor * this.maxOffset;
    target.angleDeg = factor * this.maxAngle;
    return target;
  }

  /**
   * Calculates pseudo-harmonic camera shake displacement for Phaser frame updates
   */
  public getOffsets(timeMs: number = 0, out?: CameraOffsets): CameraOffsets {
    const target = out ?? this._scratchOffsets;
    const mag = this.getShakeMagnitude();
    if (mag.trauma <= 0.0001) {
      target.x = 0;
      target.y = 0;
      target.angle = 0;
      return target;
    }
    const t = timeMs * 0.04;
    target.x = mag.offsetPx * (Math.sin(t * 1.37) * 0.65 + Math.cos(t * 2.11) * 0.35);
    target.y = mag.offsetPx * (Math.cos(t * 1.73) * 0.65 + Math.sin(t * 2.89) * 0.35);
    target.angle = mag.angleDeg * Math.sin(t * 1.93);
    return target;
  }
}

export const CameraTrauma = CameraTraumaSimulator;

/* ==============================================================================
 * ULTIMATE ENGINE SIMULATOR
 * ============================================================================== */

export class UltimateEngineSimulator {
  public gauge: number = 0.0;
  public maxGauge: number = 100.0;
  public lockoutRemainingMs: number = 0;
  public activeSkill: UltimateSkillId | null = null;
  public activeSkillRemainingMs: number = 0;
  public traumaEngine: CameraTraumaSimulator = new CameraTraumaSimulator();
  public lastSurvivalTickMs: number = 0;
  public isChronoFrozen: boolean = false;
  public isAegisOverdriveActive: boolean = false;
  public aegisDurationMs: number = 0;

  constructor() {
    this.gauge = 0.0;
    this.maxGauge = 100.0;
    this.lockoutRemainingMs = 0;
    this.activeSkill = null;
    this.activeSkillRemainingMs = 0;
    this.traumaEngine = new CameraTraumaSimulator();
    this.lastSurvivalTickMs = 0;
    this.isChronoFrozen = false;
    this.isAegisOverdriveActive = false;
    this.aegisDurationMs = 0;
  }

  public addCharge(points: number): number {
    // Defensive input sanitization against NaN, undefined, null, non-numbers
    if (typeof points !== 'number' || isNaN(points)) {
      return 0;
    }
    // Anti-snowball lockout invariant:
    // No charge can be accumulated while lockout timer is active!
    if (this.lockoutRemainingMs > 0) {
      return 0;
    }
    const prev = this.gauge;
    const safePoints = points === Infinity ? this.maxGauge : points === -Infinity ? -this.maxGauge : points;
    this.gauge = Math.min(this.maxGauge, Math.max(0.0, this.gauge + safePoints));
    return this.gauge - prev;
  }

  public isReady(): boolean {
    return this.gauge >= this.maxGauge && this.lockoutRemainingMs <= 0;
  }

  public trigger(skillId: UltimateSkillId, currentTime: number = 0): boolean {
    void currentTime;
    if (!ULTIMATE_SKILLS[skillId]) {
      throw new Error(`Unknown ultimate skill: ${skillId}`);
    }
    if (!this.isReady()) {
      return false;
    }

    const skill = ULTIMATE_SKILLS[skillId];
    this.gauge = 0.0;
    this.lockoutRemainingMs = skill.lockoutMs;
    this.activeSkill = skillId;

    switch (skillId) {
      case 'METEOR_STRIKE':
        this.activeSkillRemainingMs = 1200;
        this.traumaEngine.addTrauma(skill.traumaPerImpact ?? 0.35);
        break;
      case 'SUPER_NOVA':
        this.activeSkillRemainingMs = 700;
        this.traumaEngine.addTrauma(skill.trauma ?? 1.0);
        break;
      case 'CHRONO_FREEZE':
        this.activeSkillRemainingMs = skill.durationMs ?? 5000;
        this.isChronoFrozen = true;
        break;
      case 'NUCLEAR_BARRAGE':
        this.activeSkillRemainingMs = 1500;
        this.traumaEngine.addTrauma((skill.traumaPerStep ?? 0.15) * 3);
        break;
      case 'AEGIS_OVERDRIVE':
        this.activeSkillRemainingMs = skill.durationMs ?? 6000;
        this.isAegisOverdriveActive = true;
        this.aegisDurationMs = skill.durationMs ?? 6000;
        break;
    }

    return true;
  }

  public update(deltaMs: number, currentTime: number = 0): void {
    // 1. Decay lockout
    if (this.lockoutRemainingMs > 0) {
      this.lockoutRemainingMs = Math.max(0, this.lockoutRemainingMs - deltaMs);
    }

    // 2. Decay existing camera trauma
    this.traumaEngine.update(deltaMs / 1000);

    // 3. Active skill timers
    if (this.activeSkillRemainingMs > 0) {
      this.activeSkillRemainingMs = Math.max(0, this.activeSkillRemainingMs - deltaMs);
      if (this.activeSkillRemainingMs <= 0) {
        // Skill finished
        if (this.activeSkill === 'CHRONO_FREEZE') {
          this.isChronoFrozen = false;
          this.traumaEngine.addTrauma(ULTIMATE_SKILLS.CHRONO_FREEZE.traumaOnResume ?? 0.60);
        } else if (this.activeSkill === 'AEGIS_OVERDRIVE') {
          this.isAegisOverdriveActive = false;
        }
        this.activeSkill = null;
      }
    }

    // 4. Survival drip: +1 point every 3000ms
    if (currentTime - this.lastSurvivalTickMs >= 3000) {
      this.addCharge(CHARGE_VALUES.SURVIVAL_TICK);
      this.lastSurvivalTickMs = currentTime;
    }
  }

  public absorbThermalExplosion(): boolean {
    if (this.isAegisOverdriveActive) {
      const maxDur = ULTIMATE_SKILLS.AEGIS_OVERDRIVE.maxDurationMs ?? 8000;
      const bonus = ULTIMATE_SKILLS.AEGIS_OVERDRIVE.absorbDurationBonusMs ?? 300;
      this.aegisDurationMs = Math.min(maxDur, this.aegisDurationMs + bonus);
      this.activeSkillRemainingMs = this.aegisDurationMs;
      return true;
    }
    return false;
  }
}

export const UltimateEngine = UltimateEngineSimulator;

/* ==============================================================================
 * PROCEDURAL WEB AUDIO SYNTHESIZER (ZERO EXTERNAL ASSETS)
 * ============================================================================== */

export class WebAudioSynth {
  private ctx: AudioContext | null = null;
  private timeouts: Set<ReturnType<typeof setTimeout>> = new Set();
  private readonly activeNodes: Set<AudioNode> = new Set();

  private safeTimeout(fn: () => void, delayMs: number): void {
    const tid = setTimeout(() => {
      this.timeouts.delete(tid);
      fn();
    }, delayMs);
    this.timeouts.add(tid);
  }

  private wireAutoDisconnect(
    osc: OscillatorNode,
    gain: GainNode,
    filter?: BiquadFilterNode,
    durationSec?: number
  ): void {
    this.activeNodes.add(osc);
    this.activeNodes.add(gain);
    if (filter) this.activeNodes.add(filter);

    let disconnected = false;
    let tid: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (disconnected) return;
      disconnected = true;

      if (tid !== null) {
        clearTimeout(tid);
        this.timeouts.delete(tid);
      }

      try {
        osc.onended = null;
      } catch {}
      try {
        osc.disconnect();
      } catch {}
      if (filter) {
        try {
          filter.disconnect();
        } catch {}
      }
      try {
        gain.disconnect();
      } catch {}

      this.activeNodes.delete(osc);
      this.activeNodes.delete(gain);
      if (filter) this.activeNodes.delete(filter);
    };

    osc.onended = cleanup;
    if (durationSec !== undefined && Number.isFinite(durationSec) && durationSec > 0) {
      tid = setTimeout(cleanup, Math.ceil((durationSec + 0.1) * 1000));
      this.timeouts.add(tid);
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playMeteorWhistleAndBoom(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    try {
      // Descending whistle oscillator
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(950, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.45);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.wireAutoDisconnect(osc, gain, undefined, 0.45);
      osc.start(now);
      osc.stop(now + 0.45);

      // Sub-bass detonation at touchdown
      this.safeTimeout(() => {
        this.playSubBassBoom(0.7, 55, 20);
      }, 450);
    } catch {
      // AudioContext failure gracefully ignored
    }
  }

  public playSuperNovaShockwave(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(80, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.28);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.linearRampToValueAtTime(0.35, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.wireAutoDisconnect(osc, gain, undefined, 0.28);
      osc.start(now);
      osc.stop(now + 0.28);

      this.safeTimeout(() => {
        this.playSubBassBoom(1.0, 90, 20);
      }, 280);
    } catch {}
  }

  public playSubBassBoom(duration: number = 0.8, startFreq: number = 65, endFreq: number = 25): void {
    // Mathematical defense against subnormal floats (1e-323): flush to zero & early return
    if (typeof duration === 'number' && Math.abs(duration) < 1e-8) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(10, endFreq), now + duration);

      gain.gain.setValueAtTime(0.75, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      this.wireAutoDisconnect(osc, gain, undefined, duration);
      osc.start(now);
      osc.stop(now + duration);
    } catch {}
  }

  public playChronoFreeze(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    try {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(200, now);
      filter.frequency.exponentialRampToValueAtTime(3200, now + 0.35);
      filter.Q.value = 8;

      gain.gain.setValueAtTime(0.4, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.35);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      this.wireAutoDisconnect(osc, gain, filter, 0.35);

      osc.start(now);
      osc.stop(now + 0.35);
    } catch {}
  }

  public playChronoTick(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1200, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.wireAutoDisconnect(osc, gain, undefined, 0.04);
      osc.start(now);
      osc.stop(now + 0.04);
    } catch {}
  }

  public playChronoResume(): void {
    this.playSubBassBoom(0.65, 120, 25);
  }

  private static readonly NUCLEAR_LAUNCH_FREQS: readonly number[] = Object.freeze([320, 440, 560, 680]);
  private static readonly AEGIS_CHIME_NOTES: readonly number[] = Object.freeze([523.25, 659.25, 783.99, 1046.50]); // C5 - E5 - G5 - C6
  private static readonly ULTIMATE_READY_NOTES: readonly number[] = Object.freeze([880, 1320, 1760]);

  public playNuclearLaunch(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      for (let idx = 0; idx < WebAudioSynth.NUCLEAR_LAUNCH_FREQS.length; idx++) {
        const freq = WebAudioSynth.NUCLEAR_LAUNCH_FREQS[idx];
        const now = ctx.currentTime + idx * 0.04;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.linearRampToValueAtTime(freq * 1.4, now + 0.07);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(gain);
        gain.connect(ctx.destination);
        this.wireAutoDisconnect(osc, gain, undefined, 0.07 + idx * 0.04);
        osc.start(now);
        osc.stop(now + 0.07);
      }
    } catch {}
  }

  public playCarpetDetonation(step: number = 0): void {
    const startFreq = Math.max(35, 80 - step * 8);
    this.playSubBassBoom(0.32, startFreq, 20);
  }

  public playAegisChime(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      for (let idx = 0; idx < WebAudioSynth.AEGIS_CHIME_NOTES.length; idx++) {
        const freq = WebAudioSynth.AEGIS_CHIME_NOTES[idx];
        const now = ctx.currentTime + idx * 0.06;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        this.wireAutoDisconnect(osc, gain, undefined, 0.35 + idx * 0.06);
        osc.start(now);
        osc.stop(now + 0.35);
      }
    } catch {}
  }

  public playAegisReflect(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1760, now);
      osc.frequency.exponentialRampToValueAtTime(2200, now + 0.15);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.wireAutoDisconnect(osc, gain, undefined, 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {}
  }

  public playUltimateReadyChime(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      for (let idx = 0; idx < WebAudioSynth.ULTIMATE_READY_NOTES.length; idx++) {
        const freq = WebAudioSynth.ULTIMATE_READY_NOTES[idx];
        const now = ctx.currentTime + idx * 0.08;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        this.wireAutoDisconnect(osc, gain, undefined, 0.25 + idx * 0.08);
        osc.start(now);
        osc.stop(now + 0.25);
      }
    } catch {}
  }

  public clearPendingNodes(): void {
    for (const tid of this.timeouts) {
      clearTimeout(tid);
    }
    this.timeouts.clear();

    for (const node of this.activeNodes) {
      try {
        const endedNode = node as unknown as { onended?: (() => void) | null };
        if ('onended' in node) {
          endedNode.onended = null;
        }
        const stoppableNode = node as unknown as { stop?: () => void };
        if ('stop' in node && typeof stoppableNode.stop === 'function') {
          try {
            stoppableNode.stop();
          } catch {}
        }
        node.disconnect();
      } catch {}
    }
    this.activeNodes.clear();
  }

  public stop(): void {
    this.clearPendingNodes();
  }

  public destroy(): void {
    this.clearPendingNodes();
    if (this.ctx) {
      try {
        this.ctx.close().catch(() => {});
      } catch {}
      this.ctx = null;
    }
  }

  public disconnect(): void {
    this.destroy();
  }
}

export const webAudioSynth = new WebAudioSynth();

/* ==============================================================================
 * PROCEDURAL VFX & GRAPHICS GENERATION HELPERS
 * ============================================================================== */

interface ISceneVfxPools {
  graphicsPool?: {
    acquire: () => Phaser.GameObjects.Graphics;
    release: (g: Phaser.GameObjects.Graphics) => void;
  };
  circlePool?: {
    acquire: () => Phaser.GameObjects.Arc;
    release: (c: Phaser.GameObjects.Arc) => void;
  };
  rectPool?: {
    acquire: () => Phaser.GameObjects.Rectangle;
    release: (r: Phaser.GameObjects.Rectangle) => void;
  };
  registerTransientVfxCleanup?: (cleanup: () => void) => (() => void) | undefined;
}

export interface PlayerLike {
  x: number;
  y: number;
  active?: boolean;
}

/**
 * Renders an animated targeting reticle on a grid tile before a meteor impact
 */
export function renderMeteorReticle(
  scene: Phaser.Scene,
  targetX: number,
  targetY: number,
  warningMs: number = 600,
  onImpact?: () => void
): Phaser.GameObjects.Graphics | null {
  if (!scene || !scene.add || !scene.time) return null;
  const scenePools = scene as unknown as ISceneVfxPools;
  const pool = scenePools.graphicsPool;
  const g: Phaser.GameObjects.Graphics | null = pool ? pool.acquire() : scene.add.graphics();
  if (!g) return null;
  if (typeof g.setActive === 'function') g.setActive(true);
  if (typeof g.setVisible === 'function') g.setVisible(true);
  if (typeof g.setAlpha === 'function') g.setAlpha(1);
  g.setDepth(20);

  const safeWarningMs = Number.isFinite(warningMs) && warningMs > 0 ? warningMs : 16;
  let elapsed = 0;
  let reticleReleased = false;
  let timer: Phaser.Time.TimerEvent | undefined;
  let unregisterCleanup: (() => void) | undefined;
  const releaseReticle = () => {
    if (reticleReleased) return;
    reticleReleased = true;
    unregisterCleanup?.();
    unregisterCleanup = undefined;
    if (timer) {
      const tRef = timer;
      timer = undefined;
      tRef.remove?.(false);
    }
    if (pool) {
      if ((scene as unknown as ISceneVfxPools).graphicsPool === pool) {
        pool.release(g);
      }
    } else {
      g.destroy();
    }
  };
  unregisterCleanup = scenePools.registerTransientVfxCleanup?.(releaseReticle);
  timer = scene.time.addEvent({
    delay: 16,
    repeat: Math.max(0, Math.floor(safeWarningMs / 16)),
    callback: () => {
      elapsed += 16;
      const progress = Math.min(1.0, elapsed / safeWarningMs);
      if (reticleReleased || !g || !g.active || (scene as unknown as { isGameOver?: boolean }).isGameOver) {
        releaseReticle();
        return;
      }
      g.clear();

      // Outer warning ring contracting to center
      const currentRadius = 32 * (1 - progress);
      g.lineStyle(2, 0xef4444, 0.85);
      g.strokeCircle(targetX, targetY, Math.max(2, currentRadius));

      // Rotating inner crosshair
      const angle = (elapsed / 1000) * Math.PI * 2;
      const crosshairLen = 14;
      g.lineStyle(1.5, 0xfbbf24, 0.9);
      g.beginPath();
      g.moveTo(targetX + Math.cos(angle) * crosshairLen, targetY + Math.sin(angle) * crosshairLen);
      g.lineTo(targetX - Math.cos(angle) * crosshairLen, targetY - Math.sin(angle) * crosshairLen);
      g.moveTo(
        targetX + Math.cos(angle + Math.PI / 2) * crosshairLen,
        targetY + Math.sin(angle + Math.PI / 2) * crosshairLen
      );
      g.lineTo(
        targetX - Math.cos(angle + Math.PI / 2) * crosshairLen,
        targetY - Math.sin(angle + Math.PI / 2) * crosshairLen
      );
      g.strokePath();

      // Pulsing center dot
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(targetX, targetY, 3);

      if (progress >= 1.0) {
        releaseReticle();
        if (onImpact) onImpact();
      }
    },
  });

  return g;
}

/**
 * Renders atmospheric meteor descent streak
 */
export function renderMeteorStreak(
  scene: Phaser.Scene,
  targetX: number,
  targetY: number,
  onTouchdown?: () => void
): void {
  if (!scene || !scene.add || !scene.tweens) return;

  const startX = targetX - 80;
  const startY = targetY - 260;
  const scenePools = scene as unknown as ISceneVfxPools;
  const cPool = scenePools.circlePool;

  const meteor = cPool ? cPool.acquire() : scene.add.circle(startX, startY, 9, 0xffedd5, 1.0);
  if (meteor) {
    if (typeof meteor.setStrokeStyle === 'function') meteor.setStrokeStyle(0, 0, 0);
    if (typeof meteor.setActive === 'function') meteor.setActive(true);
    if (typeof meteor.setVisible === 'function') meteor.setVisible(true);
    if (typeof meteor.setPosition === 'function') meteor.setPosition(startX, startY);
    if (typeof meteor.setRadius === 'function') meteor.setRadius(9);
    if (typeof meteor.setFillStyle === 'function') meteor.setFillStyle(0xffedd5, 1.0);
    if (typeof meteor.setAlpha === 'function') meteor.setAlpha(1);
    if (typeof meteor.setScale === 'function') meteor.setScale(1);
    if (typeof meteor.setDepth === 'function') meteor.setDepth(RENDER_DEPTH.EXPLOSIONS + 5);
  }

  // Flaming corona
  const corona = cPool ? cPool.acquire() : scene.add.circle(startX, startY, 16, 0xf97316, 0.6);
  if (corona) {
    if (typeof corona.setStrokeStyle === 'function') corona.setStrokeStyle(0, 0, 0);
    if (typeof corona.setActive === 'function') corona.setActive(true);
    if (typeof corona.setVisible === 'function') corona.setVisible(true);
    if (typeof corona.setPosition === 'function') corona.setPosition(startX, startY);
    if (typeof corona.setRadius === 'function') corona.setRadius(16);
    if (typeof corona.setFillStyle === 'function') corona.setFillStyle(0xf97316, 0.6);
    if (typeof corona.setAlpha === 'function') corona.setAlpha(0.6);
    if (typeof corona.setScale === 'function') corona.setScale(1);
    if (typeof corona.setDepth === 'function') corona.setDepth(RENDER_DEPTH.EXPLOSIONS + 5);
  }

  const primaryTarget = meteor ?? corona;
  if (!primaryTarget) {
    if (onTouchdown && !(scene as unknown as { isGameOver?: boolean }).isGameOver) {
      onTouchdown();
    }
    return;
  }

  let streakReleased = false;
  let streakTween: Phaser.Tweens.Tween | undefined;
  let unregisterStreak: (() => void) | undefined;
  const releaseStreak = () => {
    if (streakReleased) return;
    streakReleased = true;
    unregisterStreak?.();
    unregisterStreak = undefined;
    if (streakTween) {
      const tw = streakTween;
      streakTween = undefined;
      tw.stop?.();
    }
    scene.tweens?.killTweensOf?.(primaryTarget);
    const poolStillActive = cPool && (scene as unknown as ISceneVfxPools).circlePool === cPool;
    if (meteor) {
      if (cPool) {
        if (poolStillActive) cPool.release(meteor);
      } else {
        meteor.destroy();
      }
    }
    if (corona) {
      if (cPool) {
        if (poolStillActive) cPool.release(corona);
      } else {
        corona.destroy();
      }
    }
  };
  unregisterStreak = scenePools.registerTransientVfxCleanup?.(releaseStreak);

  streakTween = scene.tweens.add({
    targets: primaryTarget,
    x: targetX,
    y: targetY,
    duration: 280,
    ease: 'Quad.easeIn',
    onUpdate: () => {
      if (streakReleased) return;
      if (meteor && corona) {
        corona.x = meteor.x;
        corona.y = meteor.y;
      }
      // Spawn trail ember
      if (scene.tweens && Math.random() < 0.7 && meteor) {
        const ember = cPool ? cPool.acquire() : null;
        if (ember) {
          if (typeof ember.setStrokeStyle === 'function') ember.setStrokeStyle(0, 0, 0);
          const r = Math.floor(Math.random() * 4) + 2;
          ember.setActive(true).setVisible(true)
            .setPosition(meteor.x + (Math.random() - 0.5) * 8, meteor.y + (Math.random() - 0.5) * 8)
            .setRadius(r).setFillStyle(0xfbbf24, 0.8).setAlpha(0.8).setScale(1);
          ember.setDepth(RENDER_DEPTH.EXPLOSIONS + 5);
          let emberReleased = false;
          let unregisterEmber: (() => void) | undefined;
          const releaseEmber = () => {
            if (emberReleased) return;
            emberReleased = true;
            unregisterEmber?.();
            unregisterEmber = undefined;
            scene.tweens?.killTweensOf?.(ember);
            if (cPool) {
              if ((scene as unknown as ISceneVfxPools).circlePool === cPool) {
                cPool.release(ember);
              }
            } else {
              ember.destroy();
            }
          };
          unregisterEmber = scenePools.registerTransientVfxCleanup?.(releaseEmber);
          scene.tweens.add({
            targets: ember,
            alpha: 0,
            scale: 0.1,
            duration: 200,
            onComplete: releaseEmber,
            onStop: releaseEmber,
          });
        }
      }
    },
    onComplete: () => {
      streakTween = undefined;
      releaseStreak();
      if (typeof onTouchdown === 'function' && !(scene as unknown as { isGameOver?: boolean }).isGameOver) {
        onTouchdown();
      }
    },
    onStop: () => {
      streakTween = undefined;
      releaseStreak();
    },
  });
}

const SUPERNOVA_RING_COLORS: readonly [number, number, number] = Object.freeze([0xffffff, 0xfbbf24, 0xf43f5e]);

/**
 * Expanding Multi-Ring Chromatic Shockwave
 */
export function renderSuperNovaWave(
  scene: Phaser.Scene,
  centerX: number,
  centerY: number,
  maxRadius: number = 220,
  durationMs: number = 320
): void {
  if (!scene || !scene.add || !scene.tweens) return;
  const scenePools = scene as unknown as ISceneVfxPools;
  const pool = scenePools.graphicsPool;
  const g = pool ? pool.acquire() : scene.add.graphics();
  if (!g) return;
  if (typeof g.setActive === 'function') g.setActive(true);
  if (typeof g.setVisible === 'function') g.setVisible(true);
  if (typeof g.setAlpha === 'function') g.setAlpha(1);
  g.setDepth(RENDER_DEPTH.SHOCKWAVES);

  let waveReleased = false;
  let counterTween: Phaser.Tweens.Tween | undefined;
  let unregisterWave: (() => void) | undefined;
  const releaseWave = () => {
    if (waveReleased) return;
    waveReleased = true;
    unregisterWave?.();
    unregisterWave = undefined;
    if (counterTween) {
      const tw = counterTween;
      counterTween = undefined;
      tw.stop?.();
    }
    if (pool) {
      if ((scene as unknown as ISceneVfxPools).graphicsPool === pool) {
        pool.release(g);
      }
    } else {
      g.destroy();
    }
  };
  unregisterWave = scenePools.registerTransientVfxCleanup?.(releaseWave);

  counterTween = scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: durationMs,
    ease: 'Cubic.easeOut',
    onUpdate: (tween: Phaser.Tweens.Tween) => {
      const p = tween.getValue() ?? 0;
      if (waveReleased || !g || !g.active) return;
      g.clear();

      // Outer wave
      g.lineStyle(5 * (1 - p) + 0.5, SUPERNOVA_RING_COLORS[1], 0.9 * (1 - p));
      g.strokeCircle(centerX, centerY, p * maxRadius);

      // Inner white flash ring
      const pInner = Math.max(0, p - 0.15) / 0.85;
      g.lineStyle(3 * (1 - pInner) + 0.5, SUPERNOVA_RING_COLORS[0], 0.8 * (1 - pInner));
      g.strokeCircle(centerX, centerY, pInner * (maxRadius * 0.88));

      // Trailing magenta refraction ring
      const pOuter = Math.max(0, p - 0.3) / 0.7;
      g.lineStyle(2 * (1 - pOuter) + 0.5, SUPERNOVA_RING_COLORS[2], 0.7 * (1 - pOuter));
      g.strokeCircle(centerX, centerY, pOuter * (maxRadius * 0.7));
    },
    onComplete: () => {
      counterTween = undefined;
      releaseWave();
    },
    onStop: () => {
      counterTween = undefined;
      releaseWave();
    },
  });
}

/**
 * Global Chrono Freeze visual stasis tint and particles
 */
export function renderChronoStasisVFX(scene: Phaser.Scene, durationMs: number = 5000): { destroy: () => void } {
  if (!scene || !scene.add || !scene.time || !scene.scale) return { destroy: () => {} };

  const scenePools = scene as unknown as ISceneVfxPools;
  const rPool = scenePools.rectPool;
  const gPool = scenePools.graphicsPool;

  const overlay = rPool ? rPool.acquire() : scene.add.rectangle(
    scene.scale.width / 2,
    scene.scale.height / 2,
    scene.scale.width * 2,
    scene.scale.height * 2,
    0x0284c7,
    0.28
  );
  if (overlay) {
    if (typeof overlay.setStrokeStyle === 'function') overlay.setStrokeStyle(0, 0, 0);
    if (typeof overlay.setActive === 'function') overlay.setActive(true);
    if (typeof overlay.setVisible === 'function') overlay.setVisible(true);
    if (typeof overlay.setPosition === 'function') overlay.setPosition(scene.scale.width / 2, scene.scale.height / 2);
    if (typeof overlay.setSize === 'function') overlay.setSize(scene.scale.width * 2, scene.scale.height * 2);
    if (typeof overlay.setFillStyle === 'function') overlay.setFillStyle(0x0284c7, 0.28);
    if (typeof overlay.setAlpha === 'function') overlay.setAlpha(0.28);
    if (typeof overlay.setScrollFactor === 'function') overlay.setScrollFactor(0);
    if (typeof overlay.setDepth === 'function') overlay.setDepth(RENDER_DEPTH.SCREEN_OVERLAY);
  }

  // Vignette border
  const border = gPool ? gPool.acquire() : scene.add.graphics();
  if (border) {
    if (typeof border.setActive === 'function') border.setActive(true);
    if (typeof border.setVisible === 'function') border.setVisible(true);
    if (typeof border.setAlpha === 'function') border.setAlpha(1);
    if (typeof border.setScrollFactor === 'function') border.setScrollFactor(0);
    if (typeof border.setDepth === 'function') border.setDepth(RENDER_DEPTH.SCREEN_OVERLAY);
    if (typeof border.clear === 'function') border.clear();
    if (typeof border.lineStyle === 'function') border.lineStyle(6, 0x38bdf8, 0.75);
    if (typeof border.strokeRect === 'function') border.strokeRect(4, 4, scene.scale.width - 8, scene.scale.height - 8);
  }

  let cleanedUp = false;
  let delayedTimer: Phaser.Time.TimerEvent | undefined;
  let unregisterCleanup: (() => void) | undefined;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    unregisterCleanup?.();
    unregisterCleanup = undefined;
    if (delayedTimer && typeof delayedTimer.remove === 'function') {
      delayedTimer.remove(false);
      delayedTimer = undefined;
    }
    if (overlay) {
      if (rPool) {
        if ((scene as unknown as ISceneVfxPools).rectPool === rPool) {
          rPool.release(overlay);
        }
      } else {
        overlay.destroy();
      }
    }
    if (border) {
      if (gPool) {
        if ((scene as unknown as ISceneVfxPools).graphicsPool === gPool) {
          gPool.release(border);
        }
      } else {
        border.destroy();
      }
    }
  };
  unregisterCleanup = scenePools.registerTransientVfxCleanup?.(cleanup);

  delayedTimer = scene.time?.delayedCall ? scene.time.delayedCall(durationMs, cleanup) : undefined;

  return { destroy: cleanup };
}

/**
 * Renders a lingering scorched ground decal on a tile
 */
export function renderScorchDecal(
  scene: Phaser.Scene,
  x: number,
  y: number,
  durationMs: number = 2000
): void {
  if (!scene || !scene.add || !scene.tweens) return;
  const scenePools = scene as unknown as ISceneVfxPools;
  const pool = scenePools.graphicsPool;
  const decal = pool ? pool.acquire() : scene.add.graphics();
  if (!decal) return;
  if (typeof decal.setActive === 'function') decal.setActive(true);
  if (typeof decal.setVisible === 'function') decal.setVisible(true);
  decal.setDepth(2); // Just above floor tiles
  decal.clear();
  decal.setAlpha(1);
  decal.fillStyle(0x18181b, 0.38);
  decal.fillCircle(x, y, 16);

  // Inner charred crackle (clamped <= 0.40 to prevent floor occlusion)
  decal.fillStyle(0x7f1d1d, 0.28);
  decal.fillCircle(x, y, 9);

  let decalReleased = false;
  let unregisterDecal: (() => void) | undefined;
  const releaseDecal = () => {
    if (decalReleased) return;
    decalReleased = true;
    unregisterDecal?.();
    unregisterDecal = undefined;
    scene.tweens?.killTweensOf?.(decal);
    if (pool) {
      if ((scene as unknown as ISceneVfxPools).graphicsPool === pool) {
        pool.release(decal);
      }
    } else {
      decal.destroy();
    }
  };
  unregisterDecal = scenePools.registerTransientVfxCleanup?.(releaseDecal);

  scene.tweens.add({
    targets: decal,
    alpha: 0,
    duration: durationMs,
    ease: 'Quad.easeOut',
    onComplete: releaseDecal,
    onStop: releaseDecal,
  });
}

/**
 * Renders Aegis Overdrive orbiting sacred polyhedral barrier around player
 */
export function createAegisDomeVisual(
  scene: Phaser.Scene,
  player: PlayerLike
): { update: (remainingMs: number) => void; destroy: () => void } {
  if (!scene || !scene.add) return { update: () => {}, destroy: () => {} };

  const scenePools = scene as unknown as ISceneVfxPools;
  const pool = scenePools.graphicsPool;
  const g = pool ? pool.acquire() : scene.add.graphics();
  if (!g) return { update: () => {}, destroy: () => {} };
  if (typeof g.setActive === 'function') g.setActive(true);
  if (typeof g.setVisible === 'function') g.setVisible(true);
  if (typeof g.setAlpha === 'function') g.setAlpha(1);
  g.setDepth(15);

  let angle = 0;
  let domeDestroyed = false;
  let unregisterDome: (() => void) | undefined;

  const destroy = () => {
    if (domeDestroyed) return;
    domeDestroyed = true;
    unregisterDome?.();
    unregisterDome = undefined;
    if (g) {
      if (pool) {
        if ((scene as unknown as ISceneVfxPools).graphicsPool === pool) {
          pool.release(g);
        }
      } else {
        g.destroy();
      }
    }
  };
  unregisterDome = scenePools.registerTransientVfxCleanup?.(destroy);

  const update = (remainingMs: number) => {
    if (!g || !g.active || !player || !player.active) return;
    g.clear();

    if (remainingMs <= 0) {
      destroy();
      return;
    }

    angle += 0.05;
    const px = player.x;
    const py = player.y;
    const radius = 26;

    // Outer revolving hexagon
    g.lineStyle(2.5, 0xfbbf24, 0.85);
    g.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = angle + (i * Math.PI) / 3;
      const hx = px + Math.cos(a) * radius;
      const hy = py + Math.sin(a) * radius;
      if (i === 0) g.moveTo(hx, hy);
      else g.lineTo(hx, hy);
    }
    g.strokePath();

    // Inner pulsating energy shield
    const pulseAlpha = 0.2 + 0.15 * Math.sin(angle * 3);
    g.fillStyle(0x38bdf8, pulseAlpha);
    g.fillCircle(px, py, radius - 2);

    // 4 orbital light motes
    for (let i = 0; i < 4; i++) {
      const moteAngle = -angle * 1.5 + (i * Math.PI) / 2;
      const mx = px + Math.cos(moteAngle) * (radius + 4);
      const my = py + Math.sin(moteAngle) * (radius + 4);
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(mx, my, 2.5);
    }
  };

  return { update, destroy };
}
