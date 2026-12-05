/**
 * CrisisManager.ts — 3-Stage FSM, Threat Meter & Objective Orchestrator
 *
 * Manages all 6 Stellaris-Style Crises, hazard indexing, threat metrics,
 * and interface contracts with GameScene and Situation Log HUD.
 */

import {
  CrisisType,
  CrisisStage,
} from './CrisisTypes.ts';
import type {
  CrisisStatus,
  HazardTile,
  SituationLogState,
  SerializedCrisisState,
  CrisisObjective,
  ICrisis,
} from './CrisisTypes.ts';
import type { IGameEventEmitter } from './SituationLog.ts';
export type { IGameEventEmitter };
import { RelicId } from '../progression/ProgressionTypes.ts';
import { VoidCrisis } from './VoidCrisis.ts';

export interface CrisisResolutionReward {
  crisisType: CrisisType;
  scoreAwarded: number;
  relicReward: RelicId;
  starCandies: number;
  cosmicEssence: number;
}
import { ClockworkCrisis } from './ClockworkCrisis.ts';
import { OrbitalCrisis } from './OrbitalCrisis.ts';
import { SolarFlareCrisis } from './SolarFlareCrisis.ts';
import { LavaCrisis } from './LavaCrisis.ts';
import { RiftCrisis } from './RiftCrisis.ts';
import { PsychicCrisis } from './PsychicCrisis.ts';

const STAGE_NAMES: Record<CrisisStage, string> = Object.freeze({
  [CrisisStage.INACTIVE]: 'Inactive',
  [CrisisStage.WHISPERS]: 'Stage 1: Whispers (Buildup)',
  [CrisisStage.OUTBREAK]: 'Stage 2: Outbreak (Escalation)',
  [CrisisStage.CLIMAX]: 'Stage 3: Climax (Resolution)',
  [CrisisStage.RESOLVED]: 'Stabilized (Victory)',
  [CrisisStage.FAILED]: 'Catastrophic Collapse (Failed)',
});

const CRISIS_REWARDS: Readonly<Record<CrisisType, Readonly<CrisisResolutionReward>>> = Object.freeze({
  [CrisisType.PASTEL_VOID]: Object.freeze({
    crisisType: CrisisType.PASTEL_VOID,
    scoreAwarded: 5000,
    relicReward: RelicId.VOID_SINGULARITY_LENS,
    starCandies: 35,
    cosmicEssence: 15,
  }),
  [CrisisType.CLOCKWORK_REBELLION]: Object.freeze({
    crisisType: CrisisType.CLOCKWORK_REBELLION,
    scoreAwarded: 5000,
    relicReward: RelicId.CLOCKWORK_SPRING,
    starCandies: 35,
    cosmicEssence: 15,
  }),
  [CrisisType.ORBITAL_BOMBARDMENT]: Object.freeze({
    crisisType: CrisisType.ORBITAL_BOMBARDMENT,
    scoreAwarded: 5000,
    relicReward: RelicId.ORBITAL_TARGETING_CORE,
    starCandies: 35,
    cosmicEssence: 15,
  }),
  [CrisisType.SOLAR_FLARES]: Object.freeze({
    crisisType: CrisisType.SOLAR_FLARES,
    scoreAwarded: 5000,
    relicReward: RelicId.SOLAR_CAPACITOR,
    starCandies: 35,
    cosmicEssence: 15,
  }),
  [CrisisType.CREEPING_LAVA]: Object.freeze({
    crisisType: CrisisType.CREEPING_LAVA,
    scoreAwarded: 5000,
    relicReward: RelicId.PYROCLASTIC_PRISM,
    starCandies: 35,
    cosmicEssence: 15,
  }),
  [CrisisType.DIMENSIONAL_RIFTS]: Object.freeze({
    crisisType: CrisisType.DIMENSIONAL_RIFTS,
    scoreAwarded: 5000,
    relicReward: RelicId.QUANTUM_WARP_PRISM,
    starCandies: 35,
    cosmicEssence: 15,
  }),
  [CrisisType.PSYCHIC_INVASION]: Object.freeze({
    crisisType: CrisisType.PSYCHIC_INVASION,
    scoreAwarded: 5000,
    relicReward: RelicId.PSIONIC_FEEDBACK_CRYSTAL,
    starCandies: 35,
    cosmicEssence: 15,
  }),
});

export class CrisisManager {
  private crisesRegistry: Map<CrisisType, ICrisis> = new Map();
  private readonly _registeredTypes: CrisisType[] = [];
  private readonly _registeredInstances: ICrisis[] = [];
  private readonly _candidateTypes: CrisisType[] = [];
  private activeCrisis: ICrisis | null = null;
  private totalCrisesResolved: number = 0;
  private hasCountedResolution: boolean = false;
  private hasEmittedFailure: boolean = false;
  private previousStage: CrisisStage = CrisisStage.INACTIVE;

  // Robust Event Decoupling & Emitter Bridge
  private eventEmitter: IGameEventEmitter | null = null;
  private readonly listeners: Map<string, Set<(payload: unknown) => void>> = new Map();

  // Pre-allocated empty arrays and status objects to guarantee Zero-GC
  private readonly emptyObjectives: CrisisObjective[] = [];
  private readonly emptyHazardTiles: HazardTile[] = [];

  private readonly cachedDefaultStatus: CrisisStatus = {
    isActive: false,
    crisisType: null,
    stage: CrisisStage.INACTIVE,
    threatMeter: 0,
    threatTrend: 'stable',
    stageElapsedMs: 0,
    stageDurationMs: 0,
    stageRemainingMs: 0,
    objectives: this.emptyObjectives,
    activeAlert: null,
    hazardTileCount: 0,
    isVictorious: false,
    isDefeated: false,
    summary: 'No active crisis',
  };

  private readonly cachedSituationLogState: SituationLogState = {
    isActive: false,
    crisisId: '',
    crisisName: '',
    crisisIcon: '',
    themeColor: '#6B7280',
    stage: CrisisStage.INACTIVE,
    stageName: 'Inactive',
    threatLevel: 0,
    threatTrend: 'stable',
    stageRemainingMs: 0,
    totalDurationMs: 0,
    elapsedMs: 0,
    objectives: this.emptyObjectives,
    activeAlert: null,
    hazardCount: 0,
    statusDescription: 'No active planetary crisis detected.',
    isVictorious: false,
    isDefeated: false,
  };

  constructor(eventEmitter: IGameEventEmitter | null = null) {
    this.eventEmitter = eventEmitter;
    this.registerCrises();
  }

  public setEventEmitter(emitter: IGameEventEmitter | null): void {
    this.eventEmitter = emitter;
  }

  public getEventEmitter(): IGameEventEmitter | null {
    return this.eventEmitter;
  }

  public on(event: string, listener: (payload: unknown) => void): this {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener);
    return this;
  }

  public off(event: string, listener: (payload: unknown) => void): this {
    const set = this.listeners.get(event);
    if (set) {
      set.delete(listener);
      if (set.size === 0) {
        this.listeners.delete(event);
      }
    }
    return this;
  }

  public removeAllListeners(event?: string): this {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
    return this;
  }

  private hasAnyListener(event: string): boolean {
    const set = this.listeners.get(event);
    if (set && set.size > 0) return true;
    const extEvents = this.eventEmitter?.events as
      | { listenerCount?: (ev: string) => number; emit?: (ev: string, payload?: unknown) => void }
      | undefined;
    if (extEvents) {
      if (typeof extEvents.listenerCount === 'function') {
        return extEvents.listenerCount(event) > 0;
      }
      return true;
    }
    return false;
  }

  public emit(event: string, payload?: unknown): void {
    const set = this.listeners.get(event);
    if (set) {
      for (const listener of set) {
        try {
          listener(payload);
        } catch {}
      }
    }
    if (this.eventEmitter && this.eventEmitter.events) {
      try {
        this.eventEmitter.events.emit(event, payload);
      } catch {}
    }
  }

  private registerCrisisInstance(type: CrisisType, instance: ICrisis): void {
    this.crisesRegistry.set(type, instance);
    this._registeredTypes.push(type);
    this._registeredInstances.push(instance);
  }

  private registerCrises(): void {
    this.registerCrisisInstance(CrisisType.PASTEL_VOID, new VoidCrisis());
    this.registerCrisisInstance(CrisisType.CLOCKWORK_REBELLION, new ClockworkCrisis());
    this.registerCrisisInstance(CrisisType.ORBITAL_BOMBARDMENT, new OrbitalCrisis());
    this.registerCrisisInstance(CrisisType.SOLAR_FLARES, new SolarFlareCrisis());
    this.registerCrisisInstance(CrisisType.CREEPING_LAVA, new LavaCrisis());
    this.registerCrisisInstance(CrisisType.DIMENSIONAL_RIFTS, new RiftCrisis());
    this.registerCrisisInstance(CrisisType.PSYCHIC_INVASION, new PsychicCrisis());
  }

  public triggerCrisis(type: CrisisType): void {
    // If a crisis is already active, reset it cleanly before triggering new one
    if (this.activeCrisis) {
      this.activeCrisis.reset();
    }

    const crisis = this.crisesRegistry.get(type);
    if (!crisis) {
      throw new Error(`Unknown crisis type: ${type}`);
    }

    this.hasCountedResolution = false;
    this.hasEmittedFailure = false;
    this.activeCrisis = crisis;
    this.activeCrisis.init();
    this.previousStage = CrisisStage.WHISPERS;
    if (this.hasAnyListener('crisis-triggered')) {
      this.emit('crisis-triggered', { crisisType: type, crisisName: crisis.name });
    }
  }

  public getStatus(): CrisisStatus {
    return this.activeCrisis ? this.activeCrisis.getStatus() : this.cachedDefaultStatus;
  }

  public update(deltaMs: number, playerPos?: { r: number; c: number; x?: number; y?: number }): CrisisStatus {
    if (!this.activeCrisis) {
      return this.cachedDefaultStatus;
    }

    this.activeCrisis.update(deltaMs, playerPos);
    const status = this.activeCrisis.getStatus();

    if (status.stage !== this.previousStage) {
      const prevStage = this.previousStage;
      this.previousStage = status.stage;
      if (this.hasAnyListener('crisis-stage-changed')) {
        this.emit('crisis-stage-changed', {
          crisisType: status.crisisType,
          stage: status.stage,
          previousStage: prevStage,
        });
      }
    }

    if (status.isVictorious && status.stage === CrisisStage.RESOLVED) {
      if (!this.hasCountedResolution) {
        this.totalCrisesResolved++;
        this.hasCountedResolution = true;
        if (this.hasAnyListener('crisis-resolved')) {
          const reward = status.crisisType ? this.getCrisisReward(status.crisisType) : null;
          this.emit('crisis-resolved', {
            crisisType: status.crisisType,
            totalCrisesResolved: this.totalCrisesResolved,
            scoreAwarded: reward?.scoreAwarded ?? 5000,
            relicReward: reward?.relicReward ?? RelicId.VOID_SINGULARITY_LENS,
            starCandies: reward?.starCandies ?? 35,
            cosmicEssence: reward?.cosmicEssence ?? 15,
          });
        }
      }
    } else if (status.isDefeated && status.stage === CrisisStage.FAILED) {
      if (!this.hasEmittedFailure) {
        this.hasEmittedFailure = true;
        if (this.hasAnyListener('crisis-failed')) {
          this.emit('crisis-failed', {
            crisisType: status.crisisType,
          });
        }
      }
    }

    return status;
  }

  public resolveObjective(objectiveId: string, value?: number): void {
    if (this.activeCrisis) {
      this.activeCrisis.resolveObjective(objectiveId, value);
      if (this.hasAnyListener('crisis-objective-resolved')) {
        this.emit('crisis-objective-resolved', { objectiveId, value });
      }
    }
  }

  public handleBombBlast(r: number, c: number, radius: number = 1): void {
    if (this.activeCrisis) {
      this.activeCrisis.handleBombBlast(r, c, radius);
      if (this.hasAnyListener('crisis-bomb-blast')) {
        this.emit('crisis-bomb-blast', { r, c, radius });
      }
    }
  }

  public onBombBlast(r: number, c: number, radius: number = 1): void {
    this.handleBombBlast(r, c, radius);
  }

  public dispelPsionicIllusionAt(r: number, c: number): boolean {
    if (this.activeCrisis && this.activeCrisis.id === CrisisType.PSYCHIC_INVASION) {
      const psychic = this.activeCrisis as PsychicCrisis;
      if (typeof psychic.dispelIllusionAt === 'function') {
        return psychic.dispelIllusionAt(r, c);
      }
    }
    return false;
  }

  public getActiveHazardTiles(): HazardTile[] {
    return this.activeCrisis ? this.activeCrisis.getActiveHazardTiles() : this.emptyHazardTiles;
  }

  public isTileHazardous(r: number, c: number): boolean {
    return this.activeCrisis ? this.activeCrisis.isTileHazardous(r, c) : false;
  }

  public getHazardAt(r: number, c: number): HazardTile | null {
    return this.activeCrisis ? this.activeCrisis.getHazardAt(r, c) : null;
  }

  public getActiveCrisis(): ICrisis | null {
    return this.activeCrisis;
  }

  public isCrisisActive(): boolean {
    return this.activeCrisis !== null && this.activeCrisis.getStage() !== CrisisStage.INACTIVE;
  }

  public getCurrentCrisisType(): CrisisType | null {
    return this.activeCrisis ? this.activeCrisis.id : null;
  }

  public getStage(): CrisisStage {
    return this.activeCrisis ? this.activeCrisis.getStage() : CrisisStage.INACTIVE;
  }

  public getThreatMeter(): number {
    return this.activeCrisis ? this.activeCrisis.getThreat() : 0;
  }

  public getThreat(): number {
    return this.getThreatMeter();
  }

  public setThreat(value: number): void {
    if (this.activeCrisis) {
      if (typeof this.activeCrisis.setThreat === 'function') {
        this.activeCrisis.setThreat(value);
      }
      if (this.hasAnyListener('crisis-threat-changed')) {
        const newThreat = this.getThreatMeter();
        this.emit('crisis-threat-changed', {
          crisisType: this.activeCrisis.id,
          threatMeter: newThreat,
        });
      }
    }
  }

  public setThreatMeter(value: number): void {
    this.setThreat(value);
  }

  public adjustThreat(delta: number): void {
    if (this.activeCrisis) {
      if (typeof this.activeCrisis.adjustThreat === 'function') {
        this.activeCrisis.adjustThreat(delta);
      }
      if (this.hasAnyListener('crisis-threat-changed')) {
        const newThreat = this.getThreatMeter();
        this.emit('crisis-threat-changed', {
          crisisType: this.activeCrisis.id,
          threatMeter: newThreat,
        });
      }
    }
  }

  public adjustThreatMeter(delta: number): void {
    this.adjustThreat(delta);
  }

  public getRegisteredCrisisTypes(): CrisisType[] {
    return [...this._registeredTypes];
  }

  public hasCrisis(type: CrisisType): boolean {
    return this.crisesRegistry.has(type);
  }

  public getCrisis(type: CrisisType): ICrisis | undefined {
    return this.crisesRegistry.get(type);
  }

  public triggerRandomCrisis(excludeCurrent: boolean = true): CrisisType {
    this._candidateTypes.length = 0;
    const currentId = excludeCurrent && this.activeCrisis ? this.activeCrisis.id : null;
    for (let i = 0; i < this._registeredTypes.length; i++) {
      const t = this._registeredTypes[i];
      if (t !== currentId) {
        this._candidateTypes.push(t);
      }
    }
    const pool = this._candidateTypes.length > 0 ? this._candidateTypes : this._registeredTypes;
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? CrisisType.PASTEL_VOID;
    this.triggerCrisis(chosen);
    return chosen;
  }

  public getTotalCrisesResolved(): number {
    return this.totalCrisesResolved;
  }

  public getCrisisReward(type: CrisisType): CrisisResolutionReward {
    const cached = CRISIS_REWARDS[type];
    if (cached) return cached;
    return {
      crisisType: type,
      scoreAwarded: 5000,
      relicReward: RelicId.VOID_SINGULARITY_LENS,
      starCandies: 35,
      cosmicEssence: 15,
    };
  }

  public resolveCrisis(victoryMessage?: string): void {
    if (this.activeCrisis) {
      const type = this.activeCrisis.id;
      this.activeCrisis.resolveCrisis(victoryMessage);
      if (!this.hasCountedResolution) {
        this.totalCrisesResolved++;
        this.hasCountedResolution = true;
        if (this.hasAnyListener('crisis-resolved')) {
          const reward = this.getCrisisReward(type);
          this.emit('crisis-resolved', {
            crisisType: type,
            totalCrisesResolved: this.totalCrisesResolved,
            scoreAwarded: reward.scoreAwarded,
            relicReward: reward.relicReward,
            starCandies: reward.starCandies,
            cosmicEssence: reward.cosmicEssence,
          });
        }
      }
    }
  }

  public stopCrisis(result: 'resolved' | 'failed' | 'reset' = 'reset', message?: string): void {
    if (!this.activeCrisis) return;

    const type = this.activeCrisis.id;
    if (result === 'resolved') {
      this.activeCrisis.resolveCrisis(message);
      if (!this.hasCountedResolution) {
        this.totalCrisesResolved++;
        this.hasCountedResolution = true;
        if (this.hasAnyListener('crisis-resolved')) {
          const reward = this.getCrisisReward(type);
          this.emit('crisis-resolved', {
            crisisType: type,
            totalCrisesResolved: this.totalCrisesResolved,
            scoreAwarded: reward.scoreAwarded,
            relicReward: reward.relicReward,
            starCandies: reward.starCandies,
            cosmicEssence: reward.cosmicEssence,
          });
        }
      }
    } else if (result === 'failed') {
      this.activeCrisis.failCrisis(message);
      if (!this.hasEmittedFailure) {
        this.hasEmittedFailure = true;
        if (this.hasAnyListener('crisis-failed')) {
          this.emit('crisis-failed', {
            crisisType: type,
          });
        }
      }
    } else {
      this.activeCrisis.reset();
      if (this.hasAnyListener('crisis-reset')) {
        this.emit('crisis-reset', null);
      }
    }
    this.activeCrisis = null;
    this.hasEmittedFailure = false;
    this.previousStage = CrisisStage.INACTIVE;
  }

  public reset(): void {
    if (this.activeCrisis) {
      this.activeCrisis.reset();
      this.activeCrisis = null;
    }
    for (let i = 0; i < this._registeredInstances.length; i++) {
      this._registeredInstances[i].reset();
    }
    this.totalCrisesResolved = 0;
    this.hasCountedResolution = false;
    this.hasEmittedFailure = false;
    this.previousStage = CrisisStage.INACTIVE;
    this.emit('crisis-reset', null);
  }

  public destroy(): void {
    this.reset();
    this.listeners.clear();
    this.eventEmitter = null;
  }

  public serialize(): SerializedCrisisState | null {
    if (!this.activeCrisis || this.activeCrisis.getStage() === CrisisStage.INACTIVE) {
      if (this.totalCrisesResolved > 0) {
        return {
          crisisType: null,
          stage: CrisisStage.INACTIVE,
          stageElapsedMs: 0,
          stageDurationMs: 0,
          threatMeter: 0,
          threatTrend: 'stable',
          objectives: [],
          activeAlert: null,
          hazardTiles: [],
          totalCrisesResolved: this.totalCrisesResolved,
          isVictorious: false,
          isDefeated: false,
        };
      }
      return null;
    }

    if (this.activeCrisis.serialize) {
      const serialized = this.activeCrisis.serialize();
      serialized.totalCrisesResolved = this.totalCrisesResolved;
      return serialized;
    }

    // Fallback if crisis does not implement serialize
    const status = this.activeCrisis.getStatus();
    return {
      crisisType: this.activeCrisis.id,
      stage: status.stage,
      stageElapsedMs: status.stageElapsedMs,
      stageDurationMs: status.stageDurationMs,
      threatMeter: status.threatMeter,
      threatTrend: status.threatTrend,
      objectives: [...status.objectives],
      activeAlert: status.activeAlert ? { ...status.activeAlert } : null,
      hazardTiles: this.getActiveHazardTiles().map((h) => ({ ...h })),
      totalCrisesResolved: this.totalCrisesResolved,
      isVictorious: status.isVictorious,
      isDefeated: status.isDefeated,
    };
  }

  public deserialize(saved: Partial<SerializedCrisisState> | null): boolean {
    if (!saved || typeof saved !== 'object') {
      this.reset();
      return true;
    }

    if (typeof saved.totalCrisesResolved === 'number' && Number.isFinite(saved.totalCrisesResolved)) {
      this.totalCrisesResolved = Math.max(0, Math.floor(saved.totalCrisesResolved));
    }

    if (!saved.crisisType || saved.stage === CrisisStage.INACTIVE) {
      if (this.activeCrisis) {
        this.activeCrisis.reset();
        this.activeCrisis = null;
      }
      this.previousStage = CrisisStage.INACTIVE;
      this.hasCountedResolution = false;
      this.hasEmittedFailure = false;
      return true;
    }

    const crisis = this.crisesRegistry.get(saved.crisisType);
    if (!crisis) {
      console.warn(`CrisisManager.deserialize: Unknown crisis type "${saved.crisisType}"`);
      return false;
    }

    if (this.activeCrisis && this.activeCrisis !== crisis) {
      this.activeCrisis.reset();
    }

    this.activeCrisis = crisis;
    if (this.activeCrisis.deserialize) {
      this.activeCrisis.deserialize(saved);
    } else {
      this.activeCrisis.init();
    }

    this.previousStage = this.activeCrisis.getStage();
    this.hasCountedResolution = Boolean(saved.isVictorious && saved.stage === CrisisStage.RESOLVED);
    this.hasEmittedFailure = Boolean(saved.isDefeated && saved.stage === CrisisStage.FAILED);
    return true;
  }


  public getSituationLogState(): SituationLogState {
    const s = this.cachedSituationLogState;
    if (!this.activeCrisis || this.activeCrisis.getStage() === CrisisStage.INACTIVE) {
      s.isActive = false;
      s.crisisId = '';
      s.crisisName = '';
      s.crisisIcon = '';
      s.themeColor = '#6B7280';
      s.stage = CrisisStage.INACTIVE;
      s.stageName = 'Inactive';
      s.threatLevel = 0;
      s.threatTrend = 'stable';
      s.stageRemainingMs = 0;
      s.totalDurationMs = 0;
      s.elapsedMs = 0;
      s.objectives = this.emptyObjectives;
      s.activeAlert = null;
      s.hazardCount = 0;
      s.statusDescription = 'No active planetary crisis detected.';
      s.isVictorious = false;
      s.isDefeated = false;
      return s;
    }

    const status = this.activeCrisis.getStatus();
    s.isActive = true;
    s.crisisId = status.crisisType || '';
    s.crisisName = this.activeCrisis.name;
    s.crisisIcon = this.activeCrisis.icon;
    s.themeColor = this.activeCrisis.themeColor;
    s.stage = status.stage;
    s.stageName = STAGE_NAMES[status.stage] || status.stage;
    s.threatLevel = typeof status.threatMeter === 'number' && Number.isFinite(status.threatMeter)
      ? Math.round(status.threatMeter)
      : 0;
    s.threatTrend = status.threatTrend;
    s.stageRemainingMs = status.stageRemainingMs;
    s.totalDurationMs = status.stageDurationMs;
    s.elapsedMs = status.stageElapsedMs;
    s.objectives = status.objectives;
    s.activeAlert = status.activeAlert;
    s.hazardCount = status.hazardTileCount;
    s.statusDescription = status.summary;
    s.isVictorious = status.isVictorious;
    s.isDefeated = status.isDefeated;
    return s;
  }

  private getDefaultStatus(): CrisisStatus {
    return this.cachedDefaultStatus;
  }
}
