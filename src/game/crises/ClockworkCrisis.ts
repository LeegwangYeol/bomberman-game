/**
 * ClockworkCrisis.ts — Clockwork Toy Rebellion (Stellaris Crisis 2)
 *
 * Reinforced Brass Cogs, Row 6 & Col 7 Conveyor Belts, Periodic EMP Pulses,
 * and 4-Conduit Synchronized Dynamo Overload within 1.5s window.
 */

import { BaseCrisis } from './BaseCrisis.ts';
import { CrisisType, CrisisStage, HazardType } from './CrisisTypes.ts';
import { ROWS, COLS } from '../pathfinding.ts';
import { ClockworkCrisisAudio } from './ClockworkCrisisAudio.ts';

export interface DynamoConduit {
  r: number;
  c: number;
  isHit: boolean;
  hitTimestampMs: number;
}

export class ClockworkCrisis extends BaseCrisis {
  public static readonly CONVEYOR_ROW = 6;
  public static readonly CONVEYOR_COL = 7;
  public static readonly CONVEYOR_SPEED_PX = 80; // 80 px/s

  public static readonly DYNAMO_CONDUITS: { r: number; c: number }[] = [
    { r: 5, c: 7 }, // North of Titan
    { r: 7, c: 7 }, // South of Titan
    { r: 6, c: 6 }, // West of Titan
    { r: 6, c: 8 }, // East of Titan
  ];

  public static readonly COG_POSITIONS: { r: number; c: number }[] = [
    { r: 2, c: 2 },
    { r: 2, c: 12 },
    { r: 4, c: 4 },
    { r: 4, c: 10 },
    { r: 8, c: 4 },
    { r: 8, c: 10 },
    { r: 10, c: 2 },
    { r: 10, c: 12 },
  ];

  public static readonly SYNCHRO_TOLERANCE_MS = 1500; // 1.5s window for 4-way overload

  public empIntervalMs: number = 14000;
  public empTimerMs: number = 0;
  public empWarningMs: number = 2500;
  public isEmpWarningActive: boolean = false;
  public totalEmpPulsesFired: number = 0;
  public empPulseRestoreRemainingMs: number = 0;

  // Dynamo Overload tracking
  public conduits: DynamoConduit[] = [];
  public overloadWindowTimerMs: number = 0;
  public isOverloadWindowActive: boolean = false;
  public bonusBombSlotsGranted: boolean = false;
  private readonly _obj0 = {
    id: 'survive_emp',
    title: 'Mechanical Overhaul',
    description: 'Survive conveyor belts and EMP pulses',
    targetCount: 3,
    currentCount: 0,
    isCompleted: false,
  };
  private readonly _obj1 = {
    id: 'dynamo_overload',
    title: 'Dynamo Overload',
    description: 'Execute synchronized 4-bomb blast across all 4 Dynamo conduits within 1.5s (0/4)',
    targetCount: 4,
    currentCount: 0,
    isCompleted: false,
  };

  constructor() {
    super(CrisisType.CLOCKWORK_REBELLION);
    this.resetConduitsInPlace();
  }

  private resetDefaultObjectives(): void {
    this._obj0.id = 'survive_emp';
    this._obj0.title = 'Mechanical Overhaul';
    this._obj0.description = 'Survive conveyor belts and EMP pulses';
    this._obj0.targetCount = 3;
    this._obj0.currentCount = 0;
    this._obj0.isCompleted = false;

    this._obj1.id = 'dynamo_overload';
    this._obj1.title = 'Dynamo Overload';
    this._obj1.description = 'Execute synchronized 4-bomb blast across all 4 Dynamo conduits within 1.5s (0/4)';
    this._obj1.targetCount = 4;
    this._obj1.currentCount = 0;
    this._obj1.isCompleted = false;

    this.objectives.length = 0;
    this.objectives.push(this._obj0, this._obj1);
  }

  private resetConduitsInPlace(): void {
    if (this.conduits.length === ClockworkCrisis.DYNAMO_CONDUITS.length) {
      for (let i = 0; i < ClockworkCrisis.DYNAMO_CONDUITS.length; i++) {
        const src = ClockworkCrisis.DYNAMO_CONDUITS[i];
        const dst = this.conduits[i];
        dst.r = src.r;
        dst.c = src.c;
        dst.isHit = false;
        dst.hitTimestampMs = 0;
      }
    } else {
      this.conduits = ClockworkCrisis.DYNAMO_CONDUITS.map((c) => ({
        r: c.r,
        c: c.c,
        isHit: false,
        hitTimestampMs: 0,
      }));
    }
  }

  public isDynamoConduit(r: number, c: number): boolean {
    for (let i = 0; i < this.conduits.length; i++) {
      const conduit = this.conduits[i];
      if (conduit.r === r && conduit.c === c) return true;
    }
    return false;
  }

  private restoreConveyorsAndConduits(): void {
    if (this.stage !== CrisisStage.OUTBREAK && this.stage !== CrisisStage.CLIMAX) return;
    for (let c = 1; c < COLS - 1; c++) {
      if (this.stage === CrisisStage.CLIMAX && this.isDynamoConduit(ClockworkCrisis.CONVEYOR_ROW, c)) {
        continue;
      }
      if (!this.isPillar(ClockworkCrisis.CONVEYOR_ROW, c)) {
        const existing = this.getHazardAt(ClockworkCrisis.CONVEYOR_ROW, c);
        if (!existing || existing.type === HazardType.NONE || existing.type === HazardType.EMP_PULSE) {
          this.setHazardTile(ClockworkCrisis.CONVEYOR_ROW, c, HazardType.CONVEYOR_BELT, 0.7, 0, 1);
        }
      }
    }
    for (let r = 1; r < ROWS - 1; r++) {
      if (this.stage === CrisisStage.CLIMAX && this.isDynamoConduit(r, ClockworkCrisis.CONVEYOR_COL)) {
        continue;
      }
      if (!this.isPillar(r, ClockworkCrisis.CONVEYOR_COL)) {
        const existing = this.getHazardAt(r, ClockworkCrisis.CONVEYOR_COL);
        if (!existing || existing.type === HazardType.NONE || existing.type === HazardType.EMP_PULSE) {
          this.setHazardTile(r, ClockworkCrisis.CONVEYOR_COL, HazardType.CONVEYOR_BELT, 0.7, 0, 2);
        }
      }
    }
    if (this.stage === CrisisStage.CLIMAX) {
      for (let i = 0; i < this.conduits.length; i++) {
        const conduit = this.conduits[i];
        this.setHazardTile(
          conduit.r,
          conduit.c,
          HazardType.DYNAMO_CONDUIT,
          conduit.isHit ? 1.0 : 0.9,
          0,
          conduit.isHit ? 1 : 0
        );
      }
    }
  }

  protected onInit(): void {
    this.empTimerMs = 0;
    this.isEmpWarningActive = false;
    this.totalEmpPulsesFired = 0;
    this.empPulseRestoreRemainingMs = 0;
    this.bonusBombSlotsGranted = false;
    this.isOverloadWindowActive = false;
    this.overloadWindowTimerMs = 0;

    ClockworkCrisisAudio.getInstance().reset();
    this.resetConduitsInPlace();
    this.resetDefaultObjectives();
  }

  protected onStageEnter(stage: CrisisStage): void {
    ClockworkCrisisAudio.getInstance().playCrisisState(stage, this.threatMeter);

    if (stage === CrisisStage.WHISPERS) {
      this.triggerAlert(
        'clockwork_whispers',
        'TICKING PROTOCOL ACCELERATING',
        'Metronome speeding from 60 to 120 BPM! Translucent brass cogs detected.',
        'info',
        '⚙️',
        4000
      );
    } else if (stage === CrisisStage.OUTBREAK) {
      this.triggerAlert(
        'clockwork_outbreak',
        'THE GREAT OVERHAUL',
        'Conveyor belts active on Row 6 & Col 7! Beware periodic EMP pulses!',
        'warning',
        '🤖',
        5000
      );

      // Deploy 8 Reinforced Brass Cogs
      for (let i = 0; i < ClockworkCrisis.COG_POSITIONS.length; i++) {
        const pos = ClockworkCrisis.COG_POSITIONS[i];
        this.setHazardTile(pos.r, pos.c, HazardType.BRASS_COG, 1.0, 0, 0);
      }

      // Deploy Conveyor Belts on Row 6 and Col 7
      for (let c = 1; c < COLS - 1; c++) {
        if (!this.isPillar(ClockworkCrisis.CONVEYOR_ROW, c)) {
          this.setHazardTile(ClockworkCrisis.CONVEYOR_ROW, c, HazardType.CONVEYOR_BELT, 0.7, 0, 1); // 1 = East
        }
      }
      for (let r = 1; r < ROWS - 1; r++) {
        if (!this.isPillar(r, ClockworkCrisis.CONVEYOR_COL)) {
          this.setHazardTile(r, ClockworkCrisis.CONVEYOR_COL, HazardType.CONVEYOR_BELT, 0.7, 0, 2); // 2 = South
        }
      }
    } else if (stage === CrisisStage.CLIMAX) {
      this.bonusBombSlotsGranted = true;
      this.triggerAlert(
        'clockwork_climax',
        'STEAM TOY TITAN ONLINE',
        'Overdrive Capacitors granted +3 bomb slots! Overload 4 Dynamo conduits within 1.5s!',
        'critical',
        '🦾',
        6000
      );

      // Place Dynamo Conduits around (6, 7)
      for (let i = 0; i < this.conduits.length; i++) {
        const conduit = this.conduits[i];
        this.setHazardTile(conduit.r, conduit.c, HazardType.DYNAMO_CONDUIT, 0.9, 0, 0);
      }
    } else if (
      stage === CrisisStage.RESOLVED ||
      stage === CrisisStage.FAILED ||
      stage === CrisisStage.INACTIVE
    ) {
      this.bonusBombSlotsGranted = false;
      this.isEmpWarningActive = false;
      this.isOverloadWindowActive = false;
      this.overloadWindowTimerMs = 0;
      this.empPulseRestoreRemainingMs = 0;
      ClockworkCrisisAudio.getInstance().stop();
    }
  }

  protected onUpdate(deltaMs: number): void {
    // 0. Whispers ticking metronome
    if (this.stage === CrisisStage.WHISPERS) {
      const progress = Math.min(1.0, this.stageElapsedMs / 10000);
      ClockworkCrisisAudio.getInstance().playMetronomeTick(progress);
    }

    // 1. EMP pulse loop & post-EMP conveyor/conduit restoration in Outbreak & Climax
    if (this.stage === CrisisStage.OUTBREAK || this.stage === CrisisStage.CLIMAX) {
      if (this.empPulseRestoreRemainingMs > 0) {
        this.empPulseRestoreRemainingMs = Math.max(0, this.empPulseRestoreRemainingMs - deltaMs);
        if (this.empPulseRestoreRemainingMs <= 0) {
          this.restoreConveyorsAndConduits();
        }
      }

      this.empTimerMs += deltaMs;

      if (!this.isEmpWarningActive && this.empTimerMs >= this.empIntervalMs - this.empWarningMs) {
        this.isEmpWarningActive = true;
        ClockworkCrisisAudio.getInstance().playEmpWarning();
        this.triggerAlert(
          'emp_warning',
          'EMP PULSE CHARGING',
          'Capacitor buildup detected! Disarm field imminent in 2.5s!',
          'warning',
          '⚡',
          2500
        );
      }

      if (this.empTimerMs >= this.empIntervalMs) {
        this.empTimerMs = 0;
        this.isEmpWarningActive = false;
        this.fireEmpPulse();
      }
    }

    // 2. Dynamo Overload synchro window in Climax
    if (this.isOverloadWindowActive) {
      this.overloadWindowTimerMs += deltaMs;
      if (this.overloadWindowTimerMs > ClockworkCrisis.SYNCHRO_TOLERANCE_MS) {
        // Window expired before all 4 were hit: Reset conduits
        this.resetConduitOverload();
      }
    }
  }

  public fireEmpPulse(): void {
    this.totalEmpPulsesFired++;
    this.resolveObjective('survive_emp');

    ClockworkCrisisAudio.getInstance().playEmpPulse();

    this.triggerAlert(
      'emp_pulse',
      'EMP PULSE DISCHARGED!',
      'Electromagnetic surge swept the arena! Vulnerable bomb fuses disrupted.',
      'danger',
      '⚡',
      2000
    );

    // Pulse visual effect along Row 6 & Col 7 while preserving active Climax Dynamo Conduits
    for (let c = 1; c < COLS - 1; c++) {
      if (this.stage === CrisisStage.CLIMAX && this.isDynamoConduit(ClockworkCrisis.CONVEYOR_ROW, c)) {
        continue;
      }
      this.setHazardTile(ClockworkCrisis.CONVEYOR_ROW, c, HazardType.EMP_PULSE, 1.0, 400, 0);
    }
    for (let r = 1; r < ROWS - 1; r++) {
      if (this.stage === CrisisStage.CLIMAX && this.isDynamoConduit(r, ClockworkCrisis.CONVEYOR_COL)) {
        continue;
      }
      this.setHazardTile(r, ClockworkCrisis.CONVEYOR_COL, HazardType.EMP_PULSE, 1.0, 400, 0);
    }
    this.empPulseRestoreRemainingMs = 400;
  }

  private static readonly EMP_DETONATE_RESULT: { action: 'detonate' | 'disarm'; refundSlot: boolean } =
    Object.freeze({ action: 'detonate', refundSlot: false });
  private static readonly EMP_DISARM_RESULT: { action: 'detonate' | 'disarm'; refundSlot: boolean } =
    Object.freeze({ action: 'disarm', refundSlot: true });

  /**
   * Evaluates Edge Case 10: Bomb interaction with EMP Pulse.
   * If bomb fuse <= 50ms, normal detonation executes.
   * If fuse > 100ms, bomb is disarmed and player capacity is refunded.
   */
  public evaluateBombEmpInteraction(bombFuseMs: number): { action: 'detonate' | 'disarm'; refundSlot: boolean } {
    if (bombFuseMs <= 50) {
      ClockworkCrisisAudio.getInstance().playBombForcedDetonate();
      return ClockworkCrisis.EMP_DETONATE_RESULT;
    }
    ClockworkCrisisAudio.getInstance().playBombDisarm();
    return ClockworkCrisis.EMP_DISARM_RESULT;
  }

  protected onBombBlast(r: number, c: number, radius: number): void {
    if (this.stage !== CrisisStage.CLIMAX) return;

    // Check hit on Dynamo Conduits
    let hitAny = false;
    for (let i = 0; i < this.conduits.length; i++) {
      const conduit = this.conduits[i];
      if (conduit.isHit) continue;

      const dist = Math.abs(conduit.r - r) + Math.abs(conduit.c - c);
      if (dist <= radius) {
        conduit.isHit = true;
        conduit.hitTimestampMs = this.stageElapsedMs;
        hitAny = true;

        this.setHazardTile(conduit.r, conduit.c, HazardType.DYNAMO_CONDUIT, 1.0, 0, 1); // 1 = Charged
      }
    }

    if (hitAny) {
      if (!this.isOverloadWindowActive) {
        this.isOverloadWindowActive = true;
        this.overloadWindowTimerMs = 0;
      }

      const activeHits = this.countHitConduits();
      this.resolveObjective('dynamo_overload', activeHits);
      ClockworkCrisisAudio.getInstance().playConduitHit(activeHits);

      if (activeHits === 4) {
        // Complete 4-way overload achieved!
        ClockworkCrisisAudio.getInstance().playOverloadCleanse();
        this.resolveCrisis('Dynamo Overload short-circuited the Steam Toy Titan and dismantled the mechanical rebellion!');
      } else {
        this.triggerAlert(
          'conduit_hit',
          'CONDUIT OVERCHARGED',
          `Dynamo Conduit hit (${activeHits}/4)! Overload window active (${(
            (ClockworkCrisis.SYNCHRO_TOLERANCE_MS - this.overloadWindowTimerMs) /
            1000
          ).toFixed(1)}s left)!`,
          'warning',
          '⚡',
          1500
        );
      }
    }
  }

  private countHitConduits(): number {
    let count = 0;
    for (let i = 0; i < this.conduits.length; i++) {
      if (this.conduits[i].isHit) count++;
    }
    return count;
  }

  private resetConduitOverload(): void {
    this.isOverloadWindowActive = false;
    this.overloadWindowTimerMs = 0;
    ClockworkCrisisAudio.getInstance().playConduitReset();
    for (let i = 0; i < this.conduits.length; i++) {
      const conduit = this.conduits[i];
      conduit.isHit = false;
      this.setHazardTile(conduit.r, conduit.c, HazardType.DYNAMO_CONDUIT, 0.5, 0, 0);
    }
    this.resolveObjective('dynamo_overload', 0);
    this.triggerAlert(
      'overload_reset',
      'SYNCHRONIZATION WINDOW LOST',
      'Conduits discharged safely. Synchronize all 4 blasts within 1.5s!',
      'warning',
      '⏱️',
      2000
    );
  }

  protected onResolveObjective(objectiveId: string, value?: number): void {
    void value;
    if (objectiveId === 'dynamo_overload') {
      const activeHits = this.countHitConduits();
      this.adjustThreat(-5 * activeHits);
      let obj = null;
      for (let i = 0; i < this.objectives.length; i++) {
        if (this.objectives[i].id === 'dynamo_overload') {
          obj = this.objectives[i];
          break;
        }
      }
      if (obj && obj.isCompleted && !this.isVictorious) {
        this.resolveCrisis('Dynamo Overload short-circuited the Steam Toy Titan and dismantled the mechanical rebellion!');
      }
    } else if (objectiveId === 'survive_emp') {
      this.adjustThreat(-5);
    }
  }

  protected override getExtraSerializedState(): Record<string, unknown> {
    return {
      empTimerMs: this.empTimerMs,
      isEmpWarningActive: this.isEmpWarningActive,
      totalEmpPulsesFired: this.totalEmpPulsesFired,
      empPulseRestoreRemainingMs: this.empPulseRestoreRemainingMs,
      overloadWindowTimerMs: this.overloadWindowTimerMs,
      isOverloadWindowActive: this.isOverloadWindowActive,
      bonusBombSlotsGranted: this.bonusBombSlotsGranted,
      conduits: this.conduits.map((c) => ({
        r: c.r,
        c: c.c,
        isHit: c.isHit,
        hitTimestampMs: c.hitTimestampMs,
      })),
    };
  }

  protected override applyExtraSerializedState(extra: Record<string, unknown>): void {
    this.empTimerMs =
      typeof extra.empTimerMs === 'number' && Number.isFinite(extra.empTimerMs)
        ? Math.max(0, extra.empTimerMs)
        : 0;
    this.isEmpWarningActive = Boolean(extra.isEmpWarningActive);
    this.totalEmpPulsesFired =
      typeof extra.totalEmpPulsesFired === 'number' && Number.isFinite(extra.totalEmpPulsesFired)
        ? Math.max(0, Math.floor(extra.totalEmpPulsesFired))
        : 0;
    this.empPulseRestoreRemainingMs =
      typeof extra.empPulseRestoreRemainingMs === 'number' && Number.isFinite(extra.empPulseRestoreRemainingMs)
        ? Math.max(0, extra.empPulseRestoreRemainingMs)
        : 0;
    this.overloadWindowTimerMs =
      typeof extra.overloadWindowTimerMs === 'number' && Number.isFinite(extra.overloadWindowTimerMs)
        ? Math.max(0, extra.overloadWindowTimerMs)
        : 0;
    this.isOverloadWindowActive = Boolean(extra.isOverloadWindowActive);
    this.bonusBombSlotsGranted =
      typeof extra.bonusBombSlotsGranted === 'boolean'
        ? extra.bonusBombSlotsGranted
        : this.stage === CrisisStage.CLIMAX;
    this.resetConduitsInPlace();
    if (Array.isArray(extra.conduits)) {
      const len = Math.min(this.conduits.length, extra.conduits.length);
      for (let i = 0; i < len; i++) {
        const src = extra.conduits[i] as Partial<DynamoConduit> | null;
        if (src && typeof src === 'object') {
          const dst = this.conduits[i];
          if (typeof src.r === 'number' && Number.isInteger(src.r) && src.r >= 0 && src.r < ROWS) {
            dst.r = src.r;
          }
          if (typeof src.c === 'number' && Number.isInteger(src.c) && src.c >= 0 && src.c < COLS) {
            dst.c = src.c;
          }
          dst.isHit = Boolean(src.isHit);
          if (typeof src.hitTimestampMs === 'number' && Number.isFinite(src.hitTimestampMs)) {
            dst.hitTimestampMs = Math.max(0, src.hitTimestampMs);
          }
        }
      }
    }
  }

  protected override onReset(): void {
    ClockworkCrisisAudio.getInstance().reset();
    this.empTimerMs = 0;
    this.isEmpWarningActive = false;
    this.totalEmpPulsesFired = 0;
    this.empPulseRestoreRemainingMs = 0;
    this.bonusBombSlotsGranted = false;
    this.isOverloadWindowActive = false;
    this.overloadWindowTimerMs = 0;
    this.resetConduitsInPlace();
    this.objectives.length = 0;
  }

  public override reset(): void {
    super.reset();
  }
}
