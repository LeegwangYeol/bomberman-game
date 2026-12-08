import Phaser from 'phaser';
import * as Pooling from './pooling/ObjectPool.ts';
import { AudioVoicePool, type AudioVoiceToneParams } from './pooling/AudioVoicePool.ts';
import {
  TILE_SIZE as PATH_TILE_SIZE,
  ROWS as PATH_ROWS,
  COLS as PATH_COLS,
  TILE_EMPTY as PATH_TILE_EMPTY,
  TILE_WALL as PATH_TILE_WALL,
  TILE_BLOCK as PATH_TILE_BLOCK,
  type GridCoord,
  findPathBFS,
  getBlastTiles,
  findEscapePathBFS,
  FlatHazardMask,
} from './pathfinding.ts';
import {
  type PlayerStats,
  type ItemType,
  BASE_PLAYER_SPEED,
  BASE_MAX_BOMBS,
  MAX_BOMBS_CAP,
  BASE_BOMB_POWER,
  MAX_BOMB_POWER_CAP,
  DASH_SPEED,
  DASH_DURATION_MS,
  DASH_COOLDOWN_MS,
  BOMB_KICK_SPEED,
  CONVEYOR_DRIFT_SPEED,
  PORTAL_COOLDOWN_MS,
  DEFAULT_CONVEYORS,
  DEFAULT_PORTALS,
  type ConveyorConfig,
  rollItemDrop,
  applyItemEffect,
  type ItemEffectResult,
  isItemProtectedFromExplosion,
  ITEM_DEFINITIONS,
  type ActiveBuff,
  createInitialPlayerStats,
  calculateSpeedLevel,
  calculateClampedPlayerSpeed,
  type SpeedCalculationOptions,
  updateInvulnerabilityExpiry,
  ITEM_GRACE_PERIOD_MS,
  SHIELD_INVULN_MS,
} from './gameplay_mechanics';

export const TILE_SIZE = PATH_TILE_SIZE;
export const ROWS = PATH_ROWS;
export const COLS = PATH_COLS;
export const TILE_EMPTY = PATH_TILE_EMPTY;
export const TILE_WALL = PATH_TILE_WALL;
export const TILE_BLOCK = PATH_TILE_BLOCK;

export { findPathBFS, getBlastTiles, findEscapePathBFS };
export type { GridCoord };
export type { PlayerStats, ItemType, ConveyorConfig, ItemDefinition, ActiveBuff } from './gameplay_mechanics';
export {
  determineItemDrop,
  rollItemDrop,
  applyItemUpgrade,
  applyItemEffect,
  calculateSpeedLevel,
  calculateClampedPlayerSpeed,
  updateInvulnerabilityExpiry,
  createInitialPlayerStats,
  isItemProtectedFromExplosion,
  ITEM_DEFINITIONS,
  ITEM_DROP_RATE,
  ITEM_WEIGHTS,
  BASE_PLAYER_SPEED,
  SPEED_UP_DELTA,
  MAX_PLAYER_SPEED,
  BASE_MAX_BOMBS,
  MAX_BOMBS_CAP,
  BASE_BOMB_POWER,
  MAX_BOMB_POWER_CAP,
  DASH_SPEED,
  DASH_DURATION_MS,
  DASH_COOLDOWN_MS,
  BOMB_KICK_SPEED,
  ITEM_GRACE_PERIOD_MS,
  SHIELD_INVULN_MS,
  CONVEYOR_DRIFT_SPEED,
  PORTAL_COOLDOWN_MS,
} from './gameplay_mechanics.ts';

import {
  BaseEntity,
  createEnemy,
  createNeutral,
  createAlly,
  type EnemyType,
  type NeutralType,
  type AllyType,
  EnemyState,
  ChaserEnemy,
  BomberEnemy,
  TankEnemy,
  GhostEnemy,
  SplitterEnemy,
  MiniSplitterEnemy,
  MerchantNPC,
  CritterNPC,
  MiniBomberAlly,
  PetDroneAlly,
  ShieldGuardAlly,
  RENDER_DEPTH,
  applyPhysicsBodyInvariantGuard,
  resolveEntitySeparation,
  type SpatialSeparationOptions,
} from './entities';

export * from './entities';

import {
  ULTIMATE_SKILLS,
  CHARGE_VALUES,
  type UltimateSkillId,
  type UltimateSkillDefinition,
  CameraTraumaSimulator,
  webAudioSynth,
  renderMeteorReticle,
  renderMeteorStreak,
  renderSuperNovaWave,
  renderChronoStasisVFX,
  renderScorchDecal,
  createAegisDomeVisual,
} from './ultimate_skills';

export * from './ultimate_skills';

import {
  BaseBoss,
  BossAttackManager,
  BossProjectileType,
  BossState,
  type BossId,
  GummyBearBoss,
  GummyBearAudio,
  HamsterBoss,
  HamsterAudio,
  QueenBeeBoss,
  MutantFloraBoss,
  MutantFloraAudio,
  QueenBeeAudio,
  SteamToyTitanBoss,
  SteamToyTitanAudio,
  TelegraphEngine,
  BossHUD,
} from './bosses/index.ts';
import {
  CrisisManager,
  CrisisType,
  CrisisStage,
  HazardType,
  SituationLog,
  VoidCrisis,
  PsychicCrisis,
  ClockworkCrisis,
  SolarFlareCrisis,
  LavaCrisis,
  RiftCrisis,
  PsychicCrisisAudio,
  VoidCrisisAudio,
  ClockworkCrisisAudio,
  OrbitalCrisisAudio,
  SolarFlareCrisisAudio,
  LavaCrisisAudio,
  RiftCrisisAudio,
} from './crises/index.ts';
import {
  DynamicHazard,
  DynamicHazardAudio,
  HYPER_FUSE_MS,
  HazardLifecycleState,
  PHASE_JITTER_DURATION_MS,
  TUNNELING_INVULNERABILITY_MS,
  FLOATING_TEXT_QUANTUM_PHASED,
  type EnemyCollisionResult,
  GravityHazard,
  GravityLifecycleState,
  ESCAPE_VELOCITY_INVULN_MS,
  ESCAPE_VELOCITY_SPEED_BURST_RATIO,
  FLOATING_TEXT_GRAVITATIONAL_ESCAPE,
  BOSS_GRAVITY_DAMAGE_RATIO,
  GravityHazardAudio,
  FrostHazard,
  FrostLifecycleState,
  THERMAL_BREAK_INVULN_MS,
  THERMAL_BREAK_SPEED_BURST_RATIO,
  FLOATING_TEXT_THERMAL_BREAK,
  FROST_CHILL_DURATION_MS,
  FROST_CHILL_SLOW_RATIO,
  FLOATING_TEXT_FROST_CHILL,
  BOSS_FROST_DAMAGE_RATIO,
  FrostHazardAudio,
  VoltHazard,
  VoltLifecycleState,
  SUPERCONDUCTOR_DASH_INVULN_MS,
  SUPERCONDUCTOR_SPEED_BURST_RATIO,
  FLOATING_TEXT_SUPERCONDUCTOR_DASH,
  STATIC_SHOCK_DURATION_MS,
  STATIC_SHOCK_SLOW_RATIO,
  FLOATING_TEXT_STATIC_SHOCK,
  BOSS_VOLT_DAMAGE_RATIO,
  VoltHazardAudio,
  MagmaHazard,
  MagmaLifecycleState,
  MAGMA_SURF_INVULN_MS,
  MAGMA_SURF_SPEED_BURST_RATIO,
  FLOATING_TEXT_MAGMA_SURF,
  THERMAL_SINGE_DURATION_MS,
  THERMAL_SINGE_SLOW_RATIO,
  FLOATING_TEXT_THERMAL_SINGE,
  BOSS_MAGMA_DAMAGE_RATIO,
  MagmaHazardAudio,
  MiasmaHazard,
  MiasmaLifecycleState,
  SPORE_SURGE_INVULN_MS,
  SPORE_SURGE_SPEED_BURST_RATIO,
  FLOATING_TEXT_SPORE_SURGE,
  NEUROTOXIN_DURATION_MS,
  NEUROTOXIN_SLOW_RATIO,
  FLOATING_TEXT_NEUROTOXIN,
  BOSS_MIASMA_DAMAGE_RATIO,
  MiasmaHazardAudio,
  MIASMA_SUPER_BOMB_TINT,
  FLOATING_TEXT_BIO_FUSED,
  FLOATING_TEXT_CATALYTIC_DETONATION,
  BOMB_KICK_MIASMA_SPEED,
  FLOATING_TEXT_BIO_SLICK_GLIDE,
  ChronoHazard,
  ChronoLifecycleState,
  CHRONO_SURGE_INVULN_MS,
  CHRONO_SURGE_SPEED_BURST_RATIO,
  FLOATING_TEXT_CHRONO_SURGE,
  TEMPORAL_DILATION_DURATION_MS,
  TEMPORAL_DILATION_SLOW_RATIO,
  FLOATING_TEXT_TEMPORAL_DILATION,
  BOSS_CHRONO_DAMAGE_RATIO,
  ChronoHazardAudio,
  CHRONO_SUPER_BOMB_TINT,
  FLOATING_TEXT_CHRONO_SHIFTED,
  FLOATING_TEXT_TEMPORAL_IMPLOSION,
  BOMB_KICK_CHRONO_SPEED,
  FLOATING_TEXT_CHRONO_SLIPSTREAM,
  SolarHazard,
  SolarLifecycleState,
  SOLAR_SURF_INVULN_MS,
  SOLAR_SURF_SPEED_BURST_RATIO,
  FLOATING_TEXT_SOLAR_SURF,
  SUNSTROKE_DURATION_MS,
  SUNSTROKE_SLOW_RATIO,
  FLOATING_TEXT_SUNSTROKE,
  BOSS_SOLAR_DAMAGE_RATIO,
  SolarHazardAudio,
  SOLAR_SUPER_BOMB_TINT,
  FLOATING_TEXT_SOLAR_FUSED,
  FLOATING_TEXT_SUPERNOVA,
  BOMB_KICK_SOLAR_SPEED,
  FLOATING_TEXT_SOLAR_SLIPSTREAM,
  NebulaHazard,
  NebulaLifecycleState,
  ASTRAL_GLIDE_INVULN_MS,
  ASTRAL_GLIDE_SPEED_BURST_RATIO,
  FLOATING_TEXT_ASTRAL_GLIDE,
  COSMIC_DAZE_DURATION_MS,
  COSMIC_DAZE_SLOW_RATIO,
  FLOATING_TEXT_COSMIC_DAZE,
  BOSS_NEBULA_DAMAGE_RATIO,
  NebulaHazardAudio,
  NEBULA_SUPER_BOMB_TINT,
  FLOATING_TEXT_NEBULA_FUSED,
  FLOATING_TEXT_SINGULARITY_BURST,
  BOMB_KICK_NEBULA_SPEED,
  FLOATING_TEXT_ASTRAL_SLIPSTREAM,
  AbyssalHazard,
  AbyssalLifecycleState,
  AQUA_GLIDE_INVULN_MS,
  AQUA_GLIDE_SPEED_BURST_RATIO,
  FLOATING_TEXT_AQUA_GLIDE,
  ABYSSAL_UNDERTOW_DURATION_MS,
  ABYSSAL_UNDERTOW_SLOW_RATIO,
  FLOATING_TEXT_ABYSSAL_UNDERTOW,
  BOSS_ABYSSAL_DAMAGE_RATIO,
  AbyssalHazardAudio,
  ABYSSAL_SUPER_BOMB_TINT,
  FLOATING_TEXT_ABYSSAL_FUSED,
  FLOATING_TEXT_MAELSTROM_BURST,
  BOMB_KICK_ABYSSAL_SPEED,
  FLOATING_TEXT_HYDRO_SLIPSTREAM,
  HazardRenderer,
  type HazardRendererContext,
} from './hazards/index.ts';
import {
  PerkTreeManager,
  RelicManager,
  RELIC_CATALOG,
  WaveDirector,
  RelicId,
  GameModeType,
  BOSS_RUSH_SEQUENCE,
  type AppliedPerkBonuses,
  type WaveMutator,
} from './progression/index.ts';

import { decompressGrid, compressGrid } from './persistence/GameStatePersistence.ts';
import type {
  SerializedRunState,
  SaveTriggerType,
  SerializedBomb,
  SerializedItem,
  SerializedEntity,
  SerializedBossState,
  SerializedBossProjectileState,
  SerializedBossShockwaveState,
  SerializedBossTelegraphState,
  SerializedPoisonMistTile,
} from './persistence/PersistenceTypes.ts';

interface PooledEnemySprite extends BaseEntity {
  archetype?: string;
}
import {
  generateItemTextures as generateProceduralItemTextures,
  ensureJuiceTextures as ensureProceduralJuiceTextures,
  destroyProceduralTextures,
} from './graphics/index.ts';

export { RENDER_DEPTH };

export const DEFAULT_MOBILE_INPUT = Object.freeze({
  up: false,
  down: false,
  left: false,
  right: false,
  bomb: false,
  dash: false,
  ultimate: false,
});

export const CARDINAL_DIRECTIONS = Object.freeze([
  { dr: -1, dc: 0 }, // up
  { dr: 1, dc: 0 },  // down
  { dr: 0, dc: -1 }, // left
  { dr: 0, dc: 1 },  // right
]);

import { OverheadUIManager, FloatingTextManager } from './ui/index.ts';
export { OverheadUIManager, FloatingTextManager };
export type { DeclutterEntity, ActiveFloatingText } from './ui/index.ts';

const TILE_KEY_LUT: readonly string[] = Object.freeze(
  Array.from({ length: ROWS * COLS }, (_, idx) => `${Math.floor(idx / COLS)},${idx % COLS}`)
);

const ABYSSAL_MAELSTROM_AUDIO_PRIMARY: Readonly<AudioVoiceToneParams> = Object.freeze({
  type: 'sine',
  frequency: 190,
  frequencyRamp: Object.freeze({
    target: 58,
    duration: 0.34,
    exponential: true,
  }),
  gain: 0.14,
  duration: 0.34,
  releaseTime: 0.18,
  filter: Object.freeze({
    type: 'lowpass' as BiquadFilterType,
    frequency: 680,
    q: 4.0,
    rampTarget: 150,
    rampDuration: 0.34,
  }),
  priority: 2,
});

const ABYSSAL_MAELSTROM_AUDIO_SUB: Readonly<AudioVoiceToneParams> = Object.freeze({
  type: 'triangle',
  frequency: 112,
  frequencyRamp: Object.freeze({
    target: 42,
    duration: 0.38,
    exponential: true,
  }),
  gain: 0.1,
  duration: 0.38,
  releaseTime: 0.2,
  priority: 1,
});

const HADAL_BRINE_AUDIO_CRACK: Readonly<AudioVoiceToneParams> = Object.freeze({
  type: 'sawtooth',
  frequency: 420,
  frequencyRamp: Object.freeze({
    target: 96,
    duration: 0.24,
    exponential: true,
  }),
  gain: 0.09,
  duration: 0.24,
  releaseTime: 0.14,
  filter: Object.freeze({
    type: 'bandpass' as BiquadFilterType,
    frequency: 1200,
    q: 5.5,
    rampTarget: 260,
    rampDuration: 0.24,
  }),
  priority: 2,
});

const BLOCK_DEBRIS_FALLBACK_OFFSETS: readonly (readonly [number, number, number, number])[] = Object.freeze([
  Object.freeze([-6, -6, -25, -25] as const),
  Object.freeze([6, -6, 25, -25] as const),
  Object.freeze([-6, 6, -25, 25] as const),
  Object.freeze([6, 6, 25, 25] as const),
]);

/**
 * Main Phaser GameScene for Bomberman.
 */
export default class GameScene extends Phaser.Scene {
  public circlePool!: Pooling.ObjectPool<Phaser.GameObjects.Arc>;
  public rectPool!: Pooling.ObjectPool<Phaser.GameObjects.Rectangle>;
  public graphicsPool!: Pooling.ObjectPool<Phaser.GameObjects.Graphics>;
  public spritePool!: Pooling.ObjectPool<Phaser.GameObjects.Sprite>;
  public shadowPool!: Pooling.ObjectPool<Phaser.GameObjects.Sprite>;
  public floatingTextPool!: Pooling.ObjectPool<Phaser.GameObjects.Text>;
  public nameTagTextPool!: Pooling.ObjectPool<Phaser.GameObjects.Text>;
  public intentBadgeTextPool!: Pooling.ObjectPool<Phaser.GameObjects.Text>;

  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private walls!: Phaser.Physics.Arcade.StaticGroup;
  private blocks!: Phaser.Physics.Arcade.StaticGroup;
  public bombs!: Phaser.Physics.Arcade.Group;
  public explosions!: Phaser.Physics.Arcade.Group;
  public enemies!: Phaser.Physics.Arcade.Group;
  public neutrals!: Phaser.Physics.Arcade.Group;
  public allies!: Phaser.Physics.Arcade.Group;
  public items!: Phaser.Physics.Arcade.Group;
  public overheadUIManager!: OverheadUIManager;
  public floatingTextManager!: FloatingTextManager;


  private spaceKey!: Phaser.Input.Keyboard.Key;
  private shiftKey!: Phaser.Input.Keyboard.Key;
  private eKey!: Phaser.Input.Keyboard.Key;

  // Player stats & dynamic state
  public playerSpeed: number = BASE_PLAYER_SPEED;
  public speedLevel: number = 1;
  public activeBombs: number = 0;
  public maxBombs: number = BASE_MAX_BOMBS;
  public bombPower: number = BASE_BOMB_POWER; // blast radius
  public hasKick: boolean = false;
  public hasShield: boolean = false;
  public shieldCharges: number = 0;
  public maxShields: number = 1;
  public extraLives: number = 0;
  public hasWallPass: boolean = false;
  public hasBombPass: boolean = false;
  public hasMagnet: boolean = false;
  public hasBlastDeflector: boolean = false;
  public hasBlastResist: boolean = false;
  public hasVampiric: boolean = false;
  public activeBombType: ItemType | 'REGULAR' = 'REGULAR';
  public isDashing: boolean = false;
  public dashCooldownRemaining: number = 0;
  public dashBufferRemaining: number = 0;
  public bombBufferRemaining: number = 0;
  public ultBufferRemaining: number = 0;
  public dashSpeedBurstRemaining: number = 0;
  public dashSpeedBurstMultiplier: number = 1.0;
  public appliedPerkBonuses: AppliedPerkBonuses | null = null;
  public secondWindConsumed: boolean = false;
  private appliedStartingShields: number = 0;
  private shieldsLostThisRun: number = 0;
  public dashStartTime: number = 0;
  public dashElapsedMs: number = 0;
  private lastFrameTimeMs: number = -1;
  public phaseJitterRemaining: number = 0;
  public lastQuantumTunnelTimestampMs: number = -9999;
  public isInvulnerable: boolean = false;
  public shieldInvulnerableUntil: number = 0;
  public portalCooldown: number = 0;
  public score: number = 0;
  public starCandies: number = 0;
  public cosmicEssence: number = 0;
  public isTimeFrozen: boolean = false;
  public isCloaked: boolean = false;
  public activeBuffs: ActiveBuff[] = [];
  public inventory: Record<ItemType, number> = { ...createInitialPlayerStats().inventory };
  public itemsCollectedTotal: number = 0;
  public ultimateGauge: number = 0;
  public ultimateMax: number = 100;
  public isUltimateReady: boolean = false;
  public ultimateLockoutRemaining: number = 0;
  public activeUltimate: UltimateSkillId = 'METEOR_STRIKE';
  public cameraTrauma: CameraTraumaSimulator = new CameraTraumaSimulator();
  public persistentHazardMask: FlatHazardMask = new FlatHazardMask();
  public lastSurvivalTickMs: number = 0;
  public matchSecondsRemaining: number = 60;
  public chronoBonusSecondsGranted: number = 0;
  public isAegisOverdriveActive: boolean = false;
  public aegisDurationMs: number = 0;
  private aegisDomeVisual: { update: (remainingMs: number) => void; destroy: () => void } | null = null;
  private chronoStasisVisual: { destroy: () => void } | null = null;
  private rKey?: Phaser.Input.Keyboard.Key;
  private qKey?: Phaser.Input.Keyboard.Key;
  private num1Key?: Phaser.Input.Keyboard.Key;
  private num2Key?: Phaser.Input.Keyboard.Key;
  private num3Key?: Phaser.Input.Keyboard.Key;
  private num4Key?: Phaser.Input.Keyboard.Key;
  private num5Key?: Phaser.Input.Keyboard.Key;
  public itemsCollected = {
    speedUp: 0,
    bombUp: 0,
    fireUp: 0,
    kick: 0,
    shield: 0,
  };

  private shieldVisual: Phaser.GameObjects.Graphics | null = null;
  private lastShieldDrawX: number = -999999;
  private lastShieldDrawY: number = -999999;
  private lastShieldDrawBubble: boolean = false;
  private lastShieldDrawSolar: boolean = false;
  private lastShieldRenderedDepth: number = -999999;
  private pendingBossTrapBomb: Phaser.Physics.Arcade.Sprite | null = null;
  public conveyors: ConveyorConfig[] = [...DEFAULT_CONVEYORS];
  private mapDecorations: Phaser.GameObjects.GameObject[] = [];
  private bgImage?: Phaser.GameObjects.Image | null = null;

  private map: number[][] = [];
  private isGameOver: boolean = false;
  private playerFacing: 'down' | 'up' | 'left' | 'right' = 'down';

  // Boss Subsystem Integration
  public activeBoss: BaseBoss | null = null;
  public bossAttackManager: BossAttackManager | null = null;
  public telegraphEngine: TelegraphEngine | null = null;
  public telegraphGraphics: Phaser.GameObjects.Graphics | null = null;
  public bossGraphics: Phaser.GameObjects.Graphics | null = null;
  public bossPhaseBarGraphics: Phaser.GameObjects.Graphics | null = null;
  public bossHUD: BossHUD | null = null;
  public currentBossIndex: number = 0;

  // Progression & Physics Resilience (PHYS-05, PHYS-06, PHYS-07, UI-01, UI-06)
  public currentWaveMutator?: WaveMutator | null = null;
  public cornerSlideTolerance: number = 8;
  public baseSpeedBonus: number = 0;
  public destroyedBlocksThisTick: Set<string> = new Set();
  public bossHitBombIds: Set<string> = new Set();
  private nextBombUid: number = 0;
  private static readonly VALID_BOSS_STATE_SET: ReadonlySet<string> = new Set<string>(
    Object.values(BossState)
  );
  private static readonly VALID_BOSS_PROJ_TYPE_SET: ReadonlySet<number> = new Set<number>(
    Object.values(BossProjectileType)
  );

  private allocBombId(prefix: string = 'bomb'): string {
    this.nextBombUid = (this.nextBombUid + 1) >>> 0;
    return `${prefix}_${this.nextBombUid}`;
  }

  private hasRadiantLeechShield(): boolean {
    return Boolean(
      this.relicManager &&
        this.relicManager.hasSolarShield &&
        this.relicManager.hasSynergy(RelicId.SOLAR_CAPACITOR, RelicId.VAMPIRIC_CONFECTION)
    );
  }

  // Scratch vectors & buffers for Zero-GC hot loops
  private readonly scratchPlayerPos = { r: 0, c: 0, x: 0, y: 0 };
  private readonly scratchPlayerVector = { x: 0, y: 0 };
  private readonly scratchExpVector = { x: 0, y: 0 };
  private readonly scratchTileCoord = { r: 0, c: 0 };
  private readonly scratchActiveEntities: BaseEntity[] = [];
  private readonly scratchActiveEnemies: BaseEntity[] = [];
  private readonly scratchActiveItems: Phaser.Physics.Arcade.Sprite[] = [];
  private readonly scratchChainStack: (Phaser.Physics.Arcade.Sprite | null)[] = [];
  private scratchChainStackTop: number = 0;
  private readonly scratchDropStats: PlayerStats = createInitialPlayerStats();
  private readonly scratchItemEffectResult: ItemEffectResult = {
    upgraded: false,
    label: '',
    color: '',
  };
  private static readonly ITEM_TYPE_KEYS: readonly ItemType[] = Object.freeze(
    Object.keys(ITEM_DEFINITIONS) as ItemType[]
  );

  public hasGameEventListener(event: string): boolean {
    if (!this.game || !this.game.events) return false;
    const eventsObj = this.game.events as {
      emit?: (ev: string, ...args: unknown[]) => boolean;
      listenerCount?: (ev: string) => number;
    };
    if (typeof eventsObj.listenerCount === 'function') {
      return eventsObj.listenerCount(event) > 0;
    }
    return typeof eventsObj.emit === 'function';
  }

  private resetInventoryInPlace(): void {
    const keys = GameScene.ITEM_TYPE_KEYS;
    for (let i = 0; i < keys.length; i++) {
      this.inventory[keys[i]] = 0;
    }
  }

  private applySavedInventoryInPlace(saved: Partial<Record<ItemType, number>>): void {
    const keys = GameScene.ITEM_TYPE_KEYS;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const v = saved[k];
      this.inventory[k] = typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
    }
  }

  private populateScratchDropStats(): PlayerStats {
    const s = this.scratchDropStats;
    s.speed = this.playerSpeed;
    s.speedLevel = this.speedLevel;
    s.maxBombs = Math.max(BASE_MAX_BOMBS, this.maxBombs - this.crisisBonusBombSlotsApplied);
    s.activeBombs = this.activeBombs;
    s.bombPower = this.bombPower;
    s.hasKick = this.hasKick;
    s.hasShield = this.hasShield;
    s.shieldCharges = this.shieldCharges;
    s.maxShields = this.maxShields;
    s.extraLives = this.extraLives;
    s.hasWallPass = this.hasWallPass;
    s.hasBombPass = this.hasBombPass;
    s.hasMagnet = this.hasMagnet;
    s.hasBlastDeflector = this.hasBlastDeflector;
    s.hasBlastResist = this.hasBlastResist;
    s.hasVampiric = this.hasVampiric;
    s.activeBombType = this.activeBombType;
    s.dashCooldownRemaining = Math.max(0, Math.ceil(this.dashCooldownRemaining));
    s.activeBuffs = this.activeBuffs;
    s.inventory = this.inventory;
    s.itemsCollectedTotal = this.itemsCollectedTotal;
    s.itemsCollected = this.itemsCollected;
    s.ultimateGauge = this.ultimateGauge;
    s.ultimateMax = this.ultimateMax;
    s.isUltimateReady = this.isUltimateReady;
    s.ultimateLockoutRemaining = Math.max(0, Math.ceil(this.ultimateLockoutRemaining));
    s.activeUltimate = this.activeUltimate;
    s.score = this.score;
    s.isGameOver = this.isGameOver;
    return s;
  }

  private bindDefaultPerkManager(): void {
    this.perkManager = {
      triggerSecondWind: () => {
        if (!this.appliedPerkBonuses) return false;
        const res = PerkTreeManager.triggerSecondWind(this.appliedPerkBonuses, this.secondWindConsumed);
        if (res.saved) {
          this.secondWindConsumed = true;
          return true;
        }
        return false;
      },
    };
  }

  private releaseGroupAoShadows(group?: Phaser.Physics.Arcade.StaticGroup | null): void {
    if (!group || typeof group.getChildren !== 'function') return;
    const children = group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const child = children[i] as Phaser.Physics.Arcade.Sprite | undefined;
      if (!child || typeof child.getData !== 'function') continue;
      const ao = child.getData('aoShadow') as Phaser.GameObjects.Rectangle | undefined;
      if (ao && ao !== (child as unknown)) {
        this.rectPool?.release(ao);
        child.setData?.('aoShadow', undefined);
      }
    }
  }

  private releaseItemAuxVisuals(it?: Phaser.Physics.Arcade.Sprite | null): void {
    if (!it) return;
    if (typeof it.getData === 'function') {
      const s = it.getData('itemShadow') as Phaser.GameObjects.Sprite | null | undefined;
      if (s && s !== (it as unknown)) {
        this.tweens?.killTweensOf?.(s);
        if (s.active) {
          this.shadowPool?.release(s);
        }
      }
      it.setData?.('itemShadow', null);
      const releaseGlow = it.getData('itemGlowRelease') as (() => void) | null | undefined;
      if (typeof releaseGlow === 'function') {
        it.setData?.('itemGlowRelease', null);
        releaseGlow();
      }
    }
    this.tweens?.killTweensOf?.(it);
  }

  private releaseAllItemShadows(): void {
    if (!this.items || typeof this.items.getChildren !== 'function') return;
    const children = this.items.getChildren();
    for (let i = 0; i < children.length; i++) {
      this.releaseItemAuxVisuals(children[i] as Phaser.Physics.Arcade.Sprite | undefined);
    }
  }

  private releaseBombOwnerCapacity(
    owner: string,
    isGhostBomb: boolean,
    enemy?: BaseEntity | BomberEnemy | ChaserEnemy | Phaser.GameObjects.GameObject | null,
    ally?: MiniBomberAlly | Phaser.GameObjects.GameObject | null,
    emitStats: boolean = true,
    ownerSpawnGen?: number
  ): void {
    if (owner === 'player' && !isGhostBomb) {
      this.activeBombs = Math.max(0, this.activeBombs - 1);
      if (emitStats) {
        this.emitStatsUpdate();
      }
    } else if (owner === 'enemy' && enemy) {
      const enemyEnt = enemy as {
        isDead?: boolean;
        active?: boolean;
        spawnGeneration?: number;
        onBombExploded?: () => void;
        activeBombs?: number;
      };
      const genMatches =
        ownerSpawnGen === undefined ||
        typeof enemyEnt.spawnGeneration !== 'number' ||
        enemyEnt.spawnGeneration === ownerSpawnGen;
      const isAlive = enemyEnt.isDead !== true && enemyEnt.active !== false;
      if (genMatches && isAlive) {
        if (typeof enemyEnt.onBombExploded === 'function') {
          enemyEnt.onBombExploded();
        } else if (typeof enemyEnt.activeBombs === 'number') {
          enemyEnt.activeBombs = Math.max(0, enemyEnt.activeBombs - 1);
        }
      }
    } else if (owner === 'ally' && ally) {
      const allyEnt = ally as {
        isDead?: boolean;
        active?: boolean;
        spawnGeneration?: number;
        onBombExploded?: () => void;
        activeBombs?: number;
      };
      const genMatches =
        ownerSpawnGen === undefined ||
        typeof allyEnt.spawnGeneration !== 'number' ||
        allyEnt.spawnGeneration === ownerSpawnGen;
      const isAlive = allyEnt.isDead !== true && allyEnt.active !== false;
      if (genMatches && isAlive) {
        if (typeof allyEnt.onBombExploded === 'function') {
          allyEnt.onBombExploded();
        } else if (typeof allyEnt.activeBombs === 'number') {
          allyEnt.activeBombs = Math.max(0, allyEnt.activeBombs - 1);
        }
      }
    }
  }

  private releaseAllActiveBombResources(notifyOwners: boolean = false): void {
    if (!this.bombs || typeof this.bombs.getChildren !== 'function') return;
    const children = this.bombs.getChildren();
    for (let i = 0; i < children.length; i++) {
      const b = children[i] as Phaser.Physics.Arcade.Sprite | undefined;
      if (b) {
        if (notifyOwners && b.active && typeof b.getData === 'function') {
          const bOwner = (b.getData('owner') as string | undefined) || 'player';
          const bGhost = Boolean(b.getData('isGhostBomb'));
          const bEnemy = b.getData('enemy') as BaseEntity | undefined;
          const bAlly = b.getData('ally') as MiniBomberAlly | undefined;
          const bSpawnGen = b.getData('ownerSpawnGen') as number | undefined;
          this.releaseBombOwnerCapacity(bOwner, bGhost, bEnemy, bAlly, false, bSpawnGen);
        }
        this.resetPooledBombState(b);
      }
    }
  }

  private releaseAllActiveExplosions(): void {
    if (!this.explosions || typeof this.explosions.getChildren !== 'function') return;
    const children = this.explosions.getChildren();
    for (let i = 0; i < children.length; i++) {
      const exp = children[i] as Phaser.Physics.Arcade.Sprite | undefined;
      if (!exp) continue;
      if (typeof exp.getData === 'function') {
        const prevCleanup = exp.getData('expCleanupTimer') as Phaser.Time.TimerEvent | undefined;
        if (prevCleanup && prevCleanup !== (exp as unknown)) {
          prevCleanup.paused = false;
          prevCleanup.remove?.(false);
          if (
            typeof (this.time as unknown as { removeEvent?: (ev: Phaser.Time.TimerEvent) => void })
              ?.removeEvent === 'function'
          ) {
            this.time.removeEvent(prevCleanup);
          }
          exp.setData('expCleanupTimer', undefined);
        }
      }
      this.tweens?.killTweensOf?.(exp);
      this.safeDisableSpriteBody(exp);
    }
  }

  private static readonly EMPTY_PERK_BONUSES: AppliedPerkBonuses = Object.freeze(
    PerkTreeManager.calculateAppliedBonuses({})
  );

  public tryAwardRolledRelic(
    isBoss: boolean,
    isChest: boolean,
    x: number,
    y: number,
    seed?: number
  ): RelicId | null {
    if (!this.relicManager) return null;
    const resolvedSeed =
      typeof seed === 'number' && Number.isFinite(seed) && seed > 0
        ? Math.floor(seed)
        : Math.floor((this.lastFrameTimeMs > 0 ? this.lastFrameTimeMs : Date.now()) + Math.random() * 1000);
    const rolled = RelicManager.rollRelicDrop(
      isBoss,
      isChest,
      this.appliedPerkBonuses ?? GameScene.EMPTY_PERK_BONUSES,
      resolvedSeed
    );
    if (!rolled) return null;

    this.relicManager.discoverRelic(rolled);
    if (this.relicManager.getEquippedCount() < this.relicManager.getMaxSlots()) {
      this.relicManager.equipRelic(rolled);
    }
    this.lastEquippedRelicsPayload = this.relicManager.getEquippedRelics();
    this.spawnFloatingText(x, y - 26, `🎁 RELIC: ${rolled}`, '#c084fc');
    if (this.hasGameEventListener('relic-awarded')) {
      this.game?.events?.emit('relic-awarded', {
        relicId: rolled,
        source: isBoss ? 'boss' : isChest ? 'chest' : 'elite',
        equippedRelics: this.relicManager.getEquippedRelics(),
      });
    }
    this.emitStatsUpdate();
    return rolled;
  }

  public tryTradeWithNearbyMerchant(seed?: number): boolean {
    if (this.isGameOver || !this.player?.active || !this.neutrals) return false;
    const discountRatio = Math.max(
      0,
      Math.min(0.8, Number(this.appliedPerkBonuses?.shopDiscountRatio) || 0)
    );
    const cost = Math.max(1, Math.round(20 * (1 - discountRatio)));
    if ((this.starCandies || 0) < cost) return false;

    const pr = Math.floor(this.player.y / TILE_SIZE);
    const pc = Math.floor(this.player.x / TILE_SIZE);
    const neutralsList = this.neutrals.getChildren();
    let merchant: MerchantNPC | null = null;
    for (let i = 0; i < neutralsList.length; i++) {
      const cand = neutralsList[i];
      if (cand && cand.active && cand instanceof MerchantNPC && !cand.isDead && cand.tradeCooldownMs <= 0) {
        const mr = Math.floor(cand.y / TILE_SIZE);
        const mc = Math.floor(cand.x / TILE_SIZE);
        if (cand.isPlayerInTradeRange || Math.abs(mr - pr) + Math.abs(mc - pc) <= 1) {
          merchant = cand;
          break;
        }
      }
    }
    if (!merchant) return false;

    this.starCandies -= cost;
    merchant.tradeCooldownMs = 3000;
    const rng =
      typeof seed === 'number' && Number.isFinite(seed)
        ? () => (((Math.floor(seed) % 1000) + 1000) % 1000) / 1000
        : Math.random;
    const itemType =
      rollItemDrop(
        rng,
        this.populateScratchDropStats(),
        'CHEST',
        this.appliedPerkBonuses?.itemDropRateBonus ?? 0,
        this.appliedPerkBonuses?.maxBombCapacity ?? MAX_BOMBS_CAP
      ) ?? 'SHIELD';
    this.collectItem(itemType, this.player.x, this.player.y);
    this.spawnFloatingText(merchant.x, merchant.y - 24, `🛒 TRADED (-${cost} ⭐)!`, '#fbbf24');
    if (this.hasGameEventListener('merchant-traded')) {
      this.game?.events?.emit('merchant-traded', {
        cost,
        itemType,
        remainingStarCandies: this.starCandies,
      });
    }
    this.emitStatsUpdate();
    return true;
  }

  private handlePlayerEnemyKillRewards(
    target?: BaseEntity | Phaser.GameObjects.GameObject | null,
    grantUltimateCharge: boolean = true
  ): void {
    const targetEntity = target as unknown as {
      isTracker?: boolean;
      archetype?: string;
      entityType?: string;
      x?: number;
      y?: number;
    } | null | undefined;
    const isTracker = Boolean(
      targetEntity &&
        (targetEntity.isTracker || targetEntity.archetype === 'TANK' || targetEntity.entityType === 'TANK')
    );
    if (grantUltimateCharge) {
      this.addUltimateCharge(isTracker ? CHARGE_VALUES.TRACKER_DEFEATED : CHARGE_VALUES.ENEMY_DEFEATED);
    }
    if (isTracker && (this.appliedPerkBonuses?.relicDropChanceBonus ?? 0) > 0) {
      const tx = typeof targetEntity?.x === 'number' ? targetEntity.x : (this.player?.x ?? 300);
      const ty = typeof targetEntity?.y === 'number' ? targetEntity.y : (this.player?.y ?? 260);
      this.tryAwardRolledRelic(false, false, tx, ty);
    }
    const nowMs =
      typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
        ? this.time.now
        : Date.now();
    const shieldCap = Math.max(3, this.maxShields || 1);
    if (this.relicManager) {
      const killRes = this.relicManager.onEnemyKilled(nowMs);
      if (killRes.shieldGranted) {
        this.shieldCharges = Math.min(shieldCap, this.shieldCharges + 1);
        this.hasShield = true;
        this.emitStatsUpdate();
        if (this.player) {
          this.spawnFloatingText(this.player.x, this.player.y - 20, '🛡️ VAMPIRIC SHIELD!', '#ec4899');
        }
      }
    }
    if (this.hasVampiric && Math.random() < 0.35) {
      this.shieldCharges = Math.min(shieldCap, this.shieldCharges + 1);
      this.hasShield = true;
      this.emitStatsUpdate();
      if (this.player) {
        this.spawnFloatingText(this.player.x, this.player.y - 20, '🧛 VAMPIRIC SIPHON!', '#a855f7');
      }
    }
  }

  private static readonly NOOP_PLAYER_HIT = (_dmg: number): void => {
    void _dmg;
  };

  private readonly _onBossAttackPlayerHit = (_dmg: number): void => {
    void _dmg;
    if (!this.isGameOver && !this.isInvulnerable && !this.isAegisOverdriveActive) {
      this.playerDie();
    }
  };

  private handleActiveBossDefeated(): void {
    const bossX = this.activeBoss?.x ?? (this.player?.x ?? 300);
    const bossY = this.activeBoss?.y ?? (this.player?.y ?? 260);
    this.score += 5000;
    this.starCandies = (this.starCandies || 0) + 50;
    this.cosmicEssence = (this.cosmicEssence || 0) + 25;
    if (this.hasGameEventListener('currency-reward')) {
      this.game?.events?.emit('currency-reward', { starCandies: 50, cosmicEssence: 25 });
    }
    this.tryAwardRolledRelic(true, false, bossX, bossY);
    this.dismissBoss();

    if (this.activeGameMode === GameModeType.BOSS_RUSH && !this.isGameOver) {
      this.currentBossIndex = Math.max(0, this.currentBossIndex) + 1;
      if (this.currentBossIndex < BOSS_RUSH_SEQUENCE.length) {
        this.scheduleNextBossRushEncounter(1200);
      } else {
        // Boss Rush Gauntlet Complete Bonus!
        this.currentBossIndex = 0;
        this.score += 10000;
        this.starCandies = (this.starCandies || 0) + 100;
        this.cosmicEssence = (this.cosmicEssence || 0) + 50;
        if (this.hasGameEventListener('currency-reward')) {
          this.game?.events?.emit('currency-reward', { starCandies: 100, cosmicEssence: 50 });
        }
        if (this.player) {
          this.spawnFloatingText(
            this.player.x,
            this.player.y - 28,
            '🏆 BOSS RUSH CONQUERED! +10000 SCORE',
            '#fbbf24'
          );
        }
      }
    }

    this.emitStatsUpdate();
  }

  private safeDisableSpriteBody(sp?: Phaser.GameObjects.GameObject | null): void {
    if (!sp) return;
    const sprite = sp as Phaser.Physics.Arcade.Sprite;
    const bodyRef = sprite.body as
      | (Phaser.Physics.Arcade.Body & { gameObject?: unknown; stop?: () => void })
      | undefined;
    if (
      bodyRef &&
      bodyRef.gameObject &&
      typeof bodyRef.stop === 'function' &&
      typeof sprite.disableBody === 'function'
    ) {
      sprite.disableBody(true, true);
    } else {
      if (bodyRef) {
        if (typeof bodyRef.setVelocity === 'function') {
          bodyRef.setVelocity(0, 0);
        } else if (bodyRef.velocity) {
          bodyRef.velocity.x = 0;
          bodyRef.velocity.y = 0;
        }
        bodyRef.enable = false;
      }
      sprite.setActive?.(false);
      sprite.setVisible?.(false);
    }
  }

  private deactivatePooledGroupSprites(group?: Phaser.Physics.Arcade.Group | null): void {
    if (!group || typeof group.getChildren !== 'function') return;
    const children = group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const sp = children[i] as Phaser.Physics.Arcade.Sprite | undefined;
      if (!sp) continue;
      if (this.tweens?.killTweensOf) {
        this.tweens.killTweensOf(sp);
      }
      this.safeDisableSpriteBody(sp);
    }
  }

  private clearCrisisBonusBombs(): void {
    if (this.crisisBonusBombSlotsApplied > 0) {
      this.maxBombs = Math.max(BASE_MAX_BOMBS, this.maxBombs - this.crisisBonusBombSlotsApplied);
      this.crisisBonusBombSlotsApplied = 0;
    }
  }

  private isBossUntargetableOnFloor(boss: BaseBoss): boolean {
    return (
      (boss instanceof MutantFloraBoss && boss.isUnderground) ||
      (boss instanceof GummyBearBoss && boss.isAirborne) ||
      (boss instanceof QueenBeeBoss && boss.isFlying)
    );
  }

  private resetPlayerDropShadowCache(): void {
    this.lastPlayerShadowX = -999999;
    this.lastPlayerShadowY = -999999;
    this.lastPlayerShadowScaleX = -999999;
    this.lastPlayerShadowScaleY = -999999;
    this.lastPlayerShadowAlpha = -999999;
  }

  private resetShieldVisualCache(): void {
    this.lastShieldDrawX = -999999;
    this.lastShieldDrawY = -999999;
    this.lastShieldDrawBubble = false;
    this.lastShieldDrawSolar = false;
    this.lastShieldRenderedDepth = -999999;
  }

  private releaseShieldVisual(): void {
    if (this.shieldVisual) {
      if (this.graphicsPool) {
        this.graphicsPool.release(this.shieldVisual);
      } else {
        this.shieldVisual.destroy();
      }
      this.shieldVisual = null;
    }
    this.resetShieldVisualCache();
  }

  private scheduleNextBossRushEncounter(delayMs: number = 1200): void {
    if (this.currentBossIndex < 0 || this.currentBossIndex >= BOSS_RUSH_SEQUENCE.length) return;
    const nextEntry = BOSS_RUSH_SEQUENCE[this.currentBossIndex];
    const nextBossId =
      nextEntry.id === 'void_devourer_avatar' ? 'boss_mutant_flora' : nextEntry.id;
    if (this.nextBossTimer) {
      this.nextBossTimer.remove?.(false);
      this.nextBossTimer = null;
    }
    if (this.time?.delayedCall) {
      this.nextBossTimer = this.time.delayedCall(delayMs, () => {
        this.nextBossTimer = null;
        if (!this.isGameOver && this.activeGameMode === GameModeType.BOSS_RUSH) {
          this.startBossEncounter(nextBossId);
        }
      });
    }
  }

  private scheduleNextCrisisSurvivalRound(delayMs: number = 1800): void {
    if (this.nextCrisisTimer) {
      this.nextCrisisTimer.remove?.(false);
      this.nextCrisisTimer = null;
    }
    if (this.time?.delayedCall) {
      this.nextCrisisTimer = this.time.delayedCall(delayMs, () => {
        this.nextCrisisTimer = null;
        if (!this.isGameOver && this.activeGameMode === GameModeType.CRISIS_SURVIVAL) {
          this.hasRewardedActiveCrisis = false;
          this.hasFailedActiveCrisis = false;
          this.lastHandledEmpPulseCount = 0;
          this.crisisManager.triggerRandomCrisis(true);
          if (this.situationLog) {
            this.situationLog.updateFromCrisisManager(this.crisisManager, Date.now(), true);
          }
        }
      });
    }
  }

  private cancelModeChainTimers(): void {
    if (this.nextBossTimer) {
      this.nextBossTimer.remove?.(false);
      this.nextBossTimer = null;
    }
    if (this.nextCrisisTimer) {
      this.nextCrisisTimer.remove?.(false);
      this.nextCrisisTimer = null;
    }
  }

  private recordBossHitBombId(bId?: string): void {
    if (!bId) return;
    if (this.bossHitBombIds.size >= 64) {
      const oldest = this.bossHitBombIds.values().next().value;
      if (oldest !== undefined) {
        this.bossHitBombIds.delete(oldest);
      }
    }
    this.bossHitBombIds.add(bId);
    this.scheduleTransientCall(1000, () => {
      this.bossHitBombIds.delete(bId);
    });
  }

  private disarmActiveBomb(bomb: Phaser.Physics.Arcade.Sprite): void {
    if (!bomb || !bomb.active) return;
    const owner = (bomb.getData?.('owner') as string | undefined) || 'player';
    const isGhostBomb = Boolean(bomb.getData?.('isGhostBomb'));
    const enemy = bomb.getData?.('enemy') as (BaseEntity | BomberEnemy) | undefined;
    const ally = bomb.getData?.('ally') as MiniBomberAlly | undefined;
    const ownerSpawnGen = bomb.getData?.('ownerSpawnGen') as number | undefined;
    const bx = bomb.x;
    const by = bomb.y;

    this.resetPooledBombState(bomb);
    this.safeDisableSpriteBody(bomb);
    this.releaseBombOwnerCapacity(owner, isGhostBomb, enemy, ally, true, ownerSpawnGen);

    this.spawnFloatingText(bx, by - 20, '⚡ EMP DISARMED!', '#38bdf8');
  }

  private spawnGummyBossCubs(boss: GummyBearBoss, count: number): void {
    if (!this.enemies || count <= 0) return;
    const centerR = Math.max(1, Math.min(ROWS - 2, Math.floor(boss.y / TILE_SIZE)));
    const centerC = Math.max(1, Math.min(COLS - 2, Math.floor(boss.x / TILE_SIZE)));
    const children = this.enemies.getChildren();
    let spawned = 0;

    for (let ring = 1; ring <= 2 && spawned < count; ring++) {
      for (let di = 0; di < GameScene.SPAWN_ORTHOGONAL_DIRS.length && spawned < count; di++) {
        const dir = GameScene.SPAWN_ORTHOGONAL_DIRS[di];
        const tr = centerR + dir.dr * ring;
        const tc = centerC + dir.dc * ring;
        if (tr < 1 || tr >= ROWS - 1 || tc < 1 || tc >= COLS - 1) continue;
        if (this.map?.[tr]?.[tc] !== TILE_EMPTY) continue;

        const sx = tc * TILE_SIZE + TILE_SIZE / 2;
        const sy = tr * TILE_SIZE + TILE_SIZE / 2;
        let cub: MiniSplitterEnemy | undefined;
        for (let ci = 0; ci < children.length; ci++) {
          const cand = children[ci] as unknown as MiniSplitterEnemy;
          if (cand && !cand.active && cand.scene && cand instanceof MiniSplitterEnemy) {
            cub = cand.reviveAt(sx, sy);
            break;
          }
        }
        if (!cub) {
          cub = new MiniSplitterEnemy(this, sx, sy);
          (cub as unknown as PooledEnemySprite).archetype = 'SPLITTER_MINI';
          this.enemies.add(cub);
        }
        cub.bossOwnerRef = boss;
        cub.setTint?.(0xf43f5e);
        if (!cub.dropShadow || !cub.dropShadow.active) {
          this.attachEntityDropShadow(cub, 0.72);
        }
        spawned++;
      }
    }

    // Reconcile unspawned slots if arena was completely walled around boss
    for (let rem = spawned; rem < count; rem++) {
      boss.onMinionDefeated();
    }
  }

  private deactivateGroupEntities(group?: Phaser.Physics.Arcade.Group | null): void {
    if (!group) return;
    const children = group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const ent = children[i] as BaseEntity | undefined;
      if (!ent) continue;
      if (this.tweens?.killTweensOf) {
        this.tweens.killTweensOf(ent);
      }
      if (ent.dropShadow) {
        if (this.shadowPool) {
          this.shadowPool.release(ent.dropShadow);
        } else {
          ent.dropShadow.destroy();
        }
        ent.dropShadow = undefined;
      }
      if (ent.overheadUI && !ent.overheadUI.isDestroyed) {
        ent.overheadUI.destroy();
      }
      ent.bossOwnerRef = null;
      ent.tauntTarget = null;
      ent.tauntedUntil = 0;
      ent.isDead = true;
      this.safeDisableSpriteBody(ent);
    }
  }

  private applyUltimateSkillImpactToBoss(tr: number, tc: number): boolean {
    const boss = this.activeBoss;
    if (!boss || boss.bossState === BossState.DEFEATED) return false;

    if (boss instanceof MutantFloraBoss) {
      const cleansed = boss.cleanseRootsAt(tr, tc, 0);
      if (cleansed > 0) {
        this.score += 150 * cleansed;
      }
    }

    if (
      boss.bossState === BossState.INTRO ||
      boss.bossState === BossState.INTERMISSION ||
      (boss instanceof MutantFloraBoss && boss.isUnderground)
    ) {
      return false;
    }

    const tx = tc * TILE_SIZE + TILE_SIZE / 2;
    const ty = tr * TILE_SIZE + TILE_SIZE / 2;
    const dist = Phaser.Math.Distance.Between(tx, ty, boss.x, boss.y);
    if (dist > (boss.config.colliderRadius || 35) + 22) {
      return false;
    }

    if (boss instanceof QueenBeeBoss && boss.isFlying && boss.activeShieldCount > 0) {
      boss.popShield();
      if (boss.activeShieldCount === 0) {
        this.spawnFloatingText(boss.x, boss.y - 24, '🧁 ALL SHIELDS SHATTERED (3.0s STUN)!', '#fbbf24');
        this.bossHUD?.triggerStun(3.0, '🧁 All Shields Shattered!');
      } else {
        this.spawnFloatingText(boss.x, boss.y - 24, `🧁 SHIELD POPPED (${boss.activeShieldCount}/4)!`, '#fde047');
      }
      return true;
    }

    if (boss instanceof SteamToyTitanBoss && boss.checkGearDeflection(tx, ty)) {
      boss.spawnDeflectedGearShard(tx, ty);
      this.spawnFloatingText(boss.x, boss.y - 24, '⚙️ GEAR DEFLECTED!', '#f59e0b');
      return true;
    }

    if (!boss.canTakeDamage()) {
      boss.applyStun(2.0);
    }
    const hit = boss.takeBombDamage(2, 'skill');
    if (hit && this.bossHUD) {
      this.bossHUD.setHp(boss.currentHp);
      if ((boss.bossState as BossState) === BossState.STUNNED) {
        this.bossHUD.triggerStun(Math.max(0.5, boss.stunTimerMs / 1000), '💥 Ultimate Skill Impact!');
      }
    }
    if (boss.currentHp <= 0 || (boss.bossState as BossState) === BossState.DEFEATED) {
      this.handleActiveBossDefeated();
    }
    return true;
  }

  private readonly _flushPendingBossTrapBomb = (): void => {
    const bomb = this.pendingBossTrapBomb;
    this.pendingBossTrapBomb = null;
    if (bomb && bomb.active) {
      if (typeof bomb.getData === 'function' && typeof bomb.setData === 'function') {
        let trapBombId = bomb.getData('id') as string | undefined;
        if (!trapBombId) {
          trapBombId = this.allocBombId('bomb');
          bomb.setData('id', trapBombId);
        }
        this.recordBossHitBombId(trapBombId);
      }
      const bCol = Math.floor(bomb.x / TILE_SIZE);
      const bRow = Math.floor(bomb.y / TILE_SIZE);
      this.explodeBomb(bomb, bRow, bCol);
    }
    if (this.activeBoss) {
      if (this.bossHUD) {
        this.bossHUD.setHp(this.activeBoss.currentHp);
      }
      if (
        this.activeBoss.currentHp <= 0 ||
        (this.activeBoss.bossState as BossState) === BossState.DEFEATED
      ) {
        this.handleActiveBossDefeated();
      }
    }
  };

  private readonly _gummyLandingBombCheck = (): boolean => {
    const boss = this.activeBoss;
    if (!(boss instanceof GummyBearBoss) || !this.bombs) return false;
    const landX = Number.isFinite(boss.targetLandingX) ? boss.targetLandingX : boss.x;
    const landY = Number.isFinite(boss.targetLandingY) ? boss.targetLandingY : boss.y;
    const bossRadius = boss.config.colliderRadius || 35;
    const bombsList = this.bombs.getChildren();
    for (let bi = 0; bi < bombsList.length; bi++) {
      const bomb = bombsList[bi] as Phaser.Physics.Arcade.Sprite | undefined;
      if (bomb && bomb.active) {
        const dist = Phaser.Math.Distance.Between(bomb.x, bomb.y, landX, landY);
        if (dist < bossRadius + 16) {
          const bId =
            typeof bomb.getData === 'function' ? (bomb.getData('id') as string | undefined) : undefined;
          this.recordBossHitBombId(bId);
          this.pendingBossTrapBomb = bomb;
          this.spawnFloatingText(landX, landY - 24, '👑 MASTERPLAY LURE (4.0s STUN)!', '#fbbf24');
          return true;
        }
      }
    }
    return false;
  };

  private readonly _hamsterHeadOnBombCheck = (): boolean => {
    const boss = this.activeBoss;
    if (!(boss instanceof HamsterBoss) || !boss.isDashing || !this.bombs) return false;
    const bossRadius = boss.config.colliderRadius || 38;
    const bombsList = this.bombs.getChildren();
    for (let bi = 0; bi < bombsList.length; bi++) {
      const bomb = bombsList[bi] as Phaser.Physics.Arcade.Sprite | undefined;
      if (bomb && bomb.active) {
        const dist = Phaser.Math.Distance.Between(bomb.x, bomb.y, boss.x, boss.y);
        if (dist < bossRadius + 16) {
          const bId =
            typeof bomb.getData === 'function' ? (bomb.getData('id') as string | undefined) : undefined;
          this.recordBossHitBombId(bId);
          this.pendingBossTrapBomb = bomb;
          this.spawnFloatingText(boss.x, boss.y - 24, '🐹 HEAD-ON BOMB TRAP (3.0s STUN)!', '#22d3ee');
          return true;
        }
      }
    }
    return false;
  };

  private readonly _queenDiveCraterBombCheck = (): boolean => {
    const boss = this.activeBoss;
    if (!(boss instanceof QueenBeeBoss) || !this.bombs) return false;
    const diveX = Number.isFinite(boss.targetDiveX) ? boss.targetDiveX : boss.x;
    const diveY = Number.isFinite(boss.targetDiveY) ? boss.targetDiveY : boss.y;
    const bossRadius = boss.config.colliderRadius || 36;
    const bombsList = this.bombs.getChildren();
    for (let bi = 0; bi < bombsList.length; bi++) {
      const bomb = bombsList[bi] as Phaser.Physics.Arcade.Sprite | undefined;
      if (bomb && bomb.active) {
        const dist = Phaser.Math.Distance.Between(bomb.x, bomb.y, diveX, diveY);
        if (dist < bossRadius + 16) {
          const bId =
            typeof bomb.getData === 'function' ? (bomb.getData('id') as string | undefined) : undefined;
          this.recordBossHitBombId(bId);
          this.pendingBossTrapBomb = bomb;
          this.spawnFloatingText(diveX, diveY - 24, '🧁 ROYAL DIVE CRATER TRAP (3.5s STUN)!', '#fbbf24');
          return true;
        }
      }
    }
    return false;
  };

  private detonateStackedChainRange(stackBase: number): void {
    const stackEnd = this.scratchChainStackTop;
    if (stackEnd <= stackBase) return;
    try {
      for (let sIdx = stackBase; sIdx < stackEnd; sIdx++) {
        const target = this.scratchChainStack[sIdx];
        this.scratchChainStack[sIdx] = null;
        if (target && target.active) {
          target.setData?.('isChainDetonated', true);
          const bCol = Math.floor(target.x / TILE_SIZE);
          const bRow = Math.floor(target.y / TILE_SIZE);
          this.explodeBomb(target, bRow, bCol);
        }
      }
    } finally {
      for (let sIdx = stackBase; sIdx < stackEnd; sIdx++) {
        this.scratchChainStack[sIdx] = null;
      }
      this.scratchChainStackTop = stackBase;
    }
  }
  private readonly scratchRelicCandidatePool: Array<{ id: string; r: number; c: number }> = Array.from(
    { length: 128 },
    () => ({ id: '', r: 0, c: 0 })
  );
  private readonly scratchRelicEnemiesView: Array<{ id: string; r: number; c: number }> = [];
  private lastEquippedRelicsPayload: RelicId[] = [];
  private lastAbyssalRelicAudioMs: number = -9999;
  private isUltimateChronoFrozen: boolean = false;
  private crisisGraphicsDirty: boolean = false;
  private hazardGraphicsDirty: boolean = false;
  private readonly poisonMistRemainingMs: Float32Array = new Float32Array(ROWS * COLS);
  private activePoisonMistCount: number = 0;
  public poisonMistGraphics: Phaser.GameObjects.Graphics | null = null;
  private poisonMistGraphicsDirty: boolean = false;
  private lastFrostAudioState: FrostLifecycleState = FrostLifecycleState.DORMANT;
  private readonly scratchMeteorUsedMask: Uint8Array = new Uint8Array(ROWS * COLS);
  private readonly scratchGildedChestMask: Uint8Array = new Uint8Array(ROWS * COLS);
  private readonly scratchMeteorTargetsR: Int16Array = new Int16Array(32);
  private readonly scratchMeteorTargetsC: Int16Array = new Int16Array(32);
  private static readonly CHRONO_TICK_DELAYS_MS: readonly number[] = Object.freeze([2000, 3000, 4000, 4500]);
  private activeStompSlowDelta: number = 0;
  private activeStompSlowFraction: number = 0;
  private activeStompSlowTimer: Phaser.Time.TimerEvent | null = null;
  public readonly dashDecoyTarget: { x: number; y: number; active: boolean; isDead: boolean } = {
    x: 0,
    y: 0,
    active: false,
    isDead: false,
  };
  private dashDecoyTimer: Phaser.Time.TimerEvent | null = null;
  private nextFallbackEntityUid: number = 1;
  private readonly scratchSeparationOptions: SpatialSeparationOptions = {
    iterations: 1,
    separationFactor: 0.4,
    bounds: { minX: 20, maxX: 600 - 20, minY: 20, maxY: 500 },
  };

  public setActiveBombsFrozen(frozen: boolean): void {
    if (!this.bombs || typeof this.bombs.getChildren !== 'function') return;
    const bombsList = this.bombs.getChildren();
    for (let bi = 0; bi < bombsList.length; bi++) {
      const b = bombsList[bi] as Phaser.Physics.Arcade.Sprite | undefined;
      if (!b || !b.active) continue;
      const ft = b.getData?.('fuseTimer') as Phaser.Time.TimerEvent | undefined;
      if (ft && ft !== (b as unknown)) {
        ft.paused = frozen;
      }
      const tc = b.getData?.('tweenChain') as Phaser.Tweens.TweenChain | undefined;
      if (tc && tc !== (b as unknown)) {
        if (frozen && typeof tc.pause === 'function') {
          tc.pause();
        } else if (!frozen && typeof tc.resume === 'function') {
          tc.resume();
        }
      }
      if (b.getData?.('isSliding') === true) {
        if (frozen) {
          b.setVelocity?.(0, 0);
        } else {
          const slideDir = b.getData?.('slideDir') as { x: number; y: number } | undefined;
          const slideSpeed = (b.getData?.('slideSpeed') as number) || BOMB_KICK_SPEED;
          if (slideDir && slideDir !== (b as unknown) && (slideDir.x !== 0 || slideDir.y !== 0)) {
            b.setVelocity?.(slideDir.x * slideSpeed, slideDir.y * slideSpeed);
          }
        }
      }
    }
  }

  private getStableEntityId(e: BaseEntity | Phaser.GameObjects.GameObject): string {
    const rec = e as unknown as { entityId?: string; id?: string; _fallbackUid?: string };
    if (typeof rec.id === 'string' && rec.id.length > 0) return rec.id;
    if (typeof rec.entityId === 'string' && rec.entityId.length > 0) return rec.entityId;
    if (!rec._fallbackUid) {
      rec._fallbackUid = `ent_fb_${this.nextFallbackEntityUid++}`;
    }
    return rec._fallbackUid;
  }

  private gatherRelicEnemyCandidates(): Array<{ id: string; r: number; c: number }> {
    this.scratchRelicEnemiesView.length = 0;
    if (!this.enemies) return this.scratchRelicEnemiesView;
    const children = this.enemies.getChildren();
    let count = 0;
    for (let i = 0; i < children.length; i++) {
      const e = children[i] as BaseEntity;
      if (e && e.active && !e.isDead && Number.isFinite(e.x) && Number.isFinite(e.y)) {
        let slot = this.scratchRelicCandidatePool[count];
        if (!slot) {
          slot = { id: '', r: 0, c: 0 };
          this.scratchRelicCandidatePool[count] = slot;
        }
        slot.id = this.getStableEntityId(e);
        slot.r = Math.floor(e.y / TILE_SIZE);
        slot.c = Math.floor(e.x / TILE_SIZE);
        this.scratchRelicEnemiesView[count] = slot;
        count++;
      }
    }
    return this.scratchRelicEnemiesView;
  }

  private playAbyssalRelicAudioCue(isHadalBrine: boolean, nowMs: number): void {
    if (nowMs - this.lastAbyssalRelicAudioMs < 140) return;
    this.lastAbyssalRelicAudioMs = nowMs;
    try {
      const soundMgr = this.sound as unknown as { context?: AudioContext; mute?: boolean } | undefined;
      if (!soundMgr || soundMgr.mute || !soundMgr.context) return;
      const pool = AudioVoicePool.getInstance(16);
      pool.init(soundMgr.context);
      pool.playTone(ABYSSAL_MAELSTROM_AUDIO_PRIMARY);
      pool.playTone(ABYSSAL_MAELSTROM_AUDIO_SUB);
      if (isHadalBrine) {
        pool.playTone(HADAL_BRINE_AUDIO_CRACK);
      }
    } catch {
      // Headless / WebAudio unavailable safe no-op
    }
  }

  private readonly _clockworkRowConveyor: ConveyorConfig = { row: 6, col: 1, dirX: 1, dirY: 0 };
  private readonly _clockworkColConveyor: ConveyorConfig = { row: 1, col: 7, dirX: 0, dirY: 1 };

  private getConveyorAt(row: number, col: number): ConveyorConfig | undefined {
    for (let i = 0; i < this.conveyors.length; i++) {
      const c = this.conveyors[i];
      if (c.row === row && c.col === col) return c;
    }
    if (
      this.crisisManager?.isCrisisActive() &&
      this.crisisManager.getCurrentCrisisType() === CrisisType.CLOCKWORK_REBELLION
    ) {
      const h = this.crisisManager.getHazardAt(row, col);
      if (h && h.type === HazardType.CONVEYOR_BELT) {
        if (h.data === 2) {
          this._clockworkColConveyor.row = row;
          this._clockworkColConveyor.col = col;
          return this._clockworkColConveyor;
        }
        this._clockworkRowConveyor.row = row;
        this._clockworkRowConveyor.col = col;
        return this._clockworkRowConveyor;
      }
    }
    return undefined;
  }

  private collectActiveEntitiesFromGroup(group?: Phaser.Physics.Arcade.Group): void {
    if (!group) return;
    const children = group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const e = children[i] as BaseEntity;
      if (e && e.active && !e.isDead && e.overheadUI) {
        this.scratchActiveEntities.push(e);
      }
    }
  }

  private snapBombToTileCenter(bomb: Phaser.Physics.Arcade.Sprite, col: number, row: number): void {
    const safeCol = Math.max(0, Math.min(COLS - 1, col));
    const safeRow = Math.max(0, Math.min(ROWS - 1, row));
    const cx = safeCol * TILE_SIZE + TILE_SIZE / 2;
    const cy = safeRow * TILE_SIZE + TILE_SIZE / 2;
    if (typeof bomb.setPosition === 'function') {
      bomb.setPosition(cx, cy);
    } else {
      bomb.x = cx;
      bomb.y = cy;
    }
    const bBody = bomb.body as Phaser.Physics.Arcade.Body | undefined;
    if (bBody?.position) {
      bBody.position.x = cx - (bBody.halfWidth ?? 16);
      bBody.position.y = cy - (bBody.halfHeight ?? 16);
    }
  }

  private vaporizeMinionByHazard(
    enemy: BaseEntity,
    damage: number,
    scoreBonus: number,
    ultimateChargeBonus: number,
    floatingText: string,
    color: string,
    yOffset: number = 14,
    spawnParticles: boolean = false
  ): boolean {
    if (!enemy || !enemy.active || enemy.isDead) return false;
    const ex = enemy.x;
    const ey = enemy.y;
    if (typeof enemy.takeDamage === 'function') {
      enemy.takeDamage(damage, 'hazard', this.time.now);
    }
    if (enemy.active && !enemy.isDead) {
      if (typeof enemy.die === 'function') {
        enemy.die(this.time.now);
      } else {
        this.safeDisableSpriteBody(enemy);
      }
    }
    if (!enemy.active || enemy.isDead) {
      this.score += scoreBonus || 0;
      this.addUltimateCharge(ultimateChargeBonus || 0);
      this.emitStatsUpdate();
      this.spawnFloatingText(ex, ey - yOffset, floatingText, color);
      if (spawnParticles) {
        this.spawnPickupParticles(ex, ey, color);
      }
      return true;
    }
    return false;
  }

  private isTilePassableForPlayer(r: number, c: number, playerRow: number, playerCol: number): boolean {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
    if (this.map[r][c] === TILE_WALL) return false;
    if (this.map[r][c] === TILE_BLOCK && !this.hasWallPass) return false;

    if (!this.hasBombPass && this.bombs) {
      const bombsList = this.bombs.getChildren();
      for (let i = 0; i < bombsList.length; i++) {
        const b = bombsList[i] as Phaser.Physics.Arcade.Sprite;
        if (b.active) {
          const br = Math.floor(b.y / TILE_SIZE);
          const bc = Math.floor(b.x / TILE_SIZE);
          if (br === r && bc === c) {
            // Allow stepping off a bomb if player is currently on it
            if (!(playerRow === r && playerCol === c)) {
              return false;
            }
          }
        }
      }
    }
    return true;
  }
  private statsTimerAccumulator: number = 0;

  // Crisis Subsystem & Progression Integration
  public activeGameMode: GameModeType = GameModeType.STANDARD;
  public crisisManager: CrisisManager = new CrisisManager();
  public waveDirector: WaveDirector = new WaveDirector(this.crisisManager);
  public situationLog: SituationLog | null = null;
  public crisisGraphics: Phaser.GameObjects.Graphics | null = null;
  public hasRewardedActiveCrisis: boolean = false;
  public hasFailedActiveCrisis: boolean = false;
  private crisisBonusBombSlotsApplied: number = 0;
  private lastHandledEmpPulseCount: number = 0;
  private nextBossTimer: Phaser.Time.TimerEvent | null = null;
  private nextCrisisTimer: Phaser.Time.TimerEvent | null = null;

  // Dynamic Hazard System Integration
  public dynamicHazard: DynamicHazard = new DynamicHazard();
  public gravityHazard: GravityHazard = new GravityHazard();
  public frostHazard: FrostHazard = new FrostHazard();
  public voltHazard: VoltHazard = new VoltHazard();
  public magmaHazard: MagmaHazard = new MagmaHazard();
  public miasmaHazard: MiasmaHazard = new MiasmaHazard();
  public chronoHazard: ChronoHazard = new ChronoHazard();
  public solarHazard: SolarHazard = new SolarHazard();
  public nebulaHazard: NebulaHazard = new NebulaHazard();
  public abyssalHazard: AbyssalHazard = new AbyssalHazard();
  public lastGravitationalEscapeTimestampMs: number = 0;
  public lastFrostChillFloatingTextMs: number = -9999;
  public lastStaticShockFloatingTextMs: number = -9999;
  public lastThermalSingeFloatingTextMs: number = -9999;
  public lastNeurotoxinFloatingTextMs: number = -9999;
  public lastTemporalDilationFloatingTextMs: number = -9999;
  public lastSunstrokeFloatingTextMs: number = -9999;
  public lastCosmicDazeFloatingTextMs: number = -9999;
  public lastHydrostaticDragFloatingTextMs: number = -9999;
  public dynamicHazardAudio: DynamicHazardAudio = DynamicHazardAudio.getInstance();
  public gravityHazardAudio: GravityHazardAudio = GravityHazardAudio.getInstance();
  public frostHazardAudio: FrostHazardAudio = FrostHazardAudio.getInstance();
  public voltHazardAudio: VoltHazardAudio = VoltHazardAudio.getInstance();
  public magmaHazardAudio: MagmaHazardAudio = MagmaHazardAudio.getInstance();
  public miasmaHazardAudio: MiasmaHazardAudio = MiasmaHazardAudio.getInstance();
  public chronoHazardAudio: ChronoHazardAudio = ChronoHazardAudio.getInstance();
  public solarHazardAudio: SolarHazardAudio = SolarHazardAudio.getInstance();
  public nebulaHazardAudio: NebulaHazardAudio = NebulaHazardAudio.getInstance();
  public abyssalHazardAudio: AbyssalHazardAudio = AbyssalHazardAudio.getInstance();
  public hazardGraphics: Phaser.GameObjects.Graphics | null = null;
  private readonly hazardRendererContext: HazardRendererContext = {
    dynamicHazard: this.dynamicHazard,
    gravityHazard: this.gravityHazard,
    frostHazard: this.frostHazard,
    voltHazard: this.voltHazard,
    magmaHazard: this.magmaHazard,
    miasmaHazard: this.miasmaHazard,
    chronoHazard: this.chronoHazard,
    solarHazard: this.solarHazard,
    nebulaHazard: this.nebulaHazard,
    abyssalHazard: this.abyssalHazard,
  };
  private readonly speedCalcOptions: SpeedCalculationOptions = {
    baseSpeed: 150,
    perkSpeedBonus: 0,
    surgeBonus: 0,
    isDashing: false,
    dashSpeed: 280,
    phaseJitterActive: false,
    speedMultiplier: 1.0,
  };

  public hasBuff(id: string): boolean {
    if (!this.activeBuffs) return false;
    for (let i = 0; i < this.activeBuffs.length; i++) {
      if (this.activeBuffs[i].id === id) return true;
    }
    return false;
  }

  public findBuff(id: string): ActiveBuff | undefined {
    if (!this.activeBuffs) return undefined;
    for (let i = 0; i < this.activeBuffs.length; i++) {
      if (this.activeBuffs[i].id === id) return this.activeBuffs[i];
    }
    return undefined;
  }

  public removeBuffById(id: string): boolean {
    if (!this.activeBuffs || this.activeBuffs.length === 0) return false;
    let writeIdx = 0;
    let removed = false;
    for (let i = 0; i < this.activeBuffs.length; i++) {
      const b = this.activeBuffs[i];
      if (b.id === id) {
        removed = true;
        this.activeBuffPool?.release(b);
      } else {
        this.activeBuffs[writeIdx++] = b;
      }
    }
    if (removed) {
      this.activeBuffs.length = writeIdx;
      const prevTimer = this.activeDebuffTintTimers.get(id);
      if (prevTimer) {
        prevTimer.remove?.(false);
        this.activeDebuffTintTimers.delete(id);
      }
    }
    return removed;
  }

  public readonly activeBuffPool: Pooling.ObjectPool<ActiveBuff> = new Pooling.ObjectPool<ActiveBuff>({
    capacity: 32,
    factory: () => ({
      id: '',
      name: '',
      icon: '',
      color: '#ffffff',
      remainingMs: 0,
      totalMs: 0,
    }),
    reset: (b) => {
      b.remainingMs = 0;
      b.totalMs = 0;
    },
  });

  public readonly masteryBonusPool: Pooling.ObjectPool<{ delta: number; timer?: Phaser.Time.TimerEvent }> =
    new Pooling.ObjectPool<{ delta: number; timer?: Phaser.Time.TimerEvent }>({
      capacity: 16,
      factory: () => ({ delta: 0, timer: undefined }),
      reset: (slot) => {
        slot.delta = 0;
        slot.timer = undefined;
      },
    });

  public upsertActiveBuff(
    id: string,
    name: string,
    icon: string,
    color: string,
    remainingMs: number,
    totalMs: number,
    targetList: ActiveBuff[] = this.activeBuffs
  ): ActiveBuff {
    for (let i = 0; i < targetList.length; i++) {
      const existing = targetList[i];
      if (existing && existing.id === id) {
        existing.remainingMs = remainingMs;
        existing.totalMs = totalMs;
        return existing;
      }
    }
    const pooled = this.activeBuffPool?.acquire();
    if (pooled) {
      pooled.id = id;
      pooled.name = name;
      pooled.icon = icon;
      pooled.color = color;
      pooled.remainingMs = remainingMs;
      pooled.totalMs = totalMs;
      targetList.push(pooled);
      return pooled;
    }
    const fallback: ActiveBuff = { id, name, icon, color, remainingMs, totalMs };
    targetList.push(fallback);
    return fallback;
  }

  private clearActiveBuffsInPlace(): void {
    if (Array.isArray(this.activeBuffs)) {
      for (let i = 0; i < this.activeBuffs.length; i++) {
        const b = this.activeBuffs[i];
        if (b) {
          this.activeBuffPool?.release(b);
        }
      }
      this.activeBuffs.length = 0;
    } else {
      this.activeBuffs = [];
    }
    this.activeBuffPool?.releaseAll();
  }

  private restorePlayerMasteryVisuals(): void {
    if (!this.player || !this.player.active) return;
    const hasRemainingMasteryAura =
      this.activeMasterySpeedBonuses.size > 0 ||
      this.hasBuff('DISTORTION_BARRIER') ||
      this.activeDebuffTintTimers.has('QUANTUM_PHASE_INVULN');
    if (!hasRemainingMasteryAura) {
      this.player.setAlpha(this.isCloaked ? 0.35 : 1.0);
      this.player.clearTint();
    }
    if ((this.time?.now ?? Date.now()) >= this.shieldInvulnerableUntil && !this.isAegisOverdriveActive) {
      this.isInvulnerable = false;
    }
  }

  private activeMasterySpeedBonuses: Map<
    string,
    { delta: number; timer?: Phaser.Time.TimerEvent }
  > = new Map();
  private activeDebuffTintTimers: Map<string, Phaser.Time.TimerEvent> = new Map();
  private activeChronoFreezeTimer: Phaser.Time.TimerEvent | null = null;
  private activeChronoSpeedBoost: number = 0;
  private activeAegisSpeedBonus: number = 0;
  private runGenerationId: number = 0;
  private readonly pendingTransientTimers: Set<Phaser.Time.TimerEvent> = new Set();
  private readonly pendingTransientCleanups: Set<() => void> = new Set();

  public registerTransientVfxCleanup(cleanup: () => void): (() => void) | undefined {
    const cleanups = this.pendingTransientCleanups;
    if (!cleanups) return undefined;
    cleanups.add(cleanup);
    return () => {
      cleanups.delete(cleanup);
    };
  }

  private scheduleTransientCall(delayMs: number, callback: () => void): Phaser.Time.TimerEvent | undefined {
    if (!this.time?.delayedCall) return undefined;
    const timers = this.pendingTransientTimers;
    if (!timers) {
      return this.time.delayedCall(delayMs, callback);
    }
    const expectedGen = this.runGenerationId ?? 0;
    const timerRef: Phaser.Time.TimerEvent | undefined = this.time.delayedCall(delayMs, () => {
      if (timerRef) {
        timers.delete(timerRef);
      }
      if ((this.runGenerationId ?? 0) !== expectedGen) return;
      callback();
    });
    if (timerRef) {
      timers.add(timerRef);
    }
    return timerRef;
  }

  private abortPendingTransientEffects(): void {
    this.runGenerationId = ((this.runGenerationId ?? 0) + 1) >>> 0;
    if (this.pendingTransientTimers && this.pendingTransientTimers.size > 0) {
      for (const t of this.pendingTransientTimers) {
        t.paused = false;
        t.remove?.(false);
        if (
          typeof (this.time as unknown as { removeEvent?: (ev: Phaser.Time.TimerEvent) => void })
            ?.removeEvent === 'function'
        ) {
          this.time.removeEvent(t);
        }
      }
      this.pendingTransientTimers.clear();
    }
    if (this.pendingTransientCleanups && this.pendingTransientCleanups.size > 0) {
      for (const cleanup of this.pendingTransientCleanups) {
        try {
          cleanup();
        } catch {
          // Safe cleanup guard
        }
      }
      this.pendingTransientCleanups.clear();
    }
    if (!this.isGameOver && this.physics?.world?.isPaused) {
      this.physics.world.resume();
    }
    this.isHitStopActive = false;
    if (this.hitStopTimeout) {
      clearTimeout(this.hitStopTimeout);
      this.hitStopTimeout = null;
    }
  }

  public getPermanentBaseSpeed(): number {
    let totalActiveDelta = 0;
    for (const entry of this.activeMasterySpeedBonuses.values()) {
      totalActiveDelta += entry.delta;
    }
    return Math.max(
      BASE_PLAYER_SPEED,
      this.playerSpeed +
        this.activeStompSlowDelta -
        totalActiveDelta -
        this.activeChronoSpeedBoost -
        this.activeAegisSpeedBonus
    );
  }

  private recomputeEffectivePlayerSpeed(permanentBaseSpeed: number): void {
    let totalActiveDelta = 0;
    for (const entry of this.activeMasterySpeedBonuses.values()) {
      totalActiveDelta += entry.delta;
    }
    const preSlowSpeed =
      permanentBaseSpeed +
      totalActiveDelta +
      this.activeChronoSpeedBoost +
      this.activeAegisSpeedBonus;
    if (this.activeStompSlowTimer !== null && this.activeStompSlowFraction > 0) {
      const slowedSpeed = Math.max(70, preSlowSpeed * (1 - this.activeStompSlowFraction));
      this.activeStompSlowDelta = Math.max(0, preSlowSpeed - slowedSpeed);
      this.playerSpeed = slowedSpeed;
    } else {
      if (this.activeStompSlowTimer === null) {
        this.activeStompSlowFraction = 0;
      }
      this.activeStompSlowDelta = Math.min(
        Math.max(0, this.activeStompSlowDelta),
        Math.max(0, preSlowSpeed - 70)
      );
      this.playerSpeed = Math.max(70, preSlowSpeed - this.activeStompSlowDelta);
    }
  }

  private teardownActiveUltimateStates(): void {
    const baseSpeed = this.getPermanentBaseSpeed();
    this.abortPendingTransientEffects();
    if (this.activeChronoFreezeTimer) {
      this.activeChronoFreezeTimer.remove?.(false);
      this.activeChronoFreezeTimer = null;
    }
    if (this.chronoStasisVisual) {
      this.chronoStasisVisual.destroy();
      this.chronoStasisVisual = null;
    }
    if (this.aegisDomeVisual) {
      this.aegisDomeVisual.destroy();
      this.aegisDomeVisual = null;
    }
    this.isUltimateChronoFrozen = false;
    this.activeChronoSpeedBoost = 0;
    this.isAegisOverdriveActive = false;
    this.aegisDurationMs = 0;
    this.activeAegisSpeedBonus = 0;
    this.isTimeFrozen = this.hasBuff('TIME_FREEZE');
    this.recomputeEffectivePlayerSpeed(baseSpeed);
  }

  private clearMasteryAndDebuffTimers(): void {
    const baseSpeed = this.getPermanentBaseSpeed();
    for (const entry of this.activeMasterySpeedBonuses.values()) {
      entry.timer?.remove?.(false);
      this.masteryBonusPool?.release(entry);
    }
    this.activeMasterySpeedBonuses.clear();
    this.masteryBonusPool?.releaseAll();
    for (const timer of this.activeDebuffTintTimers.values()) {
      timer?.remove?.(false);
    }
    this.activeDebuffTintTimers.clear();
    if (this.activeStompSlowTimer) {
      this.activeStompSlowTimer.remove?.(false);
      this.activeStompSlowTimer = null;
    }
    this.activeStompSlowDelta = 0;
    this.activeStompSlowFraction = 0;
    if (this.activeChronoFreezeTimer) {
      this.activeChronoFreezeTimer.remove?.(false);
      this.activeChronoFreezeTimer = null;
    }
    this.activeChronoSpeedBoost = 0;
    this.activeAegisSpeedBonus = 0;
    this.playerSpeed = baseSpeed;
  }

  private applyMasterySpeedBurst(
    key: string,
    computeBoostedSpeed: number | ((baseSpeed: number) => number),
    durationMs: number,
    onExpireOrRestoreMastery?: boolean | (() => void),
    floorBoosted: boolean = false
  ): void {
    const permanentBaseSpeed = this.getPermanentBaseSpeed();

    const existingBonus = this.activeMasterySpeedBonuses.get(key);
    if (existingBonus) {
      existingBonus.timer?.remove?.(false);
    }

    const boostedSpeed =
      typeof computeBoostedSpeed === 'function'
        ? computeBoostedSpeed(permanentBaseSpeed)
        : floorBoosted
          ? Math.floor(permanentBaseSpeed * computeBoostedSpeed)
          : permanentBaseSpeed * computeBoostedSpeed;
    const delta = Math.max(0, boostedSpeed - permanentBaseSpeed);

    const timer = this.time?.delayedCall
      ? this.time.delayedCall(durationMs, () => {
          const cur = this.activeMasterySpeedBonuses.get(key);
          if (cur) {
            const curBaseSpeed = this.getPermanentBaseSpeed();
            this.activeMasterySpeedBonuses.delete(key);
            this.masteryBonusPool?.release(cur);
            this.recomputeEffectivePlayerSpeed(curBaseSpeed);
          }
          if (onExpireOrRestoreMastery === true) {
            this.restorePlayerMasteryVisuals();
          } else if (typeof onExpireOrRestoreMastery === 'function') {
            onExpireOrRestoreMastery();
          }
        })
      : undefined;

    if (existingBonus) {
      existingBonus.delta = delta;
      existingBonus.timer = timer;
    } else {
      const slot = this.masteryBonusPool?.acquire();
      if (slot) {
        slot.delta = delta;
        slot.timer = timer;
        this.activeMasterySpeedBonuses.set(key, slot);
      } else {
        this.activeMasterySpeedBonuses.set(key, { delta, timer });
      }
    }

    this.recomputeEffectivePlayerSpeed(permanentBaseSpeed);
  }

  private onDebuffTintTimerExpired(key: string): void {
    if (key === 'QUANTUM_PHASE_INVULN' || key === 'DISTORTION_BARRIER') {
      this.restorePlayerMasteryVisuals();
      return;
    }
    if (!this.player || !this.player.active) return;
    if (key === 'ABYSSAL_UNDERTOW') {
      if (!this.hasBuff('HYDROSTATIC_DRAG') && !this.hasBuff('ABYSSAL_UNDERTOW')) {
        this.player.clearTint();
      }
      return;
    }
    if (key === 'PHASE_JITTER') {
      if (!this.isInvulnerable && !this.hasBuff('PHASE_JITTER')) {
        this.player.clearTint();
      }
      return;
    }
    if (!this.hasBuff(key)) {
      this.player.clearTint();
    }
  }

  private scheduleDebuffTintClear(
    key: string,
    durationMs: number,
    onClear?: (() => void) | null,
    wasAlreadyActive: boolean = false,
    previousRemainingMs: number = 0
  ): void {
    if (
      wasAlreadyActive &&
      this.activeDebuffTintTimers.has(key) &&
      previousRemainingMs >= durationMs - 100
    ) {
      return;
    }
    const prevTimer = this.activeDebuffTintTimers.get(key);
    if (prevTimer) {
      prevTimer.remove?.(false);
    }
    if (this.time?.delayedCall) {
      const nextTimer = this.time.delayedCall(durationMs, () => {
        this.activeDebuffTintTimers.delete(key);
        if (typeof onClear === 'function') {
          onClear();
        } else {
          this.onDebuffTintTimerExpired(key);
        }
      });
      if (nextTimer) {
        this.activeDebuffTintTimers.set(key, nextTimer);
      }
    }
  }

  private isBombKnockbackNeighborOpen(
    bombsList: Phaser.GameObjects.GameObject[],
    selfBomb: Phaser.Physics.Arcade.Sprite,
    stepR: number,
    stepC: number
  ): boolean {
    if (stepR < 1 || stepR >= ROWS - 1 || stepC < 1 || stepC >= COLS - 1) return false;
    if (this.map?.[stepR]?.[stepC] !== TILE_EMPTY) return false;
    for (let oi = 0; oi < bombsList.length; oi++) {
      const ob = bombsList[oi] as Phaser.Physics.Arcade.Sprite;
      if (ob && ob.active && ob !== selfBomb) {
        if (Math.floor(ob.y / TILE_SIZE) === stepR && Math.floor(ob.x / TILE_SIZE) === stepC) {
          return false;
        }
      }
    }
    return true;
  }

  public acquirePooledGroupSprite(
    group: Phaser.Physics.Arcade.Group | undefined | null,
    x: number,
    y: number,
    textureKey: string
  ): Phaser.Physics.Arcade.Sprite | null {
    if (!group) return null;
    let sprite: Phaser.Physics.Arcade.Sprite | null = null;
    const groupWithGet = group as Phaser.Physics.Arcade.Group & {
      get?: (gx: number, gy: number, key?: string) => Phaser.Physics.Arcade.Sprite | null;
      maxSize?: number;
    };
    if (typeof groupWithGet.get === 'function') {
      sprite = groupWithGet.get(x, y, textureKey);
    } else {
      const children = group.getChildren();
      for (let i = 0; i < children.length; i++) {
        const candidate = children[i] as Phaser.Physics.Arcade.Sprite;
        if (candidate && candidate.active === false) {
          sprite = candidate;
          break;
        }
      }
      if (!sprite) {
        const maxSize = typeof groupWithGet.maxSize === 'number' ? groupWithGet.maxSize : -1;
        if (maxSize > 0 && children.length >= maxSize) {
          return null;
        }
        sprite = group.create(x, y, textureKey) as Phaser.Physics.Arcade.Sprite | null;
      }
    }
    if (!sprite) return null;

    if (typeof this.tweens?.killTweensOf === 'function') {
      this.tweens.killTweensOf(sprite);
    }
    if (typeof sprite.setTexture === 'function') {
      sprite.setTexture(textureKey);
    }
    sprite.clearTint?.();
    sprite.setAlpha?.(1);
    sprite.setScale?.(1, 1);
    sprite.setAngle?.(0);
    (sprite as unknown as { setFlip?: (x: boolean, y: boolean) => void }).setFlip?.(false, false);
    (sprite as unknown as { setOrigin?: (x: number, y: number) => void }).setOrigin?.(0.5, 0.5);
    sprite.setActive?.(true);
    sprite.setVisible?.(true);
    if (typeof sprite.enableBody === 'function') {
      sprite.enableBody(true, x, y, true, true);
    } else {
      sprite.setPosition?.(x, y);
    }
    sprite.setVelocity?.(0, 0);
    return sprite;
  }

  private resetPooledBombState(bomb: Phaser.Physics.Arcade.Sprite): void {
    const prevTimer = bomb.getData?.('fuseTimer') as Phaser.Time.TimerEvent | undefined;
    if (prevTimer && prevTimer !== (bomb as unknown)) {
      prevTimer.paused = false;
      if (typeof prevTimer.remove === 'function') {
        prevTimer.remove(false);
      }
      if (typeof (this.time as unknown as { removeEvent?: (ev: Phaser.Time.TimerEvent) => void })?.removeEvent === 'function') {
        this.time.removeEvent(prevTimer);
      }
    }
    const prevChain = bomb.getData?.('tweenChain') as Phaser.Tweens.TweenChain | undefined;
    if (prevChain && prevChain !== (bomb as unknown) && typeof prevChain.stop === 'function') {
      prevChain.stop();
    }
    const ignoring = bomb.getData?.('ignoringColliders') as Set<Phaser.GameObjects.GameObject> | undefined;
    if (ignoring instanceof Set) {
      ignoring.clear();
    }
    const slideDir = bomb.getData?.('slideDir') as { x: number; y: number } | undefined;
    if (slideDir && slideDir !== (bomb as unknown)) {
      slideDir.x = 0;
      slideDir.y = 0;
    }
    const prevId = bomb.getData?.('id') as string | number | undefined;
    if (prevId !== undefined && prevId !== null && prevId !== (bomb as unknown)) {
      this.dynamicHazard?.releaseBombEntanglement?.(prevId);
      this.frostHazard?.releaseCryoBomb?.(prevId);
      this.gravityHazard?.clearBombCoreArrival?.(prevId);
    }
    bomb.setData?.('id', undefined);
    bomb.setData?.('parentBombId', undefined);
    bomb.setData?.('owner', 'player');
    bomb.setData?.('enemy', undefined);
    bomb.setData?.('ally', undefined);
    bomb.setData?.('ownerSpawnGen', undefined);
    bomb.setData?.('power', BASE_BOMB_POWER);
    bomb.setData?.('type', 'REGULAR');
    bomb.setData?.('isGhostBomb', false);
    bomb.setData?.('isClusterSubBomb', false);
    bomb.setData?.('isLandmine', false);
    bomb.setData?.('landmineArmed', false);
    bomb.setData?.('armedAtMs', 0);
    bomb.setData?.('isRemoteBomb', false);
    bomb.setData?.('isChainDetonated', false);
    bomb.setData?.('isSliding', false);
    bomb.setData?.('slideSpeed', 0);
    bomb.setData?.('reboundsLeft', undefined);
    bomb.setData?.('softBlockPiercesRemaining', 0);
    bomb.setData?.('kineticPinballEnemyBonus', false);
    bomb.setData?.('lastTitanSlamId', 0);
    bomb.setData?.('fuseTimer', undefined);
    bomb.setData?.('tweenChain', undefined);
  }

  private clearPoisonMist(): void {
    this.poisonMistRemainingMs.fill(0);
    this.activePoisonMistCount = 0;
    if (this.poisonMistGraphicsDirty && this.poisonMistGraphics) {
      this.poisonMistGraphics.clear();
      this.poisonMistGraphicsDirty = false;
    }
  }

  private setPoisonMistTile(row: number, col: number, durationMs: number = 3500): void {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return;
    const idx = row * COLS + col;
    const prev = this.poisonMistRemainingMs[idx];
    if (prev <= 0) {
      this.activePoisonMistCount++;
    }
    this.poisonMistRemainingMs[idx] = Math.max(prev, durationMs);
  }

  private updateAndRenderPoisonMist(delta: number): void {
    if (this.activePoisonMistCount <= 0) {
      if (this.poisonMistGraphicsDirty && this.poisonMistGraphics) {
        this.poisonMistGraphics.clear();
        this.poisonMistGraphicsDirty = false;
      }
      return;
    }

    const g = this.poisonMistGraphics;
    if (g) {
      g.clear();
      this.poisonMistGraphicsDirty = true;
    }

    let remainingCount = 0;
    const len = this.poisonMistRemainingMs.length;
    for (let idx = 0; idx < len; idx++) {
      let rem = this.poisonMistRemainingMs[idx];
      if (rem <= 0) continue;
      rem -= delta;
      if (rem <= 0) {
        this.poisonMistRemainingMs[idx] = 0;
        continue;
      }
      this.poisonMistRemainingMs[idx] = rem;
      remainingCount++;
      if (g) {
        const r = (idx / COLS) | 0;
        const c = idx % COLS;
        const fade = Math.min(1, rem / 800);
        // Strictly clamped alpha <= 0.28 to preserve non-occlusion invariant
        g.fillStyle(0x10b981, 0.28 * fade);
        g.fillRect(c * TILE_SIZE + 3, r * TILE_SIZE + 3, TILE_SIZE - 6, TILE_SIZE - 6);
        g.lineStyle(1.5, 0x34d399, 0.55 * fade);
        g.strokeRect(c * TILE_SIZE + 3, r * TILE_SIZE + 3, TILE_SIZE - 6, TILE_SIZE - 6);
      }
    }
    this.activePoisonMistCount = remainingCount;

    if (remainingCount === 0) {
      if (g) {
        g.clear();
      }
      this.poisonMistGraphicsDirty = false;
      return;
    }

    if (this.enemies && !this.isTimeFrozen) {
      const enemiesList = this.enemies.getChildren();
      for (let ei = 0; ei < enemiesList.length; ei++) {
        const enemy = enemiesList[ei] as BaseEntity;
        if (!enemy || !enemy.active || enemy.isDead) continue;
        const er = Math.floor(enemy.y / TILE_SIZE);
        const ec = Math.floor(enemy.x / TILE_SIZE);
        if (er >= 0 && er < ROWS && ec >= 0 && ec < COLS) {
          if (this.poisonMistRemainingMs[er * COLS + ec] > 0) {
            enemy.applySpeedMultiplier?.(0.40, 250);
          }
        }
      }
    }
  }

  public detonateRemoteBombs(): number {
    if (this.isGameOver || !this.bombs) return 0;
    const children = this.bombs.getChildren();
    let remoteCount = 0;
    for (let i = 0; i < children.length; i++) {
      const b = children[i] as Phaser.Physics.Arcade.Sprite | undefined;
      if (b && b.active && b.getData?.('isRemoteBomb') === true) {
        remoteCount++;
      }
    }
    if (remoteCount === 0) return 0;

    for (let i = 0; i < children.length; i++) {
      const b = children[i] as Phaser.Physics.Arcade.Sprite | undefined;
      if (b && b.active && b.getData?.('isRemoteBomb') === true) {
        const br = Math.floor(b.y / TILE_SIZE);
        const bc = Math.floor(b.x / TILE_SIZE);
        this.explodeBomb(b, br, bc);
      }
    }
    if (this.player?.active) {
      this.spawnFloatingText(
        this.player.x,
        this.player.y - 24,
        `📡 REMOTE DETONATED (${remoteCount})!`,
        '#ef4444'
      );
    }
    return remoteCount;
  }

  private spawnClusterSubBomb(row: number, col: number, owner: string): void {
    if (this.isGameOver || !this.bombs || !this.map) return;
    if (row <= 0 || row >= ROWS - 1 || col <= 0 || col >= COLS - 1) return;
    if (this.map[row]?.[col] !== TILE_EMPTY) return;

    const centerX = col * TILE_SIZE + TILE_SIZE / 2;
    const centerY = row * TILE_SIZE + TILE_SIZE / 2;
    if (this.hasActiveBombAtPixel(centerX, centerY)) return;

    const sub = this.acquirePooledGroupSprite(this.bombs, centerX, centerY, 'bomb');
    if (!sub) return;
    this.resetPooledBombState(sub);
    sub.setDepth(RENDER_DEPTH.BOMBS);
    (sub.body as Phaser.Physics.Arcade.Body)?.setSize(32, 32).setOffset(4, 4);
    (sub.body as Phaser.Physics.Arcade.Body)?.setImmovable(true);
    applyPhysicsBodyInvariantGuard(sub, 32, 32, 4, 4);
    this.populateBombIgnoringColliders(sub, this.player);

    const subId = this.allocBombId('cluster');
    sub.setData('id', subId);
    sub.setData('owner', owner);
    sub.setData('power', 1);
    sub.setData('type', 'REGULAR');
    sub.setData('isGhostBomb', true);
    sub.setData('isClusterSubBomb', true);
    sub.setScale?.(0.72, 0.72);
    sub.setTint?.(0xe879f9);

    if (this.time?.delayedCall) {
      const fuseTimer = this.time.delayedCall(400, () => {
        if (sub && sub.active) {
          this.explodeBomb(sub, Math.floor(sub.y / TILE_SIZE), Math.floor(sub.x / TILE_SIZE));
        }
      });
      if (this.isTimeFrozen) {
        fuseTimer.paused = true;
      }
      sub.setData('fuseTimer', fuseTimer);
    }
  }

  private tryDispelPsychicAtPlayerTile(r: number, c: number): boolean {
    if (!this.crisisManager?.isCrisisActive()) return false;
    const activeCrisis = this.crisisManager.getActiveCrisis();
    if (!(activeCrisis instanceof PsychicCrisis)) return false;
    if (!activeCrisis.hasIllusionAt(r, c)) return false;

    const res = activeCrisis.dispelPsionicIllusion(r, c);
    if (!res.dispelled) return false;

    this.score += res.bonusScore;
    if (this.player?.active) {
      this.spawnFloatingText(this.player.x, this.player.y - 24, `+${res.bonusScore} PSIONIC DISPEL!`, '#ec4899');
    }
    this.grantDistortionBarrier(res.barrierDurationMs);
    this.emitStatsUpdate();
    return true;
  }


  // Juice & Polish Engine
  public dustEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  public bombSparkEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  public blockDebrisEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  public playerDropShadow?: Phaser.GameObjects.Sprite | null;
  private lastPlayerShadowX: number = -999999;
  private lastPlayerShadowY: number = -999999;
  private lastPlayerShadowScaleX: number = -999999;
  private lastPlayerShadowScaleY: number = -999999;
  private lastPlayerShadowAlpha: number = -999999;
  public playerStepCycle: number = 0;
  public playerBobOffset: number = 0;
  private lastHitStopMs: number = 0;
  public isHitStopActive: boolean = false;
  private hitStopTimeout: ReturnType<typeof setTimeout> | null = null;
  public relicManager!: RelicManager;
  public perkManager?: {
    triggerSecondWind(): boolean;
    [key: string]: unknown;
  };
  public baseScrollX: number = -100;
  public baseScrollY: number = -40;

  public triggerHitStop(durationMs: number = 40): void {
    const now = this.time ? this.time.now : Date.now();
    if (this.isHitStopActive || now - this.lastHitStopMs < 150) return;
    this.isHitStopActive = true;
    this.lastHitStopMs = now;

    if (this.physics && this.physics.world) {
      this.physics.world.pause();
      if (typeof this.time?.delayedCall === 'function') {
        this.scheduleTransientCall(durationMs, () => {
          if (!this.isGameOver && this.physics && this.physics.world && this.physics.world.isPaused) {
            this.physics.world.resume();
          }
          this.isHitStopActive = false;
        });
      } else {
        if (this.hitStopTimeout) {
          clearTimeout(this.hitStopTimeout);
        }
        this.hitStopTimeout = setTimeout(() => {
          this.hitStopTimeout = null;
          if (!this.isGameOver && this.physics && this.physics.world && this.physics.world.isPaused) {
            this.physics.world.resume();
          }
          this.isHitStopActive = false;
        }, durationMs);
      }
    }
  }

  public attachEntityDropShadow(
    entity: {
      x: number;
      y: number;
      dropShadow?: Phaser.GameObjects.Sprite;
      dropShadowScale?: number;
      resetDropShadowCache?: () => void;
    },
    scale: number = 1.0
  ): void {
    const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1.0;
    entity.dropShadowScale = safeScale;
    entity.resetDropShadowCache?.();
    if (entity.dropShadow) {
      if (this.shadowPool) {
        this.shadowPool.release(entity.dropShadow);
      } else {
        entity.dropShadow.destroy();
      }
      entity.dropShadow = undefined;
    }
    if (this.textures && this.textures.exists('shadow_ellipse')) {
      const shadow = this.shadowPool ? this.shadowPool.acquire() : null;
      if (shadow) {
        shadow.setActive(true).setVisible(true).setPosition(entity.x, entity.y + 14);
        shadow.setDepth(6);
        shadow.setAlpha(0.45);
        shadow.setScale(1.0 * safeScale, 0.7 * safeScale);
        entity.dropShadow = shadow;
      }
    }
  }

  public updatePlayerJuice(delta: number, currentTime: number): void {
    if (!this.player || !this.player.active) return;
    const body = this.player.body as Phaser.Physics.Arcade.Body | undefined;
    const vx = body ? body.velocity.x : 0;
    const vy = body ? body.velocity.y : 0;
    const isMoving = Math.abs(vx) > 1 || Math.abs(vy) > 1;

    if (isMoving && !this.isGameOver) {
      const speedMag = Math.hypot(vx, vy);
      this.playerStepCycle += (delta / 1000) * (speedMag / 22);
      // 0 to 3px vertical hop
      const hop = Math.abs(Math.sin(this.playerStepCycle * Math.PI)) * 3;
      this.playerBobOffset = hop;
      this.player.displayOriginY = 20 - hop;

      // Footstep squash/stretch: 1.08/0.92 at ground, 0.94/1.06 at apex
      const apexNorm = hop / 3;
      const sx = 1.08 - 0.14 * apexNorm;
      const sy = 0.92 + 0.14 * apexNorm;
      this.player.setScale(sx, sy);

      // Motion tilt (3.5 degrees)
      if (vx !== 0) {
        this.player.setAngle(Math.sign(vx) * 3.5);
      } else {
        this.player.setAngle(0);
      }

      // Walking dust emitter
      if (this.dustEmitter && Math.random() < 0.12) {
        this.dustEmitter.emitParticleAt(this.player.x, this.player.y + 14, 1);
      }
    } else {
      this.playerBobOffset = 0;
      this.player.displayOriginY = 20;
      this.player.setAngle(0);
      if (!this.isGameOver) {
        const breathe = Math.sin(currentTime * 0.003) * 0.02;
        this.player.setScale(1.0 - breathe, 1.0 + breathe);
      }
    }

    // Dynamic drop shadow under player (depth 6) with height modulation & dirty-check guard
    if (this.playerDropShadow && this.playerDropShadow.active) {
      const sx = this.player.x;
      const sy = this.player.y + 14;
      if (
        Math.abs(sx - this.lastPlayerShadowX) > 1e-4 ||
        Math.abs(sy - this.lastPlayerShadowY) > 1e-4
      ) {
        this.playerDropShadow.x = sx;
        this.playerDropShadow.y = sy;
        this.lastPlayerShadowX = sx;
        this.lastPlayerShadowY = sy;
      }
      const hNorm = Math.max(0, this.playerBobOffset) / 20;
      const scaleX = Math.max(0.4, 1.0 - hNorm * 0.25);
      const scaleY = Math.max(0.3, 0.7 - hNorm * 0.2);
      if (
        Math.abs(scaleX - this.lastPlayerShadowScaleX) > 1e-4 ||
        Math.abs(scaleY - this.lastPlayerShadowScaleY) > 1e-4
      ) {
        this.playerDropShadow.setScale(scaleX, scaleY);
        this.lastPlayerShadowScaleX = scaleX;
        this.lastPlayerShadowScaleY = scaleY;
      }
      const shadowAlpha = Math.max(0.15, 0.45 - hNorm * 0.20);
      if (Math.abs(shadowAlpha - this.lastPlayerShadowAlpha) > 1e-4) {
        this.playerDropShadow.setAlpha(shadowAlpha);
        this.lastPlayerShadowAlpha = shadowAlpha;
      }
      if (this.playerDropShadow.depth !== 6) {
        this.playerDropShadow.setDepth(6);
      }
    }
  }

  private syncPlayerIdlePoseToFacing(): void {
    if (!this.player) return;
    this.player.anims?.stop?.();
    switch (this.playerFacing) {
      case 'up':
        this.player.setFlipX?.(false);
        this.player.setFrame?.(3);
        break;
      case 'right':
        this.player.setFlipX?.(false);
        this.player.setFrame?.(6);
        break;
      case 'left':
        this.player.setFlipX?.(true);
        this.player.setFrame?.(6);
        break;
      case 'down':
      default:
        this.player.setFlipX?.(false);
        this.player.setFrame?.(0);
        break;
    }
  }

  private onModeChanged = (mode: string) => {
    const normalized = (mode || '').toLowerCase();
    const wasGameOver = this.isGameOver;
    this.isGameOver = false;
    this.secondWindConsumed = false;
    this.shieldsLostThisRun = 0;
    this.cancelModeChainTimers();
    this.clearMasteryAndDebuffTimers();
    if (this.activeBuffs && this.activeBuffs.length > 0) {
      let writeIdx = 0;
      for (let bi = 0; bi < this.activeBuffs.length; bi++) {
        const b = this.activeBuffs[bi];
        const isBeneficial = b.id === 'TIME_FREEZE' || b.id === 'CLOAK' || b.id === 'SPEED_SURGE';
        if (isBeneficial) {
          this.activeBuffs[writeIdx++] = b;
        } else {
          this.activeBuffPool?.release(b);
        }
      }
      this.activeBuffs.length = writeIdx;
    }
    this.teardownActiveUltimateStates();
    if (wasGameOver || this.physics?.world?.isPaused) {
      this.physics?.resume?.();
      if (this.physics?.world?.isPaused) {
        this.physics.world.resume();
      }
    }
    this.isDashing = false;
    this.dashElapsedMs = 0;
    this.dashBufferRemaining = 0;
    this.bombBufferRemaining = 0;
    this.ultBufferRemaining = 0;
    this.dashSpeedBurstRemaining = 0;
    this.dashSpeedBurstMultiplier = 1.0;
    this.phaseJitterRemaining = 0;
    this.portalCooldown = 0;
    if (this.dashDecoyTimer) {
      this.dashDecoyTimer.remove?.(false);
      this.dashDecoyTimer = null;
    }
    this.dashDecoyTarget.active = false;
    this.clearPoisonMist();
    if (this.player) {
      this.tweens?.killTweensOf?.(this.player);
      this.player.setVelocity?.(0, 0);
      this.player.clearTint?.();
      this.player.setScale?.(1, 1);
      this.player.setAngle?.(0);
      const restoredAlpha = this.isCloaked ? 0.35 : 1.0;
      this.player.alpha = restoredAlpha;
      this.player.setAlpha?.(restoredAlpha);
      this.syncPlayerIdlePoseToFacing();
    }
    this.releaseAllActiveExplosions();
    this.floatingTextManager?.reset();
    if (normalized === 'boss_rush') {
      this.activeGameMode = GameModeType.BOSS_RUSH;
      this.currentBossIndex = 0;
      this.stopCrisisMode();
      this.startBossEncounter(BOSS_RUSH_SEQUENCE[0].id);
    } else if (normalized === 'crisis_survival') {
      this.activeGameMode = GameModeType.CRISIS_SURVIVAL;
      this.dismissBoss();
      this.startCrisisMode(CrisisType.PASTEL_VOID);
    } else {
      this.activeGameMode =
        normalized === 'endless_gauntlet' ? GameModeType.ENDLESS_GAUNTLET : GameModeType.STANDARD;
      if (this.activeBoss) {
        this.dismissBoss();
      }
      this.stopCrisisMode();
    }
  };

  public startCrisisMode(type: CrisisType = CrisisType.PASTEL_VOID): void {
    this.stopCrisisMode();
    this.hasRewardedActiveCrisis = false;
    this.hasFailedActiveCrisis = false;
    this.lastHandledEmpPulseCount = 0;
    this.crisisManager.triggerCrisis(type);
    if (this.situationLog) {
      this.situationLog.updateFromCrisisManager(this.crisisManager, Date.now(), true);
    }
    if (this.dynamicHazard) {
      this.dynamicHazard.start(type === CrisisType.DIMENSIONAL_RIFTS ? 'OUTBREAK' : 'WHISPERS');
    }
  }

  public stopCrisisMode(): void {
    this.hasRewardedActiveCrisis = false;
    this.hasFailedActiveCrisis = false;
    this.lastHandledEmpPulseCount = 0;
    this.clearCrisisBonusBombs();
    if (this.nextCrisisTimer) {
      this.nextCrisisTimer.remove?.(false);
      this.nextCrisisTimer = null;
    }
    if (this.crisisManager) {
      this.crisisManager.stopCrisis('reset');
    }
    if (this.situationLog) {
      this.situationLog.reset();
    }
    if (this.crisisGraphics) {
      this.crisisGraphics.clear();
    }
    if (this.dynamicHazard) {
      this.dynamicHazard.stop();
    }
    if (this.gravityHazard) {
      this.gravityHazard.stop();
    }
    if (this.frostHazard) {
      this.frostHazard.stop();
    }
    if (this.voltHazard) {
      this.voltHazard.stop();
    }
    if (this.magmaHazard) {
      this.magmaHazard.stop();
    }
    if (this.miasmaHazard) {
      this.miasmaHazard.stop();
    }
    if (this.chronoHazard) {
      this.chronoHazard.stop();
    }
    if (this.solarHazard) {
      this.solarHazard.stop();
    }
    if (this.nebulaHazard) {
      this.nebulaHazard.stop();
    }
    if (this.abyssalHazard) {
      this.abyssalHazard.stop();
    }
    if (this.hazardGraphics) {
      this.hazardGraphics.clear();
    }
    this.hazardGraphicsDirty = false;
    this.dynamicHazardAudio?.stop();
    this.gravityHazardAudio?.stop();
    this.frostHazardAudio?.reset();
    this.voltHazardAudio?.stop();
    this.magmaHazardAudio?.stop();
    this.miasmaHazardAudio?.stop();
    this.chronoHazardAudio?.stop();
    this.solarHazardAudio?.stop();
    this.nebulaHazardAudio?.stop();
    this.abyssalHazardAudio?.stop();
  }


  private onPerksUpdated = (perksPayload: Record<string, number> | { perks?: Record<string, number> }) => {
    let perks: Record<string, number> | undefined;
    if (perksPayload && typeof perksPayload === 'object') {
      if ('perks' in perksPayload && perksPayload.perks && typeof perksPayload.perks === 'object') {
        perks = perksPayload.perks;
      } else {
        perks = perksPayload as Record<string, number>;
      }
    }
    if (perks) {
      const bonuses = PerkTreeManager.calculateAppliedBonuses(perks);
      this.appliedPerkBonuses = bonuses;
      this.bindDefaultPerkManager();
      const cornerLvl = typeof perks['corner_magnet'] === 'number' ? perks['corner_magnet'] : 0;
      this.cornerSlideTolerance = bonuses.cornerSlideTolerance || (cornerLvl === 1 ? 11 : cornerLvl >= 2 ? 14 : 8);
      const bouncy = typeof perks['bouncy_soles'] === 'number' ? perks['bouncy_soles'] : 0;
      this.baseSpeedBonus =
        bonuses.baseSpeedBonus > 0
          ? bonuses.baseSpeedBonus
          : bouncy > 0
            ? Math.min(3, bouncy) * 10
            : 0;
      const sugar = typeof perks['sugar_coating'] === 'number' ? perks['sugar_coating'] : 0;
      const newStartingShields = bonuses.startingShields || (sugar > 0 ? Math.min(2, sugar) : 0);
      if (newStartingShields > 0) {
        const upgradedTier =
          newStartingShields > this.appliedStartingShields || this.maxShields < newStartingShields;
        if (upgradedTier) {
          const delta =
            this.maxShields < newStartingShields && this.appliedStartingShields >= newStartingShields
              ? newStartingShields
              : Math.max(1, newStartingShields - this.appliedStartingShields);
          this.maxShields = Math.max(this.maxShields, newStartingShields);
          this.shieldCharges = Math.min(this.maxShields, this.shieldCharges + delta);
          this.hasShield = this.shieldCharges > 0;
        } else if (this.shieldsLostThisRun === 0) {
          this.shieldCharges = Math.max(this.shieldCharges, newStartingShields);
          this.maxShields = Math.max(this.maxShields, this.shieldCharges);
          this.hasShield = this.shieldCharges > 0;
        } else {
          this.maxShields = Math.max(this.maxShields, newStartingShields);
        }
      }
      this.appliedStartingShields = newStartingShields;
      if (bonuses.extraHeartContainer > 0 && this.itemsCollectedTotal === 0) {
        this.extraLives = Math.max(this.extraLives, bonuses.extraHeartContainer);
      }
      const fireUpCollected = this.itemsCollected?.fireUp ?? 0;
      const perkMinBombPower = Math.min(
        MAX_BOMB_POWER_CAP,
        BASE_BOMB_POWER + (bonuses.startingBlastRadiusBonus > 0 ? bonuses.startingBlastRadiusBonus : 0) + fireUpCollected
      );
      this.bombPower =
        this.itemsCollectedTotal > 0
          ? Math.max(this.bombPower, perkMinBombPower)
          : perkMinBombPower;
      const effectiveBombCap =
        bonuses.maxBombCapacity > MAX_BOMBS_CAP
          ? Math.min(9, Math.floor(bonuses.maxBombCapacity))
          : MAX_BOMBS_CAP;
      const permanentMaxBombs = Math.max(BASE_MAX_BOMBS, this.maxBombs - this.crisisBonusBombSlotsApplied);
      if (bonuses.maxBombCapacity > 6) {
        this.maxBombs = Math.max(permanentMaxBombs, effectiveBombCap) + this.crisisBonusBombSlotsApplied;
      } else if (this.itemsCollectedTotal === 0 && (this.itemsCollected?.bombUp ?? 0) === 0) {
        this.maxBombs = BASE_MAX_BOMBS + this.crisisBonusBombSlotsApplied;
      } else if (permanentMaxBombs > effectiveBombCap) {
        this.maxBombs = effectiveBombCap + this.crisisBonusBombSlotsApplied;
      }
      if (this.relicManager) {
        this.relicManager.setMaxSlots(bonuses.maxRelicSlots);
        if (this.lastEquippedRelicsPayload.length > 0) {
          for (const r of this.lastEquippedRelicsPayload) {
            this.relicManager.equipRelic(r);
          }
        }
      }
      this.emitStatsUpdate();
    }
  };

  private onRelicsUpdated = (relicsPayload: unknown) => {
    let rawEquipped: unknown[] | null = null;
    let payloadMaxSlots: number | undefined;
    if (Array.isArray(relicsPayload)) {
      rawEquipped = relicsPayload;
    } else if (relicsPayload && typeof relicsPayload === 'object') {
      const obj = relicsPayload as { equipped?: unknown; maxSlots?: unknown };
      if (typeof obj.maxSlots === 'number' && Number.isFinite(obj.maxSlots)) {
        payloadMaxSlots = obj.maxSlots;
      }
      if (Array.isArray(obj.equipped)) {
        rawEquipped = obj.equipped;
      }
    }
    if (rawEquipped !== null) {
      this.lastEquippedRelicsPayload.length = 0;
      for (let i = 0; i < rawEquipped.length; i++) {
        const r = rawEquipped[i];
        if (typeof r === 'string') {
          this.lastEquippedRelicsPayload.push(r as RelicId);
        }
      }
    }
    if (this.relicManager) {
      const effectiveMaxSlots = Math.max(
        1,
        Math.min(
          2,
          payloadMaxSlots ?? this.appliedPerkBonuses?.maxRelicSlots ?? this.relicManager.getMaxSlots()
        )
      );
      this.relicManager.setMaxSlots(effectiveMaxSlots);
      const listToEquip = this.lastEquippedRelicsPayload;
      const equipped = this.relicManager.getEquippedRelics();
      for (let ei = 0; ei < equipped.length; ei++) {
        const cur = equipped[ei];
        let keep = false;
        let acceptedCount = 0;
        for (let ni = 0; ni < listToEquip.length && acceptedCount < effectiveMaxSlots; ni++) {
          const cand = listToEquip[ni];
          if (!RELIC_CATALOG[cand]) continue;
          let isDup = false;
          for (let pj = 0; pj < ni; pj++) {
            if (listToEquip[pj] === cand) {
              isDup = true;
              break;
            }
          }
          if (isDup) continue;
          acceptedCount++;
          if (cand === cur) {
            keep = true;
            break;
          }
        }
        if (!keep) {
          this.relicManager.unequipRelic(cur);
        }
      }
      for (let ni = 0; ni < listToEquip.length; ni++) {
        this.relicManager.equipRelic(listToEquip[ni]);
      }
    }
    this.emitStatsUpdate();
  };

  private onCurrenciesUpdated = (payload: unknown) => {
    if (!payload || typeof payload !== 'object') return;
    const obj = payload as { starCandies?: unknown; cosmicEssence?: unknown };
    if (typeof obj.starCandies === 'number' && Number.isFinite(obj.starCandies)) {
      this.starCandies = Math.max(0, Math.floor(obj.starCandies));
    }
    if (typeof obj.cosmicEssence === 'number' && Number.isFinite(obj.cosmicEssence)) {
      this.cosmicEssence = Math.max(0, Math.floor(obj.cosmicEssence));
    }
  };

  private applyRestoredEntityCombatStatus(
    ent: BaseEntity,
    se: SerializedEntity,
    fallbackNowMs: number
  ): void {
    ent.restoreCombatStatus(se, fallbackNowMs);
    if (
      typeof se.bombCooldownMs === 'number' &&
      Number.isFinite(se.bombCooldownMs) &&
      se.bombCooldownMs >= 0 &&
      (ent instanceof BomberEnemy || ent instanceof ChaserEnemy || ent instanceof MiniBomberAlly)
    ) {
      ent.bombCooldownTimer = se.bombCooldownMs;
    }
    if (
      typeof se.tradeCooldownMs === 'number' &&
      Number.isFinite(se.tradeCooldownMs) &&
      se.tradeCooldownMs > 0 &&
      ent instanceof MerchantNPC
    ) {
      ent.tradeCooldownMs = se.tradeCooldownMs;
    }
    if (
      typeof se.materializeRemainingMs === 'number' &&
      Number.isFinite(se.materializeRemainingMs) &&
      se.materializeRemainingMs > 0 &&
      ent instanceof GhostEnemy
    ) {
      ent.restoreMaterializedWindow(se.materializeRemainingMs, fallbackNowMs);
    }
    if (ent instanceof GhostEnemy) {
      ent.restoreDashState(
        se.dashCooldownMs,
        se.dashRemainingMs,
        se.dashDirX,
        se.dashDirY
      );
    }
  }

  private onResumeRunState = (savedRun: unknown) => {
    if (!savedRun || typeof savedRun !== 'object') {
      this.emitStatsUpdate();
      return;
    }
    const state = savedRun as Partial<SerializedRunState>;
    this.isGameOver = false;
    this.cancelModeChainTimers();
    this.clearMasteryAndDebuffTimers();
    this.teardownActiveUltimateStates();
    this.physics?.resume?.();
    if (this.physics?.world?.isPaused) {
      this.physics.world.resume();
    }
    this.releaseAllActiveExplosions();
    this.floatingTextManager?.reset();
    this.releaseShieldVisual();
    this.isInvulnerable = false;
    this.shieldInvulnerableUntil = 0;
    this.isDashing = false;
    this.dashElapsedMs = 0;
    this.dashBufferRemaining = 0;
    this.bombBufferRemaining = 0;
    this.ultBufferRemaining = 0;
    this.dashSpeedBurstRemaining = 0;
    this.dashSpeedBurstMultiplier = 1.0;
    this.phaseJitterRemaining = 0;
    this.portalCooldown = 0;
    if (this.dashDecoyTimer) {
      this.dashDecoyTimer.remove?.(false);
      this.dashDecoyTimer = null;
    }
    this.dashDecoyTarget.active = false;
    if (this.player) {
      this.tweens?.killTweensOf?.(this.player);
      this.player.setVelocity?.(0, 0);
      this.player.clearTint?.();
      this.player.setScale?.(1, 1);
      this.player.setAngle?.(0);
      this.player.alpha = 1.0;
      this.player.setAlpha?.(1.0);
      this.syncPlayerIdlePoseToFacing();
    }
    this.clearCrisisBonusBombs();
    this.clearPoisonMist();

    // 1. Restore score, currencies & game mode
    if (state.meta) {
      if (typeof state.meta.score === 'number' && Number.isFinite(state.meta.score)) {
        this.score = state.meta.score;
      }
      if (typeof state.meta.starCandies === 'number' && Number.isFinite(state.meta.starCandies)) {
        this.starCandies = Math.max(0, Math.floor(state.meta.starCandies));
      }
      if (typeof state.meta.cosmicEssence === 'number' && Number.isFinite(state.meta.cosmicEssence)) {
        this.cosmicEssence = Math.max(0, Math.floor(state.meta.cosmicEssence));
      }
      if (typeof state.meta.matchSecondsRemaining === 'number' && Number.isFinite(state.meta.matchSecondsRemaining)) {
        this.matchSecondsRemaining = Math.max(0, state.meta.matchSecondsRemaining);
      }
      if (typeof state.meta.chronoBonusSecondsGranted === 'number' && Number.isFinite(state.meta.chronoBonusSecondsGranted)) {
        this.chronoBonusSecondsGranted = Math.max(0, Math.min(15, Math.floor(state.meta.chronoBonusSecondsGranted)));
      }
      if (
        typeof state.meta.bossRushIndex === 'number' &&
        Number.isFinite(state.meta.bossRushIndex) &&
        state.meta.bossRushIndex >= 0
      ) {
        this.currentBossIndex = Math.floor(state.meta.bossRushIndex);
      }
      if (typeof state.meta.gameMode === 'string') {
        const gm = state.meta.gameMode.toUpperCase();
        if (
          gm === GameModeType.STANDARD ||
          gm === GameModeType.ENDLESS_GAUNTLET ||
          gm === GameModeType.CRISIS_SURVIVAL ||
          gm === GameModeType.BOSS_RUSH
        ) {
          this.activeGameMode = gm as GameModeType;
        }
      }
    }

    // 2. Restore board
    if (state.board) {
      let restoredMap: number[][] | undefined = state.board.map;
      if ((!restoredMap || restoredMap.length === 0) && state.board.mapRLE) {
        try {
          restoredMap = decompressGrid(state.board.mapRLE, state.board.rows || ROWS, state.board.cols || COLS);
        } catch {
          // ignore decompression failure
        }
      }
      if (restoredMap && restoredMap.length === ROWS && restoredMap[0]?.length === COLS) {
        if (!Array.isArray(this.map)) {
          this.map = [];
        }
        for (let r = 0; r < ROWS; r++) {
          if (!Array.isArray(this.map[r])) {
            this.map[r] = new Array<number>(COLS);
          }
          for (let c = 0; c < COLS; c++) {
            this.map[r][c] = restoredMap[r][c];
          }
          this.map[r].length = COLS;
        }
        this.map.length = ROWS;
        if (this.blocks) {
          this.scratchGildedChestMask.fill(0);
          if (Array.isArray(state.board.gildedChests)) {
            for (let gci = 0; gci < state.board.gildedChests.length; gci++) {
              const gc = state.board.gildedChests[gci];
              if (
                gc &&
                typeof gc.row === 'number' &&
                typeof gc.col === 'number' &&
                Number.isInteger(gc.row) &&
                Number.isInteger(gc.col) &&
                gc.row >= 0 &&
                gc.row < ROWS &&
                gc.col >= 0 &&
                gc.col < COLS
              ) {
                this.scratchGildedChestMask[gc.row * COLS + gc.col] = 1;
              }
            }
          }
          this.releaseGroupAoShadows(this.blocks);
          this.blocks.clear(true, true);
          for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
              if (this.map[r][c] === TILE_BLOCK) {
                const block = this.blocks.create(
                  c * TILE_SIZE + TILE_SIZE / 2,
                  r * TILE_SIZE + TILE_SIZE / 2,
                  'block'
                ) as Phaser.Physics.Arcade.Sprite;
                block.setDepth(RENDER_DEPTH.BLOCKS);
                block.setData('row', r);
                block.setData('col', c);
                if (this.scratchGildedChestMask[r * COLS + c] === 1) {
                  block.setData('isChest', true);
                  block.setTint?.(0xfbbf24);
                }
                block.setImmovable(true);
                (block.body as Phaser.Physics.Arcade.StaticBody)?.updateFromGameObject();
                if (r < ROWS - 1 && this.rectPool) {
                  const ao = this.rectPool.acquire();
                  if (ao) {
                    ao.setActive(true)
                      .setVisible(true)
                      .setPosition(c * TILE_SIZE + TILE_SIZE / 2, (r + 1) * TILE_SIZE + 2)
                      .setSize(TILE_SIZE, 4)
                      .setFillStyle(0x000000, 0.28)
                      .setAlpha(0.28)
                      .setScale(1)
                      .setAngle(0);
                    ao.setDepth(1);
                    block.setData('aoShadow', ao);
                  }
                }
              }
            }
          }
        }
      }
    }

    // 3. Restore player stats & position
    if (state.player) {
      if (typeof state.player.x === 'number' && typeof state.player.y === 'number' && this.player) {
        this.player.setPosition(state.player.x, state.player.y);
        this.player.body?.reset(state.player.x, state.player.y);
        this.playerDropShadow?.setPosition?.(state.player.x, state.player.y + 14);
        this.resetPlayerDropShadowCache();
      }
      if (state.player.facing) {
        this.playerFacing = state.player.facing;
        this.syncPlayerIdlePoseToFacing();
      }
      this.secondWindConsumed = Boolean(state.player.secondWindConsumed);
      if (state.player.stats) {
        const s = state.player.stats;
        if (typeof s.speed === 'number' && Number.isFinite(s.speed) && s.speed > 0) {
          this.playerSpeed = s.speed;
        }
        if (typeof s.speedLevel === 'number' && Number.isFinite(s.speedLevel) && s.speedLevel >= 1) {
          this.speedLevel = s.speedLevel;
        } else {
          this.speedLevel = calculateSpeedLevel(Math.max(BASE_PLAYER_SPEED, this.playerSpeed - this.baseSpeedBonus));
        }
        if (typeof s.bombPower === 'number' && Number.isFinite(s.bombPower)) this.bombPower = s.bombPower;
        if (typeof s.maxBombs === 'number' && Number.isFinite(s.maxBombs)) this.maxBombs = s.maxBombs;
        if (typeof s.hasKick === 'boolean') this.hasKick = s.hasKick;
        if (typeof s.hasShield === 'boolean') this.hasShield = s.hasShield;
        if (typeof s.shieldCharges === 'number' && Number.isFinite(s.shieldCharges)) this.shieldCharges = s.shieldCharges;
        if (typeof s.maxShields === 'number' && Number.isFinite(s.maxShields) && s.maxShields >= 1) {
          this.maxShields = s.maxShields;
        }
        const perkStartingShields = this.appliedPerkBonuses?.startingShields ?? 0;
        this.appliedStartingShields = perkStartingShields;
        this.shieldsLostThisRun = Math.max(0, perkStartingShields - this.shieldCharges);
        if (typeof s.hasWallPass === 'boolean') this.hasWallPass = s.hasWallPass;
        if (typeof s.hasBombPass === 'boolean') this.hasBombPass = s.hasBombPass;
        if (typeof s.hasMagnet === 'boolean') this.hasMagnet = s.hasMagnet;
        if (typeof s.hasBlastDeflector === 'boolean') this.hasBlastDeflector = s.hasBlastDeflector;
        if (typeof s.hasBlastResist === 'boolean') this.hasBlastResist = s.hasBlastResist;
        if (typeof s.hasVampiric === 'boolean') this.hasVampiric = s.hasVampiric;
        if (typeof s.activeBombType === 'string' && s.activeBombType.length > 0) {
          this.activeBombType = s.activeBombType;
        }
        if (typeof s.extraLives === 'number' && Number.isFinite(s.extraLives)) this.extraLives = s.extraLives;
        if (typeof s.ultimateMax === 'number' && Number.isFinite(s.ultimateMax) && s.ultimateMax > 0) {
          this.ultimateMax = s.ultimateMax;
        }
        if (typeof s.ultimateGauge === 'number' && Number.isFinite(s.ultimateGauge)) {
          this.ultimateGauge = Math.max(0, Math.min(this.ultimateMax, s.ultimateGauge));
        }
        if (typeof s.ultimateLockoutRemaining === 'number' && Number.isFinite(s.ultimateLockoutRemaining)) {
          this.ultimateLockoutRemaining = Math.max(0, s.ultimateLockoutRemaining);
        }
        if (typeof s.isUltimateReady === 'boolean') {
          this.isUltimateReady = s.isUltimateReady && this.ultimateLockoutRemaining <= 0;
        } else {
          this.isUltimateReady = this.ultimateGauge >= this.ultimateMax && this.ultimateLockoutRemaining <= 0;
        }
        if (typeof s.activeUltimate === 'string' && s.activeUltimate in ULTIMATE_SKILLS) {
          this.activeUltimate = s.activeUltimate as UltimateSkillId;
        }
        if (typeof s.itemsCollectedTotal === 'number' && Number.isFinite(s.itemsCollectedTotal)) {
          this.itemsCollectedTotal = Math.max(0, s.itemsCollectedTotal);
        }
        if (s.inventory && typeof s.inventory === 'object') {
          this.applySavedInventoryInPlace(s.inventory);
        }
        if (s.itemsCollected && typeof s.itemsCollected === 'object') {
          this.itemsCollected = {
            speedUp: typeof s.itemsCollected.speedUp === 'number' ? s.itemsCollected.speedUp : this.itemsCollected.speedUp,
            bombUp: typeof s.itemsCollected.bombUp === 'number' ? s.itemsCollected.bombUp : this.itemsCollected.bombUp,
            fireUp: typeof s.itemsCollected.fireUp === 'number' ? s.itemsCollected.fireUp : this.itemsCollected.fireUp,
            kick: typeof s.itemsCollected.kick === 'number' ? s.itemsCollected.kick : this.itemsCollected.kick,
            shield: typeof s.itemsCollected.shield === 'number' ? s.itemsCollected.shield : this.itemsCollected.shield,
          };
        }
        if (Array.isArray(s.activeBuffs)) {
          this.clearActiveBuffsInPlace();
          for (let bi = 0; bi < s.activeBuffs.length; bi++) {
            const b = s.activeBuffs[bi];
            if (b && typeof b.id === 'string' && typeof b.remainingMs === 'number' && b.remainingMs > 0) {
              this.upsertActiveBuff(
                b.id,
                b.name || b.id,
                b.icon || '✨',
                b.color || '#38bdf8',
                b.remainingMs,
                typeof b.totalMs === 'number' && b.totalMs > 0 ? b.totalMs : b.remainingMs
              );
            }
          }
          this.isTimeFrozen = this.hasBuff('TIME_FREEZE') || this.isUltimateChronoFrozen;
          this.isCloaked = this.hasBuff('CLOAK');
          const restoredJitterBuff = this.findBuff('PHASE_JITTER');
          this.phaseJitterRemaining = restoredJitterBuff ? Math.max(0, restoredJitterBuff.remainingMs) : 0;
          if (this.player) {
            this.player.setAlpha?.(this.isCloaked ? 0.35 : 1.0);
          }
        }
        if ((!state.meta || typeof state.meta.score !== 'number') && typeof s.score === 'number' && Number.isFinite(s.score)) {
          this.score = s.score;
        }
      }

      const resumeNowMs =
        typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
          ? this.time.now
          : Date.now();
      if (
        typeof state.player.invulnerableRemainingMs === 'number' &&
        Number.isFinite(state.player.invulnerableRemainingMs) &&
        state.player.invulnerableRemainingMs > 0
      ) {
        this.isInvulnerable = true;
        this.shieldInvulnerableUntil = resumeNowMs + state.player.invulnerableRemainingMs;
      }

      const restoredBaseSpeed = this.getPermanentBaseSpeed();
      let ultimateSpeedRestored = false;

      if (
        state.player.isAegisOverdriveActive === true &&
        typeof state.player.aegisDurationMs === 'number' &&
        Number.isFinite(state.player.aegisDurationMs) &&
        state.player.aegisDurationMs > 0
      ) {
        this.isAegisOverdriveActive = true;
        this.isInvulnerable = true;
        this.aegisDurationMs = Math.max(1, state.player.aegisDurationMs);
        this.activeAegisSpeedBonus = ULTIMATE_SKILLS.AEGIS_OVERDRIVE.speedBonus ?? 40;
        ultimateSpeedRestored = true;
        if (this.player) {
          this.aegisDomeVisual = createAegisDomeVisual(this, this.player);
          this.aegisDomeVisual.update(this.aegisDurationMs);
        }
      }

      if (
        state.player.isUltimateChronoFrozen === true &&
        typeof state.player.chronoFreezeRemainingMs === 'number' &&
        Number.isFinite(state.player.chronoFreezeRemainingMs) &&
        state.player.chronoFreezeRemainingMs > 0
      ) {
        const chronoRemMs = Math.max(50, state.player.chronoFreezeRemainingMs);
        this.isUltimateChronoFrozen = true;
        this.isTimeFrozen = true;
        this.activeChronoSpeedBoost =
          restoredBaseSpeed * ((ULTIMATE_SKILLS.CHRONO_FREEZE.playerSpeedMultiplier ?? 1.20) - 1);
        ultimateSpeedRestored = true;
        this.chronoStasisVisual = renderChronoStasisVFX(this, chronoRemMs);
        if (this.time?.delayedCall) {
          this.activeChronoFreezeTimer = this.time.delayedCall(chronoRemMs, () => {
            this.activeChronoFreezeTimer = null;
            if (this.chronoStasisVisual) {
              this.chronoStasisVisual.destroy();
              this.chronoStasisVisual = null;
            }
            const curBaseSpeed = this.getPermanentBaseSpeed();
            this.isUltimateChronoFrozen = false;
            this.isTimeFrozen = this.hasBuff('TIME_FREEZE');
            this.activeChronoSpeedBoost = 0;
            this.recomputeEffectivePlayerSpeed(curBaseSpeed);
            if (!this.isGameOver) {
              webAudioSynth.playChronoResume();
              this.cameraTrauma?.addTrauma(ULTIMATE_SKILLS.CHRONO_FREEZE.traumaOnResume ?? 0.60);
            }
            if (!this.isTimeFrozen) {
              this.setActiveBombsFrozen(false);
            }
          });
        }
      }

      if (ultimateSpeedRestored) {
        this.recomputeEffectivePlayerSpeed(restoredBaseSpeed);
      }
    }

    // 4. Restore items (Zero-GC in-place pooled sprite recycling)
    if (this.items && Array.isArray(state.activeItems)) {
      this.releaseAllItemShadows();
      this.deactivatePooledGroupSprites(this.items);
      for (let ii = 0; ii < state.activeItems.length; ii++) {
        const it = state.activeItems[ii];
        if (it && typeof it.row === 'number' && typeof it.col === 'number' && it.itemType) {
          const rawType = String(it.itemType);
          const upperType = rawType.toUpperCase();
          const resolvedType = (
            rawType in ITEM_DEFINITIONS
              ? rawType
              : upperType in ITEM_DEFINITIONS
                ? upperType
                : 'BOMB_UP'
          ) as ItemType;
          this.spawnItem(
            it.row,
            it.col,
            resolvedType,
            typeof it.spawnTime === 'number' && Number.isFinite(it.spawnTime) ? it.spawnTime : undefined
          );
        }
      }
    }

    const entityClockBaseMs =
      this.lastFrameTimeMs >= 0
        ? this.lastFrameTimeMs
        : typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
          ? this.time.now
          : 0;

    // 4b. Restore active entities when explicitly serialized (Zero-GC pooled entity revival across factions)
    if (this.enemies && Array.isArray(state.activeEntities)) {
      this.deactivateGroupEntities(this.enemies);
      let hasExplicitAllies = false;
      let hasExplicitNeutrals = false;
      for (let ei = 0; ei < state.activeEntities.length; ei++) {
        const fac = state.activeEntities[ei]?.faction;
        if (fac === 'ally') hasExplicitAllies = true;
        else if (fac === 'neutral') hasExplicitNeutrals = true;
      }
      if (hasExplicitAllies && this.allies) {
        this.deactivateGroupEntities(this.allies);
      }
      if (hasExplicitNeutrals && this.neutrals) {
        this.deactivateGroupEntities(this.neutrals);
      }

      const existingEnemies = this.enemies.getChildren();
      const existingAllies = this.allies ? this.allies.getChildren() : [];
      const existingNeutrals = this.neutrals ? this.neutrals.getChildren() : [];

      for (let ei = 0; ei < state.activeEntities.length; ei++) {
        const se = state.activeEntities[ei];
        if (!se) continue;
        const sx = typeof se.x === 'number' && Number.isFinite(se.x) ? se.x : 5 * TILE_SIZE + TILE_SIZE / 2;
        const sy = typeof se.y === 'number' && Number.isFinite(se.y) ? se.y : 5 * TILE_SIZE + TILE_SIZE / 2;
        const rawArch = String(se.archetype || 'CHASER').toUpperCase();

        if (se.faction === 'ally' && this.allies) {
          const allyType: AllyType =
            rawArch === 'PET_DRONE' || rawArch === 'SHIELD_GUARD' ? rawArch : 'MINI_BOMBER';
          let allyEnt: BaseEntity | undefined;
          for (let ci = 0; ci < existingAllies.length; ci++) {
            const cand = existingAllies[ci] as unknown as BaseEntity;
            if (cand && !cand.active && cand.scene && cand.entityType === allyType) {
              allyEnt = cand.reviveAt(sx, sy);
              break;
            }
          }
          if (!allyEnt) {
            allyEnt = createAlly(this, allyType, sx, sy);
            this.allies.add(allyEnt);
          }
          if (se.id !== undefined && se.id !== null && String(se.id).length > 0) {
            (allyEnt as unknown as { id?: string }).id = String(se.id);
          }
          if (typeof se.maxHp === 'number' && Number.isFinite(se.maxHp) && se.maxHp >= 1) {
            allyEnt.maxHp = se.maxHp;
          }
          if (typeof se.hp === 'number' && Number.isFinite(se.hp) && se.hp >= 1) {
            allyEnt.hp = Math.min(allyEnt.maxHp, se.hp);
          }
          if (allyEnt.overheadUI) {
            allyEnt.overheadUI.maxHp = allyEnt.maxHp;
            allyEnt.overheadUI.update(allyEnt.x, allyEnt.y, allyEnt.hp);
          }
          (allyEnt as unknown as { _restoredWasEvading?: boolean })._restoredWasEvading =
            typeof se.aiState === 'string' && se.aiState.toUpperCase() === 'EVADING';
          this.applyRestoredEntityCombatStatus(allyEnt, se, entityClockBaseMs);
          if (!allyEnt.dropShadow || !allyEnt.dropShadow.active) {
            this.attachEntityDropShadow(allyEnt, allyEnt.dropShadowScale || 1.0);
          }
          continue;
        }

        if (se.faction === 'neutral' && this.neutrals) {
          const neutralType: NeutralType = rawArch === 'MERCHANT' ? 'MERCHANT' : 'CRITTER';
          let neutralEnt: BaseEntity | undefined;
          for (let ci = 0; ci < existingNeutrals.length; ci++) {
            const cand = existingNeutrals[ci] as unknown as BaseEntity;
            if (cand && !cand.active && cand.scene && cand.entityType === neutralType) {
              neutralEnt = cand.reviveAt(sx, sy);
              break;
            }
          }
          if (!neutralEnt) {
            neutralEnt = createNeutral(this, neutralType, sx, sy);
            this.neutrals.add(neutralEnt);
          }
          if (se.id !== undefined && se.id !== null && String(se.id).length > 0) {
            (neutralEnt as unknown as { id?: string }).id = String(se.id);
          }
          if (typeof se.maxHp === 'number' && Number.isFinite(se.maxHp) && se.maxHp >= 1) {
            neutralEnt.maxHp = se.maxHp;
          }
          if (typeof se.hp === 'number' && Number.isFinite(se.hp) && se.hp >= 1) {
            neutralEnt.hp = Math.min(neutralEnt.maxHp, se.hp);
          }
          if (neutralEnt.overheadUI) {
            neutralEnt.overheadUI.maxHp = neutralEnt.maxHp;
            neutralEnt.overheadUI.update(neutralEnt.x, neutralEnt.y, neutralEnt.hp);
          }
          this.applyRestoredEntityCombatStatus(neutralEnt, se, entityClockBaseMs);
          if (!neutralEnt.dropShadow || !neutralEnt.dropShadow.active) {
            this.attachEntityDropShadow(neutralEnt, neutralEnt.dropShadowScale || 1.0);
          }
          continue;
        }

        if (se.faction && se.faction !== 'enemy') continue;
        const isMini = rawArch === 'SPLITTER_MINI' || rawArch === 'MINISPLITTER';
        const targetArch = isMini
          ? 'SPLITTER_MINI'
          : rawArch === 'BOMBER' || rawArch === 'TANK' || rawArch === 'GHOST' || rawArch === 'SPLITTER'
            ? rawArch
            : 'CHASER';

        let ent: PooledEnemySprite | undefined;
        for (let ci = 0; ci < existingEnemies.length; ci++) {
          const candidate = existingEnemies[ci] as unknown as PooledEnemySprite;
          if (
            candidate &&
            !candidate.active &&
            candidate.scene &&
            (candidate.archetype === targetArch || candidate.entityType === targetArch)
          ) {
            ent = candidate;
            break;
          }
        }

        if (ent) {
          if (typeof ent.reviveAt === 'function') {
            ent.reviveAt(sx, sy);
          } else {
            ent.enableBody(true, sx, sy, true, true);
            ent.reset?.();
          }
          ent.archetype = targetArch;
        } else if (isMini) {
          ent = new MiniSplitterEnemy(this, sx, sy) as PooledEnemySprite;
          ent.archetype = 'SPLITTER_MINI';
          this.enemies.add(ent);
        } else {
          ent = createEnemy(this, targetArch as EnemyType, sx, sy) as PooledEnemySprite;
          ent.archetype = targetArch;
          this.enemies.add(ent);
        }
        if (se.id !== undefined && se.id !== null && String(se.id).length > 0) {
          (ent as unknown as { id?: string }).id = String(se.id);
        }

        if (typeof se.maxHp === 'number' && Number.isFinite(se.maxHp) && se.maxHp >= 1) {
          ent.maxHp = se.maxHp;
        }
        if (typeof se.hp === 'number' && Number.isFinite(se.hp) && se.hp >= 1) {
          ent.hp = Math.min(ent.maxHp, se.hp);
        }
        if (ent.overheadUI) {
          ent.overheadUI.maxHp = ent.maxHp;
          ent.overheadUI.update(ent.x, ent.y, ent.hp);
        }
        const savedAiState = typeof se.aiState === 'string' ? se.aiState.toUpperCase() : '';
        (ent as unknown as { _restoredWasEvading?: boolean })._restoredWasEvading =
          savedAiState === EnemyState.EVADING;
        (ent as unknown as { _restoredIsBossMinion?: boolean })._restoredIsBossMinion =
          Boolean(se.isBossMinion);
        if (ent instanceof BomberEnemy) {
          if (ent.hp === 1 || savedAiState === EnemyState.ENRAGED) {
            ent.changeState(EnemyState.ENRAGED);
          } else if (savedAiState === EnemyState.PATROL) {
            ent.changeState(EnemyState.PATROL);
          }
        } else if (ent instanceof ChaserEnemy) {
          if (savedAiState === EnemyState.IDLE) {
            ent.changeState(EnemyState.IDLE);
          } else if (savedAiState === EnemyState.PATROL) {
            ent.changeState(EnemyState.PATROL);
          }
        }
        this.applyRestoredEntityCombatStatus(ent, se, entityClockBaseMs);
        if (!ent.dropShadow || !ent.dropShadow.active) {
          this.attachEntityDropShadow(ent, ent.dropShadowScale || 1.0);
        }
      }
    }

    // 4b-extra. Restore dedicated activeAllies & activeNeutrals arrays when present (and not overridden inline)
    let hasInlineAlly = false;
    let hasInlineNeutral = false;
    if (Array.isArray(state.activeEntities)) {
      for (let ei = 0; ei < state.activeEntities.length; ei++) {
        const ent = state.activeEntities[ei];
        if (!ent) continue;
        if (ent.faction === 'ally') hasInlineAlly = true;
        else if (ent.faction === 'neutral') hasInlineNeutral = true;
      }
    }

    if (this.allies && Array.isArray(state.activeAllies) && !hasInlineAlly) {
      this.deactivateGroupEntities(this.allies);
      const existingAllies = this.allies.getChildren();
      for (let ai = 0; ai < state.activeAllies.length; ai++) {
        const sa = state.activeAllies[ai];
        if (!sa) continue;
        const sx = typeof sa.x === 'number' && Number.isFinite(sa.x) ? sa.x : 2 * TILE_SIZE + TILE_SIZE / 2;
        const sy = typeof sa.y === 'number' && Number.isFinite(sa.y) ? sa.y : 2 * TILE_SIZE + TILE_SIZE / 2;
        const rawArch = String(sa.archetype || 'MINI_BOMBER').toUpperCase();
        const allyType: AllyType =
          rawArch === 'PET_DRONE' || rawArch === 'SHIELD_GUARD' ? rawArch : 'MINI_BOMBER';
        let allyEnt: BaseEntity | undefined;
        for (let ci = 0; ci < existingAllies.length; ci++) {
          const cand = existingAllies[ci] as unknown as BaseEntity;
          if (cand && !cand.active && cand.scene && cand.entityType === allyType) {
            allyEnt = cand.reviveAt(sx, sy);
            break;
          }
        }
        if (!allyEnt) {
          allyEnt = createAlly(this, allyType, sx, sy);
          this.allies.add(allyEnt);
        }
        if (sa.id !== undefined && sa.id !== null && String(sa.id).length > 0) {
          (allyEnt as unknown as { id?: string }).id = String(sa.id);
        }
        if (typeof sa.maxHp === 'number' && Number.isFinite(sa.maxHp) && sa.maxHp >= 1) {
          allyEnt.maxHp = sa.maxHp;
        }
        if (typeof sa.hp === 'number' && Number.isFinite(sa.hp) && sa.hp >= 1) {
          allyEnt.hp = Math.min(allyEnt.maxHp, sa.hp);
        }
        if (allyEnt.overheadUI) {
          allyEnt.overheadUI.maxHp = allyEnt.maxHp;
          allyEnt.overheadUI.update(allyEnt.x, allyEnt.y, allyEnt.hp);
        }
        (allyEnt as unknown as { _restoredWasEvading?: boolean })._restoredWasEvading =
          typeof sa.aiState === 'string' && sa.aiState.toUpperCase() === 'EVADING';
        this.applyRestoredEntityCombatStatus(allyEnt, sa, entityClockBaseMs);
        if (!allyEnt.dropShadow || !allyEnt.dropShadow.active) {
          this.attachEntityDropShadow(allyEnt, allyEnt.dropShadowScale || 1.0);
        }
      }
    }

    if (this.neutrals && Array.isArray(state.activeNeutrals) && !hasInlineNeutral) {
      this.deactivateGroupEntities(this.neutrals);
      const existingNeutrals = this.neutrals.getChildren();
      for (let ni = 0; ni < state.activeNeutrals.length; ni++) {
        const sn = state.activeNeutrals[ni];
        if (!sn) continue;
        const sx = typeof sn.x === 'number' && Number.isFinite(sn.x) ? sn.x : 4 * TILE_SIZE + TILE_SIZE / 2;
        const sy = typeof sn.y === 'number' && Number.isFinite(sn.y) ? sn.y : 4 * TILE_SIZE + TILE_SIZE / 2;
        const rawArch = String(sn.archetype || 'CRITTER').toUpperCase();
        const neutralType: NeutralType = rawArch === 'MERCHANT' ? 'MERCHANT' : 'CRITTER';
        let neutralEnt: BaseEntity | undefined;
        for (let ci = 0; ci < existingNeutrals.length; ci++) {
          const cand = existingNeutrals[ci] as unknown as BaseEntity;
          if (cand && !cand.active && cand.scene && cand.entityType === neutralType) {
            neutralEnt = cand.reviveAt(sx, sy);
            break;
          }
        }
        if (!neutralEnt) {
          neutralEnt = createNeutral(this, neutralType, sx, sy);
          this.neutrals.add(neutralEnt);
        }
        if (sn.id !== undefined && sn.id !== null && String(sn.id).length > 0) {
          (neutralEnt as unknown as { id?: string }).id = String(sn.id);
        }
        if (typeof sn.maxHp === 'number' && Number.isFinite(sn.maxHp) && sn.maxHp >= 1) {
          neutralEnt.maxHp = sn.maxHp;
        }
        if (typeof sn.hp === 'number' && Number.isFinite(sn.hp) && sn.hp >= 1) {
          neutralEnt.hp = Math.min(neutralEnt.maxHp, sn.hp);
        }
        if (neutralEnt.overheadUI) {
          neutralEnt.overheadUI.maxHp = neutralEnt.maxHp;
          neutralEnt.overheadUI.update(neutralEnt.x, neutralEnt.y, neutralEnt.hp);
        }
        this.applyRestoredEntityCombatStatus(neutralEnt, sn, entityClockBaseMs);
        if (!neutralEnt.dropShadow || !neutralEnt.dropShadow.active) {
          this.attachEntityDropShadow(neutralEnt, neutralEnt.dropShadowScale || 1.0);
        }
      }
    }

    // 4c. Restore active bombs when explicitly serialized (Zero-GC in-place pooled sprite recycling)
    if (this.bombs && Array.isArray(state.activeBombs)) {
      this.releaseAllActiveBombResources(true);
      this.deactivatePooledGroupSprites(this.bombs);
      this.activeBombs = 0;
      for (let bi = 0; bi < state.activeBombs.length; bi++) {
        const sb = state.activeBombs[bi];
        if (!sb) continue;
        const bCol = typeof sb.col === 'number' && Number.isFinite(sb.col) ? sb.col : Math.floor((sb.x || 0) / TILE_SIZE);
        const bRow = typeof sb.row === 'number' && Number.isFinite(sb.row) ? sb.row : Math.floor((sb.y || 0) / TILE_SIZE);
        const bx = typeof sb.x === 'number' && Number.isFinite(sb.x) ? sb.x : bCol * TILE_SIZE + TILE_SIZE / 2;
        const by = typeof sb.y === 'number' && Number.isFinite(sb.y) ? sb.y : bRow * TILE_SIZE + TILE_SIZE / 2;
        const bomb = this.acquirePooledGroupSprite(this.bombs, bx, by, 'bomb');
        if (!bomb) continue;
        this.resetPooledBombState(bomb);
        bomb.setDepth(RENDER_DEPTH.BOMBS);
        (bomb.body as Phaser.Physics.Arcade.Body)?.setSize(32, 32).setOffset(4, 4);
        (bomb.body as Phaser.Physics.Arcade.Body)?.setImmovable(true);
        applyPhysicsBodyInvariantGuard(bomb, 32, 32, 4, 4);

        const resolvedOwner = sb.owner || 'player';
        let ownerEntityRef: Phaser.GameObjects.GameObject | undefined =
          resolvedOwner === 'player' ? this.player : undefined;
        if (resolvedOwner === 'enemy' && this.enemies) {
          const enemyChildren = this.enemies.getChildren();
          const desiredOwnerId =
            sb.ownerEntityId !== undefined && sb.ownerEntityId !== null
              ? String(sb.ownerEntityId)
              : undefined;
          let fallbackEnemy: BaseEntity | undefined;
          let fallbackDist = Infinity;
          for (let ei = 0; ei < enemyChildren.length; ei++) {
            const cand = enemyChildren[ei] as unknown as BaseEntity;
            if (!cand || !cand.active || cand.isDead) continue;
            if (desiredOwnerId && this.getStableEntityId(cand) === desiredOwnerId) {
              ownerEntityRef = cand;
              break;
            }
            if (!desiredOwnerId && (cand instanceof BomberEnemy || cand instanceof ChaserEnemy)) {
              const dist = Math.hypot(cand.x - bx, cand.y - by);
              if (dist < fallbackDist) {
                fallbackDist = dist;
                fallbackEnemy = cand;
              }
            }
          }
          if (!ownerEntityRef && fallbackEnemy) {
            ownerEntityRef = fallbackEnemy;
          }
        } else if (resolvedOwner === 'ally' && this.allies) {
          const allyChildren = this.allies.getChildren();
          const desiredOwnerId =
            sb.ownerEntityId !== undefined && sb.ownerEntityId !== null
              ? String(sb.ownerEntityId)
              : undefined;
          let fallbackAlly: BaseEntity | undefined;
          let fallbackDist = Infinity;
          for (let ai = 0; ai < allyChildren.length; ai++) {
            const cand = allyChildren[ai] as unknown as BaseEntity;
            if (!cand || !cand.active || cand.isDead) continue;
            if (desiredOwnerId && this.getStableEntityId(cand) === desiredOwnerId) {
              ownerEntityRef = cand;
              break;
            }
            if (!desiredOwnerId && cand instanceof MiniBomberAlly) {
              const dist = Math.hypot(cand.x - bx, cand.y - by);
              if (dist < fallbackDist) {
                fallbackDist = dist;
                fallbackAlly = cand;
              }
            }
          }
          if (!ownerEntityRef && fallbackAlly) {
            ownerEntityRef = fallbackAlly;
          }
        }
        this.populateBombIgnoringColliders(bomb, ownerEntityRef);

        const restoredId =
          sb.id !== undefined && sb.id !== null && String(sb.id).length > 0
            ? String(sb.id)
            : this.allocBombId('bomb');
        const lastUnderscore = restoredId.lastIndexOf('_');
        if (lastUnderscore >= 0 && lastUnderscore + 1 < restoredId.length) {
          const parsedUid = Number(restoredId.slice(lastUnderscore + 1));
          if (Number.isInteger(parsedUid) && parsedUid > this.nextBombUid) {
            this.nextBombUid = parsedUid;
          }
        }
        const resolvedPower =
          typeof sb.power === 'number' && Number.isFinite(sb.power) && sb.power >= 1
            ? sb.power
            : this.bombPower;
        const rawBombType = sb.bombType ? String(sb.bombType) : 'REGULAR';
        const resolvedBombType = rawBombType === 'standard' ? 'REGULAR' : rawBombType;

        const isGhost = Boolean(sb.isGhostBomb);
        const isClusterSub = Boolean(sb.isClusterSubBomb);
        bomb.setData('id', restoredId);
        if (sb.parentBombId !== undefined && sb.parentBombId !== null && String(sb.parentBombId).length > 0) {
          bomb.setData('parentBombId', String(sb.parentBombId));
        }
        bomb.setData('owner', resolvedOwner);
        if (resolvedOwner === 'enemy' && ownerEntityRef) {
          bomb.setData('enemy', ownerEntityRef);
          const ownerGen = (ownerEntityRef as unknown as { spawnGeneration?: number }).spawnGeneration;
          if (typeof ownerGen === 'number') {
            bomb.setData('ownerSpawnGen', ownerGen);
          }
          const ownerCounter = ownerEntityRef as unknown as { activeBombs?: number };
          if (typeof ownerCounter.activeBombs === 'number') {
            ownerCounter.activeBombs++;
          }
        } else if (resolvedOwner === 'ally' && ownerEntityRef) {
          bomb.setData('ally', ownerEntityRef);
          const ownerGen = (ownerEntityRef as unknown as { spawnGeneration?: number }).spawnGeneration;
          if (typeof ownerGen === 'number') {
            bomb.setData('ownerSpawnGen', ownerGen);
          }
          const ownerCounter = ownerEntityRef as unknown as { activeBombs?: number };
          if (typeof ownerCounter.activeBombs === 'number') {
            ownerCounter.activeBombs++;
          }
        }
        bomb.setData('power', resolvedPower);
        bomb.setData('type', resolvedBombType);
        bomb.setData('isGhostBomb', isGhost || isClusterSub);
        if (isClusterSub) {
          bomb.setData('isClusterSubBomb', true);
        }

        if (resolvedBombType === 'REMOTE_BOMB') {
          bomb.setData('isRemoteBomb', true);
        } else if (resolvedBombType === 'LANDMINE') {
          bomb.setData('isLandmine', true);
          const nowMs =
            typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
              ? this.time.now
              : Date.now();
          if (sb.landmineArmed === true) {
            bomb.setData('landmineArmed', true);
            bomb.setData('armedAtMs', nowMs);
          } else {
            const armRem =
              typeof sb.armedRemainingMs === 'number' && Number.isFinite(sb.armedRemainingMs)
                ? Math.max(0, sb.armedRemainingMs)
                : 400;
            bomb.setData('landmineArmed', false);
            bomb.setData('armedAtMs', nowMs + armRem);
          }
        }

        if (isClusterSub) {
          bomb.setScale?.(0.72, 0.72);
          bomb.setTint(0xe879f9);
        } else if (isGhost) {
          bomb.setTint(0x00ffff);
          if (resolvedBombType === 'LANDMINE' && sb.landmineArmed === true) {
            bomb.setScale?.(0.92, 0.92);
            bomb.setAlpha(0.28);
          } else {
            bomb.setAlpha(0.8);
          }
        } else if (resolvedOwner === 'enemy') {
          bomb.setTint(0xd946ef);
        } else if (resolvedOwner === 'ally') {
          bomb.setTint(0x06b6d4);
        } else if (resolvedBombType === 'REMOTE_BOMB') {
          bomb.setTint(0xef4444);
        } else if (resolvedBombType === 'LANDMINE') {
          bomb.setTint(0xf59e0b);
          if (sb.landmineArmed === true) {
            bomb.setScale?.(0.92, 0.92);
            bomb.setAlpha?.(0.28);
          }
        } else if (resolvedBombType === 'ICE_BOMB') {
          bomb.setTint(0x38bdf8);
        } else if (resolvedBombType === 'POISON_MIST') {
          bomb.setTint(0x10b981);
        } else if (resolvedBombType === 'CLUSTER_BOMB') {
          bomb.setTint(0xa855f7);
        } else if (resolvedBombType === 'PIERCING_BOMB') {
          bomb.setTint(0xf97316);
        } else if (resolvedBombType === 'RICOCHET_BOMB') {
          bomb.setTint(0xec4899);
        }

        if (typeof sb.reboundsLeft === 'number' && Number.isFinite(sb.reboundsLeft) && sb.reboundsLeft >= 0) {
          bomb.setData('reboundsLeft', Math.floor(sb.reboundsLeft));
        }
        if (
          typeof sb.softBlockPiercesRemaining === 'number' &&
          Number.isFinite(sb.softBlockPiercesRemaining) &&
          sb.softBlockPiercesRemaining > 0
        ) {
          bomb.setData('softBlockPiercesRemaining', Math.floor(sb.softBlockPiercesRemaining));
        }
        if (sb.kineticPinballEnemyBonus === true) {
          bomb.setData('kineticPinballEnemyBonus', true);
        }
        if (sb.isSliding === true) {
          const sdx = typeof sb.slideDirX === 'number' && Number.isFinite(sb.slideDirX) ? Math.sign(sb.slideDirX) : 0;
          const sdy = typeof sb.slideDirY === 'number' && Number.isFinite(sb.slideDirY) ? Math.sign(sb.slideDirY) : 0;
          if (sdx !== 0 || sdy !== 0) {
            const sSpeed =
              typeof sb.slideSpeed === 'number' && Number.isFinite(sb.slideSpeed) && sb.slideSpeed > 0
                ? sb.slideSpeed
                : BOMB_KICK_SPEED;
            bomb.setData('isSliding', true);
            bomb.setData('slideSpeed', sSpeed);
            let slideDir = bomb.getData('slideDir') as { x: number; y: number } | undefined;
            if (!slideDir) {
              slideDir = { x: sdx, y: sdy };
              bomb.setData('slideDir', slideDir);
            } else {
              slideDir.x = sdx;
              slideDir.y = sdy;
            }
            (bomb.body as Phaser.Physics.Arcade.Body)?.setImmovable(false);
            if (!this.isTimeFrozen) {
              bomb.setVelocity?.(sdx * sSpeed, sdy * sSpeed);
            }
          }
        }

        const fuseMs =
          typeof sb.fuseRemainingMs === 'number' && Number.isFinite(sb.fuseRemainingMs)
            ? Math.max(50, sb.fuseRemainingMs)
            : 2000;
        const fuseTimer = this.time?.delayedCall?.(fuseMs, () => {
          if (bomb && bomb.active) {
            const curCol = Math.floor(bomb.x / TILE_SIZE);
            const curRow = Math.floor(bomb.y / TILE_SIZE);
            this.explodeBomb(bomb, curRow, curCol);
          }
        });
        if (this.isTimeFrozen && fuseTimer) {
          fuseTimer.paused = true;
        }
        bomb.setData('fuseTimer', fuseTimer);

        if (resolvedOwner === 'player' && !isGhost && !isClusterSub) {
          this.activeBombs++;
        }
      }

      // Reconstruct safe bomb-evasion escape trajectories for revived enemy bombers/chasers & MiniBomberAlly
      if (this.map && this.map.length === ROWS) {
        this.persistentHazardMask.clear();
        const restoredBombsList = this.bombs.getChildren();
        for (let rbi = 0; rbi < restoredBombsList.length; rbi++) {
          const rb = restoredBombsList[rbi] as Phaser.Physics.Arcade.Sprite | undefined;
          if (rb && rb.active) {
            this.persistentHazardMask.setCoord(
              Math.floor(rb.y / TILE_SIZE),
              Math.floor(rb.x / TILE_SIZE),
              1
            );
          }
        }
        if (this.enemies) {
          const revivedEnemyList = this.enemies.getChildren();
          for (let rei = 0; rei < revivedEnemyList.length; rei++) {
            const re = revivedEnemyList[rei] as unknown as BaseEntity & {
              _restoredWasEvading?: boolean;
              activeBombs?: number;
            };
            if (!re || !re.active || re.isDead) continue;
            const wasEvading = Boolean(re._restoredWasEvading);
            re._restoredWasEvading = false;
            if (
              (re instanceof BomberEnemy || re instanceof ChaserEnemy) &&
              (wasEvading || (re.activeBombs ?? 0) > 0)
            ) {
              re.resumeBombEvasion(this.map, this.persistentHazardMask, re.bombPower);
            }
          }
        }
        if (this.allies) {
          const revivedAllyList = this.allies.getChildren();
          for (let rai = 0; rai < revivedAllyList.length; rai++) {
            const ra = revivedAllyList[rai] as unknown as BaseEntity & {
              _restoredWasEvading?: boolean;
              activeBombs?: number;
            };
            if (!ra || !ra.active || ra.isDead) continue;
            const wasEvading = Boolean(ra._restoredWasEvading);
            ra._restoredWasEvading = false;
            if (ra instanceof MiniBomberAlly && (wasEvading || (ra.activeBombs ?? 0) > 0)) {
              ra.resumeBombEvasion(this.map, this.persistentHazardMask, ra.bombPower);
            }
          }
        }
      }
    } else if (this.isTimeFrozen) {
      this.setActiveBombsFrozen(true);
    }

    // 5. Restore crisis & situation log state
    if (state.crisis && this.crisisManager) {
      this.crisisManager.deserialize(state.crisis);
      const restoredCrisis = this.crisisManager.getActiveCrisis();
      this.hasRewardedActiveCrisis = Boolean(
        state.crisis.isVictorious ||
          state.crisis.stage === CrisisStage.RESOLVED ||
          restoredCrisis?.getStage() === CrisisStage.RESOLVED
      );
      this.hasFailedActiveCrisis = Boolean(
        state.crisis.isDefeated ||
          state.crisis.stage === CrisisStage.FAILED ||
          restoredCrisis?.getStage() === CrisisStage.FAILED
      );
      if (restoredCrisis instanceof ClockworkCrisis) {
        this.lastHandledEmpPulseCount = restoredCrisis.totalEmpPulsesFired;
        if (restoredCrisis.bonusBombSlotsGranted && this.crisisBonusBombSlotsApplied === 0) {
          this.maxBombs += 3;
          this.crisisBonusBombSlotsApplied = 3;
        }
      } else {
        this.lastHandledEmpPulseCount = 0;
      }
      if (this.situationLog) {
        if (state.situationLog) {
          this.situationLog.deserialize(state.situationLog);
        } else {
          this.situationLog.updateFromCrisisManager(this.crisisManager, Date.now(), true);
        }
      }
      if (
        !this.isGameOver &&
        this.activeGameMode === GameModeType.CRISIS_SURVIVAL &&
        restoredCrisis?.getStage() === CrisisStage.RESOLVED
      ) {
        const crisisDelayMs =
          typeof state.meta?.nextCrisisDelayMs === 'number' &&
          Number.isFinite(state.meta.nextCrisisDelayMs)
            ? Math.max(50, Math.min(1800, Math.round(state.meta.nextCrisisDelayMs)))
            : 1800;
        this.scheduleNextCrisisSurvivalRound(crisisDelayMs);
      }
    } else if (state.crisis === null && this.crisisManager) {
      this.hasRewardedActiveCrisis = false;
      this.hasFailedActiveCrisis = false;
      this.lastHandledEmpPulseCount = 0;
      this.crisisManager.stopCrisis('reset');
      if (this.situationLog) {
        this.situationLog.reset();
      }
    } else if (state.situationLog && this.situationLog) {
      this.situationLog.deserialize(state.situationLog);
    }

    // 6. Restore relic runtime state & clear stale ICD timestamps so scene clock resets never block procs
    if (this.relicManager) {
      if (state.relicState && typeof state.relicState === 'object') {
        this.relicManager.deserialize(state.relicState);
        this.lastEquippedRelicsPayload = this.relicManager.getEquippedRelics();
      } else {
        this.relicManager.resetCooldowns();
      }
    }

    // 7. Restore lingering poison mist tiles
    if (Array.isArray(state.activePoisonMist)) {
      for (let pi = 0; pi < state.activePoisonMist.length; pi++) {
        const pm = state.activePoisonMist[pi];
        if (
          pm &&
          typeof pm.row === 'number' &&
          typeof pm.col === 'number' &&
          typeof pm.remainingMs === 'number' &&
          Number.isFinite(pm.remainingMs) &&
          pm.remainingMs > 0
        ) {
          this.setPoisonMistTile(Math.floor(pm.row), Math.floor(pm.col), pm.remainingMs);
        }
      }
    }

    // 8. Restore active boss encounter state
    if (state.activeBoss && typeof state.activeBoss === 'object' && typeof state.activeBoss.bossId === 'string') {
      const sb = state.activeBoss;
      if (typeof sb.bossRushIndex === 'number' && Number.isFinite(sb.bossRushIndex) && sb.bossRushIndex >= 0) {
        this.currentBossIndex = Math.floor(sb.bossRushIndex);
      }
      this.startBossEncounter(sb.bossId);
      if (this.activeBoss) {
        if (typeof sb.x === 'number' && Number.isFinite(sb.x)) {
          this.activeBoss.x = sb.x;
        }
        if (typeof sb.y === 'number' && Number.isFinite(sb.y)) {
          this.activeBoss.y = sb.y;
        }
        this.activeBoss.clampPosition();
        if (typeof sb.maxHp === 'number' && Number.isFinite(sb.maxHp) && sb.maxHp >= 1) {
          this.activeBoss.maxHp = sb.maxHp;
        }
        if (typeof sb.currentHp === 'number' && Number.isFinite(sb.currentHp) && sb.currentHp > 0) {
          this.activeBoss.currentHp = Math.min(this.activeBoss.maxHp, sb.currentHp);
        }
        if (typeof sb.phase === 'number' && (sb.phase === 1 || sb.phase === 2 || sb.phase === 3)) {
          this.activeBoss.phase = sb.phase;
        }
        if (typeof sb.enrageGauge === 'number' && Number.isFinite(sb.enrageGauge)) {
          this.activeBoss.enrageGauge = Math.max(0, Math.min(100, sb.enrageGauge));
        }
        if (typeof sb.bossState === 'string' && GameScene.VALID_BOSS_STATE_SET.has(sb.bossState)) {
          const restoredState = sb.bossState as BossState;
          this.activeBoss.bossState = restoredState;
          const baseCfgSpeed = this.activeBoss.config.baseSpeed;
          const isFloraBoss = this.activeBoss instanceof MutantFloraBoss;
          const defaultStateSpeed =
            restoredState === BossState.ENRAGED
              ? baseCfgSpeed * (isFloraBoss ? 2.0 : 1.6)
              : restoredState === BossState.PHASE_2
                ? baseCfgSpeed * (isFloraBoss ? 1.5 : 1.35)
                : baseCfgSpeed;
          this.activeBoss.currentSpeed =
            typeof sb.currentSpeed === 'number' && Number.isFinite(sb.currentSpeed) && sb.currentSpeed >= 0
              ? sb.currentSpeed
              : defaultStateSpeed;
          if (restoredState === BossState.INTRO || restoredState === BossState.INTERMISSION) {
            const fallbackTimerMs =
              restoredState === BossState.INTERMISSION
                ? this.activeBoss.intermissionDurationMs
                : this.activeBoss.introDurationMs;
            this.activeBoss.stateTimerMs =
              typeof sb.stateTimerMs === 'number' && Number.isFinite(sb.stateTimerMs) && sb.stateTimerMs > 0
                ? sb.stateTimerMs
                : fallbackTimerMs;
          } else {
            this.activeBoss.stateTimerMs = 0;
          }
          const restoredIFramesMs =
            typeof sb.iFrameTimerMs === 'number' && Number.isFinite(sb.iFrameTimerMs) && sb.iFrameTimerMs > 0
              ? sb.iFrameTimerMs
              : 0;
          const restoredStunRecovMs =
            typeof sb.stunRecoveryImmunityTimerMs === 'number' &&
            Number.isFinite(sb.stunRecoveryImmunityTimerMs) &&
            sb.stunRecoveryImmunityTimerMs > 0
              ? sb.stunRecoveryImmunityTimerMs
              : 0;
          this.activeBoss.iFrameTimerMs = restoredState === BossState.STUNNED ? 0 : restoredIFramesMs;
          this.activeBoss.stunRecoveryImmunityTimerMs =
            restoredState === BossState.STUNNED ? 0 : restoredStunRecovMs;
          this.activeBoss.isInvulnerable =
            restoredState === BossState.INTRO ||
            restoredState === BossState.INTERMISSION ||
            this.activeBoss.iFrameTimerMs > 0;
          if (typeof sb.stunTimerMs === 'number' && Number.isFinite(sb.stunTimerMs) && sb.stunTimerMs > 0) {
            this.activeBoss.stunTimerMs = sb.stunTimerMs;
          } else if (sb.bossState === BossState.STUNNED && this.activeBoss.stunTimerMs <= 0) {
            this.activeBoss.stunTimerMs = 1500;
          }
        }
        if (this.bossAttackManager) {
          if (Array.isArray(sb.bossProjectiles)) {
            this.bossAttackManager.projectilePool.releaseAll();
            for (let bpi = 0; bpi < sb.bossProjectiles.length; bpi++) {
              const sp = sb.bossProjectiles[bpi];
              if (!sp) continue;
              const pType =
                typeof sp.type === 'number' && GameScene.VALID_BOSS_PROJ_TYPE_SET.has(sp.type)
                  ? (sp.type as BossProjectileType)
                  : BossProjectileType.GATLING_SEED;
              const px = typeof sp.x === 'number' && Number.isFinite(sp.x) ? sp.x : this.activeBoss.x;
              const py = typeof sp.y === 'number' && Number.isFinite(sp.y) ? sp.y : this.activeBoss.y;
              const pvx = typeof sp.vx === 'number' && Number.isFinite(sp.vx) ? sp.vx : 0;
              const pvy = typeof sp.vy === 'number' && Number.isFinite(sp.vy) ? sp.vy : 0;
              const prad = typeof sp.radius === 'number' && Number.isFinite(sp.radius) && sp.radius > 0 ? sp.radius : 6;
              const pmax =
                typeof sp.maxDurationMs === 'number' && Number.isFinite(sp.maxDurationMs) && sp.maxDurationMs > 0
                  ? sp.maxDurationMs
                  : 3000;
              const prem =
                typeof sp.timerMs === 'number' && Number.isFinite(sp.timerMs) && sp.timerMs > 0
                  ? sp.timerMs
                  : pmax;
              const proj = this.bossAttackManager.spawnProjectile(pType, px, py, pvx, pvy, prad, pmax);
              if (!proj) break;
              proj.timerMs = prem;
              proj.damage = typeof sp.damage === 'number' && Number.isFinite(sp.damage) ? sp.damage : 1;
              proj.homing = Boolean(sp.homing);
              proj.targetX = typeof sp.targetX === 'number' && Number.isFinite(sp.targetX) ? sp.targetX : 0;
              proj.targetY = typeof sp.targetY === 'number' && Number.isFinite(sp.targetY) ? sp.targetY : 0;
            }
          }
          if (Array.isArray(sb.bossShockwaves)) {
            this.bossAttackManager.shockwavePool.releaseAll();
            for (let bsi = 0; bsi < sb.bossShockwaves.length; bsi++) {
              const ssw = sb.bossShockwaves[bsi];
              if (!ssw) continue;
              const ox = typeof ssw.originX === 'number' && Number.isFinite(ssw.originX) ? ssw.originX : this.activeBoss.x;
              const oy = typeof ssw.originY === 'number' && Number.isFinite(ssw.originY) ? ssw.originY : this.activeBoss.y;
              const maxR =
                typeof ssw.maxRadius === 'number' && Number.isFinite(ssw.maxRadius) && ssw.maxRadius > 0
                  ? ssw.maxRadius
                  : 120;
              const expSpd =
                typeof ssw.expansionSpeed === 'number' && Number.isFinite(ssw.expansionSpeed) && ssw.expansionSpeed > 0
                  ? ssw.expansionSpeed
                  : 200;
              const sw = this.bossAttackManager.spawnShockwave(ox, oy, maxR, expSpd);
              if (!sw) break;
              sw.currentRadius =
                typeof ssw.currentRadius === 'number' && Number.isFinite(ssw.currentRadius) && ssw.currentRadius >= 0
                  ? Math.min(maxR, ssw.currentRadius)
                  : 0;
              sw.damage = typeof ssw.damage === 'number' && Number.isFinite(ssw.damage) ? ssw.damage : 1;
              sw.playerHit = Boolean(ssw.playerHit);
            }
          }
          if (Array.isArray(sb.bossTelegraphs)) {
            this.bossAttackManager.telegraphPool.releaseAll();
            for (let bti = 0; bti < sb.bossTelegraphs.length; bti++) {
              const stg = sb.bossTelegraphs[bti];
              if (!stg) continue;
              const tr = typeof stg.row === 'number' && Number.isFinite(stg.row) ? Math.floor(stg.row) : 1;
              const tc = typeof stg.col === 'number' && Number.isFinite(stg.col) ? Math.floor(stg.col) : 1;
              const dur =
                typeof stg.durationMs === 'number' && Number.isFinite(stg.durationMs) && stg.durationMs > 0
                  ? stg.durationMs
                  : 2000;
              const rem =
                typeof stg.timerMs === 'number' && Number.isFinite(stg.timerMs) && stg.timerMs > 0
                  ? stg.timerMs
                  : dur;
              const tel = this.bossAttackManager.addTelegraphTile(tr, tc, dur);
              if (!tel) break;
              tel.timerMs = rem;
              tel.tier = stg.tier === 3 || stg.tier === 2 ? stg.tier : 1;
            }
          }
        }
        if (this.activeBoss instanceof QueenBeeBoss) {
          if (typeof sb.activeShieldCount === 'number' && Number.isFinite(sb.activeShieldCount)) {
            this.activeBoss.shieldsRemaining = sb.activeShieldCount;
          }
          this.activeBoss.isGrounded =
            typeof sb.isGrounded === 'boolean'
              ? sb.isGrounded
              : this.activeBoss.bossState === BossState.STUNNED;
          this.activeBoss.altitude =
            typeof sb.altitude === 'number' && Number.isFinite(sb.altitude)
              ? Math.max(0, sb.altitude)
              : this.activeBoss.isGrounded
                ? 0
                : 40;
          if (typeof sb.shieldRotationRad === 'number' && Number.isFinite(sb.shieldRotationRad)) {
            this.activeBoss.shieldRotationRad = sb.shieldRotationRad;
          }
          this.activeBoss.isDiving = !this.activeBoss.isGrounded && Boolean(sb.isDiving);
          if (typeof sb.diveTimerMs === 'number' && Number.isFinite(sb.diveTimerMs)) {
            this.activeBoss.diveTimerMs = Math.max(0, sb.diveTimerMs);
          }
          if (typeof sb.targetDiveX === 'number' && Number.isFinite(sb.targetDiveX)) {
            this.activeBoss.targetDiveX = sb.targetDiveX;
          }
          if (typeof sb.targetDiveY === 'number' && Number.isFinite(sb.targetDiveY)) {
            this.activeBoss.targetDiveY = sb.targetDiveY;
          }
          if (typeof sb.flightTimeSec === 'number' && Number.isFinite(sb.flightTimeSec)) {
            this.activeBoss.flightTimeSec = Math.max(0, sb.flightTimeSec);
          }
          if (typeof sb.timeUntilNextDiveMs === 'number' && Number.isFinite(sb.timeUntilNextDiveMs)) {
            this.activeBoss.timeUntilNextDiveMs = Math.max(0, sb.timeUntilNextDiveMs);
          }
          if (typeof sb.stingerTimerMs === 'number' && Number.isFinite(sb.stingerTimerMs)) {
            this.activeBoss.stingerTimerMs = Math.max(0, sb.stingerTimerMs);
          }
        }
        if (this.activeBoss instanceof HamsterBoss) {
          if (typeof sb.dashDirectionX === 'number' && Number.isFinite(sb.dashDirectionX)) {
            this.activeBoss.dashDirection.x = Math.sign(sb.dashDirectionX);
          }
          if (typeof sb.dashDirectionY === 'number' && Number.isFinite(sb.dashDirectionY)) {
            this.activeBoss.dashDirection.y = Math.sign(sb.dashDirectionY);
          }
          if (typeof sb.dashSpeed === 'number' && Number.isFinite(sb.dashSpeed) && sb.dashSpeed > 0) {
            this.activeBoss.dashSpeed = sb.dashSpeed;
          }
          if (typeof sb.remainingRebounds === 'number' && Number.isFinite(sb.remainingRebounds)) {
            this.activeBoss.remainingRebounds = Math.max(0, Math.floor(sb.remainingRebounds));
          }
          if (typeof sb.revWindupTimerMs === 'number' && Number.isFinite(sb.revWindupTimerMs)) {
            this.activeBoss.revWindupTimerMs = Math.max(0, sb.revWindupTimerMs);
          }
          if (typeof sb.gatlingTimerMs === 'number' && Number.isFinite(sb.gatlingTimerMs)) {
            this.activeBoss.gatlingTimerMs = Math.max(0, sb.gatlingTimerMs);
          }
          if (this.activeBoss.bossState === BossState.STUNNED) {
            this.activeBoss.isDashing = false;
            this.activeBoss.isReving = false;
          } else {
            this.activeBoss.isReving = Boolean(sb.isReving);
            this.activeBoss.isDashing = !this.activeBoss.isReving && Boolean(sb.isDashing);
            if (this.activeBoss.isDashing) {
              this.activeBoss.vx = this.activeBoss.dashDirection.x * this.activeBoss.dashSpeed;
              this.activeBoss.vy = this.activeBoss.dashDirection.y * this.activeBoss.dashSpeed;
            }
          }
        }
        if (this.activeBoss instanceof SteamToyTitanBoss) {
          if (typeof sb.facingAngle === 'number' && Number.isFinite(sb.facingAngle)) {
            this.activeBoss.facingAngle = sb.facingAngle;
          }
          if (typeof sb.malletCooldownTimerMs === 'number' && Number.isFinite(sb.malletCooldownTimerMs)) {
            this.activeBoss.malletCooldownTimerMs = Math.max(0, sb.malletCooldownTimerMs);
          }
          if (typeof sb.malletWindupTimerMs === 'number' && Number.isFinite(sb.malletWindupTimerMs)) {
            this.activeBoss.malletWindupTimerMs = Math.max(0, sb.malletWindupTimerMs);
          }
          if (typeof sb.malletImpactTimerMs === 'number' && Number.isFinite(sb.malletImpactTimerMs)) {
            this.activeBoss.malletImpactTimerMs = Math.max(0, sb.malletImpactTimerMs);
          }
          if (typeof sb.malletImpactX === 'number' && Number.isFinite(sb.malletImpactX)) {
            this.activeBoss.malletImpactX = sb.malletImpactX;
          }
          if (typeof sb.malletImpactY === 'number' && Number.isFinite(sb.malletImpactY)) {
            this.activeBoss.malletImpactY = sb.malletImpactY;
          }
          if (typeof sb.steamVentCooldownTimerMs === 'number' && Number.isFinite(sb.steamVentCooldownTimerMs)) {
            this.activeBoss.steamVentCooldownTimerMs = Math.max(0, sb.steamVentCooldownTimerMs);
          }
          if (typeof sb.steamVentDurationTimerMs === 'number' && Number.isFinite(sb.steamVentDurationTimerMs)) {
            this.activeBoss.steamVentDurationTimerMs = Math.max(0, sb.steamVentDurationTimerMs);
          }
          if (typeof sb.gearRotationAngle === 'number' && Number.isFinite(sb.gearRotationAngle)) {
            this.activeBoss.gearRotationAngle = sb.gearRotationAngle;
          }
          this.activeBoss.isMalletWindingUp = Boolean(sb.isMalletWindingUp);
          this.activeBoss.malletImpactActive = !this.activeBoss.isMalletWindingUp && Boolean(sb.malletImpactActive);
          this.activeBoss.malletPlayerHit =
            this.activeBoss.malletImpactActive && Boolean(sb.malletPlayerHit);
          this.activeBoss.isSteamVenting =
            this.activeBoss.bossState !== BossState.STUNNED &&
            Boolean(sb.isSteamVenting) &&
            this.activeBoss.steamVentDurationTimerMs > 0;
          this.activeBoss.gearRotationSpeed =
            this.activeBoss.bossState === BossState.ENRAGED || this.activeBoss.phase >= 3 ? 3.5 : 2.0;
          this.activeBoss.gearShieldActive =
            this.activeBoss.phase >= 2 && this.activeBoss.bossState !== BossState.STUNNED;
          this.activeBoss.restoreMidAttackVisualsFromState();
          if (Array.isArray(sb.titanGearProjectiles)) {
            this.activeBoss.gearProjectilePool.releaseAll();
            for (let gpi = 0; gpi < sb.titanGearProjectiles.length; gpi++) {
              const sgp = sb.titanGearProjectiles[gpi];
              if (!sgp) continue;
              const gp = this.activeBoss.gearProjectilePool.acquire();
              if (!gp) break;
              gp.active = true;
              gp.type = BossProjectileType.GEAR_SHARD;
              gp.x = typeof sgp.x === 'number' && Number.isFinite(sgp.x) ? sgp.x : this.activeBoss.x;
              gp.y = typeof sgp.y === 'number' && Number.isFinite(sgp.y) ? sgp.y : this.activeBoss.y;
              gp.vx = typeof sgp.vx === 'number' && Number.isFinite(sgp.vx) ? sgp.vx : 0;
              gp.vy = typeof sgp.vy === 'number' && Number.isFinite(sgp.vy) ? sgp.vy : 0;
              gp.radius =
                typeof sgp.radius === 'number' && Number.isFinite(sgp.radius) && sgp.radius > 0
                  ? sgp.radius
                  : 10;
              gp.damage = typeof sgp.damage === 'number' && Number.isFinite(sgp.damage) ? sgp.damage : 1;
              gp.maxDurationMs =
                typeof sgp.maxDurationMs === 'number' &&
                Number.isFinite(sgp.maxDurationMs) &&
                sgp.maxDurationMs > 0
                  ? sgp.maxDurationMs
                  : 2200;
              gp.timerMs =
                typeof sgp.timerMs === 'number' && Number.isFinite(sgp.timerMs) && sgp.timerMs > 0
                  ? sgp.timerMs
                  : gp.maxDurationMs;
              gp.homing = Boolean(sgp.homing);
              gp.targetX = typeof sgp.targetX === 'number' && Number.isFinite(sgp.targetX) ? sgp.targetX : 0;
              gp.targetY = typeof sgp.targetY === 'number' && Number.isFinite(sgp.targetY) ? sgp.targetY : 0;
            }
          }
        }
        if (this.activeBoss instanceof MutantFloraBoss) {
          this.activeBoss.isUnderground = Boolean(sb.isUnderground);
          if (this.activeBoss.isUnderground) {
            this.activeBoss.isInvulnerable = true;
          }
          this.activeBoss.undergroundTimerMs =
            typeof sb.undergroundTimerMs === 'number' && Number.isFinite(sb.undergroundTimerMs)
              ? Math.max(0, sb.undergroundTimerMs)
              : 0;
          if (typeof sb.rootTimerMs === 'number' && Number.isFinite(sb.rootTimerMs)) {
            this.activeBoss.rootTimerMs = Math.max(0, sb.rootTimerMs);
          }
          if (typeof sb.pollenTimerMs === 'number' && Number.isFinite(sb.pollenTimerMs)) {
            this.activeBoss.pollenTimerMs = Math.max(0, sb.pollenTimerMs);
          }
          if (typeof sb.vineWhipCooldownMs === 'number' && Number.isFinite(sb.vineWhipCooldownMs)) {
            this.activeBoss.vineWhipCooldownMs = Math.max(0, sb.vineWhipCooldownMs);
          }
          if (Array.isArray(sb.activeRoots)) {
            this.activeBoss.rootPool.releaseAll();
            for (let ri = 0; ri < sb.activeRoots.length; ri++) {
              const sr = sb.activeRoots[ri];
              if (!sr) continue;
              const root = this.activeBoss.rootPool.acquire();
              if (!root) break;
              root.active = true;
              root.x = typeof sr.x === 'number' && Number.isFinite(sr.x) ? sr.x : 300;
              root.y = typeof sr.y === 'number' && Number.isFinite(sr.y) ? sr.y : 260;
              root.col = typeof sr.col === 'number' && Number.isFinite(sr.col) ? Math.floor(sr.col) : Math.floor(root.x / TILE_SIZE);
              root.row = typeof sr.row === 'number' && Number.isFinite(sr.row) ? Math.floor(sr.row) : Math.floor(root.y / TILE_SIZE);
              root.radius = typeof sr.radius === 'number' && Number.isFinite(sr.radius) ? sr.radius : 28;
              root.timerMs = typeof sr.timerMs === 'number' && Number.isFinite(sr.timerMs) ? Math.max(0, sr.timerMs) : 0;
              root.durationMs = typeof sr.durationMs === 'number' && Number.isFinite(sr.durationMs) ? Math.max(200, sr.durationMs) : 3500;
              root.damage = typeof sr.damage === 'number' && Number.isFinite(sr.damage) ? sr.damage : 1;
              root.isTelegraph = Boolean(sr.isTelegraph);
            }
            this.activeBoss.activeRoots = this.activeBoss.rootPool.activeCount;
          }
        }
        if (this.activeBoss instanceof GummyBearBoss) {
          if (typeof sb.leapCount === 'number' && Number.isFinite(sb.leapCount) && sb.leapCount >= 0) {
            this.activeBoss.leapCount = Math.floor(sb.leapCount);
          }
          this.activeBoss.isSquashedPancake =
            typeof sb.isSquashedPancake === 'boolean'
              ? sb.isSquashedPancake
              : this.activeBoss.bossState === BossState.STUNNED;
          if (typeof sb.attackCooldownMs === 'number' && Number.isFinite(sb.attackCooldownMs)) {
            this.activeBoss.attackCooldownMs = Math.max(0, sb.attackCooldownMs);
          }
          if (typeof sb.targetLandingX === 'number' && Number.isFinite(sb.targetLandingX)) {
            this.activeBoss.targetLandingX = sb.targetLandingX;
          }
          if (typeof sb.targetLandingY === 'number' && Number.isFinite(sb.targetLandingY)) {
            this.activeBoss.targetLandingY = sb.targetLandingY;
          }
          if (typeof sb.leapDurationMs === 'number' && Number.isFinite(sb.leapDurationMs) && sb.leapDurationMs > 0) {
            this.activeBoss.leapDurationMs = sb.leapDurationMs;
          }
          if (this.activeBoss.bossState !== BossState.STUNNED && sb.isAirborne) {
            this.activeBoss.isAirborne = true;
            this.activeBoss.isSquashedPancake = false;
            if (typeof sb.leapTimerMs === 'number' && Number.isFinite(sb.leapTimerMs)) {
              this.activeBoss.leapTimerMs = Math.max(0, sb.leapTimerMs);
            }
            if (typeof sb.leapElevation === 'number' && Number.isFinite(sb.leapElevation)) {
              this.activeBoss.leapElevation = Math.max(0, sb.leapElevation);
            }
          } else {
            this.activeBoss.isAirborne = false;
            this.activeBoss.leapElevation = 0;
          }
          const hasExplicitCubCount =
            typeof sb.activeCubCount === 'number' && Number.isFinite(sb.activeCubCount);
          const maxCubsToLink = hasExplicitCubCount
            ? Math.max(0, Math.min(this.activeBoss.maxCubs, Math.floor(sb.activeCubCount as number)))
            : this.activeBoss.maxCubs;
          const serializedActiveEntities = Array.isArray(state.activeEntities)
            ? state.activeEntities
            : null;
          const hasSerializedActiveEntities = serializedActiveEntities !== null;
          let hasExplicitBossMinionFlags = false;
          if (serializedActiveEntities) {
            for (let sei = 0; sei < serializedActiveEntities.length; sei++) {
              const sEnt = serializedActiveEntities[sei];
              if (sEnt && typeof sEnt.isBossMinion === 'boolean') {
                hasExplicitBossMinionFlags = true;
                break;
              }
            }
          }
          let linkedCubs = 0;
          if (this.enemies) {
            const enemyList = this.enemies.getChildren();
            if (maxCubsToLink > 0) {
              // Pass 1: Prefer entities explicitly tagged as boss minions during captureRunState
              for (let ei = 0; ei < enemyList.length && linkedCubs < maxCubsToLink; ei++) {
                const ent = enemyList[ei] as unknown as BaseEntity;
                if (
                  ent instanceof MiniSplitterEnemy &&
                  ent.active &&
                  !ent.isDead &&
                  (ent as unknown as { _restoredIsBossMinion?: boolean })._restoredIsBossMinion === true
                ) {
                  ent.bossOwnerRef = this.activeBoss;
                  ent.setTint?.(0xf43f5e);
                  linkedCubs++;
                }
              }
              // Pass 2: Legacy snapshot fallback only when no entity carried explicit isBossMinion metadata
              if (!hasExplicitBossMinionFlags && linkedCubs < maxCubsToLink) {
                for (let ei = 0; ei < enemyList.length && linkedCubs < maxCubsToLink; ei++) {
                  const ent = enemyList[ei] as unknown as BaseEntity;
                  if (
                    ent instanceof MiniSplitterEnemy &&
                    ent.active &&
                    !ent.isDead &&
                    !ent.bossOwnerRef
                  ) {
                    ent.bossOwnerRef = this.activeBoss;
                    ent.setTint?.(0xf43f5e);
                    linkedCubs++;
                  }
                }
              }
            }
            for (let ei = 0; ei < enemyList.length; ei++) {
              const ent = enemyList[ei] as unknown as { _restoredIsBossMinion?: boolean } | undefined;
              if (ent && ent._restoredIsBossMinion !== undefined) {
                ent._restoredIsBossMinion = false;
              }
            }
          }
          this.activeBoss.activeCubCount = hasSerializedActiveEntities
            ? Math.min(this.activeBoss.maxCubs, linkedCubs)
            : linkedCubs > 0
              ? Math.min(this.activeBoss.maxCubs, linkedCubs)
              : hasExplicitCubCount
                ? maxCubsToLink
                : 0;
        }
        if (this.bossHUD) {
          this.bossHUD.initBoss(this.activeBoss.config.id as BossId, this.activeBoss.maxHp);
          this.bossHUD.setHp(this.activeBoss.currentHp);
          this.bossHUD.setBossState(this.activeBoss.bossState);
          this.bossHUD.setEnrageGauge(this.activeBoss.enrageGauge);
          if (this.activeBoss.bossState === BossState.STUNNED && this.activeBoss.stunTimerMs > 0) {
            this.bossHUD.triggerStun(this.activeBoss.stunTimerMs / 1000, '⚡ Boss Stunned!');
          }
        }
      }
    } else {
      if (state.activeBoss === null && this.activeBoss) {
        this.dismissBoss();
      }
      if (
        !this.isGameOver &&
        this.activeGameMode === GameModeType.BOSS_RUSH &&
        !this.activeBoss &&
        typeof state.meta?.nextBossDelayMs === 'number' &&
        Number.isFinite(state.meta.nextBossDelayMs) &&
        state.meta.nextBossDelayMs > 0 &&
        this.currentBossIndex >= 0 &&
        this.currentBossIndex < BOSS_RUSH_SEQUENCE.length
      ) {
        const bossDelayMs = Math.max(50, Math.min(1200, Math.round(state.meta.nextBossDelayMs)));
        this.scheduleNextBossRushEncounter(bossDelayMs);
      }
    }

    this.emitStatsUpdate();
  };

  public captureRunState(saveTrigger: SaveTriggerType = 'manual'): SerializedRunState {
    const serializedBombs: SerializedBomb[] = [];
    if (this.bombs) {
      const bombChildren = this.bombs.getChildren();
      for (let bi = 0; bi < bombChildren.length; bi++) {
        const bomb = bombChildren[bi] as Phaser.Physics.Arcade.Sprite & {
          id?: string | number;
          fuseRemainingMs?: number;
          power?: number;
          owner?: string;
          bombType?: string;
        };
        if (bomb && bomb.active) {
          const col = Math.floor(bomb.x / TILE_SIZE);
          const row = Math.floor(bomb.y / TILE_SIZE);
          const dataId = typeof bomb.getData === 'function' ? (bomb.getData('id') as string | number | undefined) : undefined;
          const dataPower = typeof bomb.getData === 'function' ? (bomb.getData('power') as number | undefined) : undefined;
          const dataOwner = typeof bomb.getData === 'function' ? (bomb.getData('owner') as string | undefined) : undefined;
          const dataType = typeof bomb.getData === 'function' ? (bomb.getData('type') as string | undefined) : undefined;
          const dataGhost = typeof bomb.getData === 'function' ? Boolean(bomb.getData('isGhostBomb')) : false;
          const dataClusterSub =
            typeof bomb.getData === 'function' ? Boolean(bomb.getData('isClusterSubBomb')) : false;
          const dataParentBombId =
            typeof bomb.getData === 'function'
              ? (bomb.getData('parentBombId') as string | number | undefined)
              : undefined;
          const dataEnemyOwner =
            typeof bomb.getData === 'function'
              ? (bomb.getData('enemy') as Phaser.GameObjects.GameObject | undefined)
              : undefined;
          const dataAllyOwner =
            typeof bomb.getData === 'function'
              ? (bomb.getData('ally') as Phaser.GameObjects.GameObject | undefined)
              : undefined;
          const ownerEntityId = dataEnemyOwner
            ? this.getStableEntityId(dataEnemyOwner)
            : dataAllyOwner
              ? this.getStableEntityId(dataAllyOwner)
              : undefined;
          const isLandmine = typeof bomb.getData === 'function' ? Boolean(bomb.getData('isLandmine')) : false;
          const landmineArmed = isLandmine && typeof bomb.getData === 'function' ? Boolean(bomb.getData('landmineArmed')) : false;
          const nowMs =
            typeof this.time?.now === 'number' && Number.isFinite(this.time.now) ? this.time.now : Date.now();
          const armedAtMs =
            isLandmine && typeof bomb.getData === 'function' ? Number(bomb.getData('armedAtMs')) || 0 : 0;
          const armedRemainingMs =
            isLandmine && !landmineArmed ? Math.max(0, Math.round(armedAtMs - nowMs)) : undefined;
          const isSliding = typeof bomb.getData === 'function' ? bomb.getData('isSliding') === true : false;
          const slideDir =
            isSliding && typeof bomb.getData === 'function'
              ? (bomb.getData('slideDir') as { x: number; y: number } | undefined)
              : undefined;
          const slideSpeed =
            isSliding && typeof bomb.getData === 'function' ? Number(bomb.getData('slideSpeed')) || 0 : 0;
          const reboundsLeft =
            typeof bomb.getData === 'function' ? (bomb.getData('reboundsLeft') as number | undefined) : undefined;
          const softBlockPierces =
            typeof bomb.getData === 'function' ? Number(bomb.getData('softBlockPiercesRemaining')) || 0 : 0;
          const kineticPinball =
            typeof bomb.getData === 'function' ? bomb.getData('kineticPinballEnemyBonus') === true : false;
          const fuseTimer = typeof bomb.getData === 'function'
            ? (bomb.getData('fuseTimer') as { getRemaining?: () => number } | undefined)
            : undefined;
          const remainingMs =
            typeof bomb.fuseRemainingMs === 'number'
              ? bomb.fuseRemainingMs
              : typeof fuseTimer?.getRemaining === 'function'
                ? Math.max(50, Math.round(fuseTimer.getRemaining()))
                : 2000;
          serializedBombs.push({
            id: bomb.id ?? dataId ?? `bomb_${row}_${col}_${Date.now()}`,
            x: bomb.x,
            y: bomb.y,
            row,
            col,
            fuseRemainingMs: remainingMs,
            power: typeof bomb.power === 'number' ? bomb.power : typeof dataPower === 'number' ? dataPower : this.bombPower,
            owner: (bomb.owner || dataOwner || 'player') as SerializedBomb['owner'],
            bombType: (bomb.bombType || dataType || 'standard') as SerializedBomb['bombType'],
            ...(dataGhost ? { isGhostBomb: true } : {}),
            ...(dataClusterSub ? { isClusterSubBomb: true } : {}),
            ...(dataParentBombId !== undefined &&
            dataParentBombId !== null &&
            dataParentBombId !== (bomb as unknown) &&
            String(dataParentBombId).length > 0
              ? { parentBombId: dataParentBombId }
              : {}),
            ...(ownerEntityId ? { ownerEntityId } : {}),
            ...(isLandmine
              ? landmineArmed
                ? { landmineArmed: true }
                : { landmineArmed: false, armedRemainingMs }
              : {}),
            ...(isSliding && slideDir && (slideDir.x !== 0 || slideDir.y !== 0)
              ? {
                  isSliding: true,
                  slideDirX: slideDir.x,
                  slideDirY: slideDir.y,
                  ...(slideSpeed > 0 ? { slideSpeed } : {}),
                }
              : {}),
            ...(typeof reboundsLeft === 'number' && Number.isFinite(reboundsLeft) ? { reboundsLeft } : {}),
            ...(softBlockPierces > 0 ? { softBlockPiercesRemaining: softBlockPierces } : {}),
            ...(kineticPinball ? { kineticPinballEnemyBonus: true } : {}),
          });
        }
      }
    }

    const serializedItems: SerializedItem[] = [];
    if (this.items) {
      const itemChildren = this.items.getChildren();
      for (let ii = 0; ii < itemChildren.length; ii++) {
        const item = itemChildren[ii] as Phaser.Physics.Arcade.Sprite & { itemType?: string };
        if (item && item.active) {
          const col = Math.floor(item.x / TILE_SIZE);
          const row = Math.floor(item.y / TILE_SIZE);
          const dataItemType = typeof item.getData === 'function' ? (item.getData('itemType') as string | undefined) : undefined;
          const dataSpawnTime = typeof item.getData === 'function' ? (item.getData('spawnTime') as number | undefined) : undefined;
          serializedItems.push({
            row,
            col,
            itemType: item.itemType || dataItemType || 'BOMB_UP',
            spawnTime: typeof dataSpawnTime === 'number' ? dataSpawnTime : Date.now(),
          });
        }
      }
    }

    const serializeGroup = (
      group: Phaser.Physics.Arcade.Group | undefined | null,
      fallbackFaction: 'enemy' | 'ally' | 'neutral',
      fallbackArchetype: string
    ): SerializedEntity[] => {
      const out: SerializedEntity[] = [];
      if (!group || typeof group.getChildren !== 'function') return out;
      const children = group.getChildren();
      for (let ei = 0; ei < children.length; ei++) {
        const ent = children[ei] as Phaser.Physics.Arcade.Sprite & {
          id?: string | number;
          entityId?: string;
          archetype?: string;
          entityType?: string;
          faction?: 'enemy' | 'neutral' | 'ally';
          hp?: number;
          maxHp?: number;
          aiState?: string;
          invulnerableTimer?: number;
          bombCooldownTimer?: number;
          tradeCooldownMs?: number;
        };
        if (ent && ent.active) {
          const resolvedArchetype = ent.archetype || ent.entityType || fallbackArchetype;
          const baseEnt = ent instanceof BaseEntity ? ent : null;
          const invulnRemMs =
            typeof ent.invulnerableTimer === 'number' &&
            Number.isFinite(ent.invulnerableTimer) &&
            ent.invulnerableTimer > 0
              ? Math.round(ent.invulnerableTimer)
              : 0;
          const stunRemMs = baseEnt ? baseEnt.getRemainingStunMs() : 0;
          const slowRemMs = baseEnt ? baseEnt.getRemainingSpeedModifierMs() : 0;
          const speedMult = baseEnt && slowRemMs > 0 ? baseEnt.speedMultiplier : 1.0;
          const bombCdMs =
            typeof ent.bombCooldownTimer === 'number' &&
            Number.isFinite(ent.bombCooldownTimer) &&
            ent.bombCooldownTimer > 0
              ? Math.round(ent.bombCooldownTimer)
              : 0;
          const tradeCdMs =
            ent instanceof MerchantNPC &&
            Number.isFinite(ent.tradeCooldownMs) &&
            ent.tradeCooldownMs > 0
              ? Math.round(ent.tradeCooldownMs)
              : 0;
          const materializeRemMs =
            ent instanceof GhostEnemy ? ent.getRemainingMaterializeMs() : 0;
          const ghostDashCdMs = ent instanceof GhostEnemy ? ent.getDashCooldownMs() : 0;
          const ghostDashRemMs =
            ent instanceof GhostEnemy && ent.isDashing && ent.dashRemainingMs > 0
              ? Math.round(ent.dashRemainingMs)
              : 0;

          out.push({
            id: ent.id || ent.entityId || this.getStableEntityId(ent),
            archetype: resolvedArchetype,
            faction: ent.faction || fallbackFaction,
            x: ent.x,
            y: ent.y,
            hp: typeof ent.hp === 'number' ? ent.hp : 1,
            maxHp: typeof ent.maxHp === 'number' ? ent.maxHp : 1,
            aiState: ent.aiState || 'IDLE',
            ...(invulnRemMs > 0 ? { invulnerableRemainingMs: invulnRemMs } : {}),
            ...(stunRemMs > 0 ? { stunRemainingMs: stunRemMs } : {}),
            ...(slowRemMs > 0 && speedMult !== 1.0
              ? { speedMultiplier: speedMult, slowRemainingMs: slowRemMs }
              : {}),
            ...(bombCdMs > 0 ? { bombCooldownMs: bombCdMs } : {}),
            ...(tradeCdMs > 0 ? { tradeCooldownMs: tradeCdMs } : {}),
            ...(materializeRemMs > 0 ? { materializeRemainingMs: materializeRemMs } : {}),
            ...(ghostDashCdMs > 0 ? { dashCooldownMs: ghostDashCdMs } : {}),
            ...(ghostDashRemMs > 0 && ent instanceof GhostEnemy
              ? {
                  dashRemainingMs: ghostDashRemMs,
                  dashDirX: ent.dashDir.x,
                  dashDirY: ent.dashDir.y,
                }
              : {}),
            ...(baseEnt?.bossOwnerRef ? { isBossMinion: true } : {}),
          });
        }
      }
      return out;
    };

    const serializedEntities = serializeGroup(this.enemies, 'enemy', 'CHASER');
    const serializedAllies = serializeGroup(this.allies, 'ally', 'MINI_BOMBER');
    const serializedNeutrals = serializeGroup(this.neutrals, 'neutral', 'CRITTER');

    const playerCol = this.player ? Math.floor(this.player.x / TILE_SIZE) : 1;
    const playerRow = this.player ? Math.floor(this.player.y / TILE_SIZE) : 1;

    const crisisState = this.crisisManager ? this.crisisManager.serialize() : null;
    const sitLogState = this.situationLog ? this.situationLog.serialize() : null;
    const relicState = this.relicManager ? this.relicManager.serialize() : null;

    const serializedBoss: SerializedBossState | null =
      this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED
        ? (() => {
            let serializedFloraRoots: SerializedBossState['activeRoots'] | undefined;
            if (this.activeBoss instanceof MutantFloraBoss && this.activeBoss.rootPool.activeCount > 0) {
              serializedFloraRoots = [];
              for (let ri = 0; ri < this.activeBoss.rootPool.activeCount; ri++) {
                const root = this.activeBoss.rootPool.getActive(ri);
                if (root && root.active) {
                  serializedFloraRoots.push({
                    x: root.x,
                    y: root.y,
                    col: root.col,
                    row: root.row,
                    radius: root.radius,
                    timerMs: Math.round(root.timerMs),
                    durationMs: Math.round(root.durationMs),
                    damage: root.damage,
                    isTelegraph: root.isTelegraph,
                  });
                }
              }
            }
            let serializedBossProjectiles: SerializedBossProjectileState[] | undefined;
            let serializedBossShockwaves: SerializedBossShockwaveState[] | undefined;
            let serializedBossTelegraphs: SerializedBossTelegraphState[] | undefined;
            if (this.bossAttackManager) {
              if (this.bossAttackManager.projectilePool.activeCount > 0) {
                serializedBossProjectiles = [];
                for (let pi = 0; pi < this.bossAttackManager.projectilePool.activeCount; pi++) {
                  const p = this.bossAttackManager.projectilePool.getActive(pi);
                  if (p && p.active && p.timerMs > 0) {
                    serializedBossProjectiles.push({
                      type: p.type,
                      x: p.x,
                      y: p.y,
                      vx: p.vx,
                      vy: p.vy,
                      radius: p.radius,
                      damage: p.damage,
                      timerMs: Math.round(p.timerMs),
                      maxDurationMs: Math.round(p.maxDurationMs),
                      ...(p.homing ? { homing: true, targetX: p.targetX, targetY: p.targetY } : {}),
                    });
                  }
                }
                if (serializedBossProjectiles.length === 0) serializedBossProjectiles = undefined;
              }
              if (this.bossAttackManager.shockwavePool.activeCount > 0) {
                serializedBossShockwaves = [];
                for (let si = 0; si < this.bossAttackManager.shockwavePool.activeCount; si++) {
                  const sw = this.bossAttackManager.shockwavePool.getActive(si);
                  if (sw && sw.active && sw.currentRadius < sw.maxRadius) {
                    serializedBossShockwaves.push({
                      originX: sw.originX,
                      originY: sw.originY,
                      currentRadius: sw.currentRadius,
                      maxRadius: sw.maxRadius,
                      expansionSpeed: sw.expansionSpeed,
                      damage: sw.damage,
                      ...(sw.playerHit ? { playerHit: true } : {}),
                    });
                  }
                }
                if (serializedBossShockwaves.length === 0) serializedBossShockwaves = undefined;
              }
              if (this.bossAttackManager.telegraphPool.activeCount > 0) {
                serializedBossTelegraphs = [];
                for (let ti = 0; ti < this.bossAttackManager.telegraphPool.activeCount; ti++) {
                  const tel = this.bossAttackManager.telegraphPool.getActive(ti);
                  if (tel && tel.active && tel.timerMs > 0) {
                    serializedBossTelegraphs.push({
                      row: tel.row,
                      col: tel.col,
                      tier: tel.tier,
                      timerMs: Math.round(tel.timerMs),
                      durationMs: Math.round(tel.durationMs),
                    });
                  }
                }
                if (serializedBossTelegraphs.length === 0) serializedBossTelegraphs = undefined;
              }
            }
            let serializedTitanGears: SerializedBossProjectileState[] | undefined;
            if (
              this.activeBoss instanceof SteamToyTitanBoss &&
              this.activeBoss.gearProjectilePool.activeCount > 0
            ) {
              serializedTitanGears = [];
              for (let gpi = 0; gpi < this.activeBoss.gearProjectilePool.activeCount; gpi++) {
                const gp = this.activeBoss.gearProjectilePool.getActive(gpi);
                if (gp && gp.active && gp.timerMs > 0) {
                  serializedTitanGears.push({
                    type: gp.type,
                    x: gp.x,
                    y: gp.y,
                    vx: gp.vx,
                    vy: gp.vy,
                    radius: gp.radius,
                    damage: gp.damage,
                    timerMs: Math.round(gp.timerMs),
                    maxDurationMs: Math.round(gp.maxDurationMs),
                  });
                }
              }
              if (serializedTitanGears.length === 0) serializedTitanGears = undefined;
            }
            return {
              bossId: this.activeBoss.config.id,
              x: this.activeBoss.x,
              y: this.activeBoss.y,
              currentHp: this.activeBoss.currentHp,
              maxHp: this.activeBoss.maxHp,
              bossState: this.activeBoss.bossState,
              phase: this.activeBoss.phase,
              enrageGauge: this.activeBoss.enrageGauge,
              bossRushIndex: this.currentBossIndex,
              currentSpeed: this.activeBoss.currentSpeed,
              ...(this.activeBoss.stateTimerMs > 0
                ? { stateTimerMs: Math.round(this.activeBoss.stateTimerMs) }
                : {}),
              ...(this.activeBoss.iFrameTimerMs > 0
                ? { iFrameTimerMs: Math.round(this.activeBoss.iFrameTimerMs) }
                : {}),
              ...(this.activeBoss.stunRecoveryImmunityTimerMs > 0
                ? { stunRecoveryImmunityTimerMs: Math.round(this.activeBoss.stunRecoveryImmunityTimerMs) }
                : {}),
              ...(this.activeBoss.stunTimerMs > 0
                ? { stunTimerMs: Math.round(this.activeBoss.stunTimerMs) }
                : {}),
              ...(serializedBossProjectiles ? { bossProjectiles: serializedBossProjectiles } : {}),
              ...(serializedBossShockwaves ? { bossShockwaves: serializedBossShockwaves } : {}),
              ...(serializedBossTelegraphs ? { bossTelegraphs: serializedBossTelegraphs } : {}),
              ...(serializedTitanGears ? { titanGearProjectiles: serializedTitanGears } : {}),
              ...(this.activeBoss instanceof QueenBeeBoss
                ? {
                    activeShieldCount: this.activeBoss.activeShieldCount,
                    isGrounded: this.activeBoss.isGrounded,
                    altitude: this.activeBoss.altitude,
                    shieldRotationRad: this.activeBoss.shieldRotationRad,
                    isDiving: this.activeBoss.isDiving,
                    diveTimerMs: Math.round(this.activeBoss.diveTimerMs),
                    targetDiveX: this.activeBoss.targetDiveX,
                    targetDiveY: this.activeBoss.targetDiveY,
                    flightTimeSec: this.activeBoss.flightTimeSec,
                    timeUntilNextDiveMs: Math.round(this.activeBoss.timeUntilNextDiveMs),
                    stingerTimerMs: Math.round(this.activeBoss.stingerTimerMs),
                  }
                : {}),
              ...(this.activeBoss instanceof HamsterBoss
                ? {
                    isDashing: this.activeBoss.isDashing,
                    isReving: this.activeBoss.isReving,
                    revWindupTimerMs: Math.round(this.activeBoss.revWindupTimerMs),
                    dashDirectionX: this.activeBoss.dashDirection.x,
                    dashDirectionY: this.activeBoss.dashDirection.y,
                    dashSpeed: this.activeBoss.dashSpeed,
                    remainingRebounds: this.activeBoss.remainingRebounds,
                    gatlingTimerMs: Math.round(this.activeBoss.gatlingTimerMs),
                  }
                : {}),
              ...(this.activeBoss instanceof SteamToyTitanBoss
                ? {
                    facingAngle: this.activeBoss.facingAngle,
                    malletCooldownTimerMs: Math.round(this.activeBoss.malletCooldownTimerMs),
                    isMalletWindingUp: this.activeBoss.isMalletWindingUp,
                    malletWindupTimerMs: Math.round(this.activeBoss.malletWindupTimerMs),
                    malletImpactActive: this.activeBoss.malletImpactActive,
                    malletImpactTimerMs: Math.round(this.activeBoss.malletImpactTimerMs),
                    malletImpactX: this.activeBoss.malletImpactX,
                    malletImpactY: this.activeBoss.malletImpactY,
                    ...(this.activeBoss.malletPlayerHit ? { malletPlayerHit: true } : {}),
                    steamVentCooldownTimerMs: Math.round(this.activeBoss.steamVentCooldownTimerMs),
                    isSteamVenting: this.activeBoss.isSteamVenting,
                    steamVentDurationTimerMs: Math.round(this.activeBoss.steamVentDurationTimerMs),
                    gearRotationAngle: this.activeBoss.gearRotationAngle,
                  }
                : {}),
              ...(this.activeBoss instanceof MutantFloraBoss
                ? {
                    isUnderground: this.activeBoss.isUnderground,
                    undergroundTimerMs: Math.round(this.activeBoss.undergroundTimerMs),
                    rootTimerMs: Math.round(this.activeBoss.rootTimerMs),
                    pollenTimerMs: Math.round(this.activeBoss.pollenTimerMs),
                    vineWhipCooldownMs: Math.round(this.activeBoss.vineWhipCooldownMs),
                    ...(serializedFloraRoots ? { activeRoots: serializedFloraRoots } : {}),
                  }
                : {}),
              ...(this.activeBoss instanceof GummyBearBoss
                ? {
                    isSquashedPancake: this.activeBoss.isSquashedPancake,
                    leapCount: this.activeBoss.leapCount,
                    activeCubCount: this.activeBoss.activeCubCount,
                    isAirborne: this.activeBoss.isAirborne,
                    leapElevation: this.activeBoss.leapElevation,
                    leapTimerMs: Math.round(this.activeBoss.leapTimerMs),
                    leapDurationMs: Math.round(this.activeBoss.leapDurationMs),
                    targetLandingX: this.activeBoss.targetLandingX,
                    targetLandingY: this.activeBoss.targetLandingY,
                    attackCooldownMs: Math.round(this.activeBoss.attackCooldownMs),
                  }
                : {}),
            };
          })()
        : null;

    const serializedPoisonMist: SerializedPoisonMistTile[] = [];
    if (this.activePoisonMistCount > 0) {
      for (let idx = 0; idx < this.poisonMistRemainingMs.length; idx++) {
        const rem = this.poisonMistRemainingMs[idx];
        if (rem > 0) {
          serializedPoisonMist.push({
            row: (idx / COLS) | 0,
            col: idx % COLS,
            remainingMs: Math.round(rem),
          });
        }
      }
    }

    const capturedStats = this.getStats();
    capturedStats.speed = this.getPermanentBaseSpeed();
    capturedStats.shieldCharges = this.shieldCharges;
    capturedStats.hasShield = this.shieldCharges > 0;
    if (this.crisisBonusBombSlotsApplied > 0) {
      capturedStats.maxBombs = Math.max(
        BASE_MAX_BOMBS,
        capturedStats.maxBombs - this.crisisBonusBombSlotsApplied
      );
    }
    const captureNowMs =
      typeof this.time?.now === 'number' && Number.isFinite(this.time.now) ? this.time.now : Date.now();
    const invulnerableRemMs =
      this.shieldInvulnerableUntil > captureNowMs
        ? Math.round(this.shieldInvulnerableUntil - captureNowMs)
        : 0;
    const chronoTimerRef = this.activeChronoFreezeTimer as { getRemaining?: () => number } | null;
    const chronoRemMs =
      this.isUltimateChronoFrozen
        ? typeof chronoTimerRef?.getRemaining === 'function'
          ? Math.max(50, Math.round(chronoTimerRef.getRemaining()))
          : 1000
        : 0;

    const serializedGildedChests: Array<{ row: number; col: number }> = [];
    if (this.blocks && typeof this.blocks.getChildren === 'function') {
      const blockChildren = this.blocks.getChildren();
      for (let bci = 0; bci < blockChildren.length; bci++) {
        const b = blockChildren[bci] as Phaser.Physics.Arcade.Sprite | undefined;
        if (b && b.active && typeof b.getData === 'function' && b.getData('isChest') === true) {
          const rawR = b.getData('row');
          const rawC = b.getData('col');
          const r =
            typeof rawR === 'number' && Number.isInteger(rawR)
              ? rawR
              : Math.floor(b.y / TILE_SIZE);
          const c =
            typeof rawC === 'number' && Number.isInteger(rawC)
              ? rawC
              : Math.floor(b.x / TILE_SIZE);
          if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
            serializedGildedChests.push({ row: r, col: c });
          }
        }
      }
    }

    const nextBossTimerRef = this.nextBossTimer as { getRemaining?: () => number } | null;
    const nextBossDelayMs =
      this.activeGameMode === GameModeType.BOSS_RUSH && !serializedBoss && nextBossTimerRef !== null
        ? typeof nextBossTimerRef.getRemaining === 'function'
          ? Math.max(50, Math.round(nextBossTimerRef.getRemaining()))
          : 1200
        : 0;
    const nextCrisisTimerRef = this.nextCrisisTimer as { getRemaining?: () => number } | null;
    const nextCrisisDelayMs =
      this.activeGameMode === GameModeType.CRISIS_SURVIVAL && nextCrisisTimerRef !== null
        ? typeof nextCrisisTimerRef.getRemaining === 'function'
          ? Math.max(50, Math.round(nextCrisisTimerRef.getRemaining()))
          : 1800
        : 0;

    return {
      version: 1,
      timestamp: Date.now(),
      saveTrigger,
      meta: {
        runId: `run_${Date.now()}`,
        stageIndex: 1,
        gameMode: this.activeGameMode || GameModeType.STANDARD,
        score: this.score,
        elapsedTimeMs: 0,
        activeCrisesCount: crisisState && crisisState.stage !== CrisisStage.INACTIVE ? 1 : 0,
        bossEncounterActive: Boolean(serializedBoss),
        starCandies: this.starCandies || 0,
        cosmicEssence: this.cosmicEssence || 0,
        matchSecondsRemaining: this.matchSecondsRemaining ?? 60,
        chronoBonusSecondsGranted: this.chronoBonusSecondsGranted || 0,
        ...(this.activeGameMode === GameModeType.BOSS_RUSH &&
        (this.currentBossIndex > 0 || nextBossDelayMs > 0)
          ? { bossRushIndex: this.currentBossIndex }
          : {}),
        ...(nextBossDelayMs > 0 ? { nextBossDelayMs } : {}),
        ...(nextCrisisDelayMs > 0 ? { nextCrisisDelayMs } : {}),
      },
      player: {
        x: this.player ? this.player.x : 60,
        y: this.player ? this.player.y : 60,
        gridRow: playerRow,
        gridCol: playerCol,
        facing: this.playerFacing || 'down',
        stats: capturedStats,
        hp: this.extraLives + 1,
        ...(invulnerableRemMs > 0 ? { invulnerableRemainingMs: invulnerableRemMs } : {}),
        ...(this.secondWindConsumed ? { secondWindConsumed: true } : {}),
        ...(this.isAegisOverdriveActive && this.aegisDurationMs > 0
          ? {
              isAegisOverdriveActive: true,
              aegisDurationMs: Math.round(this.aegisDurationMs),
            }
          : {}),
        ...(this.isUltimateChronoFrozen && chronoRemMs > 0
          ? {
              isUltimateChronoFrozen: true,
              chronoFreezeRemainingMs: chronoRemMs,
            }
          : {}),
      },
      board: {
        rows: ROWS,
        cols: COLS,
        mapRLE: compressGrid(this.map || []),
        map: this.map ? this.map.map((r) => [...r]) : undefined,
        ...(serializedGildedChests.length > 0 ? { gildedChests: serializedGildedChests } : {}),
      },
      activeBombs: serializedBombs,
      activeEntities: serializedEntities,
      activeAllies: serializedAllies,
      activeNeutrals: serializedNeutrals,
      activeItems: serializedItems,
      activeBoss: serializedBoss,
      activePoisonMist: serializedPoisonMist,
      crisis: crisisState,
      situationLog: sitLogState,
      relicState,
      checksum: '',
    };
  }

  public init(data?: unknown): void {
    void data;
    this.isGameOver = false;
    this.activeBombs = 0;
    this.playerFacing = 'down';
    this.isHitStopActive = false;
    this.lastHitStopMs = 0;
    if (this.hitStopTimeout) {
      clearTimeout(this.hitStopTimeout);
      this.hitStopTimeout = null;
    }
    this.playerStepCycle = 0;
    this.playerBobOffset = 0;
    this.conveyors = [...DEFAULT_CONVEYORS];
    this.persistentHazardMask.clear();
    this.lastGravitationalEscapeTimestampMs = 0;
    this.lastQuantumTunnelTimestampMs = -9999;
    this.lastFrostChillFloatingTextMs = -9999;
    this.lastStaticShockFloatingTextMs = -9999;
    this.lastThermalSingeFloatingTextMs = -9999;
    this.lastNeurotoxinFloatingTextMs = -9999;
    this.lastTemporalDilationFloatingTextMs = -9999;
    this.lastSunstrokeFloatingTextMs = -9999;
    this.lastCosmicDazeFloatingTextMs = -9999;
    this.lastHydrostaticDragFloatingTextMs = -9999;
    this.lastAbyssalRelicAudioMs = -9999;
    this.isUltimateChronoFrozen = false;
    if (this.activeChronoFreezeTimer) {
      this.activeChronoFreezeTimer.remove?.(false);
      this.activeChronoFreezeTimer = null;
    }
    this.cancelModeChainTimers();
    this.clearCrisisBonusBombs();
    this.hasRewardedActiveCrisis = false;
    this.hasFailedActiveCrisis = false;
    this.lastHandledEmpPulseCount = 0;
    this.activeChronoSpeedBoost = 0;
    this.activeAegisSpeedBonus = 0;
    this.matchSecondsRemaining = 60;
    this.chronoBonusSecondsGranted = 0;
    this.crisisGraphicsDirty = false;
    this.hazardGraphicsDirty = false;
    this.clearPoisonMist();
    this.lastFrostAudioState = FrostLifecycleState.DORMANT;
    this.scratchMeteorUsedMask.fill(0);
    this.scratchGildedChestMask.fill(0);
    this.destroyedBlocksThisTick.clear();
    if (this.dashDecoyTimer) {
      this.dashDecoyTimer.remove?.(false);
      this.dashDecoyTimer = null;
    }
    this.dashDecoyTarget.active = false;
    if (this.activeStompSlowTimer) {
      this.activeStompSlowTimer.remove?.(false);
      this.activeStompSlowTimer = null;
    }
    this.activeStompSlowDelta = 0;
    this.activeStompSlowFraction = 0;
    this.bossHitBombIds.clear();
    this.nextBombUid = 0;
    this.secondWindConsumed = false;
    this.shieldsLostThisRun = 0;
    this.clearActiveBuffsInPlace();
    this.dashElapsedMs = 0;
    this.lastFrameTimeMs = -1;
    this.scratchActiveEntities.length = 0;
    this.scratchActiveEnemies.length = 0;
    this.scratchActiveItems.length = 0;
    this.scratchChainStack.length = 0;
    this.scratchChainStackTop = 0;
    this.scratchRelicEnemiesView.length = 0;
  }

  public destroy(): void {
    this.shutdown();
  }

  public shutdown(): void {
    if (this.events) {
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
      this.events.off(Phaser.Scenes.Events.DESTROY, this.shutdown, this);
    }
    if (this.game && this.game.events) {
      this.game.events.off('mode-changed', this.onModeChanged);
      this.game.events.off('perks-updated', this.onPerksUpdated);
      this.game.events.off('relics-updated', this.onRelicsUpdated);
      this.game.events.off('currencies-updated', this.onCurrenciesUpdated);
      this.game.events.off('resume-run-state', this.onResumeRunState);
    }
    if (this.time && typeof this.time.removeAllEvents === 'function') {
      this.time.removeAllEvents();
    }
    if (this.tweens && typeof this.tweens.killAll === 'function') {
      this.tweens.killAll();
    }
    this.isHitStopActive = false;
    this.lastHitStopMs = 0;
    if (this.hitStopTimeout) {
      clearTimeout(this.hitStopTimeout);
      this.hitStopTimeout = null;
    }
    if (this.physics && this.physics.world && this.physics.world.isPaused) {
      this.physics.world.resume();
    }
    if (this.input?.keyboard) {
      if (typeof this.input.keyboard.resetKeys === 'function') {
        this.input.keyboard.resetKeys();
      }
      if (typeof (this.input.keyboard as unknown as { removeAllKeys?: () => void }).removeAllKeys === 'function') {
        (this.input.keyboard as unknown as { removeAllKeys: () => void }).removeAllKeys();
      }
    }
    this.cursors = null as unknown as Phaser.Types.Input.Keyboard.CursorKeys;
    this.spaceKey = null as unknown as Phaser.Input.Keyboard.Key;
    this.shiftKey = null as unknown as Phaser.Input.Keyboard.Key;
    this.eKey = null as unknown as Phaser.Input.Keyboard.Key;
    this.rKey = undefined;
    this.qKey = undefined;
    this.num1Key = undefined;
    this.num2Key = undefined;
    this.num3Key = undefined;
    this.num4Key = undefined;
    this.num5Key = undefined;

    this.cancelModeChainTimers();
    this.dismissBoss();
    if (this.bossAttackManager) {
      this.bossAttackManager.destroy();
      this.bossAttackManager = null;
    }
    if (this.telegraphEngine) {
      if (typeof this.telegraphEngine.destroy === 'function') {
        this.telegraphEngine.destroy();
      } else {
        this.telegraphEngine.reset();
      }
      this.telegraphEngine = null;
    }
    if (this.bossHUD) {
      if (typeof this.bossHUD.destroy === 'function') {
        this.bossHUD.destroy();
      } else {
        this.bossHUD.dismissBoss();
      }
      this.bossHUD = null;
    }
    if (this.telegraphGraphics) {
      this.telegraphGraphics.destroy();
      this.telegraphGraphics = null;
    }
    if (this.bossGraphics) {
      this.bossGraphics.destroy();
      this.bossGraphics = null;
    }
    if (this.bossPhaseBarGraphics) {
      this.bossPhaseBarGraphics.destroy();
      this.bossPhaseBarGraphics = null;
    }

    this.stopCrisisMode();
    if (this.waveDirector) {
      if (typeof this.waveDirector.destroy === 'function') {
        this.waveDirector.destroy();
      } else {
        this.waveDirector.reset();
      }
    }
    if (this.situationLog) {
      if (typeof this.situationLog.destroy === 'function') {
        this.situationLog.destroy();
      } else {
        this.situationLog.reset();
      }
      this.situationLog = null;
    }
    if (this.crisisManager) {
      if (typeof this.crisisManager.destroy === 'function') {
        this.crisisManager.destroy();
      } else {
        this.crisisManager.stopCrisis('reset');
        this.crisisManager.reset();
      }
    }
    if (this.crisisGraphics) {
      this.crisisGraphics.destroy();
      this.crisisGraphics = null;
    }

    // Teardown all 10 hazard instances
    if (this.dynamicHazard) {
      if (typeof this.dynamicHazard.destroy === 'function') this.dynamicHazard.destroy();
      else this.dynamicHazard.stop();
    }
    if (this.gravityHazard) {
      if (typeof this.gravityHazard.reset === 'function') this.gravityHazard.reset();
      else this.gravityHazard.stop();
    }
    if (this.frostHazard) {
      if (typeof this.frostHazard.reset === 'function') this.frostHazard.reset();
      else this.frostHazard.stop();
    }
    if (this.voltHazard) {
      if (typeof (this.voltHazard as unknown as { reset?: () => void }).reset === 'function') {
        (this.voltHazard as unknown as { reset: () => void }).reset();
      } else {
        this.voltHazard.stop();
      }
    }
    if (this.magmaHazard) {
      if (typeof this.magmaHazard.reset === 'function') this.magmaHazard.reset();
      else this.magmaHazard.stop();
    }
    if (this.miasmaHazard) {
      if (typeof this.miasmaHazard.reset === 'function') this.miasmaHazard.reset();
      else this.miasmaHazard.stop();
    }
    if (this.chronoHazard) {
      if (typeof this.chronoHazard.reset === 'function') this.chronoHazard.reset();
      else this.chronoHazard.stop();
    }
    if (this.solarHazard) {
      if (typeof this.solarHazard.reset === 'function') this.solarHazard.reset();
      else this.solarHazard.stop();
    }
    if (this.nebulaHazard) {
      if (typeof this.nebulaHazard.destroy === 'function') this.nebulaHazard.destroy();
      else this.nebulaHazard.stop();
    }
    if (this.abyssalHazard) {
      if (typeof this.abyssalHazard.destroy === 'function') this.abyssalHazard.destroy();
      else this.abyssalHazard.stop();
    }
    if (this.hazardGraphics) {
      this.hazardGraphics.destroy();
      this.hazardGraphics = null;
    }
    if (this.poisonMistGraphics) {
      this.poisonMistGraphics.destroy();
      this.poisonMistGraphics = null;
    }

    // Teardown sound managers and hazard audio instances
    if (this.dynamicHazardAudio) {
      this.dynamicHazardAudio.destroy();
      this.dynamicHazardAudio = null as unknown as DynamicHazardAudio;
    }
    if (this.gravityHazardAudio) {
      this.gravityHazardAudio.destroy();
      this.gravityHazardAudio = null as unknown as GravityHazardAudio;
    }
    if (this.frostHazardAudio) {
      this.frostHazardAudio.destroy();
      this.frostHazardAudio = null as unknown as FrostHazardAudio;
    }
    if (this.voltHazardAudio) {
      this.voltHazardAudio.destroy();
      this.voltHazardAudio = null as unknown as VoltHazardAudio;
    }
    if (this.magmaHazardAudio) {
      this.magmaHazardAudio.destroy();
      this.magmaHazardAudio = null as unknown as MagmaHazardAudio;
    }
    if (this.miasmaHazardAudio) {
      this.miasmaHazardAudio.destroy();
      this.miasmaHazardAudio = null as unknown as MiasmaHazardAudio;
    }
    if (this.chronoHazardAudio) {
      this.chronoHazardAudio.destroy();
      this.chronoHazardAudio = null as unknown as ChronoHazardAudio;
    }
    if (this.solarHazardAudio) {
      this.solarHazardAudio.destroy();
      this.solarHazardAudio = null as unknown as SolarHazardAudio;
    }
    if (this.nebulaHazardAudio) {
      this.nebulaHazardAudio.destroy();
      this.nebulaHazardAudio = null as unknown as NebulaHazardAudio;
    }
    if (this.abyssalHazardAudio) {
      this.abyssalHazardAudio.destroy();
      this.abyssalHazardAudio = null as unknown as AbyssalHazardAudio;
    }
    PsychicCrisisAudio.resetInstance();
    VoidCrisisAudio.resetInstance();
    ClockworkCrisisAudio.resetInstance();
    OrbitalCrisisAudio.resetInstance();
    SolarFlareCrisisAudio.resetInstance();
    LavaCrisisAudio.resetInstance();
    RiftCrisisAudio.resetInstance();
    SteamToyTitanAudio.resetInstance();
    MutantFloraAudio.resetInstance();
    QueenBeeAudio.resetInstance();
    GummyBearAudio.resetInstance();
    HamsterAudio.resetInstance();
    DynamicHazardAudio.resetInstance();
    FrostHazardAudio.resetInstance();
    VoltHazardAudio.resetInstance();
    MagmaHazardAudio.resetInstance();
    MiasmaHazardAudio.resetInstance();
    ChronoHazardAudio.resetInstance();
    SolarHazardAudio.resetInstance();
    NebulaHazardAudio.resetInstance();
    AbyssalHazardAudio.resetInstance();
    GravityHazardAudio.resetInstance();
    webAudioSynth.destroy();
    AudioVoicePool.resetInstance();

    // Reset scratch containers and transient state
    this.teardownActiveUltimateStates();
    this.clearMasteryAndDebuffTimers();
    this.isUltimateChronoFrozen = false;
    this.crisisGraphicsDirty = false;
    this.hazardGraphicsDirty = false;
    this.clearPoisonMist();
    this.lastFrostAudioState = FrostLifecycleState.DORMANT;
    this.scratchMeteorUsedMask.fill(0);
    this.scratchGildedChestMask.fill(0);
    this.lastAbyssalRelicAudioMs = -9999;
    if (this.dashDecoyTimer) {
      this.dashDecoyTimer.remove?.(false);
      this.dashDecoyTimer = null;
    }
    this.dashDecoyTarget.active = false;
    if (this.activeStompSlowTimer) {
      this.activeStompSlowTimer.remove?.(false);
      this.activeStompSlowTimer = null;
    }
    this.activeStompSlowDelta = 0;
    this.activeStompSlowFraction = 0;
    this.bossHitBombIds.clear();
    this.nextBombUid = 0;
    this.secondWindConsumed = false;
    this.appliedStartingShields = 0;
    this.shieldsLostThisRun = 0;
    this.dashElapsedMs = 0;
    this.lastFrameTimeMs = -1;
    this.destroyedBlocksThisTick.clear();
    this.scratchActiveEntities.length = 0;
    this.scratchActiveEnemies.length = 0;
    this.scratchActiveItems.length = 0;
    this.scratchChainStack.length = 0;
    this.scratchChainStackTop = 0;
    this.scratchRelicEnemiesView.length = 0;
    this.clearActiveBuffsInPlace();
    this.persistentHazardMask.clear();
    this.statsTimerAccumulator = 0;
    this.currentWaveMutator = null;
    this.cameraTrauma.trauma = 0;
    if (this.cameras?.main) {
      this.cameras.main.setScroll(this.baseScrollX, this.baseScrollY);
      this.cameras.main.setRotation(0);
    }

    if (this.floatingTextManager) {
      if (typeof this.floatingTextManager.destroy === 'function') {
        this.floatingTextManager.destroy();
      } else {
        this.floatingTextManager.reset();
      }
      this.floatingTextManager = null as unknown as FloatingTextManager;
    }
    if (this.overheadUIManager) {
      if (typeof this.overheadUIManager.destroy === 'function') {
        this.overheadUIManager.destroy();
      } else {
        this.overheadUIManager.reset();
      }
      this.overheadUIManager = null as unknown as OverheadUIManager;
    }

    // Clear entity physics groups BEFORE destroying object pools so drop shadows & AO shadows release cleanly
    this.releaseAllItemShadows();
    this.releaseAllActiveBombResources();
    this.releaseAllActiveExplosions();
    this.releaseGroupAoShadows(this.blocks);
    this.releaseGroupAoShadows(this.walls);
    this.enemies?.clear(true, true);
    this.neutrals?.clear(true, true);
    this.allies?.clear(true, true);
    this.bombs?.clear(true, true);
    this.items?.clear(true, true);
    this.explosions?.clear(true, true);
    this.blocks?.clear(true, true);
    this.walls?.clear(true, true);

    if (typeof this.enemies?.destroy === 'function') this.enemies.destroy(true);
    if (typeof this.neutrals?.destroy === 'function') this.neutrals.destroy(true);
    if (typeof this.allies?.destroy === 'function') this.allies.destroy(true);
    if (typeof this.bombs?.destroy === 'function') this.bombs.destroy(true);
    if (typeof this.items?.destroy === 'function') this.items.destroy(true);
    if (typeof this.explosions?.destroy === 'function') this.explosions.destroy(true);
    if (typeof this.blocks?.destroy === 'function') this.blocks.destroy(true);
    if (typeof this.walls?.destroy === 'function') this.walls.destroy(true);

    this.enemies = null as unknown as Phaser.Physics.Arcade.Group;
    this.neutrals = null as unknown as Phaser.Physics.Arcade.Group;
    this.allies = null as unknown as Phaser.Physics.Arcade.Group;
    this.bombs = null as unknown as Phaser.Physics.Arcade.Group;
    this.items = null as unknown as Phaser.Physics.Arcade.Group;
    this.explosions = null as unknown as Phaser.Physics.Arcade.Group;
    this.blocks = null as unknown as Phaser.Physics.Arcade.StaticGroup;
    this.walls = null as unknown as Phaser.Physics.Arcade.StaticGroup;

    if (this.player) {
      this.player.destroy();
      this.player = null as unknown as Phaser.Physics.Arcade.Sprite;
    }

    if (this.aegisDomeVisual) {
      this.aegisDomeVisual.destroy();
      this.aegisDomeVisual = null;
    }
    if (this.chronoStasisVisual) {
      this.chronoStasisVisual.destroy();
      this.chronoStasisVisual = null;
    }
    this.releaseShieldVisual();
    if (this.playerDropShadow) {
      if (this.shadowPool) {
        this.shadowPool.release(this.playerDropShadow);
      } else {
        this.playerDropShadow.destroy();
      }
      this.playerDropShadow = undefined;
    }
    this.resetPlayerDropShadowCache();

    // Clear standalone map decorations (conveyor markers, portal visual runes, background)
    if (this.bgImage) {
      this.bgImage.destroy();
      this.bgImage = null;
    }
    for (let i = 0; i < this.mapDecorations.length; i++) {
      try {
        this.mapDecorations[i]?.destroy();
      } catch {}
    }
    this.mapDecorations.length = 0;

    if (this.dustEmitter) {
      this.dustEmitter.destroy();
      this.dustEmitter = undefined;
    }
    if (this.bombSparkEmitter) {
      this.bombSparkEmitter.destroy();
      this.bombSparkEmitter = undefined;
    }
    if (this.blockDebrisEmitter) {
      this.blockDebrisEmitter.destroy();
      this.blockDebrisEmitter = undefined;
    }

    this.relicManager = null as unknown as RelicManager;
    this.perkManager = undefined;

    this.circlePool?.destroy();
    this.rectPool?.destroy();
    this.graphicsPool?.destroy();
    this.spritePool?.destroy();
    this.shadowPool?.destroy();
    this.floatingTextPool?.destroy();
    this.nameTagTextPool?.destroy();
    this.intentBadgeTextPool?.destroy();

    this.circlePool = null as unknown as Pooling.ObjectPool<Phaser.GameObjects.Arc>;
    this.rectPool = null as unknown as Pooling.ObjectPool<Phaser.GameObjects.Rectangle>;
    this.graphicsPool = null as unknown as Pooling.ObjectPool<Phaser.GameObjects.Graphics>;
    this.spritePool = null as unknown as Pooling.ObjectPool<Phaser.GameObjects.Sprite>;
    this.shadowPool = null as unknown as Pooling.ObjectPool<Phaser.GameObjects.Sprite>;
    this.floatingTextPool = null as unknown as Pooling.ObjectPool<Phaser.GameObjects.Text>;
    this.nameTagTextPool = null as unknown as Pooling.ObjectPool<Phaser.GameObjects.Text>;
    this.intentBadgeTextPool = null as unknown as Pooling.ObjectPool<Phaser.GameObjects.Text>;

    destroyProceduralTextures(this);
    if (this.events) {
      this.events.removeAllListeners();
    }
  }

  constructor() {
    super({ key: 'GameScene' });
  }

  preload() {
    this.load.spritesheet('player', '/assets/player.png', {
      frameWidth: 40,
      frameHeight: 40,
    });
    this.load.image('enemy', '/assets/enemy.png');
    this.load.image('enemy_tracker', '/assets/enemy_tracker.png');
    this.load.image('bomb', '/assets/bomb.png');
    this.load.image('explosion', '/assets/explosion.png');
    this.load.image('wall', '/assets/wall.png');
    this.load.image('block', '/assets/block.png');
    this.load.image('floor', '/assets/floor.png');
    this.load.image('background', '/assets/background.png');
  }

  private checkBodiesOverlap(
    b1?: Phaser.Physics.Arcade.Body | null,
    b2?: Phaser.Physics.Arcade.Body | null
  ): boolean {
    if (!b1 || !b2) return false;
    return !(b2.x >= b1.right || b2.right <= b1.x || b2.y >= b1.bottom || b2.bottom <= b1.y);
  }

  create() {
    // If re-created without prior shutdown, ensure previous timers, tweens, active encounters, groups, visuals, and pools are cleaned up
    if (this.player || this.circlePool || this.bombs || this.activeBoss) {
      this.time?.removeAllEvents?.();
      this.tweens?.killAll?.();
      if (this.activeBoss) {
        this.dismissBoss();
      }
      if (this.crisisManager?.isCrisisActive()) {
        this.stopCrisisMode();
      }
    }
    if (this.aegisDomeVisual) {
      this.aegisDomeVisual.destroy();
      this.aegisDomeVisual = null;
    }
    if (this.chronoStasisVisual) {
      this.chronoStasisVisual.destroy();
      this.chronoStasisVisual = null;
    }
    this.shieldVisual = null;
    this.resetShieldVisualCache();
    this.pendingBossTrapBomb = null;
    this.playerDropShadow = undefined;
    this.resetPlayerDropShadowCache();

    this.releaseGroupAoShadows(this.blocks);
    this.releaseGroupAoShadows(this.walls);
    this.releaseAllItemShadows();
    this.releaseAllActiveBombResources();
    this.releaseAllActiveExplosions();
    this.abortPendingTransientEffects();
    this.enemies?.clear(true, true);
    this.neutrals?.clear(true, true);
    this.allies?.clear(true, true);
    this.bombs?.clear(true, true);
    this.items?.clear(true, true);
    this.explosions?.clear(true, true);
    this.blocks?.clear(true, true);
    this.walls?.clear(true, true);
    if (typeof this.enemies?.destroy === 'function') this.enemies.destroy(true);
    if (typeof this.neutrals?.destroy === 'function') this.neutrals.destroy(true);
    if (typeof this.allies?.destroy === 'function') this.allies.destroy(true);
    if (typeof this.bombs?.destroy === 'function') this.bombs.destroy(true);
    if (typeof this.items?.destroy === 'function') this.items.destroy(true);
    if (typeof this.explosions?.destroy === 'function') this.explosions.destroy(true);
    if (typeof this.blocks?.destroy === 'function') this.blocks.destroy(true);
    if (typeof this.walls?.destroy === 'function') this.walls.destroy(true);

    this.circlePool?.destroy();
    this.rectPool?.destroy();
    this.graphicsPool?.destroy();
    this.spritePool?.destroy();
    this.shadowPool?.destroy();
    this.floatingTextPool?.destroy();
    this.nameTagTextPool?.destroy();
    this.intentBadgeTextPool?.destroy();

    if (this.dustEmitter) {
      this.dustEmitter.destroy();
      this.dustEmitter = undefined;
    }
    if (this.bombSparkEmitter) {
      this.bombSparkEmitter.destroy();
      this.bombSparkEmitter = undefined;
    }
    if (this.blockDebrisEmitter) {
      this.blockDebrisEmitter.destroy();
      this.blockDebrisEmitter = undefined;
    }

    if (this.telegraphGraphics) {
      this.telegraphGraphics.destroy();
      this.telegraphGraphics = null;
    }
    if (this.bossGraphics) {
      this.bossGraphics.destroy();
      this.bossGraphics = null;
    }
    if (this.bossPhaseBarGraphics) {
      this.bossPhaseBarGraphics.destroy();
      this.bossPhaseBarGraphics = null;
    }
    if (this.crisisGraphics) {
      this.crisisGraphics.destroy();
      this.crisisGraphics = null;
    }
    if (this.hazardGraphics) {
      this.hazardGraphics.destroy();
      this.hazardGraphics = null;
    }
    if (this.poisonMistGraphics) {
      this.poisonMistGraphics.destroy();
      this.poisonMistGraphics = null;
    }

    if (this.player) {
      this.player.destroy();
      this.player = null as unknown as Phaser.Physics.Arcade.Sprite;
    }

    if (this.bgImage) {
      this.bgImage.destroy();
      this.bgImage = null;
    }
    for (let i = 0; i < this.mapDecorations.length; i++) {
      try {
        this.mapDecorations[i]?.destroy();
      } catch {}
    }
    this.mapDecorations.length = 0;

    // Generate procedural textures for items, drop shadows, and VFX particles first
    this.generateItemTextures();
    this.ensureJuiceTextures();

    this.circlePool = new Pooling.ObjectPool({
      capacity: 512,
      factory: () => this.add.circle(-1000, -1000, 4, 0xffffff, 1).setVisible(false).setActive(false),
      reset: (arc) => {
        arc.setStrokeStyle?.(0, 0, 0);
        arc.setScale?.(1, 1);
        arc.setAngle?.(0);
        arc.setAlpha?.(1);
        arc.setScrollFactor?.(1);
        arc.setVisible(false).setActive(false);
        this.tweens?.killTweensOf?.(arc);
      },
    });
    this.rectPool = new Pooling.ObjectPool({
      capacity: 512,
      factory: () => this.add.rectangle(-1000, -1000, 4, 4, 0xffffff).setVisible(false).setActive(false),
      reset: (rect) => {
        rect.setStrokeStyle?.(0, 0, 0);
        rect.setScale?.(1, 1);
        rect.setAngle?.(0);
        rect.setAlpha?.(1);
        rect.setScrollFactor?.(1);
        rect.setVisible(false).setActive(false);
        this.tweens?.killTweensOf?.(rect);
      },
    });
    this.graphicsPool = new Pooling.ObjectPool({
      capacity: 256,
      factory: () => this.add.graphics().setVisible(false).setActive(false),
      reset: (g) => {
        g.clear();
        g.setPosition?.(0, 0);
        g.setScale?.(1, 1);
        g.setAngle?.(0);
        g.setAlpha?.(1);
        g.setScrollFactor?.(1);
        g.setVisible(false).setActive(false);
        this.tweens?.killTweensOf?.(g);
      },
    });
    this.spritePool = new Pooling.ObjectPool({
      capacity: 128,
      factory: () => this.add.sprite(-1000, -1000, 'player').setVisible(false).setActive(false),
      reset: (s) => {
        s.clearTint?.();
        s.setFlipX?.(false);
        s.setFlipY?.(false);
        s.setScale?.(1, 1);
        s.setAngle?.(0);
        s.setAlpha?.(1);
        s.setScrollFactor?.(1);
        s.setVisible(false).setActive(false);
        this.tweens?.killTweensOf?.(s);
      },
    });
    this.shadowPool = new Pooling.ObjectPool({
      capacity: 256,
      factory: () => {
        const key = this.textures && this.textures.exists('shadow_ellipse') ? 'shadow_ellipse' : '';
        return this.add.sprite(-1000, -1000, key).setVisible(false).setActive(false);
      },
      reset: (s) => {
        s.clearTint?.();
        s.setScale?.(1, 1);
        s.setAngle?.(0);
        s.setAlpha?.(1);
        s.setScrollFactor?.(1);
        s.setVisible(false).setActive(false);
        this.tweens?.killTweensOf?.(s);
      },
    });
    this.floatingTextPool = new Pooling.ObjectPool({
      capacity: Pooling.POOL_PRESETS.FLOATING_TEXT,
      factory: () =>
        this.add
          .text(-1000, -1000, '', {
            fontSize: '12px',
            fontStyle: 'bold',
            fontFamily: 'monospace, "Press Start 2P", Arial, sans-serif',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 3,
          })
          .setOrigin(0.5, 0.5)
          .setVisible(false)
          .setActive(false),
      reset: (t) => {
        t.setScale?.(1, 1);
        t.setAngle?.(0);
        t.setAlpha?.(1);
        t.setScrollFactor?.(1);
        t.setVisible(false).setActive(false);
        this.tweens?.killTweensOf?.(t);
      },
    });
    this.nameTagTextPool = new Pooling.ObjectPool({
      capacity: Pooling.POOL_PRESETS.OVERHEAD_TEXT,
      factory: () =>
        this.add
          .text(-1000, -1000, '', {
            fontSize: '9px',
            fontStyle: 'bold',
            fontFamily: 'monospace, "Press Start 2P", Arial, sans-serif',
            color: '#fb923c',
            backgroundColor: 'rgba(15, 23, 42, 0.85)',
            padding: { x: 3, y: 1 },
            stroke: '#000000',
            strokeThickness: 2,
          })
          .setOrigin(0.5, 0.5)
          .setVisible(false)
          .setActive(false),
      reset: (t) => {
        t.setScale?.(1, 1);
        t.setAngle?.(0);
        t.setAlpha?.(1);
        t.setScrollFactor?.(1);
        t.setVisible(false).setActive(false);
        this.tweens?.killTweensOf?.(t);
      },
    });
    this.intentBadgeTextPool = new Pooling.ObjectPool({
      capacity: Pooling.POOL_PRESETS.OVERHEAD_TEXT,
      factory: () =>
        this.add
          .text(-1000, -1000, '', {
            fontSize: '13px',
            fontStyle: 'bold',
            fontFamily: 'monospace, Arial, sans-serif',
            color: '#FFD700',
            stroke: '#000000',
            strokeThickness: 2,
          })
          .setOrigin(0.5, 0.5)
          .setVisible(false)
          .setActive(false),
      reset: (t) => {
        t.setText?.('');
        t.setScale?.(1, 1);
        t.setAngle?.(0);
        t.setAlpha?.(1);
        t.setScrollFactor?.(1);
        t.setVisible(false).setActive(false);
        this.tweens?.killTweensOf?.(t);
      },
    });
    this.isGameOver = false;
    this.isHitStopActive = false;
    if (this.physics && this.physics.world && this.physics.world.isPaused) {
      this.physics.world.resume();
    }
    if (this.physics && this.physics.world) {
      this.physics.world.setBounds(0, 0, 600, 520);
    }
    this.relicManager = new RelicManager(this.appliedPerkBonuses?.maxRelicSlots ?? 1);
    this.secondWindConsumed = false;
    if (this.appliedPerkBonuses && !this.perkManager) {
      this.bindDefaultPerkManager();
    }
    if (this.lastEquippedRelicsPayload.length > 0) {
      for (let ri = 0; ri < this.lastEquippedRelicsPayload.length; ri++) {
        this.relicManager.equipRelic(this.lastEquippedRelicsPayload[ri]);
      }
    }
    this.playerFacing = 'down';
    this.playerSpeed = BASE_PLAYER_SPEED;
    this.speedLevel = 1;
    this.activeBombs = 0;
    this.maxBombs =
      this.appliedPerkBonuses && this.appliedPerkBonuses.maxBombCapacity > 6
        ? Math.min(9, Math.max(MAX_BOMBS_CAP, Math.floor(this.appliedPerkBonuses.maxBombCapacity)))
        : BASE_MAX_BOMBS;
    this.bombPower =
      this.appliedPerkBonuses && this.appliedPerkBonuses.startingBlastRadiusBonus > 0
        ? Math.min(MAX_BOMB_POWER_CAP, BASE_BOMB_POWER + this.appliedPerkBonuses.startingBlastRadiusBonus)
        : BASE_BOMB_POWER;
    this.hasKick = false;
    this.shieldCharges = this.appliedPerkBonuses?.startingShields ?? 0;
    this.appliedStartingShields = this.shieldCharges;
    this.shieldsLostThisRun = 0;
    this.hasShield = this.shieldCharges > 0;
    this.maxShields = Math.max(1, this.shieldCharges);
    this.matchSecondsRemaining = 60;
    this.chronoBonusSecondsGranted = 0;
    this.extraLives = this.appliedPerkBonuses?.extraHeartContainer ?? 0;
    this.clearPoisonMist();
    this.hasWallPass = false;
    this.hasBombPass = false;
    this.hasMagnet = false;
    this.hasBlastDeflector = false;
    this.hasBlastResist = false;
    this.hasVampiric = false;
    this.activeBombType = 'REGULAR';
    this.isDashing = false;
    this.dashCooldownRemaining = 0;
    this.dashBufferRemaining = 0;
    this.bombBufferRemaining = 0;
    this.ultBufferRemaining = 0;
    this.dashSpeedBurstRemaining = 0;
    this.dashSpeedBurstMultiplier = 1.0;
    this.dashStartTime = 0;
    this.dashElapsedMs = 0;
    this.lastFrameTimeMs = -1;
    this.phaseJitterRemaining = 0;
    this.lastQuantumTunnelTimestampMs = -9999;
    this.isInvulnerable = false;
    this.shieldInvulnerableUntil = 0;
    this.portalCooldown = 0;
    this.score = 0;
    this.isTimeFrozen = false;
    this.isUltimateChronoFrozen = false;
    this.isCloaked = false;
    this.clearMasteryAndDebuffTimers();
    this.clearActiveBuffsInPlace();
    this.resetInventoryInPlace();
    this.itemsCollectedTotal = 0;
    this.ultimateGauge = 0;
    this.ultimateMax = 100;
    this.isUltimateReady = false;
    this.ultimateLockoutRemaining = 0;
    this.activeUltimate = 'METEOR_STRIKE';
    if (this.cameraTrauma) {
      this.cameraTrauma.reset();
    } else {
      this.cameraTrauma = new CameraTraumaSimulator();
    }
    if (this.overheadUIManager) {
      this.overheadUIManager.reset();
    } else {
      this.overheadUIManager = new OverheadUIManager(true);
    }
    if (this.floatingTextManager) {
      this.floatingTextManager.reset();
    } else {
      this.floatingTextManager = new FloatingTextManager();
    }
    this.lastSurvivalTickMs = 0;
    this.isAegisOverdriveActive = false;
    this.aegisDurationMs = 0;
    this.activeAegisSpeedBonus = 0;
    this.cornerSlideTolerance = this.appliedPerkBonuses?.cornerSlideTolerance || 8;
    this.baseSpeedBonus = this.appliedPerkBonuses?.baseSpeedBonus || 0;
    this.destroyedBlocksThisTick.clear();
    if (this.dashDecoyTimer) {
      this.dashDecoyTimer.remove?.(false);
      this.dashDecoyTimer = null;
    }
    this.dashDecoyTarget.active = false;
    if (this.activeStompSlowTimer) {
      this.activeStompSlowTimer.remove?.(false);
      this.activeStompSlowTimer = null;
    }
    this.activeStompSlowDelta = 0;
    this.activeStompSlowFraction = 0;
    this.bossHitBombIds.clear();
    this.nextBombUid = 0;
    this.statsTimerAccumulator = 0;
    this.itemsCollected = {
      speedUp: 0,
      bombUp: 0,
      fireUp: 0,
      kick: 0,
      shield: 0,
    };
    this.cameras.main.setBackgroundColor('#87CEEB');

    // Pre-allocate Zero-GC particle emitters with bounded pools
    if (this.add && this.add.particles && this.textures.exists('particle_dust')) {
      try {
        this.dustEmitter = this.add.particles(0, 0, 'particle_dust', {
          lifespan: 220,
          speed: { min: 15, max: 35 },
          scale: { start: 0.7, end: 0.1 },
          alpha: { start: 0.45, end: 0 },
          maxAliveParticles: Pooling.POOL_PRESETS.PARTICLES,
          reserve: Pooling.POOL_PRESETS.PARTICLES,
          emitting: false,
        });
        this.dustEmitter.setDepth(RENDER_DEPTH.DEBRIS_PARTICLES);
      } catch {
        // Safe headless fallback
      }
    }

    if (this.add && this.add.particles && this.textures.exists('particle_spark')) {
      try {
        this.bombSparkEmitter = this.add.particles(0, 0, 'particle_spark', {
          lifespan: { min: 100, max: 200 },
          speed: { min: 40, max: 90 },
          scale: { start: 0.9, end: 0.2 },
          alpha: { start: 1, end: 0 },
          tint: [0xffffff, 0xfde047, 0xf97316],
          blendMode: 'ADD',
          maxAliveParticles: Pooling.POOL_PRESETS.PARTICLES,
          reserve: Pooling.POOL_PRESETS.PARTICLES,
          emitting: false,
        });
        this.bombSparkEmitter.setDepth(RENDER_DEPTH.DEBRIS_PARTICLES);
      } catch {
        // Safe headless fallback
      }
    }

    if (this.add && this.add.particles && this.textures.exists('particle_debris')) {
      try {
        this.blockDebrisEmitter = this.add.particles(0, 0, 'particle_debris', {
          lifespan: { min: 320, max: 480 },
          speed: { min: 90, max: 180 },
          angle: { min: 0, max: 360 },
          rotate: { start: 0, end: 360 },
          scale: { start: 1.0, end: 0.2 },
          gravityY: 350,
          tint: [0xf97316, 0xc2410c, 0xb45309, 0x78350f],
          maxAliveParticles: Pooling.POOL_PRESETS.DEBRIS,
          reserve: Pooling.POOL_PRESETS.DEBRIS,
          emitting: false,
        });
        this.blockDebrisEmitter.setDepth(RENDER_DEPTH.DEBRIS_PARTICLES);
      } catch {
        // Safe headless fallback
      }
    }

    // Register Player Animations
    if (this.anims) {
      if (!this.anims.exists('player_down')) {
        this.anims.create({
          key: 'player_down',
          frames: this.anims.generateFrameNumbers('player', { frames: [0, 1, 0, 2] }),
          frameRate: 8,
          repeat: -1,
        });
      }

      if (!this.anims.exists('player_up')) {
        this.anims.create({
          key: 'player_up',
          frames: this.anims.generateFrameNumbers('player', { frames: [3, 4, 3, 5] }),
          frameRate: 8,
          repeat: -1,
        });
      }

      if (!this.anims.exists('player_side')) {
        this.anims.create({
          key: 'player_side',
          frames: this.anims.generateFrameNumbers('player', { frames: [6, 7, 6, 8] }),
          frameRate: 8,
          repeat: -1,
        });
      }

      if (!this.anims.exists('player_defeat')) {
        this.anims.create({
          key: 'player_defeat',
          frames: this.anims.generateFrameNumbers('player', { frames: [9, 10, 11] }),
          frameRate: 6,
          repeat: 0,
        });
      }
    }


    // Background image at (400, 300) with setScrollFactor(0) and setDepth(RENDER_DEPTH.BACKGROUND)
    if (typeof this.add?.image === 'function') {
      const existingBg = this.bgImage as Phaser.GameObjects.Image | null | undefined;
      if (existingBg) {
        existingBg.destroy();
        this.bgImage = null;
      }
      this.bgImage = this.add.image(400, 300, 'background');
      this.bgImage?.setScrollFactor?.(0);
      this.bgImage?.setDepth?.(RENDER_DEPTH.BACKGROUND);
    }

    // Physics Groups
    this.walls = this.physics.add.staticGroup();
    this.blocks = this.physics.add.staticGroup();
    this.bombs = this.physics.add.group({ maxSize: Pooling.POOL_PRESETS.BOMBS, classType: Phaser.Physics.Arcade.Sprite, defaultKey: 'bomb' });
    this.explosions = this.physics.add.group({ maxSize: Pooling.POOL_PRESETS.EXPLOSIONS, classType: Phaser.Physics.Arcade.Sprite, defaultKey: 'explosion' });
    this.enemies = this.physics.add.group({ maxSize: 128 });
    this.neutrals = this.physics.add.group({ maxSize: 32 });
    this.allies = this.physics.add.group({ maxSize: 32 });
    this.items = this.physics.add.group({
      maxSize: Pooling.POOL_PRESETS.ITEM_DROPS,
      classType: Phaser.Physics.Arcade.Sprite,
      defaultKey: 'item_bomb',
    });

    this.generateMap();

    // Spawn player with 2.5D depth and physics size 24x24 (offset 8, 8)
    this.player = this.physics.add.sprite(
      1 * TILE_SIZE + TILE_SIZE / 2,
      1 * TILE_SIZE + TILE_SIZE / 2,
      'player'
    );
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(
      RENDER_DEPTH.ENTITY_Y_BASE + this.player.y * RENDER_DEPTH.ENTITY_Y_SCALE + RENDER_DEPTH.OFFSET_SPRITE
    );
    applyPhysicsBodyInvariantGuard(this.player, 24, 24, 8, 8);
    this.player.setFrame(0);

    // Dynamic drop shadow under player (depth 6)
    if (this.textures && this.textures.exists('shadow_ellipse')) {
      this.playerDropShadow = (this.shadowPool ? this.shadowPool.acquire() : null) ?? undefined;
      if (this.playerDropShadow) {
        this.playerDropShadow.setActive(true).setVisible(true).setPosition(this.player.x, this.player.y + 14);
        if (this.playerDropShadow.depth !== 6) {
          this.playerDropShadow.setDepth(6);
        }
        this.playerDropShadow.setAlpha(0.45);
        this.playerDropShadow.setScale(1.0, 0.7);
        this.lastPlayerShadowX = this.player.x;
        this.lastPlayerShadowY = this.player.y + 14;
        this.lastPlayerShadowScaleX = 1.0;
        this.lastPlayerShadowScaleY = 0.7;
        this.lastPlayerShadowAlpha = 0.45;
      }
    }

    // Spawn diverse entities: 5 enemy archetypes, neutral NPCs, and AI allies
    this.spawnEnemies(5);
    this.spawnNeutrals(2);
    this.spawnAllies(1);

    // Collisions
    this.physics.add.collider(this.player, this.walls, () => {
      if (this.relicManager && this.relicManager.isEquipped(RelicId.GELATINOUS_CORE)) {
        this.scratchTileCoord.r = Math.floor(this.player.y / TILE_SIZE);
        this.scratchTileCoord.c = Math.floor(this.player.x / TILE_SIZE);
        const activeEnemies = this.gatherRelicEnemyCandidates();
        const nowMs =
          typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
            ? this.time.now
            : Date.now();
        const bounceRes = this.relicManager.onWallBounce(this.scratchTileCoord, activeEnemies, nowMs);
        if (bounceRes.stunnedEnemyIds.length > 0) {
          this.spawnFloatingText(this.player.x, this.player.y - 20, '🍮 GELATINOUS STUN!', '#10b981');
          const hasKineticPinball = this.relicManager.hasSynergy(
            RelicId.GELATINOUS_CORE,
            RelicId.CLOCKWORK_SPRING
          );
          const knockbackDistPx = hasKineticPinball ? 28 : 18;
          const children = this.enemies.getChildren();
          for (let ei = 0; ei < children.length; ei++) {
            const e = children[ei] as BaseEntity;
            if (!e || !e.active || e.isDead) continue;
            const eId = this.getStableEntityId(e);
            if (bounceRes.stunnedEnemyIds.includes(eId)) {
              const dx = e.x - this.player.x;
              const dy = e.y - this.player.y;
              const dist = Math.hypot(dx, dy);
              if (dist > 1e-4) {
                const nx = Math.max(60, Math.min((COLS - 1) * TILE_SIZE - 20, e.x + (dx / dist) * knockbackDistPx));
                const ny = Math.max(60, Math.min((ROWS - 1) * TILE_SIZE - 20, e.y + (dy / dist) * knockbackDistPx));
                const nr = Math.floor(ny / TILE_SIZE);
                const nc = Math.floor(nx / TILE_SIZE);
                if (this.map?.[nr]?.[nc] === TILE_EMPTY) {
                  if (typeof e.setPosition === 'function') {
                    e.setPosition(nx, ny);
                  } else {
                    e.x = nx;
                    e.y = ny;
                  }
                  const eb = e.body as Phaser.Physics.Arcade.Body | undefined;
                  eb?.reset?.(nx, ny);
                }
              }
              const stunTarget = e as unknown as { applyStun?: (ms: number, now?: number) => void };
              if (typeof stunTarget.applyStun === 'function') {
                stunTarget.applyStun(bounceRes.stunDurationMs, nowMs);
              }
            }
          }
        }
      }
    });
    this.physics.add.collider(this.player, this.blocks, undefined, () => !this.hasWallPass);
    this.physics.add.collider(this.player, this.bombs, (playerObj, bombObj) => {
      if (this.hasKick) {
        this.tryKickBomb(playerObj as Phaser.Physics.Arcade.Sprite, bombObj as Phaser.Physics.Arcade.Sprite);
      }
    }, (playerObj, bombObj) => {
      const p = playerObj as Phaser.Physics.Arcade.Sprite;
      const b = bombObj as Phaser.Physics.Arcade.Sprite;
      const ignoring = b.getData('ignoringColliders') as Set<Phaser.GameObjects.GameObject> | undefined;
      if (ignoring && ignoring.has(p)) {
        const entityBody = p.body as Phaser.Physics.Arcade.Body;
        const bombBody = b.body as Phaser.Physics.Arcade.Body;
        if (entityBody && bombBody && !this.checkBodiesOverlap(entityBody, bombBody)) {
          ignoring.delete(p);
        } else {
          return false;
        }
      }
      if (this.hasBombPass) {
        if (this.hasKick) {
          this.tryKickBomb(p, b);
        }
        return false;
      }
      return true;
    });

    this.physics.add.collider(this.enemies, this.walls);
    this.physics.add.collider(this.enemies, this.blocks, undefined, (enemyObj) => {
      // Ghost phases through soft blocks!
      if (enemyObj instanceof GhostEnemy) return false;
      // Tank bulldozes soft blocks!
      if (enemyObj instanceof TankEnemy) return false;
      return true;
    });
    this.physics.add.collider(this.enemies, this.bombs, undefined, (enemyObj, bombObj) => {
      const e = enemyObj as Phaser.Physics.Arcade.Sprite;
      const b = bombObj as Phaser.Physics.Arcade.Sprite;
      const ignoring = b.getData('ignoringColliders') as Set<Phaser.GameObjects.GameObject> | undefined;
      if (ignoring && ignoring.has(e)) {
        const entityBody = e.body as Phaser.Physics.Arcade.Body;
        const bombBody = b.body as Phaser.Physics.Arcade.Body;
        if (entityBody && bombBody && !this.checkBodiesOverlap(entityBody, bombBody)) {
          ignoring.delete(e);
          return true;
        }
        return false;
      }
      return true;
    });

    // Neutral NPC collisions
    this.physics.add.collider(this.neutrals, this.walls);
    this.physics.add.collider(this.neutrals, this.blocks);
    this.physics.add.collider(this.neutrals, this.bombs, undefined, (neutralObj, bombObj) => {
      const b = bombObj as Phaser.Physics.Arcade.Sprite;
      if (b && b.getData('isSliding')) return false;
      const n = neutralObj as Phaser.Physics.Arcade.Sprite;
      const ignoring = b.getData('ignoringColliders') as Set<Phaser.GameObjects.GameObject> | undefined;
      if (ignoring && ignoring.has(n)) {
        const entityBody = n.body as Phaser.Physics.Arcade.Body;
        const bombBody = b.body as Phaser.Physics.Arcade.Body;
        if (entityBody && bombBody && !this.checkBodiesOverlap(entityBody, bombBody)) {
          ignoring.delete(n);
          return true;
        }
        return false;
      }
      return true;
    });

    // Ally collisions
    this.physics.add.collider(this.allies, this.walls, undefined, (allyObj) => {
      // Pet Drone flies over walls
      if (allyObj instanceof PetDroneAlly) return false;
      return true;
    });
    this.physics.add.collider(this.allies, this.blocks, undefined, (allyObj) => {
      // Pet Drone flies over blocks
      if (allyObj instanceof PetDroneAlly) return false;
      return true;
    });
    this.physics.add.collider(this.allies, this.bombs, undefined, (allyObj, bombObj) => {
      if (allyObj instanceof PetDroneAlly) return false;
      const b = bombObj as Phaser.Physics.Arcade.Sprite;
      if (b && b.getData('isSliding')) return false;
      const a = allyObj as Phaser.Physics.Arcade.Sprite;
      const ignoring = b.getData('ignoringColliders') as Set<Phaser.GameObjects.GameObject> | undefined;
      if (ignoring && ignoring.has(a)) {
        const entityBody = a.body as Phaser.Physics.Arcade.Body;
        const bombBody = b.body as Phaser.Physics.Arcade.Body;
        if (entityBody && bombBody && !this.checkBodiesOverlap(entityBody, bombBody)) {
          ignoring.delete(a);
          return true;
        }
        return false;
      }
      return true;
    });

    // Player picks up item
    this.physics.add.overlap(this.player, this.items, (_playerObj, itemObj) => {
      const item = itemObj as Phaser.Physics.Arcade.Sprite;
      if (!item || !item.active) return;
      const type = item.getData('itemType') as ItemType;
      this.collectItem(type, item.x, item.y);
      this.releaseItemAuxVisuals(item);
      if (item.active) {
        this.safeDisableSpriteBody(item);
      }
    });

    // Explosions destroy items ONLY after 600ms grace period
    this.physics.add.overlap(this.items, this.explosions, (itemObj) => {
      const item = itemObj as Phaser.Physics.Arcade.Sprite;
      if (!item || !item.active) return;
      const spawnTime = (item.getData('spawnTime') as number) || 0;
      if (!isItemProtectedFromExplosion(spawnTime, this.time.now)) {
        this.releaseItemAuxVisuals(item);
        if (item.active) {
          this.safeDisableSpriteBody(item);
        }
      }
    });

    // Sliding bomb hits enemy
    this.physics.add.overlap(this.bombs, this.enemies, (bombObj, enemyObj) => {
      const bomb = bombObj as Phaser.Physics.Arcade.Sprite;
      const enemy = enemyObj as BaseEntity;
      if (bomb.active && bomb.getData('isSliding') && enemy.active) {
        if (bomb.getData('kineticPinballEnemyBonus')) {
          const curPower = (bomb.getData('power') as number) || this.bombPower;
          bomb.setData('power', curPower + 1);
          this.spawnFloatingText(bomb.x, bomb.y - 20, '🎯 KINETIC PINBALL (+1 RANGE)!', '#fbbf24');
        }
        const bCol = Math.floor(bomb.x / TILE_SIZE);
        const bRow = Math.floor(bomb.y / TILE_SIZE);
        this.explodeBomb(bomb, bRow, bCol);
      }
    });

    // Sliding bomb hits allies or neutrals gracefully without jittering (PHYS-REV-05)
    this.physics.add.overlap(this.bombs, this.allies, (bombObj, allyObj) => {
      const bomb = bombObj as Phaser.Physics.Arcade.Sprite;
      const ally = allyObj as BaseEntity;
      if (bomb.active && bomb.getData('isSliding') && ally && ally.active) {
        const bCol = Math.floor(bomb.x / TILE_SIZE);
        const bRow = Math.floor(bomb.y / TILE_SIZE);
        bomb.setVelocity(0, 0);
        bomb.setData('isSliding', false);
        (bomb.body as Phaser.Physics.Arcade.Body)?.setImmovable(true);
        this.snapBombToTileCenter(bomb, bCol, bRow);
      }
    });

    this.physics.add.overlap(this.bombs, this.neutrals, (bombObj, neutralObj) => {
      const bomb = bombObj as Phaser.Physics.Arcade.Sprite;
      const neutral = neutralObj as BaseEntity;
      if (bomb.active && bomb.getData('isSliding') && neutral && neutral.active) {
        const bCol = Math.floor(bomb.x / TILE_SIZE);
        const bRow = Math.floor(bomb.y / TILE_SIZE);
        bomb.setVelocity(0, 0);
        bomb.setData('isSliding', false);
        (bomb.body as Phaser.Physics.Arcade.Body)?.setImmovable(true);
        this.snapBombToTileCenter(bomb, bCol, bRow);
      }
    });

    // Player hits enemy -> damage or Aegis Overdrive reflection
    this.physics.add.overlap(this.player, this.enemies, (_playerObj, enemyObj) => {
      if (this.isAegisOverdriveActive) {
        webAudioSynth.playAegisReflect();
        this.cameraTrauma.addTrauma(0.25);
        const enemy = enemyObj as BaseEntity;
        if (enemy && enemy.active) {
          if ('takeDamage' in enemy && typeof (enemy as BaseEntity).takeDamage === 'function') {
            if ('invulnerableTimer' in enemy && typeof enemy.invulnerableTimer === 'number') {
              enemy.invulnerableTimer = 0;
            }
            const died = (enemy as BaseEntity).takeDamage(
              ULTIMATE_SKILLS.AEGIS_OVERDRIVE.reflectDamage ?? 100,
              'player',
              this.time.now
            );
            if (died) {
              this.handlePlayerEnemyKillRewards(enemy, true);
            }
          } else {
            if (enemy.active) {
              this.safeDisableSpriteBody(enemy);
            }
            this.handlePlayerEnemyKillRewards(enemy, true);
          }
        }
        return;
      }
      if (!this.isInvulnerable && this.hasRadiantLeechShield()) {
        const enemy = enemyObj as BaseEntity;
        if (enemy && enemy.active && !enemy.isDead) {
          const shockNowMs =
            typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
              ? this.time.now
              : Date.now();
          if (typeof enemy.takeDamage === 'function') {
            const died = Boolean(enemy.takeDamage(1, 'player', shockNowMs));
            if (died || enemy.isDead || !enemy.active) {
              this.handlePlayerEnemyKillRewards(enemy, true);
            }
          }
          if (this.player) {
            this.spawnFloatingText(this.player.x, this.player.y - 24, '☀️🩸 RADIANT SHOCK!', '#fbbf24');
          }
        }
      }
      this.playerDie();
    });

    // Player touches neutral NPC -> harmless interaction
    this.physics.add.overlap(this.player, this.neutrals, (_playerObj, neutralObj) => {
      const neutral = neutralObj as BaseEntity;
      if (neutral instanceof CritterNPC) {
        neutral.overheadUI.setIntent('💖', true);
      }
    });

    // Ally hits enemy -> ally takes damage
    this.physics.add.overlap(this.allies, this.enemies, (allyObj) => {
      const ally = allyObj as BaseEntity;
      if (ally && ally.active) {
        ally.takeDamage(1, 'enemy', this.time.now);
      }
    });

    // Global explosion overlaps:
    // 1. Explosion vs Player
    this.physics.add.overlap(this.player, this.explosions, (_playerObj, expObj) => {
      const exp = expObj as Phaser.Physics.Arcade.Sprite;
      const owner = (exp?.getData('owner') as string) || 'player';

      // Aegis Overdrive thermal absorption
      if (this.isAegisOverdriveActive) {
        const maxDur = ULTIMATE_SKILLS.AEGIS_OVERDRIVE.maxDurationMs ?? 8000;
        const bonus = ULTIMATE_SKILLS.AEGIS_OVERDRIVE.absorbDurationBonusMs ?? 300;
        this.aegisDurationMs = Math.min(maxDur, this.aegisDurationMs + bonus);
        webAudioSynth.playAegisReflect();
        return;
      }

      // Strict friendly fire immunity: Player & Ally explosions deal ZERO damage to player
      if (owner === 'player' || owner === 'ally') {
        return;
      }

      // DEFLECTOR item: Dashing through hostile explosions reflects shockwave into player-owned flame
      if (this.hasBlastDeflector && this.isDashing) {
        exp?.setData?.('owner', 'player');
        exp?.setTint?.(0x2dd4bf);
        this.addUltimateCharge(CHARGE_VALUES.CLOSE_CALL);
        this.spawnFloatingText(this.player.x, this.player.y - 18, '🪞 BLAST DEFLECTED!', '#2dd4bf');
        return;
      }

      // Shield Guard absorption check
      let absorbed = false;
      const allies = this.allies.getChildren();
      for (let i = 0; i < allies.length; i++) {
        const child = allies[i];
        if (child.active && child instanceof ShieldGuardAlly) {
          this.scratchPlayerVector.x = this.player.x;
          this.scratchPlayerVector.y = this.player.y;
          this.scratchExpVector.x = exp.x;
          this.scratchExpVector.y = exp.y;
          if (
            child.tryAbsorbExplosionForPlayer(
              this.scratchPlayerVector,
              this.scratchExpVector,
              owner
            )
          ) {
            absorbed = true;
            break;
          }
        }
      }
      if (absorbed) return;

      // BLAST_RESIST item: 50% chance to shrug off blast wave without consuming shield/life
      if (this.hasBlastResist && !this.isInvulnerable && Math.random() < 0.5) {
        const nowMs = this.time?.now ?? Date.now();
        this.isInvulnerable = true;
        this.shieldInvulnerableUntil = Math.max(this.shieldInvulnerableUntil, nowMs + 400);
        this.spawnFloatingText(this.player.x, this.player.y - 18, '🦺 BLAST RESISTED!', '#f97316');
        return;
      }

      this.playerDie();
    });

    // 2. Explosion vs Enemy
    this.physics.add.overlap(this.enemies, this.explosions, (enemyObj, expObj) => {
      const target = enemyObj as BaseEntity;
      const exp = expObj as Phaser.Physics.Arcade.Sprite;
      const owner = (exp?.getData('owner') as string) || 'player';
      const expBombType = (exp?.getData?.('bombType') as string) || 'REGULAR';
      if (target && target.active) {
        if ('takeDamage' in target && typeof (target as BaseEntity).takeDamage === 'function') {
          const died = (target as BaseEntity).takeDamage(1, owner, this.time.now);
          if (died && owner === 'player') {
            this.handlePlayerEnemyKillRewards(target, true);
          } else if (!died && target.active && !target.isDead && expBombType === 'ICE_BOMB') {
            const iceNowMs =
              typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
                ? this.time.now
                : undefined;
            target.applyStun?.(3000, iceNowMs);
            target.applySpeedMultiplier?.(0.35, 3500, iceNowMs);
          }
        } else {
          if (target.active) {
            this.safeDisableSpriteBody(target);
          }
          if (owner === 'player') {
            this.handlePlayerEnemyKillRewards(target, true);
          }
        }
      }
    });

    // 3. Explosion vs Ally
    this.physics.add.overlap(this.allies, this.explosions, (allyObj, expObj) => {
      const ally = allyObj as BaseEntity;
      const exp = expObj as Phaser.Physics.Arcade.Sprite;
      const owner = (exp?.getData('owner') as string) || 'player';
      if (ally && ally.active && typeof ally.takeDamage === 'function') {
        ally.takeDamage(1, owner, this.time.now);
      }
    });

    // 4. Explosion vs Neutral
    this.physics.add.overlap(this.neutrals, this.explosions, (neutralObj, expObj) => {
      const neutral = neutralObj as BaseEntity;
      const exp = expObj as Phaser.Physics.Arcade.Sprite;
      const owner = (exp?.getData('owner') as string) || 'player';
      if (neutral && neutral.active && typeof neutral.takeDamage === 'function') {
        neutral.takeDamage(1, owner, this.time.now);
      }
    });

    // Keyboard Input
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.shiftKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
      this.eKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
      this.rKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
      this.qKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Q);
      this.num1Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ONE);
      this.num2Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TWO);
      this.num3Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.THREE);
      this.num4Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR);
      this.num5Key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.FIVE);
    }

    // Emit initial stats payload to React HUD
    this.emitStatsUpdate();
  }

  private static readonly SPAWN_ORTHOGONAL_DIRS: ReadonlyArray<{ readonly dr: number; readonly dc: number }> = Object.freeze([
    Object.freeze({ dr: -1, dc: 0 }),
    Object.freeze({ dr: 1, dc: 0 }),
    Object.freeze({ dr: 0, dc: -1 }),
    Object.freeze({ dr: 0, dc: 1 }),
  ]);
  private static readonly SPAWN_ENEMY_ARCHETYPES: readonly EnemyType[] = Object.freeze([
    'CHASER',
    'BOMBER',
    'TANK',
    'GHOST',
    'SPLITTER',
  ]);
  private static readonly SPAWN_NEUTRAL_TYPES: readonly NeutralType[] = Object.freeze(['MERCHANT', 'CRITTER']);
  private static readonly SPAWN_ALLY_TYPES: readonly AllyType[] = Object.freeze([
    'MINI_BOMBER',
    'PET_DRONE',
    'SHIELD_GUARD',
  ]);
  private readonly scratchSpawnedTilesMask: Uint8Array = new Uint8Array(ROWS * COLS);

  spawnEnemies(count: number) {
    if (!Number.isFinite(count) || count <= 0) return;
    const targetCount = Math.floor(count);
    let spawned = 0;
    this.scratchSpawnedTilesMask.fill(0);
    const archetypes = GameScene.SPAWN_ENEMY_ARCHETYPES;
    const dirs = GameScene.SPAWN_ORTHOGONAL_DIRS;

    const placeEnemyAt = (r: number, c: number) => {
      const tileIdx = r * COLS + c;
      // Guarantee at least 2 open orthogonal corridor neighbors (prevent spawn dead-end locks)
      let openNeighborCount = 0;
      for (let di = 0; di < dirs.length; di++) {
        const nr = r + dirs[di].dr;
        const nc = c + dirs[di].dc;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && this.map[nr][nc] === TILE_EMPTY) {
          openNeighborCount++;
        }
      }

      if (openNeighborCount < 2) {
        for (let di = 0; di < dirs.length && openNeighborCount < 2; di++) {
          const nr = r + dirs[di].dr;
          const nc = c + dirs[di].dc;
          if (nr >= 1 && nr < ROWS - 1 && nc >= 1 && nc < COLS - 1 && this.map[nr][nc] === TILE_BLOCK) {
            this.map[nr][nc] = TILE_EMPTY;
            const blockChildren = this.blocks.getChildren();
            for (let bi = blockChildren.length - 1; bi >= 0; bi--) {
              const b = blockChildren[bi] as Phaser.Physics.Arcade.Sprite;
              if (b && b.active && b.getData('row') === nr && b.getData('col') === nc) {
                const ao = b.getData?.('aoShadow') as Phaser.GameObjects.Rectangle | undefined;
                if (ao && ao !== (b as unknown)) {
                  this.rectPool?.release(ao);
                  b.setData?.('aoShadow', undefined);
                }
                b.destroy();
              }
            }
            openNeighborCount++;
          }
        }
      }

      this.scratchSpawnedTilesMask[tileIdx] = 1;
      const archetype = archetypes[spawned % archetypes.length];
      const x = c * TILE_SIZE + TILE_SIZE / 2;
      const y = r * TILE_SIZE + TILE_SIZE / 2;

      let enemy: PooledEnemySprite | undefined;
      const enemyChildren = this.enemies.getChildren();
      for (let ei = 0; ei < enemyChildren.length; ei++) {
        const pe = enemyChildren[ei] as unknown as PooledEnemySprite;
        if (pe && !pe.active && pe.scene && pe.archetype === archetype) {
          enemy = pe;
          break;
        }
      }

      if (enemy) {
        if (typeof enemy.reviveAt === 'function') {
          enemy.reviveAt(x, y);
        } else {
          enemy.enableBody(true, x, y, true, true);
          if (enemy.reset) {
            enemy.reset();
          } else {
            enemy.hp = enemy.maxHp;
          }
        }
        if (!enemy.dropShadow || !enemy.dropShadow.active) {
          this.attachEntityDropShadow(enemy, enemy.dropShadowScale || 1.0);
        }
      } else {
        enemy = createEnemy(this, archetype, x, y);
        enemy.archetype = archetype;
        this.enemies.add(enemy);
        this.attachEntityDropShadow(enemy, enemy.dropShadowScale || 1.0);
      }
      spawned++;
    };

    let attempts = 0;
    const maxAttempts = Math.max(256, targetCount * 32);
    while (spawned < targetCount && attempts < maxAttempts) {
      attempts++;
      const r = Phaser.Math.Between(5, ROWS - 2);
      const c = Phaser.Math.Between(5, COLS - 2);
      const tileIdx = r * COLS + c;
      if (this.map[r]?.[c] === TILE_EMPTY && this.scratchSpawnedTilesMask[tileIdx] === 0) {
        placeEnemyAt(r, c);
      }
    }

    // Deterministic scan fallback if random picks missed remaining valid empty tiles
    if (spawned < targetCount) {
      for (let r = 5; r <= ROWS - 2 && spawned < targetCount; r++) {
        for (let c = 5; c <= COLS - 2 && spawned < targetCount; c++) {
          const tileIdx = r * COLS + c;
          if (this.map[r]?.[c] === TILE_EMPTY && this.scratchSpawnedTilesMask[tileIdx] === 0) {
            placeEnemyAt(r, c);
          }
        }
      }
    }
  }

  spawnNeutrals(count: number = 2) {
    if (!Number.isFinite(count) || count <= 0) return;
    const targetCount = Math.floor(count);
    let spawned = 0;
    this.scratchSpawnedTilesMask.fill(0);
    const types = GameScene.SPAWN_NEUTRAL_TYPES;

    const placeNeutralAt = (r: number, c: number) => {
      const tileIdx = r * COLS + c;
      this.scratchSpawnedTilesMask[tileIdx] = 1;
      const type = types[spawned % types.length];
      const x = c * TILE_SIZE + TILE_SIZE / 2;
      const y = r * TILE_SIZE + TILE_SIZE / 2;

      let neutral: BaseEntity | undefined;
      const neutralChildren = this.neutrals.getChildren();
      for (let ni = 0; ni < neutralChildren.length; ni++) {
        const pn = neutralChildren[ni] as unknown as BaseEntity;
        if (pn && !pn.active && pn.scene && pn.entityType === type) {
          neutral = pn;
          break;
        }
      }

      if (neutral) {
        neutral.reviveAt(x, y);
        if (!neutral.dropShadow || !neutral.dropShadow.active) {
          this.attachEntityDropShadow(neutral, neutral.dropShadowScale || 1.0);
        }
      } else {
        neutral = createNeutral(this, type, x, y);
        this.neutrals.add(neutral);
        this.attachEntityDropShadow(neutral, neutral.dropShadowScale || 1.0);
      }
      spawned++;
    };

    let attempts = 0;
    const maxAttempts = Math.max(256, targetCount * 32);
    while (spawned < targetCount && attempts < maxAttempts) {
      attempts++;
      const r = Phaser.Math.Between(3, ROWS - 3);
      const c = Phaser.Math.Between(3, COLS - 3);
      const tileIdx = r * COLS + c;

      if (this.map[r]?.[c] === TILE_EMPTY && this.scratchSpawnedTilesMask[tileIdx] === 0) {
        placeNeutralAt(r, c);
      }
    }

    if (spawned < targetCount) {
      for (let r = 3; r <= ROWS - 3 && spawned < targetCount; r++) {
        for (let c = 3; c <= COLS - 3 && spawned < targetCount; c++) {
          const tileIdx = r * COLS + c;
          if (this.map[r]?.[c] === TILE_EMPTY && this.scratchSpawnedTilesMask[tileIdx] === 0) {
            placeNeutralAt(r, c);
          }
        }
      }
    }
  }

  spawnAllies(count: number = 1) {
    if (!Number.isFinite(count) || count <= 0) return;
    const targetCount = Math.floor(count);
    let spawned = 0;
    this.scratchSpawnedTilesMask.fill(0);
    const types = GameScene.SPAWN_ALLY_TYPES;

    const placeAllyAt = (r: number, c: number) => {
      const tileIdx = r * COLS + c;
      this.scratchSpawnedTilesMask[tileIdx] = 1;
      const type = types[spawned % types.length];
      const x = c * TILE_SIZE + TILE_SIZE / 2;
      const y = r * TILE_SIZE + TILE_SIZE / 2;

      let ally: BaseEntity | undefined;
      const allyChildren = this.allies.getChildren();
      for (let ai = 0; ai < allyChildren.length; ai++) {
        const pa = allyChildren[ai] as unknown as BaseEntity;
        if (pa && !pa.active && pa.scene && pa.entityType === type) {
          ally = pa;
          break;
        }
      }

      if (ally) {
        ally.reviveAt(x, y);
        if (!ally.dropShadow || !ally.dropShadow.active) {
          this.attachEntityDropShadow(ally, ally.dropShadowScale || 1.0);
        }
      } else {
        ally = createAlly(this, type, x, y);
        this.allies.add(ally);
        this.attachEntityDropShadow(ally, ally.dropShadowScale || 1.0);
      }
      spawned++;
    };

    let attempts = 0;
    const maxAttempts = Math.max(128, targetCount * 24);
    while (spawned < targetCount && attempts < maxAttempts) {
      attempts++;
      const r = Phaser.Math.Clamp(1 + Phaser.Math.Between(0, 2), 1, ROWS - 2);
      const c = Phaser.Math.Clamp(1 + Phaser.Math.Between(0, 2), 1, COLS - 2);
      const tileIdx = r * COLS + c;

      if (this.map[r]?.[c] === TILE_EMPTY && this.scratchSpawnedTilesMask[tileIdx] === 0) {
        placeAllyAt(r, c);
      }
    }

    if (spawned < targetCount) {
      for (let r = 1; r <= ROWS - 2 && spawned < targetCount; r++) {
        for (let c = 1; c <= COLS - 2 && spawned < targetCount; c++) {
          const tileIdx = r * COLS + c;
          if (this.map[r]?.[c] === TILE_EMPTY && this.scratchSpawnedTilesMask[tileIdx] === 0) {
            placeAllyAt(r, c);
          }
        }
      }
    }
  }

  generateMap() {
    const offsetX = (800 - COLS * TILE_SIZE) / 2;
    const offsetY = (600 - ROWS * TILE_SIZE) / 2;
    this.baseScrollX = -offsetX;
    this.baseScrollY = -offsetY;

    this.cameras.main.setScroll(-offsetX, -offsetY);

    // Clear old map decorations and any prior static group AO shadows BEFORE building new tiles
    for (let i = 0; i < this.mapDecorations.length; i++) {
      try {
        const dec = this.mapDecorations[i];
        if (dec) {
          this.tweens?.killTweensOf?.(dec);
          dec.destroy();
        }
      } catch {}
    }
    this.mapDecorations.length = 0;
    this.releaseGroupAoShadows(this.walls);
    this.releaseGroupAoShadows(this.blocks);
    this.walls?.clear?.(true, true);
    this.blocks?.clear?.(true, true);

    for (let r = 0; r < ROWS; r++) {
      this.map[r] = [];
      for (let c = 0; c < COLS; c++) {
        // Floor tile at depth 0
        const floor = this.add.image(c * TILE_SIZE + TILE_SIZE / 2, r * TILE_SIZE + TILE_SIZE / 2, 'floor');
        floor.setDepth(RENDER_DEPTH.FLOOR);
        this.mapDecorations.push(floor);

        // Outer borders
        if (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1) {
          this.map[r][c] = TILE_WALL;
          const wall = this.walls.create(c * TILE_SIZE + TILE_SIZE / 2, r * TILE_SIZE + TILE_SIZE / 2, 'wall') as Phaser.Physics.Arcade.Sprite;
          wall.setDepth(RENDER_DEPTH.WALLS);
          wall.refreshBody();
          if (r < ROWS - 1) {
            const ao = this.rectPool ? this.rectPool.acquire() : null;
            if (ao) {
              ao.setActive(true).setVisible(true).setPosition(c * TILE_SIZE + TILE_SIZE / 2, (r + 1) * TILE_SIZE + 2)
                .setSize(TILE_SIZE, 4).setFillStyle(0x000000, 0.28).setAlpha(0.28).setScale(1).setAngle(0);
              ao.setDepth(1);
              wall.setData?.('aoShadow', ao);
            }
          }
        }
        // Inner fixed pillars
        else if (r % 2 === 0 && c % 2 === 0) {
          this.map[r][c] = TILE_WALL;
          const wall = this.walls.create(c * TILE_SIZE + TILE_SIZE / 2, r * TILE_SIZE + TILE_SIZE / 2, 'wall') as Phaser.Physics.Arcade.Sprite;
          wall.setDepth(RENDER_DEPTH.WALLS);
          wall.refreshBody();
          if (r < ROWS - 1) {
            const ao = this.rectPool ? this.rectPool.acquire() : null;
            if (ao) {
              ao.setActive(true).setVisible(true).setPosition(c * TILE_SIZE + TILE_SIZE / 2, (r + 1) * TILE_SIZE + 2)
                .setSize(TILE_SIZE, 4).setFillStyle(0x000000, 0.28).setAlpha(0.28).setScale(1).setAngle(0);
              ao.setDepth(1);
              wall.setData?.('aoShadow', ao);
            }
          }
        }
        // Breakable blocks or empty space
        else {
          // Keep player spawn corner (1,1), (1,2), (2,1) open
          if ((r === 1 && c === 1) || (r === 1 && c === 2) || (r === 2 && c === 1)) {
            this.map[r][c] = TILE_EMPTY;
          }
          // Keep portals open
          else if (
            (r === DEFAULT_PORTALS.portalA.row && c === DEFAULT_PORTALS.portalA.col) ||
            (r === DEFAULT_PORTALS.portalB.row && c === DEFAULT_PORTALS.portalB.col)
          ) {
            this.map[r][c] = TILE_EMPTY;
          }
          // Keep conveyor corridor open
          else if (this.getConveyorAt(r, c) !== undefined) {
            this.map[r][c] = TILE_EMPTY;
          } else if (Math.random() < 0.6) {
            this.map[r][c] = TILE_BLOCK;
            const block = this.blocks.create(c * TILE_SIZE + TILE_SIZE / 2, r * TILE_SIZE + TILE_SIZE / 2, 'block') as Phaser.Physics.Arcade.Sprite;
            block.setDepth(RENDER_DEPTH.BLOCKS);
            block.setData('row', r);
            block.setData('col', c);
            const gildedChance = this.appliedPerkBonuses?.gildedChestChance ?? 0;
            if (gildedChance > 0 && Math.random() < gildedChance) {
              block.setData('isChest', true);
              block.setTint?.(0xfbbf24);
            }
            block.refreshBody();
            if (r < ROWS - 1) {
              const ao = this.rectPool ? this.rectPool.acquire() : null;
              if (ao) {
                ao.setActive(true).setVisible(true).setPosition(c * TILE_SIZE + TILE_SIZE / 2, (r + 1) * TILE_SIZE + 2)
                  .setSize(TILE_SIZE, 4).setFillStyle(0x000000, 0.28).setAlpha(0.28).setScale(1).setAngle(0);
                ao.setDepth(1);
                block.setData('aoShadow', ao);
              }
            }
          } else {
            this.map[r][c] = TILE_EMPTY;
          }
        }
      }
    }

    // Conveyor belt overlays
    for (let ci = 0; ci < this.conveyors.length; ci++) {
      const cv = this.conveyors[ci];
      const cx = cv.col * TILE_SIZE + TILE_SIZE / 2;
      const cy = cv.row * TILE_SIZE + TILE_SIZE / 2;
      const marker = this.add.text(cx, cy, '⏩', {
        fontSize: '14px',
        color: '#38bdf8',
      });
      marker.setOrigin(0.5, 0.5);
      marker.setDepth(RENDER_DEPTH.WALLS);
      marker.setAlpha(0.65);
      this.mapDecorations.push(marker);
    }

    // Portal visual runes
    const pA = DEFAULT_PORTALS.portalA;
    const pB = DEFAULT_PORTALS.portalB;
    const portalA = this.add.text(pA.col * TILE_SIZE + TILE_SIZE / 2, pA.row * TILE_SIZE + TILE_SIZE / 2, '🌀', {
      fontSize: '20px',
    });
    portalA.setOrigin(0.5, 0.5);
    portalA.setDepth(RENDER_DEPTH.PORTALS);
    this.mapDecorations.push(portalA);

    const portalB = this.add.text(pB.col * TILE_SIZE + TILE_SIZE / 2, pB.row * TILE_SIZE + TILE_SIZE / 2, '🌀', {
      fontSize: '20px',
    });
    portalB.setOrigin(0.5, 0.5);
    portalB.setDepth(RENDER_DEPTH.PORTALS);
    this.mapDecorations.push(portalB);

    this.tweens.add({
      targets: [portalA, portalB],
      angle: 360,
      duration: 3500,
      repeat: -1,
    });

    // Initialize Boss HUD & Telegraph Renderers (dispose any prior instances if generateMap is re-invoked)
    if (this.bossAttackManager) {
      this.bossAttackManager.destroy();
      this.bossAttackManager = null;
    }
    if (this.telegraphEngine) {
      this.telegraphEngine.destroy?.();
      this.telegraphEngine = null;
    }
    if (this.bossHUD) {
      this.bossHUD.destroy?.();
      this.bossHUD = null;
    }
    if (this.telegraphGraphics) {
      this.telegraphGraphics.destroy();
      this.telegraphGraphics = null;
    }
    if (this.bossGraphics) {
      this.bossGraphics.destroy();
      this.bossGraphics = null;
    }
    if (this.bossPhaseBarGraphics) {
      this.bossPhaseBarGraphics.destroy();
      this.bossPhaseBarGraphics = null;
    }
    this.bossAttackManager = new BossAttackManager();
    this.bossHUD = new BossHUD(this.game);
    this.telegraphGraphics = this.add.graphics();
    this.telegraphGraphics.setDepth(RENDER_DEPTH.TELEGRAPHS);
    this.bossGraphics = this.add.graphics();
    this.bossGraphics.setDepth(RENDER_DEPTH.BOSS_BODY);
    this.bossPhaseBarGraphics = this.add.graphics();
    this.bossPhaseBarGraphics.setDepth(RENDER_DEPTH.BOSS_PHASE_BARS);
    this.telegraphEngine = new TelegraphEngine(this.telegraphGraphics);

    // Initialize Crisis Subsystem Renderers & Bridge
    if (this.situationLog) {
      this.situationLog.destroy?.();
      this.situationLog = null;
    }
    if (this.crisisGraphics) {
      this.crisisGraphics.destroy();
      this.crisisGraphics = null;
    }
    this.crisisManager.setEventEmitter(this.game);
    this.waveDirector.setCrisisManager(this.crisisManager);
    this.situationLog = new SituationLog(this.game);
    this.crisisGraphics = this.add.graphics();
    this.crisisGraphics.setDepth(RENDER_DEPTH.CRISIS_HAZARDS);

    // Initialize Dynamic Hazard System (Quantum Spire Hazard & Frost Hazard)
    this.dynamicHazardAudio = DynamicHazardAudio.getInstance();
    this.gravityHazardAudio = GravityHazardAudio.getInstance();
    this.frostHazardAudio = FrostHazardAudio.getInstance();
    this.voltHazardAudio = VoltHazardAudio.getInstance();
    this.magmaHazardAudio = MagmaHazardAudio.getInstance();
    this.miasmaHazardAudio = MiasmaHazardAudio.getInstance();
    this.chronoHazardAudio = ChronoHazardAudio.getInstance();
    this.solarHazardAudio = SolarHazardAudio.getInstance();
    this.nebulaHazardAudio = NebulaHazardAudio.getInstance();
    this.abyssalHazardAudio = AbyssalHazardAudio.getInstance();

    this.dynamicHazard.init(this.map);
    this.gravityHazard.init(6, 7);
    this.frostHazard.init(6, 7);
    this.voltHazard.init(6, 7);
    this.magmaHazard.init(6, 7);
    this.miasmaHazard.init(6, 7);
    this.chronoHazard.init(6, 7);
    this.solarHazard.init(6, 7);
    this.nebulaHazard.init(6, 7);
    this.abyssalHazard.init(6, 7);
    if (this.hazardGraphics) {
      this.hazardGraphics.destroy();
      this.hazardGraphics = null;
    }
    if (this.poisonMistGraphics) {
      this.poisonMistGraphics.destroy();
      this.poisonMistGraphics = null;
    }
    this.hazardGraphics = this.add.graphics();
    this.hazardGraphics.setDepth(RENDER_DEPTH.CRISIS_HAZARDS);
    this.poisonMistGraphics = this.add.graphics();
    this.poisonMistGraphics.setDepth(RENDER_DEPTH.CRISIS_HAZARDS);
    this.hazardRendererContext.dynamicHazard = this.dynamicHazard;
    this.hazardRendererContext.gravityHazard = this.gravityHazard;
    this.hazardRendererContext.frostHazard = this.frostHazard;
    this.hazardRendererContext.voltHazard = this.voltHazard;
    this.hazardRendererContext.magmaHazard = this.magmaHazard;
    this.hazardRendererContext.miasmaHazard = this.miasmaHazard;
    this.hazardRendererContext.chronoHazard = this.chronoHazard;
    this.hazardRendererContext.solarHazard = this.solarHazard;
    this.hazardRendererContext.nebulaHazard = this.nebulaHazard;
    this.hazardRendererContext.abyssalHazard = this.abyssalHazard;

    // Wire Game Mode Changes & Meta-Progression Events (UI-06, MEM-01)
    if (this.events) {
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
      this.events.off(Phaser.Scenes.Events.DESTROY, this.shutdown, this);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
      this.events.once(Phaser.Scenes.Events.DESTROY, this.shutdown, this);
    }
    if (this.game && this.game.events) {
      this.game.events.off('mode-changed', this.onModeChanged);
      this.game.events.off('perks-updated', this.onPerksUpdated);
      this.game.events.off('relics-updated', this.onRelicsUpdated);
      this.game.events.off('currencies-updated', this.onCurrenciesUpdated);
      this.game.events.off('resume-run-state', this.onResumeRunState);

      this.game.events.on('mode-changed', this.onModeChanged);
      this.game.events.on('perks-updated', this.onPerksUpdated);
      this.game.events.on('relics-updated', this.onRelicsUpdated);
      this.game.events.on('currencies-updated', this.onCurrenciesUpdated);
      this.game.events.on('resume-run-state', this.onResumeRunState);
    }
  }

  public startBossEncounter(bossId: string): void {
    this.dismissBoss();

    const startX = 300;
    const startY = 260;

    if (!this.bossAttackManager) {
      this.bossAttackManager = new BossAttackManager();
    } else {
      this.bossAttackManager.resetAll();
    }
    this.activeBoss = WaveDirector.createBoss(bossId, startX, startY);
    if (this.activeBoss instanceof GummyBearBoss) {
      this.activeBoss.landingBombCheck = this._gummyLandingBombCheck;
      this.activeBoss.onTrapImpactResolved = this._flushPendingBossTrapBomb;
      this.activeBoss.attackManager = this.bossAttackManager;
    }
    if (this.activeBoss instanceof HamsterBoss) {
      this.activeBoss.headOnBombCheck = this._hamsterHeadOnBombCheck;
      this.activeBoss.onTrapImpactResolved = this._flushPendingBossTrapBomb;
      this.activeBoss.attackManager = this.bossAttackManager;
    }
    if (this.activeBoss instanceof QueenBeeBoss) {
      this.activeBoss.diveCraterBombCheck = this._queenDiveCraterBombCheck;
      this.activeBoss.onTrapImpactResolved = this._flushPendingBossTrapBomb;
      this.activeBoss.attackManager = this.bossAttackManager;
    }
    if (this.activeBoss instanceof MutantFloraBoss) {
      this.activeBoss.attackManager = this.bossAttackManager;
    }
    if (this.activeBoss instanceof SteamToyTitanBoss) {
      this.activeBoss.setClockworkCrisis(
        Boolean(
          this.crisisManager?.isCrisisActive() &&
            this.crisisManager.getCurrentCrisisType() === CrisisType.CLOCKWORK_REBELLION
        )
      );
    }

    if (this.bossHUD) {
      this.bossHUD.initBoss(this.activeBoss.config.id as BossId, this.activeBoss.maxHp);
    }
  }

  public dismissBoss(): void {
    if (this.bossAttackManager) {
      this.bossAttackManager.resetAll();
    }
    if (this.telegraphEngine) {
      this.telegraphEngine.reset();
    }
    if (this.telegraphGraphics) {
      this.telegraphGraphics.clear();
    }
    if (this.bossGraphics) {
      this.bossGraphics.clear();
    }
    if (this.bossPhaseBarGraphics) {
      this.bossPhaseBarGraphics.clear();
    }
    if (this.bossHUD) {
      this.bossHUD.dismissBoss();
    }
    this.bossHitBombIds.clear();
    this.pendingBossTrapBomb = null;
    if (this.activeBoss) {
      const dismissedBoss = this.activeBoss;
      if (this.enemies && typeof this.enemies.getChildren === 'function') {
        const enemyList = this.enemies.getChildren();
        for (let ei = 0; ei < enemyList.length; ei++) {
          const ent = enemyList[ei] as unknown as BaseEntity | undefined;
          if (ent && (ent.bossOwnerRef as unknown) === (dismissedBoss as unknown)) {
            ent.bossOwnerRef = null;
            if (ent instanceof MiniSplitterEnemy && ent.active && !ent.isDead) {
              ent.setTint?.(0x84cc16);
            }
          }
        }
      }
      if (typeof (this.activeBoss as unknown as { destroy?: () => void }).destroy === 'function') {
        (this.activeBoss as unknown as { destroy: () => void }).destroy();
      }
      this.activeBoss = null;
    }
  }

  update(_time: number, delta: number) {
    if (typeof delta !== 'number' || !Number.isFinite(delta) || delta <= 0) return;
    this.lastFrameTimeMs = Number.isFinite(_time) ? _time : (this.time?.now ?? 0);
    this.dashElapsedMs = this.isDashing ? this.dashElapsedMs + delta : 0;
    this.destroyedBlocksThisTick.clear();

    // Fail-safe reset for extra-life/shield invulnerability
    if (
      this.isInvulnerable &&
      !this.isDashing &&
      !this.isAegisOverdriveActive &&
      this.time.now >= this.shieldInvulnerableUntil
    ) {
      this.isInvulnerable = false;
      if (this.player && this.player.active) {
        const restoredAlpha = this.isCloaked ? 0.35 : 1;
        this.player.alpha = restoredAlpha;
        this.player.setAlpha?.(restoredAlpha);
      }
    }

    // UI-01: Periodic stats update during active cooldowns and buffs
    this.statsTimerAccumulator = (this.statsTimerAccumulator || 0) + delta;
    if (this.statsTimerAccumulator >= 100) {
      this.statsTimerAccumulator = 0;
      if (
        this.dashCooldownRemaining > 0 ||
        this.ultimateLockoutRemaining > 0 ||
        (this.activeBuffs && this.activeBuffs.length > 0)
      ) {
        this.emitStatsUpdate();
      }
    }

    // 0a. Survival Drip: +1 charge point every 3000ms
    if (_time - this.lastSurvivalTickMs >= 3000) {
      this.addUltimateCharge(CHARGE_VALUES.SURVIVAL_TICK);
      this.lastSurvivalTickMs = _time;
    }

    // 0b. Lockout timer decay
    if (this.ultimateLockoutRemaining > 0) {
      const prev = this.ultimateLockoutRemaining;
      this.ultimateLockoutRemaining = Math.max(0, this.ultimateLockoutRemaining - delta);
      if (prev > 0 && this.ultimateLockoutRemaining <= 0) {
        this.isUltimateReady = this.ultimateGauge >= this.ultimateMax;
        this.emitStatsUpdate();
      }
    }

    // 0c. Update camera trauma shake model
    this.cameraTrauma.update(delta / 1000);
    const shake = this.cameraTrauma.getOffsets(_time);
    this.cameras.main.setScroll(this.baseScrollX + shake.x, this.baseScrollY + shake.y);
    this.cameras.main.setRotation(shake.angle * (Math.PI / 180));

    // 0d. Aegis Overdrive visual update & duration decay
    if (this.isAegisOverdriveActive) {
      this.aegisDurationMs = Math.max(0, this.aegisDurationMs - delta);
      if (this.aegisDomeVisual) {
        this.aegisDomeVisual.update(this.aegisDurationMs);
      }
      if (this.aegisDurationMs <= 0) {
        const curBaseSpeed = this.getPermanentBaseSpeed();
        this.isAegisOverdriveActive = false;
        this.activeAegisSpeedBonus = 0;
        const nowMs =
          typeof this.time?.now === 'number' && Number.isFinite(this.time.now) ? this.time.now : _time;
        this.isInvulnerable = this.isDashing || nowMs < this.shieldInvulnerableUntil;
        this.recomputeEffectivePlayerSpeed(curBaseSpeed);
        if (this.aegisDomeVisual) {
          this.aegisDomeVisual.destroy();
          this.aegisDomeVisual = null;
        }
      }
    }

    if (this.isGameOver || !this.player || !this.cursors) return;

    // Update post-dash speed burst
    if (this.dashSpeedBurstRemaining > 0) {
      this.dashSpeedBurstRemaining = Math.max(0, this.dashSpeedBurstRemaining - delta);
      if (this.dashSpeedBurstRemaining === 0) {
        this.dashSpeedBurstMultiplier = 1.0;
      }
    }

    // 1. Dash cooldown & portal cooldown decrements (SPEED_SURGE halves dash cooldown)
    let hasSpeedSurge = false;
    if (this.activeBuffs) {
      for (let bi = 0; bi < this.activeBuffs.length; bi++) {
        if (this.activeBuffs[bi].id === 'SPEED_SURGE') {
          hasSpeedSurge = true;
          break;
        }
      }
    }
    const cdMult = hasSpeedSurge ? 2 : 1;
    const mobileFairnessMult = this.isMobileDevice() ? 1.15 : 1.0;
    if (this.dashCooldownRemaining > 0) {
      const prevCd = this.dashCooldownRemaining;
      this.dashCooldownRemaining = Math.max(0, this.dashCooldownRemaining - delta * cdMult * mobileFairnessMult);
      if (prevCd > 0 && this.dashCooldownRemaining === 0) {
        this.emitStatsUpdate();
      }
    }

    if (this.portalCooldown > 0) {
      this.portalCooldown = Math.max(0, this.portalCooldown - delta);
    }

    // 1b. Active buffs countdown & Phase Jitter decrement
    if (this.phaseJitterRemaining > 0) {
      this.phaseJitterRemaining = Math.max(0, this.phaseJitterRemaining - delta);
    }

    if (this.activeBuffs && this.activeBuffs.length > 0) {
      let buffChanged = false;
      for (let bi = 0; bi < this.activeBuffs.length; bi++) {
        const b = this.activeBuffs[bi];
        b.remainingMs = Math.max(0, b.remainingMs - delta);
        if (b.remainingMs <= 0) buffChanged = true;
      }
      if (buffChanged) {
        let writeIdx = 0;
        let hasTimeFreeze = false;
        let hasCloak = false;
        let anyDebuffRemaining = false;
        let expiredDebuff = false;
        for (let bi = 0; bi < this.activeBuffs.length; bi++) {
          const b = this.activeBuffs[bi];
          const isDebuff = b.id !== 'TIME_FREEZE' && b.id !== 'CLOAK' && b.id !== 'SPEED_SURGE';
          if (b.remainingMs > 0) {
            this.activeBuffs[writeIdx++] = b;
            if (b.id === 'TIME_FREEZE') hasTimeFreeze = true;
            if (b.id === 'CLOAK') hasCloak = true;
            if (isDebuff) anyDebuffRemaining = true;
          } else {
            if (isDebuff) {
              expiredDebuff = true;
              const prevTimer = this.activeDebuffTintTimers.get(b.id);
              if (prevTimer) {
                prevTimer.remove?.(false);
                this.activeDebuffTintTimers.delete(b.id);
              }
            }
            this.activeBuffPool?.release(b);
          }
        }
        this.activeBuffs.length = writeIdx;
        const wasTimeFrozen = this.isTimeFrozen;
        this.isTimeFrozen = hasTimeFreeze || this.isUltimateChronoFrozen;
        if (wasTimeFrozen && !this.isTimeFrozen) {
          this.setActiveBombsFrozen(false);
        }
        this.isCloaked = hasCloak;
        if (this.player && this.player.active) {
          const hasRemainingMasteryAura =
            this.activeMasterySpeedBonuses.size > 0 ||
            this.hasBuff('DISTORTION_BARRIER') ||
            this.activeDebuffTintTimers.has('QUANTUM_PHASE_INVULN');
          if (!hasRemainingMasteryAura) {
            this.player.setAlpha(this.isCloaked ? 0.35 : 1.0);
          }
          if (
            expiredDebuff &&
            !anyDebuffRemaining &&
            !this.isInvulnerable &&
            !hasRemainingMasteryAura &&
            this.activeDebuffTintTimers.size === 0
          ) {
            this.player.clearTint();
          }
        }
        this.emitStatsUpdate();
      }
    }

    // 1c. Item magnet attraction aura (3 tiles = 120px on desktop, 140px on mobile, or boosted by MAGNETRON_DIAL relic)
    const relicMagnetTiles = this.relicManager
      ? this.relicManager.getMagnetRadiusTiles(this.matchSecondsRemaining ?? 60)
      : 0;
    if ((this.hasMagnet || relicMagnetTiles > 0) && this.player && this.player.active) {
      const baseDist = this.isMobileDevice() ? 140 : 120;
      const pullDist = Math.max(baseDist, relicMagnetTiles * TILE_SIZE);
      let pullSpeed = 160 * (delta / 1000);
      if (this.relicManager?.hasSynergy(RelicId.MAGNETRON_DIAL, RelicId.POCKET_CHRONOMETER)) {
        pullSpeed *= 2.0;
      }
      const itemsList = this.items.getChildren();
      for (let i = 0; i < itemsList.length; i++) {
        const it = itemsList[i] as Phaser.Physics.Arcade.Sprite;
        if (it && it.active) {
          const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, it.x, it.y);
          if (d <= pullDist && d > 6) {
            const rawShadow = it.getData?.('itemShadow') as Phaser.GameObjects.Sprite | null | undefined;
            const itemShadow = rawShadow && rawShadow !== (it as unknown) ? rawShadow : undefined;
            if (typeof it.getData !== 'function' || it.getData('bobTweenKilled') !== true) {
              this.tweens?.killTweensOf?.(it);
              if (itemShadow) {
                this.tweens?.killTweensOf?.(itemShadow);
              }
              it.setData?.('bobTweenKilled', true);
            }
            const angle = Phaser.Math.Angle.Between(it.x, it.y, this.player.x, this.player.y);
            it.x += Math.cos(angle) * pullSpeed;
            it.y += Math.sin(angle) * pullSpeed;
            const itBody = it.body as Phaser.Physics.Arcade.Body | undefined;
            if (itBody?.position) {
              const hw = itBody.halfWidth ?? (itBody.width ? itBody.width / 2 : 0);
              const hh = itBody.halfHeight ?? (itBody.height ? itBody.height / 2 : 0);
              itBody.position.x = it.x - hw;
              itBody.position.y = it.y - hh;
            }
            if (itemShadow && itemShadow.active) {
              itemShadow.x = it.x;
              itemShadow.y = it.y + 14;
            }
          }
        }
      }
    }

    // 2. Merchant trade interaction ('E' hotkey when near Pops with Star Candies) & Dash skill trigger check
    const mInput = window.mobileInput || DEFAULT_MOBILE_INPUT;
    const eJustDown = Boolean(this.eKey && Phaser.Input.Keyboard.JustDown(this.eKey));
    const tradedWithMerchant =
      eJustDown && !this.isGameOver && (this.starCandies || 0) > 0 && this.tryTradeWithNearbyMerchant();
    const dashPressed = Boolean(
      this.shiftKey?.isDown || (!tradedWithMerchant && this.eKey?.isDown) || mInput.dash
    );
    if (mInput.dash) mInput.dash = false; // consume mobile dash

    if (dashPressed) {
      if (
        !this.isDashing &&
        this.dashCooldownRemaining <= 0 &&
        this.phaseJitterRemaining <= 0 &&
        !this.isGameOver
      ) {
        this.dashBufferRemaining = 0;
        this.performDash();
      } else if (this.dashCooldownRemaining > 0 && this.dashCooldownRemaining <= 250 && !this.isGameOver) {
        this.dashBufferRemaining = this.dashCooldownRemaining + 16;
      }
    } else if (this.dashBufferRemaining > 0) {
      this.dashBufferRemaining -= delta;
      if (
        !this.isDashing &&
        this.dashCooldownRemaining <= 0 &&
        this.phaseJitterRemaining <= 0 &&
        !this.isGameOver
      ) {
        this.dashBufferRemaining = 0;
        this.performDash();
      }
    }

    // 2b. Ultimate Skill selection via 1-5 keys
    if (this.num1Key && Phaser.Input.Keyboard.JustDown(this.num1Key)) { this.activeUltimate = 'METEOR_STRIKE'; this.emitStatsUpdate(); }
    if (this.num2Key && Phaser.Input.Keyboard.JustDown(this.num2Key)) { this.activeUltimate = 'SUPER_NOVA'; this.emitStatsUpdate(); }
    if (this.num3Key && Phaser.Input.Keyboard.JustDown(this.num3Key)) { this.activeUltimate = 'CHRONO_FREEZE'; this.emitStatsUpdate(); }
    if (this.num4Key && Phaser.Input.Keyboard.JustDown(this.num4Key)) { this.activeUltimate = 'NUCLEAR_BARRAGE'; this.emitStatsUpdate(); }
    if (this.num5Key && Phaser.Input.Keyboard.JustDown(this.num5Key)) { this.activeUltimate = 'AEGIS_OVERDRIVE'; this.emitStatsUpdate(); }

    // 2c. Ultimate Skill trigger (Hotkeys 'R', 'Q', or mobileInput.ultimate with 250ms input buffer)
    const ultPressed = Boolean(
      (this.rKey && Phaser.Input.Keyboard.JustDown(this.rKey)) ||
      (this.qKey && Phaser.Input.Keyboard.JustDown(this.qKey)) ||
      mInput.ultimate
    );
    if (mInput.ultimate) mInput.ultimate = false; // consume mobile ultimate

    if (ultPressed) {
      if (
        this.phaseJitterRemaining <= 0 &&
        !this.isGameOver &&
        this.ultimateGauge >= this.ultimateMax &&
        this.ultimateLockoutRemaining <= 0
      ) {
        this.ultBufferRemaining = 0;
        this.triggerUltimate(this.activeUltimate);
      } else if (
        this.ultimateLockoutRemaining > 0 &&
        this.ultimateLockoutRemaining <= 250 &&
        this.ultimateGauge >= this.ultimateMax &&
        !this.isGameOver
      ) {
        this.ultBufferRemaining = this.ultimateLockoutRemaining + 16;
      } else if (!this.isGameOver) {
        this.detonateRemoteBombs();
      }
    } else if (this.ultBufferRemaining > 0) {
      this.ultBufferRemaining -= delta;
      if (
        this.phaseJitterRemaining <= 0 &&
        !this.isGameOver &&
        this.ultimateGauge >= this.ultimateMax &&
        this.ultimateLockoutRemaining <= 0
      ) {
        this.ultBufferRemaining = 0;
        this.triggerUltimate(this.activeUltimate);
      }
    }

    // 3. Movement & Juice
    this.updatePlayerMovement(delta);
    this.updatePlayerJuice(delta, _time);

    // 4. Bomb placement (with 250ms input buffer)
    const bombPressed = Boolean(Phaser.Input.Keyboard.JustDown(this.spaceKey) || mInput.bomb);
    if (mInput.bomb) mInput.bomb = false; // consume mobile input

    if (bombPressed) {
      if (this.activeBombs < this.maxBombs && !this.isGameOver) {
        this.bombBufferRemaining = 0;
        this.placeBomb();
      } else if (this.activeBombs >= this.maxBombs && !this.isGameOver) {
        this.bombBufferRemaining = 250;
      }
    } else if (this.bombBufferRemaining > 0) {
      this.bombBufferRemaining -= delta;
      if (this.activeBombs < this.maxBombs && !this.isGameOver) {
        this.bombBufferRemaining = 0;
        this.placeBomb();
      }
    }

    // 5. Conveyor belt push drift for player (PHYS-03: AABB bounds check)
    const pCol = Math.floor(this.player.x / TILE_SIZE);
    const pRow = Math.floor(this.player.y / TILE_SIZE);
    const belt = this.getConveyorAt(pRow, pCol);
    if (belt && !this.isDashing && this.player && this.player.active) {
      const drift = CONVEYOR_DRIFT_SPEED * (delta / 1000);
      const nextX = this.player.x + belt.dirX * drift;
      const nextY = this.player.y + belt.dirY * drift;

      // Leading edge of 24x24 hitbox (radius 12)
      const leadX = nextX + belt.dirX * 12;
      const leadY = nextY + belt.dirY * 12;
      const leadCol = Math.floor(leadX / TILE_SIZE);
      const leadRow = Math.floor(leadY / TILE_SIZE);

      const perpX = belt.dirY !== 0 ? 11 : 0;
      const perpY = belt.dirX !== 0 ? 11 : 0;
      const canMove =
        leadRow >= 0 && leadRow < ROWS && leadCol >= 0 && leadCol < COLS &&
        this.isTilePassableForPlayer(leadRow, leadCol, pRow, pCol) &&
        this.isTilePassableForPlayer(Math.floor((leadY + perpY) / TILE_SIZE), Math.floor((leadX + perpX) / TILE_SIZE), pRow, pCol) &&
        this.isTilePassableForPlayer(Math.floor((leadY - perpY) / TILE_SIZE), Math.floor((leadX - perpX) / TILE_SIZE), pRow, pCol);

      if (canMove) {
        this.player.setPosition(nextX, nextY);
      }
    }

    // 6. Teleport Portal & Subspace Rift warp
    if (this.portalCooldown <= 0 && this.player && this.player.active) {
      if (pRow === DEFAULT_PORTALS.portalA.row && pCol === DEFAULT_PORTALS.portalA.col) {
        this.warpPlayer(DEFAULT_PORTALS.portalB.row, DEFAULT_PORTALS.portalB.col);
      } else if (pRow === DEFAULT_PORTALS.portalB.row && pCol === DEFAULT_PORTALS.portalB.col) {
        this.warpPlayer(DEFAULT_PORTALS.portalA.row, DEFAULT_PORTALS.portalA.col);
      } else if (this.crisisManager?.isCrisisActive()) {
        const activeRift = this.crisisManager.getActiveCrisis();
        if (activeRift instanceof RiftCrisis) {
          const rStage = activeRift.getStage();
          if (rStage === CrisisStage.OUTBREAK) {
            const dest = activeRift.teleportThroughRift(pRow, pCol, this.scratchTileCoord);
            if (dest && (dest.r !== pRow || dest.c !== pCol)) {
              this.warpPlayer(dest.r, dest.c);
            }
          }
          if (
            this.portalCooldown <= 0 &&
            (rStage === CrisisStage.OUTBREAK || rStage === CrisisStage.CLIMAX) &&
            (pRow <= 0 || pRow >= ROWS - 1 || pCol <= 0 || pCol >= COLS - 1)
          ) {
            const wrapped = activeRift.wrapToroidalPosition(pRow, pCol, this.scratchTileCoord);
            if (wrapped && (wrapped.r !== pRow || wrapped.c !== pCol) && this.map?.[wrapped.r]?.[wrapped.c] === TILE_EMPTY) {
              this.warpPlayer(wrapped.r, wrapped.c);
            }
          }
        }
      }
    }

    // 7. Conveyor push drift for bombs & sliding bomb physics
    const bombsList = this.bombs.getChildren();
    for (let bi = 0; bi < bombsList.length; bi++) {
      const bomb = bombsList[bi] as Phaser.Physics.Arcade.Sprite;
      if (!bomb || !bomb.active) continue;

      const bCol = Math.floor(bomb.x / TILE_SIZE);
      const bRow = Math.floor(bomb.y / TILE_SIZE);

      if (bomb.getData('isSliding')) {
        const bSlideBody = bomb.body as Phaser.Physics.Arcade.Body | undefined;
        if (
          this.isTimeFrozen &&
          (!bSlideBody?.velocity || (bSlideBody.velocity.x === 0 && bSlideBody.velocity.y === 0))
        ) {
          continue;
        }
        const dir = bomb.getData('slideDir') as { x: number; y: number };
        let currentSpeed = (bomb.getData('slideSpeed') as number) || BOMB_KICK_SPEED;

        // Dynamic hazard tile interaction while sliding:
        if (this.miasmaHazard && this.miasmaHazard.state !== MiasmaLifecycleState.DORMANT) {
          const slideRes = this.miasmaHazard.evaluateBombSlide(bRow, bCol, currentSpeed);
          if (slideRes.speed !== currentSpeed) {
            currentSpeed = slideRes.speed;
            bomb.setData('slideSpeed', currentSpeed);
            bomb.setVelocity(dir.x * currentSpeed, dir.y * currentSpeed);
          }
        }
        if (this.chronoHazard && this.chronoHazard.state !== ChronoLifecycleState.DORMANT) {
          const slideRes = this.chronoHazard.evaluateBombSlide(bRow, bCol, currentSpeed);
          if (slideRes.speed !== currentSpeed) {
            currentSpeed = slideRes.speed;
            bomb.setData('slideSpeed', currentSpeed);
            bomb.setVelocity(dir.x * currentSpeed, dir.y * currentSpeed);
          }
        }
        if (this.solarHazard && this.solarHazard.state !== SolarLifecycleState.DORMANT) {
          const slideRes = this.solarHazard.evaluateBombSlide(bRow, bCol, currentSpeed);
          if (slideRes.speed !== currentSpeed) {
            currentSpeed = slideRes.speed;
            bomb.setData('slideSpeed', currentSpeed);
            bomb.setVelocity(dir.x * currentSpeed, dir.y * currentSpeed);
          }
        }
        if (this.nebulaHazard && this.nebulaHazard.state !== NebulaLifecycleState.DORMANT) {
          const slideRes = this.nebulaHazard.evaluateBombSlide(bRow, bCol, currentSpeed);
          if (slideRes.isSlipstreamKick && slideRes.kickSpeed !== currentSpeed) {
            currentSpeed = slideRes.kickSpeed;
            bomb.setData('slideSpeed', currentSpeed);
            bomb.setVelocity(dir.x * currentSpeed, dir.y * currentSpeed);
          }
        }
        if (this.abyssalHazard && this.abyssalHazard.state !== AbyssalLifecycleState.DORMANT) {
          const slideRes = this.abyssalHazard.evaluateBombSlide(bRow, bCol, currentSpeed);
          if (slideRes.isSlipstreamKick && slideRes.kickSpeed !== currentSpeed) {
            currentSpeed = slideRes.kickSpeed;
            bomb.setData('slideSpeed', currentSpeed);
            bomb.setVelocity(dir.x * currentSpeed, dir.y * currentSpeed);
          }
        }

        const stepDistance = currentSpeed * (delta / 1000);
        const lookahead = Math.max(16, 16 + stepDistance + 2);
        const checkX = bomb.x + dir.x * lookahead;
        const checkY = bomb.y + dir.y * lookahead;
        const targetCol = Math.floor(checkX / TILE_SIZE);
        const targetRow = Math.floor(checkY / TILE_SIZE);

        let blocked = false;
        let stopCol = bCol;
        let stopRow = bRow;

        // Continuous swept-tile raymarch along movement trajectory:
        // Evaluates every tile between current tile and target to guarantee zero tunneling
        // even under extreme kick velocities (up to 460 px/s) and severe lag spikes (100ms+)
        const dCol = Math.sign(dir.x);
        const dRow = Math.sign(dir.y);
        const numSteps = Math.max(Math.abs(targetCol - bCol), Math.abs(targetRow - bRow));

        if (numSteps > 0) {
          for (let s = 1; s <= numSteps; s++) {
            const checkC = bCol + dCol * s;
            const checkR = bRow + dRow * s;

            if (checkR < 0 || checkR >= ROWS || checkC < 0 || checkC >= COLS) {
              blocked = true;
              stopCol = bCol + dCol * (s - 1);
              stopRow = bRow + dRow * (s - 1);
              break;
            } else if (this.map[checkR][checkC] !== TILE_EMPTY) {
              const pierces = (bomb.getData('softBlockPiercesRemaining') as number) || 0;
              if (this.map[checkR][checkC] === TILE_BLOCK && pierces > 0) {
                bomb.setData('softBlockPiercesRemaining', pierces - 1);
                this.destroyBlock(checkR, checkC);
                this.spawnFloatingText(checkC * TILE_SIZE + 20, checkR * TILE_SIZE + 20, '⚙️ PIERCED!', '#fbbf24');
                continue;
              }
              blocked = true;
              stopCol = bCol + dCol * (s - 1);
              stopRow = bRow + dRow * (s - 1);
              break;
            } else {
              let bombHit = false;
              for (let oi = 0; oi < bombsList.length; oi++) {
                const ob = bombsList[oi] as Phaser.Physics.Arcade.Sprite;
                if (ob && ob.active && ob !== bomb) {
                  const obr = Math.floor(ob.y / TILE_SIZE);
                  const obc = Math.floor(ob.x / TILE_SIZE);
                  if (obr === checkR && obc === checkC) {
                    bombHit = true;
                    break;
                  }
                }
              }
              if (bombHit) {
                blocked = true;
                stopCol = bCol + dCol * (s - 1);
                stopRow = bRow + dRow * (s - 1);
                break;
              }

              // Check collision with active enemies on swept tile (immediate detonation on enemy impact)
              let enemyHitTile = false;
              if (this.enemies) {
                const enemiesList = this.enemies.getChildren();
                for (let ei = 0; ei < enemiesList.length; ei++) {
                  const enemy = enemiesList[ei] as BaseEntity;
                  if (enemy && enemy.active && !enemy.isDead) {
                    const er = Math.floor(enemy.y / TILE_SIZE);
                    const ec = Math.floor(enemy.x / TILE_SIZE);
                    if (er === checkR && ec === checkC) {
                      enemyHitTile = true;
                      break;
                    }
                  }
                }
              }
              if (enemyHitTile) {
                if (bomb.getData('kineticPinballEnemyBonus')) {
                  const curPower = (bomb.getData('power') as number) || this.bombPower;
                  bomb.setData('power', curPower + 1);
                  this.spawnFloatingText(bomb.x, bomb.y - 20, '🎯 KINETIC PINBALL (+1 RANGE)!', '#fbbf24');
                }
                this.explodeBomb(bomb, checkR, checkC);
                break;
              }
            }
          }
        }

        if (!bomb.active) continue;

        // Proximity enemy check (continuous sub-tile collision radius)
        let hitEnemyProximity = false;
        if (this.enemies) {
          const enemiesList = this.enemies.getChildren();
          for (let ei = 0; ei < enemiesList.length; ei++) {
            const enemy = enemiesList[ei] as BaseEntity;
            if (enemy && enemy.active && !enemy.isDead) {
              const eDist = Phaser.Math.Distance.Between(bomb.x, bomb.y, enemy.x, enemy.y);
              const eRadius = enemy.collisionRadius || 16;
              if (eDist < eRadius + 16) {
                hitEnemyProximity = true;
                if (bomb.getData('kineticPinballEnemyBonus')) {
                  const curPower = (bomb.getData('power') as number) || this.bombPower;
                  bomb.setData('power', curPower + 1);
                  this.spawnFloatingText(bomb.x, bomb.y - 20, '🎯 KINETIC PINBALL (+1 RANGE)!', '#fbbf24');
                }
                this.explodeBomb(bomb, bRow, bCol);
                break;
              }
            }
          }
        }
        if (hitEnemyProximity || !bomb.active) continue;

        // Check collision with active boss (grounded / surfaced only)
        if (this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED) {
          if (!this.isBossUntargetableOnFloor(this.activeBoss)) {
            const bossDist = Phaser.Math.Distance.Between(bomb.x, bomb.y, this.activeBoss.x, this.activeBoss.y);
            if (bossDist < (this.activeBoss.config.colliderRadius || 35) + 16) {
              this.handleBombBossCollision(bomb, bRow, bCol, true);
              continue;
            }
          }
        }

        if (blocked) {
          const reboundsLeft = (bomb.getData('reboundsLeft') as number) || 0;
          if (reboundsLeft > 0) {
            bomb.setData('reboundsLeft', reboundsLeft - 1);
            // Reverse velocity and direction for clean specular wall rebound
            dir.x = -dCol;
            dir.y = -dRow;
            bomb.setData('slideDir', dir);

            // Clean tile snapping to safe boundary tile before reflection
            const safeCol = Math.max(0, Math.min(COLS - 1, stopCol));
            const safeRow = Math.max(0, Math.min(ROWS - 1, stopRow));
            this.snapBombToTileCenter(bomb, safeCol, safeRow);
            bomb.setVelocity(dir.x * currentSpeed, dir.y * currentSpeed);

            this.spawnFloatingText(bomb.x, bomb.y - 18, '🔄 RICOCHET', '#22c55e');

            // If the reflected reverse path is also blocked (trapped in 1x1 trapped cell), stop cleanly
            const revC = safeCol + dir.x;
            const revR = safeRow + dir.y;
            if (revR < 0 || revR >= ROWS || revC < 0 || revC >= COLS || this.map[revR][revC] !== TILE_EMPTY) {
              bomb.setVelocity(0, 0);
              bomb.setData('isSliding', false);
              (bomb.body as Phaser.Physics.Arcade.Body)?.setImmovable(true);
            }
          } else {
            bomb.setVelocity(0, 0);
            bomb.setData('isSliding', false);
            (bomb.body as Phaser.Physics.Arcade.Body)?.setImmovable(true);
            this.snapBombToTileCenter(bomb, stopCol, stopRow);
          }
        }
      } else {
        // Not sliding: check conveyor drift (PHYS-03: AABB bounds check; paused during global time freeze)
        const bBelt = !this.isTimeFrozen ? this.getConveyorAt(bRow, bCol) : undefined;
        if (bBelt) {
          const drift = CONVEYOR_DRIFT_SPEED * (delta / 1000);
          const nextX = bomb.x + bBelt.dirX * drift;
          const nextY = bomb.y + bBelt.dirY * drift;

          // Leading edge of 32x32 bomb hitbox (radius 16)
          const leadX = nextX + bBelt.dirX * 16;
          const leadY = nextY + bBelt.dirY * 16;
          const leadCol = Math.floor(leadX / TILE_SIZE);
          const leadRow = Math.floor(leadY / TILE_SIZE);

          const perpX = bBelt.dirY !== 0 ? 15 : 0;
          const perpY = bBelt.dirX !== 0 ? 15 : 0;

          // Prevent bomb stacking: check if target cell already contains another bomb (PHYS-REV-04)
          let bombBlocking = false;
          if (leadRow !== bRow || leadCol !== bCol) {
            for (let oi = 0; oi < bombsList.length; oi++) {
              const other = bombsList[oi] as Phaser.Physics.Arcade.Sprite;
              if (other !== bomb && other && other.active && Math.floor(other.y / TILE_SIZE) === leadRow && Math.floor(other.x / TILE_SIZE) === leadCol) {
                bombBlocking = true;
                break;
              }
            }
          }

          const canMove =
            !bombBlocking &&
            leadRow >= 0 && leadRow < ROWS && leadCol >= 0 && leadCol < COLS &&
            this.map[leadRow]?.[leadCol] === TILE_EMPTY &&
            this.map[Math.floor((leadY + perpY) / TILE_SIZE)]?.[Math.floor((leadX + perpX) / TILE_SIZE)] === TILE_EMPTY &&
            this.map[Math.floor((leadY - perpY) / TILE_SIZE)]?.[Math.floor((leadX - perpX) / TILE_SIZE)] === TILE_EMPTY;

          if (canMove) {
            if (typeof bomb.setPosition === 'function') {
              bomb.setPosition(nextX, nextY);
            } else {
              bomb.x = nextX;
              bomb.y = nextY;
            }
            const bBody = bomb.body as Phaser.Physics.Arcade.Body | undefined;
            if (bBody?.position) {
              bBody.position.x = nextX - (bBody.halfWidth ?? 16);
              bBody.position.y = nextY - (bBody.halfHeight ?? 16);
            }
          }
        }

        // Landmine stealth arming & proximity detonation
        if (bomb.getData('isLandmine') === true) {
          const nowMs = typeof this.time?.now === 'number' && Number.isFinite(this.time.now) ? this.time.now : _time;
          const armedAt = (bomb.getData('armedAtMs') as number) || 0;
          if (nowMs >= armedAt) {
            if (!bomb.getData('landmineArmed')) {
              bomb.setData('landmineArmed', true);
              const lmChain = bomb.getData('tweenChain') as Phaser.Tweens.TweenChain | undefined;
              if (lmChain && lmChain !== (bomb as unknown) && typeof lmChain.stop === 'function') {
                lmChain.stop();
                bomb.setData('tweenChain', undefined);
              }
              bomb.setScale?.(0.92, 0.92);
              bomb.setAlpha?.(0.28);
            }
            let enemyMineTriggered = false;
            if (this.enemies) {
              const eList = this.enemies.getChildren();
              for (let ei = 0; ei < eList.length; ei++) {
                const enemy = eList[ei] as BaseEntity;
                if (!enemy || !enemy.active || enemy.isDead) continue;
                const eDist = Phaser.Math.Distance.Between(bomb.x, bomb.y, enemy.x, enemy.y);
                const eRadius = enemy.collisionRadius || 16;
                if (
                  eDist < eRadius + 18 ||
                  (Math.floor(enemy.y / TILE_SIZE) === bRow && Math.floor(enemy.x / TILE_SIZE) === bCol)
                ) {
                  enemyMineTriggered = true;
                  break;
                }
              }
            }
            if (enemyMineTriggered) {
              this.spawnFloatingText(bomb.x, bomb.y - 20, '💥 MINE TRIGGERED!', '#f59e0b');
              this.explodeBomb(bomb, bRow, bCol);
              continue;
            }
            if (this.activeBoss) {
              const bossSt = this.activeBoss.bossState;
              const bossTargetableOnMine =
                bossSt !== BossState.DEFEATED &&
                bossSt !== BossState.INTRO &&
                bossSt !== BossState.INTERMISSION &&
                !this.isBossUntargetableOnFloor(this.activeBoss);
              if (bossTargetableOnMine) {
                const bossDist = Phaser.Math.Distance.Between(bomb.x, bomb.y, this.activeBoss.x, this.activeBoss.y);
                if (bossDist < (this.activeBoss.config.colliderRadius || 35) + 18) {
                  this.spawnFloatingText(bomb.x, bomb.y - 20, '💥 MINE TRIGGERED!', '#f59e0b');
                  if (this.activeBoss instanceof HamsterBoss && this.activeBoss.isDashing) {
                    const hamster = this.activeBoss;
                    if (!hamster.onTrapImpactResolved) {
                      hamster.onTrapImpactResolved = this._flushPendingBossTrapBomb;
                    }
                    let bId =
                      typeof bomb.getData === 'function'
                        ? (bomb.getData('id') as string | undefined)
                        : undefined;
                    if (!bId && typeof bomb.setData === 'function') {
                      bId = this.allocBombId('bomb');
                      bomb.setData('id', bId);
                    }
                    this.recordBossHitBombId(bId);
                    this.pendingBossTrapBomb = bomb;
                    this.spawnFloatingText(
                      hamster.x,
                      hamster.y - 24,
                      '🐹 HEAD-ON BOMB TRAP (3.0s STUN)!',
                      '#22d3ee'
                    );
                    hamster.onHeadOnBombCollision();
                    if (this.pendingBossTrapBomb) {
                      this._flushPendingBossTrapBomb();
                    }
                    if (
                      this.activeBoss &&
                      (this.activeBoss.bossState as BossState) === BossState.STUNNED &&
                      this.bossHUD
                    ) {
                      this.bossHUD.setHp(this.activeBoss.currentHp);
                      this.bossHUD.triggerStun(3.0, '🐹 Head-On Bomb Trap!');
                    }
                  } else {
                    this.handleBombBossCollision(bomb, bRow, bCol, false);
                  }
                  continue;
                }
              }
            }
          }
        }
      }

      // Fuse spark emission at fuse tip
      if (this.bombSparkEmitter && Math.random() < 0.35) {
        this.bombSparkEmitter.emitParticleAt(bomb.x + 9, bomb.y - 15, 1);
      }
    }

    // 8. Shield & Solar Overshield visual follow (single pooled Graphics slot with dirty-check guard)
    const hasSolarOvershield = Boolean(this.relicManager?.hasSolarShield);
    if (this.hasShield || hasSolarOvershield) {
      if (!this.shieldVisual) {
        this.shieldVisual = this.graphicsPool ? this.graphicsPool.acquire() : null;
        this.resetShieldVisualCache();
        if (this.shieldVisual) {
          this.shieldVisual.setActive(true).setVisible(true);
          const pDepth =
            RENDER_DEPTH.ENTITY_Y_BASE + this.player.y * RENDER_DEPTH.ENTITY_Y_SCALE + RENDER_DEPTH.OFFSET_SHIELD;
          this.shieldVisual.setDepth(pDepth);
          this.lastShieldRenderedDepth = pDepth;
        }
      }
      if (
        this.shieldVisual &&
        (this.player.x !== this.lastShieldDrawX ||
          this.player.y !== this.lastShieldDrawY ||
          this.hasShield !== this.lastShieldDrawBubble ||
          hasSolarOvershield !== this.lastShieldDrawSolar)
      ) {
        this.lastShieldDrawX = this.player.x;
        this.lastShieldDrawY = this.player.y;
        this.lastShieldDrawBubble = this.hasShield;
        this.lastShieldDrawSolar = hasSolarOvershield;
        this.shieldVisual.clear();
        if (this.hasShield) {
          this.shieldVisual.lineStyle(2, 0x38bdf8, 0.85);
          this.shieldVisual.fillStyle(0x0284c7, 0.25);
          this.shieldVisual.strokeCircle(this.player.x, this.player.y, 18);
          this.shieldVisual.fillCircle(this.player.x, this.player.y, 18);
        }
        if (hasSolarOvershield) {
          this.shieldVisual.lineStyle(2, 0xfbbf24, 0.9);
          if (!this.hasShield) {
            this.shieldVisual.fillStyle(0xf59e0b, 0.22);
            this.shieldVisual.fillCircle(this.player.x, this.player.y, 20);
          }
          this.shieldVisual.strokeCircle(this.player.x, this.player.y, 20);
        }
      }
    } else if (this.shieldVisual) {
      this.releaseShieldVisual();
    }

    // 9. Collect active bomb tiles and multi-hazard danger masks for AI path avoidance (Zero-GC persistent FlatHazardMask)
    this.persistentHazardMask.clear();
    const bombTiles = this.persistentHazardMask as unknown as Set<string>;
    for (let bi = 0; bi < bombsList.length; bi++) {
      const b = bombsList[bi] as Phaser.Physics.Arcade.Sprite;
      if (b && b.active) {
        const col = Math.floor(b.x / TILE_SIZE);
        const row = Math.floor(b.y / TILE_SIZE);
        this.persistentHazardMask.setCoord(row, col, 1);
      }
    }

    // Merge active multi-hazard danger masks into persistentHazardMask (Zero-GC)
    if (this.dynamicHazard) this.persistentHazardMask.mergeHazardMask(this.dynamicHazard.getDangerMask());
    if (this.gravityHazard) this.persistentHazardMask.mergeHazardMask(this.gravityHazard.getDangerMask());
    if (this.frostHazard) this.persistentHazardMask.mergeHazardMask(this.frostHazard.getDangerMask());
    if (this.voltHazard) this.persistentHazardMask.mergeHazardMask(this.voltHazard.getDangerMask());
    if (this.magmaHazard) this.persistentHazardMask.mergeHazardMask(this.magmaHazard.getDangerMask());
    if (this.miasmaHazard) this.persistentHazardMask.mergeHazardMask(this.miasmaHazard.getDangerMask());
    if (this.chronoHazard) this.persistentHazardMask.mergeHazardMask(this.chronoHazard.getDangerMask());
    if (this.solarHazard) this.persistentHazardMask.mergeHazardMask(this.solarHazard.getDangerMask());
    if (this.nebulaHazard) this.persistentHazardMask.mergeHazardMask(this.nebulaHazard.getDangerMask());
    if (this.abyssalHazard) this.persistentHazardMask.mergeHazardMask(this.abyssalHazard.getDangerMask());
    if (this.crisisManager?.isCrisisActive()) {
      const crisisHazards = this.crisisManager.getActiveHazardTiles();
      for (let hi = 0; hi < crisisHazards.length; hi++) {
        const hz = crisisHazards[hi];
        if (
          hz.type === HazardType.LAVA_SURFACE ||
          hz.type === HazardType.KINETIC_CRATER ||
          hz.type === HazardType.KINETIC_TARGET ||
          hz.type === HazardType.SOLAR_SWEEP ||
          hz.type === HazardType.EMP_PULSE ||
          hz.type === HazardType.VOID_CREEP ||
          hz.type === HazardType.VOID_RIFT ||
          hz.type === HazardType.PSIONIC_DISRUPTION
        ) {
          this.persistentHazardMask.setCoord(hz.r, hz.c, 1);
        }
      }
    }
    if (this.bossAttackManager) {
      for (let ti = 0; ti < this.bossAttackManager.telegraphPool.activeCount; ti++) {
        const t = this.bossAttackManager.telegraphPool.getActive(ti);
        if (t && t.active) {
          this.persistentHazardMask.setCoord(t.row, t.col, 1);
        }
      }
    }
    if (this.activeBoss instanceof SteamToyTitanBoss) {
      const titanTelegraphs = this.activeBoss.getActiveTelegraphs();
      for (let ti = 0; ti < titanTelegraphs.length; ti++) {
        const t = titanTelegraphs[ti];
        if (t && t.active) {
          this.persistentHazardMask.setCoord(t.row, t.col, 1);
        }
      }
    } else if (this.activeBoss instanceof HamsterBoss && this.activeBoss.isReving) {
      const baseCol = Math.max(1, Math.min(COLS - 2, Math.floor(this.activeBoss.x / TILE_SIZE)));
      const baseRow = Math.max(1, Math.min(ROWS - 2, Math.floor(this.activeBoss.y / TILE_SIZE)));
      for (let step = 1; step <= 4; step++) {
        const wc = baseCol + this.activeBoss.dashDirection.x * step;
        const wr = baseRow + this.activeBoss.dashDirection.y * step;
        if (wr <= 0 || wr >= ROWS - 1 || wc <= 0 || wc >= COLS - 1) break;
        this.persistentHazardMask.setCoord(wr, wc, 1);
      }
    } else if (this.activeBoss instanceof QueenBeeBoss && this.activeBoss.isDiving) {
      const dr = Math.floor(this.activeBoss.targetDiveY / TILE_SIZE);
      const dc = Math.floor(this.activeBoss.targetDiveX / TILE_SIZE);
      if (dr >= 0 && dr < ROWS && dc >= 0 && dc < COLS) {
        this.persistentHazardMask.setCoord(dr, dc, 1);
      }
    } else if (this.activeBoss instanceof GummyBearBoss && this.activeBoss.isAirborne) {
      const lr = Math.floor(this.activeBoss.targetLandingY / TILE_SIZE);
      const lc = Math.floor(this.activeBoss.targetLandingX / TILE_SIZE);
      if (lr >= 0 && lr < ROWS && lc >= 0 && lc < COLS) {
        this.persistentHazardMask.setCoord(lr, lc, 1);
      }
    } else if (this.activeBoss instanceof MutantFloraBoss) {
      for (let ri = 0; ri < this.activeBoss.rootPool.activeCount; ri++) {
        const root = this.activeBoss.rootPool.getActive(ri);
        if (root && root.active) {
          const rr = Math.floor(root.y / TILE_SIZE);
          const rc = Math.floor(root.x / TILE_SIZE);
          if (rr >= 0 && rr < ROWS && rc >= 0 && rc < COLS) {
            this.persistentHazardMask.setCoord(rr, rc, 1);
          }
        }
      }
    }

    // 9b. Decay & render active Poison Mist clouds (Zero-GC Float32Array pass)
    this.updateAndRenderPoisonMist(delta);

    // 10. Update enemies, neutrals, and allies with advanced AI
    const enemiesList = this.enemies.getChildren();
    if (!this.isTimeFrozen) {
      for (let ei = 0; ei < enemiesList.length; ei++) {
        const child = enemiesList[ei] as Phaser.GameObjects.GameObject;
        if (child && child.active) {
          const enemyTarget: Phaser.Physics.Arcade.Sprite | null =
            child instanceof BaseEntity &&
            child.tauntTarget &&
            child.tauntTarget.active &&
            !child.tauntTarget.isDead &&
            _time < child.tauntedUntil
              ? child.tauntTarget
              : this.isCloaked
                ? null
                : this.player;
          if (child instanceof ChaserEnemy) {
            const cb = ((child as unknown as { _dropBombCb?: (r: number, c: number, fuseMs?: number) => boolean })._dropBombCb ??= (r, c, fuseMs) => {
              return this.placeEnemyBomb(child, r, c, child.bombPower, fuseMs);
            });
            child.updateAI(
              delta,
              _time,
              enemyTarget,
              this.map,
              bombTiles,
              cb
            );
          } else if (child instanceof BomberEnemy) {
            const cb = ((child as unknown as { _dropBombCb?: (r: number, c: number, fuseMs?: number) => boolean })._dropBombCb ??= (r, c, fuseMs) => {
              return this.placeEnemyBomb(child, r, c, child.bombPower, fuseMs);
            });
            child.updateAI(
              delta,
              _time,
              enemyTarget,
              this.map,
              bombTiles,
              cb
            );
          } else if (child instanceof TankEnemy) {
            const destroyCb = ((child as unknown as { _destroyBlockCb?: (r: number, c: number) => void })._destroyBlockCb ??= (r, c) => this.destroyBlock(r, c));
            const stompCb = ((child as unknown as { _stompSlowCb?: (slowPct: number, durationMs: number) => void })._stompSlowCb ??= (slowPct, durationMs) => this.applyStompSlow(slowPct, durationMs));
            child.updateAI(
              delta,
              _time,
              enemyTarget,
              this.map,
              bombTiles,
              destroyCb,
              stompCb
            );
          } else if (child instanceof GhostEnemy) {
            child.updateAI(delta, _time, enemyTarget, this.map, bombTiles);
          } else if (child instanceof SplitterEnemy || child instanceof MiniSplitterEnemy) {
            child.updateAI(delta, _time, enemyTarget, this.map, bombTiles);
          } else if (
            'updateAI' in child &&
            typeof (child as unknown as { updateAI: (delta: number, time: number, p: Phaser.Physics.Arcade.Sprite | null, m: number[][], b: Set<string>) => void }).updateAI === 'function'
          ) {
            (child as unknown as { updateAI: (delta: number, time: number, p: Phaser.Physics.Arcade.Sprite | null, m: number[][], b: Set<string>) => void }).updateAI(
              delta,
              _time,
              enemyTarget,
              this.map,
              bombTiles
            );
          } else if (child instanceof BaseEntity) {
            child.updateEntity(delta, _time);
          }
        }
      }

      if (this.neutrals) {
        const neutralsList = this.neutrals.getChildren();
        for (let ni = 0; ni < neutralsList.length; ni++) {
          const child = neutralsList[ni] as Phaser.GameObjects.GameObject;
          if (child && child.active) {
            if (child instanceof MerchantNPC) {
              child.updateAI(delta, _time, this.player, this.map, bombTiles);
            } else if (child instanceof CritterNPC) {
              child.updateAI(delta, _time, this.map);
            } else if (child instanceof BaseEntity) {
              child.updateEntity(delta, _time);
            }
          }
        }
      }
    } else {
      for (let ei = 0; ei < enemiesList.length; ei++) {
        const enemy = enemiesList[ei] as Phaser.Physics.Arcade.Sprite;
        if (enemy && enemy.active && enemy.body) {
          enemy.setVelocity(0, 0);
        }
      }
      if (this.neutrals) {
        const neutralsList = this.neutrals.getChildren();
        for (let ni = 0; ni < neutralsList.length; ni++) {
          const n = neutralsList[ni] as Phaser.Physics.Arcade.Sprite;
          if (n && n.active && n.body) {
            n.setVelocity(0, 0);
          }
        }
      }
    }

    // Player companion allies continue assisting smoothly regardless of player TIME_FREEZE / CHRONO_FREEZE
    if (this.allies) {
      this.scratchActiveEnemies.length = 0;
      for (let ei = 0; ei < enemiesList.length; ei++) {
        const c = enemiesList[ei];
        if (c && c.active && c instanceof BaseEntity) {
          this.scratchActiveEnemies.push(c);
        }
      }

      this.scratchActiveItems.length = 0;
      const itemChildren = this.items.getChildren();
      for (let ii = 0; ii < itemChildren.length; ii++) {
        const c = itemChildren[ii] as Phaser.Physics.Arcade.Sprite;
        if (c && c.active) {
          this.scratchActiveItems.push(c);
        }
      }
      const activeEnemies = this.scratchActiveEnemies;
      const activeItems = this.scratchActiveItems;

      const alliesList = this.allies.getChildren();
      for (let ai = 0; ai < alliesList.length; ai++) {
        const child = alliesList[ai] as Phaser.GameObjects.GameObject;
        if (child && child.active) {
          if (child instanceof MiniBomberAlly) {
            const placeBombCb = ((child as unknown as { _placeBombCb?: (r: number, c: number, power: number) => boolean })._placeBombCb ??= (r, c, power) => {
              return this.placeAllyBomb(child, r, c, power);
            });
            child.updateAI(delta, _time, this.player, this.map, bombTiles, placeBombCb);
          } else if (child instanceof PetDroneAlly) {
            child.updateAI(delta, _time, this.player, activeItems, activeEnemies);
          } else if (child instanceof ShieldGuardAlly) {
            child.updateAI(delta, _time, this.player, this.playerFacing, activeEnemies);
          } else if (child instanceof BaseEntity) {
            child.updateEntity(delta, _time);
          }
        }
      }
      this.scratchActiveEnemies.length = 0;
      this.scratchActiveItems.length = 0;
    }

    // 10b. Continuous 2.5D dynamic Y-sorting & OverheadUIManager declutter pass
    if (this.player && this.player.active) {
      const playerBaseDepth =
        RENDER_DEPTH.ENTITY_Y_BASE + this.player.y * RENDER_DEPTH.ENTITY_Y_SCALE;
      const playerSpriteDepth = playerBaseDepth + RENDER_DEPTH.OFFSET_SPRITE;
      if (this.player.depth !== playerSpriteDepth) {
        this.player.setDepth(playerSpriteDepth);
      }
      if (this.shieldVisual && this.shieldVisual.active) {
        const shieldDepth = playerBaseDepth + RENDER_DEPTH.OFFSET_SHIELD;
        if (this.lastShieldRenderedDepth !== shieldDepth) {
          this.lastShieldRenderedDepth = shieldDepth;
          this.shieldVisual.setDepth(shieldDepth);
        }
      }
    }

    this.scratchActiveEntities.length = 0;
    this.collectActiveEntitiesFromGroup(this.enemies);
    this.collectActiveEntitiesFromGroup(this.allies);
    this.collectActiveEntitiesFromGroup(this.neutrals);

    // Physical spatial separation pass across active dynamic entities
    if (this.scratchActiveEntities.length > 1) {
      this.scratchSeparationOptions.map = this.map;
      resolveEntitySeparation(this.scratchActiveEntities, this.scratchSeparationOptions);
    }

    if (this.overheadUIManager) {
      this.overheadUIManager.update(this.scratchActiveEntities, this.player, delta);
    }
    this.scratchActiveEntities.length = 0;

    // 10.5 Update Relic Manager (ARCH-RELIC-01)
    if (this.relicManager) {
      const pCol = Math.floor(this.player.x / TILE_SIZE);
      const pRow = Math.floor(this.player.y / TILE_SIZE);
      const north = pRow > 0 && this.map[pRow - 1]?.[pCol] === TILE_EMPTY;
      const south = pRow < ROWS - 1 && this.map[pRow + 1]?.[pCol] === TILE_EMPTY;
      const west = pCol > 0 && this.map[pRow]?.[pCol - 1] === TILE_EMPTY;
      const east = pCol < COLS - 1 && this.map[pRow]?.[pCol + 1] === TILE_EMPTY;
      const isOpenCorridor = (north && south) || (west && east);

      const relicNowMs =
        typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
          ? this.time.now
          : Date.now();
      const relicRes = this.relicManager.update(delta, relicNowMs, this.matchSecondsRemaining ?? 60, isOpenCorridor);
      if (relicRes.solarShieldGranted) {
        if (this.player) {
          this.spawnFloatingText(this.player.x, this.player.y - 20, '☀️ SOLAR OVERSHIELD!', '#fbbf24');
        }
        this.emitStatsUpdate();
      }
      if (relicRes.applyEnemySlow && this.enemies) {
        const eChildren = this.enemies.getChildren();
        for (let ei = 0; ei < eChildren.length; ei++) {
          const enemy = eChildren[ei] as BaseEntity;
          if (enemy && enemy.active && !enemy.isDead && typeof enemy.applySpeedMultiplier === 'function') {
            enemy.applySpeedMultiplier(relicRes.slowRatio, 200);
          }
        }
      }
    }

    // 11. Update Active Boss & Telegraphs
    if (this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED) {
      if (this.activeBoss instanceof SteamToyTitanBoss) {
        this.activeBoss.setClockworkCrisis(
          Boolean(
            this.crisisManager?.isCrisisActive() &&
              this.crisisManager.getCurrentCrisisType() === CrisisType.CLOCKWORK_REBELLION
          )
        );
      }
      if (this.activeBoss instanceof GummyBearBoss) {
        if (!this.activeBoss.landingBombCheck) {
          this.activeBoss.landingBombCheck = this._gummyLandingBombCheck;
        }
        if (!this.activeBoss.onTrapImpactResolved) {
          this.activeBoss.onTrapImpactResolved = this._flushPendingBossTrapBomb;
        }
        if (!this.activeBoss.attackManager) {
          if (!this.bossAttackManager) {
            this.bossAttackManager = new BossAttackManager();
          }
          this.activeBoss.attackManager = this.bossAttackManager;
        }
      }
      if (this.activeBoss instanceof HamsterBoss) {
        if (!this.activeBoss.headOnBombCheck) {
          this.activeBoss.headOnBombCheck = this._hamsterHeadOnBombCheck;
        }
        if (!this.activeBoss.onTrapImpactResolved) {
          this.activeBoss.onTrapImpactResolved = this._flushPendingBossTrapBomb;
        }
        if (!this.activeBoss.attackManager) {
          if (!this.bossAttackManager) {
            this.bossAttackManager = new BossAttackManager();
          }
          this.activeBoss.attackManager = this.bossAttackManager;
        }
      }
      if (this.activeBoss instanceof QueenBeeBoss) {
        if (!this.activeBoss.diveCraterBombCheck) {
          this.activeBoss.diveCraterBombCheck = this._queenDiveCraterBombCheck;
        }
        if (!this.activeBoss.onTrapImpactResolved) {
          this.activeBoss.onTrapImpactResolved = this._flushPendingBossTrapBomb;
        }
        if (!this.activeBoss.attackManager) {
          if (!this.bossAttackManager) {
            this.bossAttackManager = new BossAttackManager();
          }
          this.activeBoss.attackManager = this.bossAttackManager;
        }
      }
      if (this.activeBoss instanceof MutantFloraBoss && !this.activeBoss.attackManager) {
        if (!this.bossAttackManager) {
          this.bossAttackManager = new BossAttackManager();
        }
        this.activeBoss.attackManager = this.bossAttackManager;
      }

      this.activeBoss.update(delta, this.player.x, this.player.y);
      if (this.pendingBossTrapBomb) {
        this._flushPendingBossTrapBomb();
      }

      if (this.activeBoss) {
        if (this.activeBoss instanceof GummyBearBoss && this.activeBoss.pendingCubSpawns > 0) {
          const pendingCubs = this.activeBoss.consumePendingCubSpawns();
          this.spawnGummyBossCubs(this.activeBoss, pendingCubs);
        }

        if (this.bossHUD && !this.bossHUD.getState().isStunned && this.activeBoss.bossState === BossState.STUNNED) {
        if (this.activeBoss instanceof GummyBearBoss && this.activeBoss.stunTimerMs >= 3900) {
          this.bossHUD.setHp(this.activeBoss.currentHp);
          this.bossHUD.triggerStun(4.0, '👑 Masterplay Landing Lure!');
        } else if (this.activeBoss instanceof GummyBearBoss && this.activeBoss.stunTimerMs >= 2100) {
          this.bossHUD.setHp(this.activeBoss.currentHp);
          this.bossHUD.triggerStun(2.2, '🍮 Sugar Crush Pancake Stun!');
        } else if (this.activeBoss instanceof HamsterBoss && this.activeBoss.stunTimerMs >= 2900) {
          this.bossHUD.setHp(this.activeBoss.currentHp);
          this.bossHUD.triggerStun(3.0, '🐹 Head-On Bomb Trap!');
        } else if (this.activeBoss instanceof QueenBeeBoss && this.activeBoss.stunTimerMs >= 3400) {
          this.bossHUD.setHp(this.activeBoss.currentHp);
          this.bossHUD.triggerStun(3.5, '🧁 Royal Dive Crater Trap!');
        } else if (this.activeBoss instanceof QueenBeeBoss && this.activeBoss.stunTimerMs >= 2400) {
          this.bossHUD.setHp(this.activeBoss.currentHp);
          this.bossHUD.triggerStun(2.5, '🧁 Sugar Coma Dive Stun!');
        }
      }

      if (this.activeBoss instanceof QueenBeeBoss && this.activeBoss.isFlying) {
        this.activeBoss.audio.playFlightBuzz(this.time?.now ?? Date.now());
      }

      const bossUntargetableOnFloor = this.isBossUntargetableOnFloor(this.activeBoss);
      const bossInCutscene =
        this.activeBoss.bossState === BossState.INTRO ||
        this.activeBoss.bossState === BossState.INTERMISSION ||
        (this.activeBoss.bossState as BossState) === BossState.DEFEATED;

      if (this.bossAttackManager) {
        this.bossAttackManager.update(
          delta,
          this.player.x,
          this.player.y,
          bossInCutscene ? GameScene.NOOP_PLAYER_HIT : this._onBossAttackPlayerHit
        );
      }

      // Mutant Flora active thorny roots snare slow on player contact
      if (this.activeBoss instanceof MutantFloraBoss && !bossInCutscene) {
        for (let ri = 0; ri < this.activeBoss.rootPool.activeCount; ri++) {
          const root = this.activeBoss.rootPool.getActive(ri);
          if (root && root.active && !root.isTelegraph) {
            const rdx = this.player.x - root.x;
            const rdy = this.player.y - root.y;
            if (rdx * rdx + rdy * rdy <= (root.radius + 10) * (root.radius + 10)) {
              if (!this.activeStompSlowTimer && !this.isInvulnerable && !this.isDashing) {
                this.applyStompSlow(0.35, 900);
              }
              break;
            }
          }
        }
      }

      // Boss contact damage to player (AI-BOSS-01)
      const bossRadius = this.activeBoss.config.colliderRadius || 35;
      if (!bossInCutscene && !bossUntargetableOnFloor) {
        const bossDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.activeBoss.x, this.activeBoss.y);
        if (bossDist < bossRadius + 14) {
          if (!this.isInvulnerable && !this.isAegisOverdriveActive && this.activeBoss.bossState !== BossState.STUNNED) {
            this.playerDie();
          }
        }
      }

      // Boss crater / bomb collision stun check (AI-BOSS-01 & PHYS-06: 1 hit per bombId)
      const bombsList = this.bombs.getChildren();
      if (!bossUntargetableOnFloor && (this.activeBoss.bossState as BossState) !== BossState.DEFEATED) {
        for (let bi = 0; bi < bombsList.length; bi++) {
          const bomb = bombsList[bi] as Phaser.Physics.Arcade.Sprite;
          if (bomb.active && this.activeBoss) {
            const bDist = Phaser.Math.Distance.Between(bomb.x, bomb.y, this.activeBoss.x, this.activeBoss.y);
            if (bDist < bossRadius + 16) {
              const bCol = Math.floor(bomb.x / TILE_SIZE);
              const bRow = Math.floor(bomb.y / TILE_SIZE);
              this.handleBombBossCollision(bomb, bRow, bCol, false);
            }
          }
        }
      }

      // Steam Toy Titan: Steam Vent Pressure Slow & Deflected Gear Shard Collisions
      if (this.activeBoss instanceof SteamToyTitanBoss && !bossInCutscene) {
        const titan = this.activeBoss;
        if (titan.isSteamVenting) {
          const sdx = this.player.x - titan.x;
          const sdy = this.player.y - titan.y;
          const steamR = (titan.config.colliderRadius || 42) + 46;
          if (sdx * sdx + sdy * sdy <= steamR * steamR) {
            if (!this.activeStompSlowTimer && !this.isInvulnerable && !this.isDashing) {
              this.applyStompSlow(0.30, 800);
            }
          }
        }
        for (let gpi = titan.gearProjectilePool.activeCount - 1; gpi >= 0; gpi--) {
          const gp = titan.gearProjectilePool.getActive(gpi);
          if (!gp || !gp.active) continue;
          const gdx = this.player.x - gp.x;
          const gdy = this.player.y - gp.y;
          if (gdx * gdx + gdy * gdy <= (gp.radius + 12) * (gp.radius + 12)) {
            const dmg = gp.damage;
            titan.gearProjectilePool.release(gp);
            this._onBossAttackPlayerHit(dmg);
            break;
          }
        }
      }

      // Steam Toy Titan: Mallet Slam Shockwave Radial Bomb Knockback & Player Hit
      if (
        this.activeBoss instanceof SteamToyTitanBoss &&
        this.activeBoss.malletImpactActive
      ) {
        const titan = this.activeBoss as SteamToyTitanBoss;
        // 1. Player shockwave single-hit damage check
        if (!titan.malletPlayerHit && !this.isInvulnerable && !this.isAegisOverdriveActive) {
          const pHit = titan.evaluatePlayerMalletHit(this.player.x, this.player.y);
          if (pHit.hit) {
            titan.malletPlayerHit = true;
            this.playerDie();
          }
        }
        // 2. Radial bomb knockback (once per slam, cardinal wall- & bomb-safe slide)
        const curSlamId = titan.malletSlamId || 1;
        for (let bi = 0; bi < bombsList.length; bi++) {
          const bomb = bombsList[bi] as Phaser.Physics.Arcade.Sprite;
          if (
            bomb &&
            bomb.active &&
            !bomb.getData('isSliding') &&
            bomb.getData('lastTitanSlamId') !== curSlamId
          ) {
            const bCol = Math.floor(bomb.x / TILE_SIZE);
            const bRow = Math.floor(bomb.y / TILE_SIZE);
            const kb = titan.checkBombKnockback(bomb.x, bomb.y, bCol, bRow, this.map);
            if (kb.shouldKnockback && kb.steps > 0 && (kb.slideVx !== 0 || kb.slideVy !== 0)) {
              bomb.setData('lastTitanSlamId', curSlamId);
              const absVx = Math.abs(kb.slideVx);
              const absVy = Math.abs(kb.slideVy);
              const primaryX = absVx >= absVy ? Math.sign(kb.slideVx) : 0;
              const primaryY = absVx >= absVy ? 0 : Math.sign(kb.slideVy);
              const secondaryX = primaryX === 0 && absVx > 1e-4 ? Math.sign(kb.slideVx) : 0;
              const secondaryY = primaryY === 0 && absVy > 1e-4 ? Math.sign(kb.slideVy) : 0;

              let dirX = 0;
              let dirY = 0;
              if (
                (primaryX !== 0 || primaryY !== 0) &&
                this.isBombKnockbackNeighborOpen(bombsList, bomb, bRow + primaryY, bCol + primaryX)
              ) {
                dirX = primaryX;
                dirY = primaryY;
              } else if (
                (secondaryX !== 0 || secondaryY !== 0) &&
                this.isBombKnockbackNeighborOpen(bombsList, bomb, bRow + secondaryY, bCol + secondaryX)
              ) {
                dirX = secondaryX;
                dirY = secondaryY;
              }

              if (dirX !== 0 || dirY !== 0) {
                const cardinalVx = dirX * SteamToyTitanBoss.BOMB_KNOCKBACK_SPEED;
                const cardinalVy = dirY * SteamToyTitanBoss.BOMB_KNOCKBACK_SPEED;
                bomb.setData('isSliding', true);
                bomb.setData('slideSpeed', SteamToyTitanBoss.BOMB_KNOCKBACK_SPEED);
                let slideDir = bomb.getData('slideDir') as { x: number; y: number } | undefined;
                if (!slideDir) {
                  slideDir = { x: dirX, y: dirY };
                  bomb.setData('slideDir', slideDir);
                } else {
                  slideDir.x = dirX;
                  slideDir.y = dirY;
                }
                (bomb.body as Phaser.Physics.Arcade.Body)?.setImmovable(false);
                bomb.setVelocity(cardinalVx, cardinalVy);
              }
            }
          }
        }
      }
      }

      // Boss Dynamic Hazard Beam Collision (Environmental Overcharge)
      if (this.activeBoss && this.dynamicHazard && this.dynamicHazard.getState() === HazardLifecycleState.ACTIVE) {
        const bossRadius = this.activeBoss.config.colliderRadius || 35;
        const minR = Math.max(0, Math.floor((this.activeBoss.y - bossRadius) / TILE_SIZE));
        const maxR = Math.min(ROWS - 1, Math.floor((this.activeBoss.y + bossRadius) / TILE_SIZE));
        const minC = Math.max(0, Math.floor((this.activeBoss.x - bossRadius) / TILE_SIZE));
        const maxC = Math.min(COLS - 1, Math.floor((this.activeBoss.x + bossRadius) / TILE_SIZE));

        let bossHit = false;
        let colResult: EnemyCollisionResult | null = null;

        const centerR = Math.floor(this.activeBoss.y / TILE_SIZE);
        const centerC = Math.floor(this.activeBoss.x / TILE_SIZE);
        const centerRes = this.dynamicHazard.checkEnemyCollision(centerR, centerC, true);
        if (centerRes.hit) {
          bossHit = true;
          colResult = centerRes;
        } else {
          for (let r = minR; r <= maxR && !bossHit; r++) {
            for (let c = minC; c <= maxC && !bossHit; c++) {
              const res = this.dynamicHazard.checkEnemyCollision(r, c, true);
              if (res.hit) {
                bossHit = true;
                colResult = res;
              }
            }
          }
        }

        if (bossHit && colResult && colResult.isStunned) {
          const dmgPct = colResult.damage || 15;
          const stunSec = colResult.stunDurationMs ? colResult.stunDurationMs / 1000 : 1.5;
          const nowMs = this.time?.now ?? Date.now();
          if (typeof this.activeBoss.takeHazardDamage === 'function') {
            const hRes = this.activeBoss.takeHazardDamage(dmgPct, stunSec, nowMs);
            if (hRes.damage > 0) {
              if (this.bossHUD) {
                this.bossHUD.triggerStun(stunSec, '⚡ Overcharge Beam Stun!');
              }
              this.spawnFloatingText(this.activeBoss.x, this.activeBoss.y - 20, colResult.floatingText || '⚡ STUNNED (1.5s)!', '#FBBF24');
              if (this.cameraTrauma) {
                this.cameraTrauma.addTrauma(0.35);
              }
              if (hRes.defeated) {
                this.handleActiveBossDefeated();
              }
            }
          } else if (this.activeBoss.bossState !== BossState.STUNNED) {
            const dmg = (this.activeBoss.maxHp * colResult.damage) / 100;
            this.activeBoss.currentHp = Math.max(0, this.activeBoss.currentHp - dmg);
            this.activeBoss.applyStun(colResult.stunDurationMs / 1000);
            if (this.bossHUD) {
              this.bossHUD.triggerStun(colResult.stunDurationMs / 1000, '⚡ Overcharge Beam Stun!');
            }
            this.spawnFloatingText(this.activeBoss.x, this.activeBoss.y - 20, colResult.floatingText || '⚡ STUNNED (1.5s)!', '#FBBF24');
            if (this.cameraTrauma) {
              this.cameraTrauma.addTrauma(0.35);
            }
            if (this.activeBoss.currentHp <= 0) {
              this.handleActiveBossDefeated();
            }
          }
        }
      }

      if (this.activeBoss) {
        if (this.telegraphEngine) {
          this.telegraphEngine.update(delta);
          this.telegraphEngine.render(_time);
        }

        if (this.bossHUD) {
          this.bossHUD.update(delta);
          this.bossHUD.setHp(this.activeBoss.currentHp);
          this.bossHUD.setBossState(this.activeBoss.bossState);
          this.bossHUD.setEnrageGauge(this.activeBoss.enrageGauge);
        }

      // Render Procedural Boss Visuals
      if (this.bossGraphics) {
        this.bossGraphics.clear();
        const radius = this.activeBoss.config.colliderRadius || 35;

        const isFlora = this.activeBoss instanceof MutantFloraBoss || this.activeBoss.config.id === 'boss_mutant_flora';
        const isTitan = this.activeBoss instanceof SteamToyTitanBoss || this.activeBoss.config.id === 'steam_toy_titan';
        const floraBoss = this.activeBoss instanceof MutantFloraBoss ? this.activeBoss : null;
        const titanBoss = this.activeBoss instanceof SteamToyTitanBoss ? this.activeBoss : null;
        const gummyBoss = this.activeBoss instanceof GummyBearBoss ? this.activeBoss : null;
        const hamsterBoss = this.activeBoss instanceof HamsterBoss ? this.activeBoss : null;
        const queenBoss = this.activeBoss instanceof QueenBeeBoss ? this.activeBoss : null;

        // 0. BossAttackManager pooled telegraphs, shockwaves, and projectiles
        if (this.bossAttackManager) {
          for (let ti = 0; ti < this.bossAttackManager.telegraphPool.activeCount; ti++) {
            const t = this.bossAttackManager.telegraphPool.getActive(ti);
            if (!t || !t.active) continue;
            const tx = t.col * TILE_SIZE;
            const ty = t.row * TILE_SIZE;
            const alpha = t.tier >= 3 ? 0.38 : t.tier === 2 ? 0.28 : 0.18;
            const col = t.tier >= 3 ? 0xef4444 : t.tier === 2 ? 0xf59e0b : 0xfde047;
            this.bossGraphics.fillStyle(col, alpha);
            this.bossGraphics.fillRect(tx + 2, ty + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            this.bossGraphics.lineStyle(1.5, col, 0.8);
            this.bossGraphics.strokeRect(tx + 2, ty + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          }
          for (let si = 0; si < this.bossAttackManager.shockwavePool.activeCount; si++) {
            const sw = this.bossAttackManager.shockwavePool.getActive(si);
            if (!sw || !sw.active) continue;
            this.bossGraphics.lineStyle(2.5, 0x10b981, 0.85);
            this.bossGraphics.strokeCircle(sw.originX, sw.originY, Math.max(6, sw.currentRadius));
          }
          for (let pi = 0; pi < this.bossAttackManager.projectilePool.activeCount; pi++) {
            const proj = this.bossAttackManager.projectilePool.getActive(pi);
            if (!proj || !proj.active) continue;
            const projColor =
              proj.type === BossProjectileType.GATLING_SEED
                ? 0xfbbf24
                : proj.type === BossProjectileType.CANDY_STINGER
                  ? 0xf472b6
                  : proj.type === BossProjectileType.EMP_MINE
                    ? 0x38bdf8
                    : proj.type === BossProjectileType.GEAR_SHARD
                      ? 0xf59e0b
                      : 0xa3e635;
            this.bossGraphics.fillStyle(projColor, 0.9);
            this.bossGraphics.fillCircle(proj.x, proj.y, Math.max(4, proj.radius));
          }
        }

        // Aerial landing / dive & dash-windup floor reticles (strictly clamped alpha in [0.18, 0.40])
        if (gummyBoss && gummyBoss.isAirborne) {
          const pulseAlpha = Math.max(0.18, Math.min(0.36, 0.27 + 0.08 * Math.sin(_time * 0.018)));
          this.bossGraphics.fillStyle(0xf43f5e, pulseAlpha);
          this.bossGraphics.fillCircle(gummyBoss.targetLandingX, gummyBoss.targetLandingY, radius);
          this.bossGraphics.lineStyle(2, 0xfbbf24, 0.85);
          this.bossGraphics.strokeCircle(gummyBoss.targetLandingX, gummyBoss.targetLandingY, radius);
        }
        if (queenBoss && queenBoss.isDiving) {
          const pulseAlpha = Math.max(0.20, Math.min(0.38, 0.29 + 0.08 * Math.sin(_time * 0.022)));
          this.bossGraphics.fillStyle(0xf59e0b, pulseAlpha);
          this.bossGraphics.fillCircle(queenBoss.targetDiveX, queenBoss.targetDiveY, radius);
          this.bossGraphics.lineStyle(2, 0xfef08a, 0.9);
          this.bossGraphics.strokeCircle(queenBoss.targetDiveX, queenBoss.targetDiveY, radius);
        }
        if (hamsterBoss && hamsterBoss.isReving) {
          const warnAlpha = Math.max(0.18, Math.min(0.36, 0.27 + 0.08 * Math.sin(_time * 0.02)));
          const baseCol = Math.max(1, Math.min(COLS - 2, Math.floor(hamsterBoss.x / TILE_SIZE)));
          const baseRow = Math.max(1, Math.min(ROWS - 2, Math.floor(hamsterBoss.y / TILE_SIZE)));
          for (let step = 1; step <= 4; step++) {
            const wc = baseCol + hamsterBoss.dashDirection.x * step;
            const wr = baseRow + hamsterBoss.dashDirection.y * step;
            if (wr <= 0 || wr >= ROWS - 1 || wc <= 0 || wc >= COLS - 1) break;
            const wx = wc * TILE_SIZE;
            const wy = wr * TILE_SIZE;
            this.bossGraphics.fillStyle(0x06b6d4, warnAlpha);
            this.bossGraphics.fillRect(wx + 2, wy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            this.bossGraphics.lineStyle(1.5, 0x22d3ee, 0.8);
            this.bossGraphics.strokeRect(wx + 2, wy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          }
        }

        // 1. Subterranean Root & Mallet Telegraph Floor Overlays (strictly clamped alpha <= 0.40)
        if (titanBoss) {
          const telegraphs = titanBoss.getActiveTelegraphs();
          for (let ti = 0; ti < telegraphs.length; ti++) {
            const t = telegraphs[ti];
            if (!t || !t.active) continue;
            const tx = t.col * TILE_SIZE;
            const ty = t.row * TILE_SIZE;
            const isRedFlash = t.tier >= 3;
            const fillColor = isRedFlash ? 0xef4444 : 0xf59e0b;
            const strokeColor = isRedFlash ? 0xfef08a : 0xfde047;
            const fillAlpha = isRedFlash
              ? Math.max(0.22, Math.min(0.40, 0.31 + 0.09 * Math.sin(_time * 0.02)))
              : Math.max(0.18, Math.min(0.34, 0.25 + 0.07 * Math.sin(_time * 0.01)));
            this.bossGraphics.fillStyle(fillColor, fillAlpha);
            this.bossGraphics.fillRect(tx + 2, ty + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            this.bossGraphics.lineStyle(2, strokeColor, 0.85);
            this.bossGraphics.strokeRect(tx + 2, ty + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          }

          for (let si = 0; si < titanBoss.shockwavePool.activeCount; si++) {
            const sw = titanBoss.shockwavePool.getActive(si);
            if (!sw || !sw.active) continue;
            this.bossGraphics.lineStyle(3, 0xfbbf24, 0.85);
            this.bossGraphics.strokeCircle(sw.originX, sw.originY, Math.max(8, sw.currentRadius));
          }

          if (titanBoss.isSteamVenting) {
            const steamR = radius + 44;
            this.bossGraphics.fillStyle(0xe2e8f0, 0.24);
            this.bossGraphics.fillCircle(titanBoss.x, titanBoss.y, steamR);
            this.bossGraphics.lineStyle(2, 0xf8fafc, 0.75);
            this.bossGraphics.strokeCircle(titanBoss.x, titanBoss.y, steamR);
          }

          for (let gpi = 0; gpi < titanBoss.gearProjectilePool.activeCount; gpi++) {
            const gp = titanBoss.gearProjectilePool.getActive(gpi);
            if (!gp || !gp.active) continue;
            this.bossGraphics.fillStyle(0xfbbf24, 0.92);
            this.bossGraphics.fillCircle(gp.x, gp.y, Math.max(5, gp.radius));
            this.bossGraphics.lineStyle(1.5, 0x92400e, 0.9);
            this.bossGraphics.strokeCircle(gp.x, gp.y, Math.max(5, gp.radius));
          }
        }

        if (floraBoss) {
          for (let ri = 0; ri < floraBoss.rootPool.activeCount; ri++) {
            const root = floraBoss.rootPool.getActive(ri);
            if (!root || !root.active) continue;
            if (root.isTelegraph) {
              const pulseAlpha = Math.max(0.18, Math.min(0.36, 0.27 + 0.08 * Math.sin(_time * 0.014)));
              this.bossGraphics.fillStyle(0xd97706, pulseAlpha);
              this.bossGraphics.fillCircle(root.x, root.y, root.radius);
              this.bossGraphics.lineStyle(2, 0xfbbf24, 0.8);
              this.bossGraphics.strokeCircle(root.x, root.y, root.radius);
            } else {
              this.bossGraphics.fillStyle(0x065f46, 0.36);
              this.bossGraphics.fillCircle(root.x, root.y, root.radius);
              this.bossGraphics.lineStyle(2.5, 0x10b981, 0.9);
              this.bossGraphics.strokeCircle(root.x, root.y, root.radius);
            }
          }
        }

        if (floraBoss && floraBoss.isUnderground) {
          // Burrowed earthen tremor ring while underground
          this.bossGraphics.fillStyle(0x78350f, 0.32);
          this.bossGraphics.fillCircle(this.activeBoss.x, this.activeBoss.y, radius * 0.85);
          this.bossGraphics.lineStyle(2, 0xd97706, 0.75);
          this.bossGraphics.strokeCircle(this.activeBoss.x, this.activeBoss.y, radius * 0.85);
        } else {
          const elevOffset =
            gummyBoss && gummyBoss.isAirborne
              ? Math.min(48, gummyBoss.leapElevation * 0.5)
              : queenBoss && queenBoss.isFlying
                ? Math.min(36, Math.max(0, queenBoss.altitude) * 0.55)
                : 0;
          const drawY = this.activeBoss.y - elevOffset;

          if (elevOffset > 0) {
            this.bossGraphics.fillStyle(0x000000, 0.32);
            this.bossGraphics.fillCircle(this.activeBoss.x, this.activeBoss.y, Math.max(14, radius - elevOffset * 0.25));
          }

          // Outer glow / aura
          const themeColor =
            this.activeBoss.bossState === BossState.ENRAGED
              ? 0xff0044
              : this.activeBoss.bossState === BossState.STUNNED
                ? 0xf59e0b
                : isFlora
                  ? 0x10b981
                  : isTitan
                    ? 0xd97706
                    : 0x9333ea;

          this.bossGraphics.fillStyle(themeColor, 0.3);
          this.bossGraphics.fillCircle(this.activeBoss.x, drawY, radius + 8);

          // Mutant Flora Bloom Petals
          if (isFlora) {
            this.bossGraphics.fillStyle(0xf43f5e, 0.65);
            for (let p = 0; p < 6; p++) {
              const pAngle = (_time / 800) + (p * Math.PI / 3);
              const px = this.activeBoss.x + Math.cos(pAngle) * (radius + 6);
              const py = drawY + Math.sin(pAngle) * (radius + 6);
              this.bossGraphics.fillCircle(px, py, 7);
            }
          }

          // Core body
          this.bossGraphics.fillStyle(themeColor, 0.9);
          this.bossGraphics.fillCircle(this.activeBoss.x, drawY, radius);

          if (isFlora) {
            // Emerald Core Center
            this.bossGraphics.fillStyle(0x059669, 0.95);
            this.bossGraphics.fillCircle(this.activeBoss.x, drawY, radius - 8);
          } else if (titanBoss) {
            // Brass Boiler Core & Frontal Gear Shield Arc
            this.bossGraphics.fillStyle(0x92400e, 0.95);
            this.bossGraphics.fillCircle(this.activeBoss.x, drawY, radius - 10);
            if (titanBoss.gearShieldActive) {
              const facingAngle = titanBoss.getFacingAngle();
              const shieldR = radius + 10;
              this.bossGraphics.lineStyle(4, 0xfbbf24, 0.95);
              let prevX = this.activeBoss.x + Math.cos(facingAngle - Math.PI / 3) * shieldR;
              let prevY = drawY + Math.sin(facingAngle - Math.PI / 3) * shieldR;
              for (let seg = 1; seg <= 6; seg++) {
                const a = facingAngle - Math.PI / 3 + (seg * (2 * Math.PI)) / 18;
                const nx = this.activeBoss.x + Math.cos(a) * shieldR;
                const ny = drawY + Math.sin(a) * shieldR;
                this.bossGraphics.lineBetween(prevX, prevY, nx, ny);
                prevX = nx;
                prevY = ny;
              }
            }
          } else if (queenBoss && queenBoss.activeShieldCount > 0) {
            // Orbiting Sugar Hive Shields
            this.bossGraphics.fillStyle(0xfef08a, 0.92);
            for (let si = 0; si < queenBoss.activeShieldCount; si++) {
              const sAngle = queenBoss.shieldRotationRad + (si * Math.PI * 2) / queenBoss.maxShields;
              const sx = this.activeBoss.x + Math.cos(sAngle) * (radius + 10);
              const sy = drawY + Math.sin(sAngle) * (radius + 10);
              this.bossGraphics.fillCircle(sx, sy, 6);
            }
          } else if (hamsterBoss) {
            // Gyro-sphere cyan kinetic rim
            this.bossGraphics.lineStyle(3, 0x22d3ee, hamsterBoss.isDashing ? 1.0 : 0.75);
            this.bossGraphics.strokeCircle(this.activeBoss.x, drawY, radius + 4);
          }

          // Health ring / border
          this.bossGraphics.lineStyle(3, 0xffffff, 0.8);
          this.bossGraphics.strokeCircle(this.activeBoss.x, drawY, radius);

          // Stun Stars if stunned
          if (this.activeBoss.bossState === BossState.STUNNED) {
            this.bossGraphics.fillStyle(0xfff500, 1.0);
            for (let i = 0; i < 3; i++) {
              const starAngle = _time / 200 + (i * (Math.PI * 2)) / 3;
              const sx = this.activeBoss.x + Math.cos(starAngle) * (radius + 12);
              const sy = drawY - 10 + Math.sin(starAngle) * 8;
              this.bossGraphics.fillCircle(sx, sy, 4);
            }
          }
        }
      }

      // Render Procedural Multi-Phase Boss Phase Bars with proper depth and zero visual occlusion
      if (this.bossPhaseBarGraphics) {
        this.bossPhaseBarGraphics.clear();
        if (this.bossHUD && (this.activeBoss.bossState as unknown as string) !== 'DEFEATED') {
          const hudState = this.bossHUD.getState();
          const segments = hudState.phaseHpSegments;
          if (segments && segments.length > 0) {
            const barWidth = 64;
            const barHeight = 6;
            const radius = this.activeBoss.config.colliderRadius || 35;
            const barX = this.activeBoss.x - barWidth / 2;
            const barY = this.activeBoss.y - radius - 24;

            // Container background
            this.bossPhaseBarGraphics.fillStyle(0x0b1329, 0.90);
            this.bossPhaseBarGraphics.fillRect(barX - 2, barY - 2, barWidth + 4, barHeight + 4);

            // Container border (danger red if enraged, amber if stunned, slate otherwise)
            const borderColor =
              this.activeBoss.bossState === BossState.ENRAGED
                ? 0xff0044
                : this.activeBoss.bossState === BossState.STUNNED
                  ? 0xf59e0b
                  : 0x475569;
            this.bossPhaseBarGraphics.lineStyle(1.5, borderColor, 0.95);
            this.bossPhaseBarGraphics.strokeRect(barX - 2, barY - 2, barWidth + 4, barHeight + 4);

            // Phase Segment Bars
            const numSegments = segments.length;
            const gap = 2;
            const totalGaps = (numSegments - 1) * gap;
            const segmentWidth = (barWidth - totalGaps) / numSegments;

            let curX = barX;
            for (let idx = 0; idx < numSegments; idx++) {
              const segMax = Math.max(1, segments[idx]);
              const isDepleted = idx > hudState.activeSegmentIndex;
              const isCurrent = idx === hudState.activeSegmentIndex;
              const segPct = isDepleted
                ? 0
                : isCurrent
                  ? Math.max(0, Math.min(1, hudState.activeSegmentHp / segMax))
                  : 1;

              // Segment slot background
              this.bossPhaseBarGraphics.fillStyle(0x1e293b, 0.85);
              this.bossPhaseBarGraphics.fillRect(curX, barY, segmentWidth, barHeight);

              // Segment fill
              if (segPct > 0) {
                const segFillColor = isCurrent
                  ? (this.activeBoss.bossState === BossState.ENRAGED ? 0xff1144 : 0x10b981)
                  : 0x3b82f6;
                this.bossPhaseBarGraphics.fillStyle(segFillColor, 1.0);
                this.bossPhaseBarGraphics.fillRect(curX, barY, segmentWidth * segPct, barHeight);
              }

              // Segment divider line if not last
              if (idx < numSegments - 1) {
                this.bossPhaseBarGraphics.lineStyle(1, 0x000000, 0.85);
                this.bossPhaseBarGraphics.lineBetween(
                  curX + segmentWidth + gap / 2,
                  barY - 1,
                  curX + segmentWidth + gap / 2,
                  barY + barHeight + 1
                );
              }

              curX += segmentWidth + gap;
            }
          }
        }
      }

        // Defeat check
        if (this.activeBoss.currentHp <= 0 || this.activeBoss.getState() === BossState.DEFEATED) {
          this.handleActiveBossDefeated();
        }
      }
    } else if (this.activeBoss && (this.activeBoss.currentHp <= 0 || this.activeBoss.bossState === BossState.DEFEATED)) {
      this.handleActiveBossDefeated();
    }

    // 12. Update Crisis Subsystem & Live Arena Mechanics
    if (this.crisisManager && this.crisisManager.getActiveCrisis()) {
      const activeCrisis = this.crisisManager.getActiveCrisis();
      if (activeCrisis && activeCrisis.getStage() !== CrisisStage.INACTIVE) {
        const pRow = Math.floor(this.player.y / TILE_SIZE);
        const pCol = Math.floor(this.player.x / TILE_SIZE);
        this.scratchPlayerPos.r = pRow;
        this.scratchPlayerPos.c = pCol;
        this.scratchPlayerPos.x = this.player.x;
        this.scratchPlayerPos.y = this.player.y;
        this.crisisManager.update(delta, this.scratchPlayerPos);
        if (this.situationLog) {
          this.situationLog.updateFromCrisisManager(this.crisisManager, Date.now());
        }

        const curStage = activeCrisis.getStage();

        // Live Crisis Arena Interactions (Zero-GC indexed passes)
        if (activeCrisis instanceof ClockworkCrisis) {
          if (
            (curStage === CrisisStage.OUTBREAK || curStage === CrisisStage.CLIMAX) &&
            activeCrisis.bonusBombSlotsGranted &&
            this.crisisBonusBombSlotsApplied === 0
          ) {
            this.maxBombs += 3;
            this.crisisBonusBombSlotsApplied = 3;
            this.emitStatsUpdate();
          } else if (
            (!activeCrisis.bonusBombSlotsGranted ||
              curStage === CrisisStage.RESOLVED ||
              curStage === CrisisStage.FAILED) &&
            this.crisisBonusBombSlotsApplied > 0
          ) {
            this.clearCrisisBonusBombs();
            this.emitStatsUpdate();
          }

          if (activeCrisis.totalEmpPulsesFired < this.lastHandledEmpPulseCount) {
            this.lastHandledEmpPulseCount = 0;
          }
          if (activeCrisis.totalEmpPulsesFired > this.lastHandledEmpPulseCount) {
            this.lastHandledEmpPulseCount = activeCrisis.totalEmpPulsesFired;
            if (this.bombs) {
              const bChildren = this.bombs.getChildren();
              for (let bi = 0; bi < bChildren.length; bi++) {
                const b = bChildren[bi] as Phaser.Physics.Arcade.Sprite | undefined;
                if (!b || !b.active) continue;
                const ft = b.getData?.('fuseTimer') as { getRemaining?: () => number } | undefined;
                const remMs =
                  typeof ft?.getRemaining === 'function' ? Math.max(0, ft.getRemaining()) : 2000;
                const empRes = activeCrisis.evaluateBombEmpInteraction(remMs);
                if (empRes.action === 'detonate') {
                  this.explodeBomb(b, Math.floor(b.y / TILE_SIZE), Math.floor(b.x / TILE_SIZE));
                } else {
                  this.disarmActiveBomb(b);
                }
              }
            }
          }
        } else {
          this.clearCrisisBonusBombs();
          this.lastHandledEmpPulseCount = 0;
        }

        if (activeCrisis instanceof SolarFlareCrisis && activeCrisis.isCmeSweeping) {
          if (this.bombs) {
            const bChildren = this.bombs.getChildren();
            for (let bi = 0; bi < bChildren.length; bi++) {
              const b = bChildren[bi] as Phaser.Physics.Arcade.Sprite | undefined;
              if (!b || !b.active) continue;
              const br = Math.floor(b.y / TILE_SIZE);
              const bc = Math.floor(b.x / TILE_SIZE);
              if (activeCrisis.flashIgniteBomb(br, bc)) {
                this.spawnFloatingText(b.x, b.y - 20, '☀️ FLASH IGNITED!', '#facc15');
                this.explodeBomb(b, br, bc);
              }
            }
          }
          if (
            !this.isGameOver &&
            !this.isInvulnerable &&
            !this.isDashing &&
            !this.isAegisOverdriveActive &&
            !activeCrisis.isTileShelteredFromFlare(pRow, pCol)
          ) {
            this.spawnFloatingText(this.player.x, this.player.y - 16, '☀️ CORONAL FLARE!', '#f59e0b');
            this.playerDie();
          }
        } else if (activeCrisis instanceof LavaCrisis) {
          if (this.items) {
            const iChildren = this.items.getChildren();
            const nowMs = this.time?.now ?? Date.now();
            for (let ii = 0; ii < iChildren.length; ii++) {
              const item = iChildren[ii] as Phaser.Physics.Arcade.Sprite | undefined;
              if (!item || !item.active) continue;
              const ir = Math.floor(item.y / TILE_SIZE);
              const ic = Math.floor(item.x / TILE_SIZE);
              if (activeCrisis.shouldIncinerateEntity(ir, ic)) {
                const spawnTime = (item.getData?.('spawnTime') as number) || 0;
                if (!isItemProtectedFromExplosion(spawnTime, nowMs)) {
                  this.releaseItemAuxVisuals(item);
                  this.safeDisableSpriteBody(item);
                }
              }
            }
          }
          if (this.bombs) {
            const bChildren = this.bombs.getChildren();
            for (let bi = 0; bi < bChildren.length; bi++) {
              const b = bChildren[bi] as Phaser.Physics.Arcade.Sprite | undefined;
              if (!b || !b.active) continue;
              const br = Math.floor(b.y / TILE_SIZE);
              const bc = Math.floor(b.x / TILE_SIZE);
              if (activeCrisis.shouldIncinerateEntity(br, bc)) {
                this.explodeBomb(b, br, bc);
              }
            }
          }
          if (
            !this.isGameOver &&
            !this.isInvulnerable &&
            !this.isDashing &&
            !this.isAegisOverdriveActive &&
            activeCrisis.shouldIncinerateEntity(pRow, pCol)
          ) {
            this.spawnFloatingText(this.player.x, this.player.y - 16, '🌋 MOLTEN LAVA!', '#ef4444');
            this.playerDie();
          }
        } else if (
          activeCrisis instanceof VoidCrisis &&
          (curStage === CrisisStage.OUTBREAK || curStage === CrisisStage.CLIMAX)
        ) {
          if (
            !this.isGameOver &&
            !this.isInvulnerable &&
            !this.isDashing &&
            !this.isAegisOverdriveActive
          ) {
            if (
              activeCrisis.avatarSpawned &&
              activeCrisis.avatarHp > 0 &&
              activeCrisis.avatarShieldActive &&
              pRow === 6 &&
              pCol === 7
            ) {
              this.spawnFloatingText(this.player.x, this.player.y - 16, '🪐 VOID AVATAR!', '#a855f7');
              this.playerDie();
            } else {
              const pHazard = this.crisisManager.getHazardAt(pRow, pCol);
              if (
                pHazard &&
                pHazard.type === HazardType.VOID_CREEP &&
                !activeCrisis.isTileInSafeAura(pRow, pCol) &&
                !this.activeStompSlowTimer
              ) {
                this.applyStompSlow(0.35, 900);
              }
            }
          }
        } else if (
          activeCrisis instanceof PsychicCrisis &&
          (curStage === CrisisStage.OUTBREAK || curStage === CrisisStage.CLIMAX)
        ) {
          if (this.isDashing) {
            this.tryDispelPsychicAtPlayerTile(pRow, pCol);
          } else if (
            !this.isGameOver &&
            !this.isInvulnerable &&
            !this.isAegisOverdriveActive &&
            !this.hasBuff('DISTORTION_BARRIER')
          ) {
            const pHazard = this.crisisManager.getHazardAt(pRow, pCol);
            if (pHazard && pHazard.type === HazardType.PSIONIC_DISRUPTION) {
              this.applyPhaseJitter(1800);
            }
          }
        } else if (
          !this.isGameOver &&
          !this.isInvulnerable &&
          !this.isDashing &&
          !this.isAegisOverdriveActive
        ) {
          const pHazard = this.crisisManager.getHazardAt(pRow, pCol);
          if (pHazard && pHazard.type === HazardType.KINETIC_CRATER && pHazard.intensity >= 1.0) {
            this.spawnFloatingText(this.player.x, this.player.y - 16, '☄️ KINETIC IMPACT!', '#f43f5e');
            this.playerDie();
          }
        }

        // Edge-triggered reward when crisis resolves
        if (curStage === CrisisStage.RESOLVED && !this.hasRewardedActiveCrisis) {
          this.hasRewardedActiveCrisis = true;
          this.clearCrisisBonusBombs();
          const currentCrisisType = activeCrisis.id;
          const reward = this.crisisManager.getCrisisReward(currentCrisisType);
          this.score += reward.scoreAwarded;
          this.starCandies = (this.starCandies || 0) + reward.starCandies;
          this.cosmicEssence = (this.cosmicEssence || 0) + reward.cosmicEssence;

          // Award relic if not already discovered (auto-equip if a relic slot is available)
          if (this.relicManager && reward.relicReward) {
            this.relicManager.discoverRelic(reward.relicReward);
            if (this.relicManager.getEquippedCount() < this.relicManager.getMaxSlots()) {
              this.relicManager.equipRelic(reward.relicReward);
            }
            this.lastEquippedRelicsPayload = this.relicManager.getEquippedRelics();
          }

          this.spawnFloatingText(
            this.player.x,
            this.player.y - 25,
            `🌟 CRISIS STABILIZED! +${reward.scoreAwarded} SCORE +${reward.starCandies} CANDY +${reward.cosmicEssence} ESSENCE${reward.relicReward ? ' 🎁 RELIC: ' + reward.relicReward : ''}`,
            '#38bdf8'
          );
          if (this.game && this.game.events) {
            if (this.hasGameEventListener('currency-reward')) {
              this.game.events.emit('currency-reward', { starCandies: reward.starCandies, cosmicEssence: reward.cosmicEssence });
            }
            if (reward.relicReward && this.hasGameEventListener('relic-awarded')) {
              this.game.events.emit('relic-awarded', {
                relicId: reward.relicReward,
                crisisType: currentCrisisType,
                equippedRelics: this.relicManager ? this.relicManager.getEquippedRelics() : undefined,
              });
            }
          }

          if (this.activeGameMode === GameModeType.CRISIS_SURVIVAL && !this.isGameOver) {
            this.scheduleNextCrisisSurvivalRound(1800);
          }

          this.emitStatsUpdate();
        } else if (curStage === CrisisStage.FAILED && !this.hasFailedActiveCrisis) {
          this.hasFailedActiveCrisis = true;
          this.clearCrisisBonusBombs();
          if (!this.isGameOver && !this.isInvulnerable && !this.isAegisOverdriveActive) {
            this.spawnFloatingText(this.player.x, this.player.y - 24, '💥 CATASTROPHIC COLLAPSE!', '#ef4444');
            this.playerDie();
          }
        }

        // Render Crisis Hazard Graphics
        this.renderCrisisHazards(_time);
        this.crisisGraphicsDirty = true;
      } else {
        this.clearCrisisBonusBombs();
        if (this.crisisGraphicsDirty && this.crisisGraphics) {
          this.crisisGraphics.clear();
          this.crisisGraphicsDirty = false;
        }
      }
    } else {
      this.clearCrisisBonusBombs();
      if (this.crisisGraphicsDirty && this.crisisGraphics) {
        this.crisisGraphics.clear();
        this.crisisGraphicsDirty = false;
      }
    }

    // 13. Update Dynamic Hazard System (Quantum Spire Hazard)
    if (this.dynamicHazard && this.dynamicHazard.getState() !== HazardLifecycleState.INACTIVE) {
      this.dynamicHazard.update(delta);
      if (this.dynamicHazardAudio) {
        DynamicHazardAudio.playDynamicHazardState(
          this.dynamicHazard.getState(),
          this.dynamicHazard.getTelegraphPhase(),
          undefined,
          this.time?.now ?? Date.now()
        );
      }

      // Player Collision Check against active beam
      if (this.dynamicHazard.getState() === HazardLifecycleState.ACTIVE && !this.isGameOver) {
        const playerRow = Math.floor(this.player.y / TILE_SIZE);
        const playerCol = Math.floor(this.player.x / TILE_SIZE);
        const rawDashDiff = _time - this.dashStartTime;
        const dashElapsed = this.isDashing
          ? Number.isFinite(rawDashDiff) && rawDashDiff >= 0 && rawDashDiff <= DASH_DURATION_MS * 2
            ? rawDashDiff
            : this.dashElapsedMs
          : 0;
        const playerHit = this.dynamicHazard.checkPlayerCollision(playerRow, playerCol, this.isDashing, dashElapsed);

        if (playerHit.tunneled && playerHit.phaseShiftGranted) {
          const now = this.time?.now ?? Date.now();
          if (now - this.lastQuantumTunnelTimestampMs >= 800) {
            this.lastQuantumTunnelTimestampMs = now;
            this.grantQuantumPhaseShift();
          }
        } else if (playerHit.hit && playerHit.damage > 0 && !this.isInvulnerable) {
          this.spawnFloatingText(this.player.x, this.player.y - 14, `-${playerHit.damage} TACHYON SHEAR`, '#ef4444');
          if (this.cameraTrauma) {
            this.cameraTrauma.addTrauma(0.35);
          }
          if (playerHit.phaseJitterInflicted) {
            this.applyPhaseJitter(playerHit.jitterDurationMs);
          }
          this.playerDie();
        }

        // Enemy Collision Check against active beam
        if (this.enemies) {
          const enemiesList = this.enemies.getChildren();
          for (let i = 0; i < enemiesList.length; i++) {
            const enemy = enemiesList[i] as BaseEntity;
            if (enemy && enemy.active && !enemy.isDead) {
              const er = Math.floor(enemy.y / TILE_SIZE);
              const ec = Math.floor(enemy.x / TILE_SIZE);
              const isBoss = enemy === (this.activeBoss as unknown as BaseEntity);
              const enemyHit = this.dynamicHazard.checkEnemyCollision(er, ec, isBoss);
              if (enemyHit.hit) {
                if (enemyHit.isVaporized) {
                  if (
                    this.vaporizeMinionByHazard(
                      enemy,
                      enemyHit.damage,
                      enemyHit.scoreBonus,
                      enemyHit.ultimateChargeBonus || 5,
                      enemyHit.floatingText || '⚡ VAPORIZED!',
                      '#38BDF8',
                      10,
                      true
                    )
                  ) {
                    this.dynamicHazardAudio?.playMinionVaporization();
                  }
                } else if (enemyHit.isStunned && isBoss && this.activeBoss) {
                  this.handleBossHazardHit(enemy.x, enemy.y, 0.15, enemyHit.stunDurationMs, enemyHit.floatingText || '⚡ STUNNED (1.5s)!', '#FBBF24', 'Tachyon Stasis!');
                }
              }
            }
          }
        }
      }
    }

    // 13b. Update Frost Hazard System
    if (this.frostHazard && this.frostHazard.state !== FrostLifecycleState.DORMANT) {
      this.frostHazard.update(delta);
      if (this.frostHazardAudio && this.frostHazard.state !== this.lastFrostAudioState) {
        this.lastFrostAudioState = this.frostHazard.state;
        this.frostHazardAudio.playFrostHazardState(this.frostHazard.state, this.time?.now ?? Date.now());
      }

      if (this.frostHazard.state === FrostLifecycleState.ABSOLUTE_ZERO_BURST && !this.isGameOver) {
        // Enemy Collision Check against absolute zero burst
        let hitActiveBossInGroup = false;
        const enemiesList = this.enemies.getChildren();
        for (let i = 0; i < enemiesList.length; i++) {
          const enemy = enemiesList[i] as BaseEntity;
          if (enemy && enemy.active && !enemy.isDead) {
            const er = Math.floor(enemy.y / TILE_SIZE);
            const ec = Math.floor(enemy.x / TILE_SIZE);
            const isBoss = enemy === (this.activeBoss as unknown as BaseEntity);
            if (isBoss) hitActiveBossInGroup = true;
            const enemyHit = this.frostHazard.checkEnemyCollision(er, ec, isBoss);
            if (enemyHit.hit) {
              if (enemyHit.isShattered) {
                this.vaporizeMinionByHazard(
                  enemy,
                  enemyHit.damage,
                  enemyHit.scoreBonus,
                  enemyHit.ultimateChargeBonus,
                  enemyHit.floatingText,
                  '#38bdf8'
                );
              } else if (enemyHit.isFrozenStunned && isBoss && this.activeBoss) {
                this.handleBossHazardHit(enemy.x, enemy.y, BOSS_FROST_DAMAGE_RATIO, enemyHit.stunDurationMs, enemyHit.floatingText, '#38bdf8', 'Deep Freeze Stasis!');
              }
            }
          }
        }

        // Dedicated active boss check when boss is spawned via startBossEncounter outside enemies group
        if (!hitActiveBossInGroup && this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED && this.activeBoss.currentHp > 0) {
          const br = Math.floor(this.activeBoss.y / TILE_SIZE);
          const bc = Math.floor(this.activeBoss.x / TILE_SIZE);
          const bossHit = this.frostHazard.checkEnemyCollision(br, bc, true);
          if (bossHit.hit && bossHit.isFrozenStunned) {
            this.handleBossHazardHit(this.activeBoss.x, this.activeBoss.y, BOSS_FROST_DAMAGE_RATIO, bossHit.stunDurationMs, bossHit.floatingText, '#38bdf8', 'Deep Freeze Stasis!');
          }
        }
      }
    } else {
      this.lastFrostAudioState = FrostLifecycleState.DORMANT;
    }

    // 13c. Update Gravity Hazard System (Gravitational Singularity)
    if (this.gravityHazard && this.gravityHazard.state !== GravityLifecycleState.DORMANT) {
      this.gravityHazard.update(delta);
      if (this.gravityHazardAudio) {
        GravityHazardAudio.playGravityHazardState(this.gravityHazard.state, this.gravityHazard.getAccretionPhase(), undefined, this.time?.now ?? Date.now());
      }

      if (this.gravityHazard.state === GravityLifecycleState.SINGULARITY_BURST && !this.isGameOver) {
        let hitActiveBossInGroup = false;
        const enemiesList = this.enemies.getChildren();
        for (let i = 0; i < enemiesList.length; i++) {
          const enemy = enemiesList[i] as BaseEntity;
          if (enemy && enemy.active && !enemy.isDead) {
            const er = Math.floor(enemy.y / TILE_SIZE);
            const ec = Math.floor(enemy.x / TILE_SIZE);
            const isBoss = enemy === (this.activeBoss as unknown as BaseEntity);
            if (isBoss) hitActiveBossInGroup = true;
            const enemyHit = this.gravityHazard.checkEnemyCollision(er, ec, isBoss);
            if (enemyHit.hit) {
              if (enemyHit.isSpaghettified || enemyHit.isCrushed) {
                this.vaporizeMinionByHazard(
                  enemy,
                  enemyHit.damage,
                  enemyHit.scoreBonus ?? 0,
                  enemyHit.ultimateChargeBonus ?? 0,
                  enemyHit.floatingText || 'Spaghettified!',
                  '#a855f7'
                );
                this.gravityHazardAudio?.playMinionSpaghettification();
              } else if (enemyHit.isStunned && isBoss && this.activeBoss) {
                this.handleBossHazardHit(enemy.x, enemy.y, BOSS_GRAVITY_DAMAGE_RATIO, enemyHit.stunDurationMs, enemyHit.floatingText || 'Gravitational Stasis!', '#a855f7', 'Gravitational Stasis!');
                this.gravityHazardAudio?.playBossStasisGrounded();
              }
            }
          }
        }

        // Dedicated active boss check
        if (!hitActiveBossInGroup && this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED && this.activeBoss.currentHp > 0) {
          const br = Math.floor(this.activeBoss.y / TILE_SIZE);
          const bc = Math.floor(this.activeBoss.x / TILE_SIZE);
          const bossHit = this.gravityHazard.checkEnemyCollision(br, bc, true);
          if (bossHit.hit && bossHit.isStunned) {
            this.handleBossHazardHit(this.activeBoss.x, this.activeBoss.y, BOSS_GRAVITY_DAMAGE_RATIO, bossHit.stunDurationMs, bossHit.floatingText || 'Gravitational Stasis!', '#a855f7', 'Gravitational Stasis!');
            this.gravityHazardAudio?.playBossStasisGrounded();
          }
        }
      }

      // Check Cosmic Fusion Super-Bomb Merger
      const bombList = this.bombs.getChildren() as Array<Phaser.Physics.Arcade.Sprite & { power?: number; id?: string | number }>;
      if (bombList && bombList.length >= 2) {
        const fusionRes = this.gravityHazard.evaluateBombFusion(
          bombList,
          typeof this.time?.now === 'number' && Number.isFinite(this.time.now) ? this.time.now : Date.now()
        );
        if (fusionRes.triggered) {
          const surviving =
            fusionRes.survivingBombIndex >= 0 ? bombList[fusionRes.survivingBombIndex] : undefined;
          if (surviving && surviving.active) {
            surviving.setData?.('power', fusionRes.effectivePower);
            surviving.setTint?.(fusionRes.tintPurple);
          }
          for (let ai = 0; ai < fusionRes.absorbedBombIndices.length; ai++) {
            const absorbed = bombList[fusionRes.absorbedBombIndices[ai]];
            if (absorbed && absorbed.active) {
              const absOwner = (absorbed.getData?.('owner') as string | undefined) || 'player';
              const absGhost = Boolean(absorbed.getData?.('isGhostBomb'));
              const absEnemy = absorbed.getData?.('enemy') as (BaseEntity | BomberEnemy) | undefined;
              const absAlly = absorbed.getData?.('ally') as MiniBomberAlly | undefined;
              const absSpawnGen = absorbed.getData?.('ownerSpawnGen') as number | undefined;
              this.resetPooledBombState(absorbed);
              this.safeDisableSpriteBody(absorbed);
              this.releaseBombOwnerCapacity(absOwner, absGhost, absEnemy, absAlly, true, absSpawnGen);
            }
          }
          this.gravityHazardAudio?.playCosmicFusionSuperBomb();
          this.spawnFloatingText(
            this.gravityHazard.getCenterWorldX(),
            this.gravityHazard.getCenterWorldY() - 20,
            fusionRes.floatingText || 'Cosmic Fusion!',
            '#c084fc'
          );
        }
      }
    }

    // 13d. Update Volt Hazard System (Tesla Storm / Electro Surge)
    if (this.voltHazard && this.voltHazard.state !== VoltLifecycleState.DORMANT) {
      this.voltHazard.update(delta);
      if (this.voltHazardAudio) {
        this.voltHazardAudio.playVoltHazardState(this.voltHazard.state, this.time?.now ?? Date.now());
      }

      if (this.voltHazard.state === VoltLifecycleState.LIGHTNING_DISCHARGE && !this.isGameOver) {
        // Enemy Collision Check against lightning discharge
        let hitActiveBossInGroup = false;
        const enemiesList = this.enemies.getChildren();
        for (let i = 0; i < enemiesList.length; i++) {
          const enemy = enemiesList[i] as BaseEntity;
          if (enemy && enemy.active && !enemy.isDead) {
            const er = Math.floor(enemy.y / TILE_SIZE);
            const ec = Math.floor(enemy.x / TILE_SIZE);
            const isBoss = enemy === (this.activeBoss as unknown as BaseEntity);
            if (isBoss) hitActiveBossInGroup = true;
            const enemyHit = this.voltHazard.checkEnemyCollision(er, ec, isBoss, this.time.now);
            if (enemyHit.hit) {
              if (enemyHit.isVaporized) {
                this.vaporizeMinionByHazard(
                  enemy,
                  enemyHit.damage,
                  enemyHit.scoreBonus,
                  enemyHit.ultimateChargeBonus,
                  enemyHit.floatingText,
                  '#facc15'
                );
              } else if (enemyHit.isEmpStunned && isBoss && this.activeBoss) {
                this.handleBossHazardHit(enemy.x, enemy.y, BOSS_VOLT_DAMAGE_RATIO, enemyHit.stunDurationMs, enemyHit.floatingText, '#facc15', 'EMP Overload Stasis!');
              }
            }
          }
        }

        // Dedicated active boss check
        if (!hitActiveBossInGroup && this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED && this.activeBoss.currentHp > 0) {
          const br = Math.floor(this.activeBoss.y / TILE_SIZE);
          const bc = Math.floor(this.activeBoss.x / TILE_SIZE);
          const bossHit = this.voltHazard.checkEnemyCollision(br, bc, true, this.time.now);
          if (bossHit.hit && bossHit.isEmpStunned) {
            this.handleBossHazardHit(this.activeBoss.x, this.activeBoss.y, BOSS_VOLT_DAMAGE_RATIO, bossHit.stunDurationMs, bossHit.floatingText, '#facc15', 'EMP Overload Stasis!');
          }
        }
      }
    }

    // 13e. Update Magma Hazard System (Magma Caldera & Pyroclastic Surge)
    if (this.magmaHazard && this.magmaHazard.state !== MagmaLifecycleState.DORMANT) {
      this.magmaHazard.update(delta);
      if (this.magmaHazardAudio) {
        this.magmaHazardAudio.playMagmaHazardState(this.magmaHazard.state, this.magmaHazard.getTelegraphPhase(), this.time?.now ?? Date.now());
      }

      if (this.magmaHazard.state === MagmaLifecycleState.PYROCLASTIC_BURST && !this.isGameOver) {
        // Enemy Collision Check against pyroclastic burst
        let hitActiveBossInGroup = false;
        const enemiesList = this.enemies.getChildren();
        for (let i = 0; i < enemiesList.length; i++) {
          const enemy = enemiesList[i] as BaseEntity;
          if (enemy && enemy.active && !enemy.isDead) {
            const er = Math.floor(enemy.y / TILE_SIZE);
            const ec = Math.floor(enemy.x / TILE_SIZE);
            const isBoss = enemy === (this.activeBoss as unknown as BaseEntity);
            if (isBoss) hitActiveBossInGroup = true;
            const enemyHit = this.magmaHazard.checkEnemyCollision(er, ec, isBoss, this.time.now);
            if (enemyHit.hit) {
              if (enemyHit.isIncinerated) {
                this.vaporizeMinionByHazard(
                  enemy,
                  enemyHit.damage,
                  enemyHit.scoreBonus,
                  enemyHit.ultimateChargeBonus,
                  enemyHit.floatingText,
                  '#f97316'
                );
              } else if (enemyHit.isMeltdownStunned && isBoss && this.activeBoss) {
                this.handleBossHazardHit(enemy.x, enemy.y, BOSS_MAGMA_DAMAGE_RATIO, enemyHit.stunDurationMs, enemyHit.floatingText, '#f97316', 'Magma Meltdown Stasis!');
              }
            }
          }
        }

        // Dedicated active boss check
        if (!hitActiveBossInGroup && this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED && this.activeBoss.currentHp > 0) {
          const br = Math.floor(this.activeBoss.y / TILE_SIZE);
          const bc = Math.floor(this.activeBoss.x / TILE_SIZE);
          const bossHit = this.magmaHazard.checkEnemyCollision(br, bc, true, this.time.now);
          if (bossHit.hit && bossHit.isMeltdownStunned) {
            this.handleBossHazardHit(this.activeBoss.x, this.activeBoss.y, BOSS_MAGMA_DAMAGE_RATIO, bossHit.stunDurationMs, bossHit.floatingText, '#f97316', 'Magma Meltdown Stasis!');
          }
        }
      }
    }

    // 13f. Update Miasma Hazard System (Toxic Miasma & Spore Bloom)
    if (this.miasmaHazard && this.miasmaHazard.state !== MiasmaLifecycleState.DORMANT) {
      this.miasmaHazard.update(delta);
      if (this.miasmaHazardAudio) {
        this.miasmaHazardAudio.playMiasmaHazardState(this.miasmaHazard.state, this.miasmaHazard.getTelegraphPhase(), this.time?.now ?? Date.now());
      }

      if (this.miasmaHazard.state === MiasmaLifecycleState.CORROSIVE_BURST && !this.isGameOver) {
        // Enemy Collision Check against corrosive burst
        let hitActiveBossInGroup = false;
        const enemiesList = this.enemies.getChildren();
        for (let i = 0; i < enemiesList.length; i++) {
          const enemy = enemiesList[i] as BaseEntity;
          if (enemy && enemy.active && !enemy.isDead) {
            const er = Math.floor(enemy.y / TILE_SIZE);
            const ec = Math.floor(enemy.x / TILE_SIZE);
            const isBoss = enemy === (this.activeBoss as unknown as BaseEntity);
            if (isBoss) hitActiveBossInGroup = true;
            const enemyHit = this.miasmaHazard.checkEnemyCollision(er, ec, isBoss, this.time.now);
            if (enemyHit.hit) {
              if (enemyHit.isDissolved || enemyHit.isDecomposed) {
                this.vaporizeMinionByHazard(
                  enemy,
                  enemyHit.damage,
                  enemyHit.scoreBonus,
                  enemyHit.ultimateChargeBonus,
                  enemyHit.floatingText,
                  '#10b981'
                );
              } else if ((enemyHit.isStunned || enemyHit.isSporeStunned) && isBoss && this.activeBoss) {
                this.handleBossHazardHit(enemy.x, enemy.y, BOSS_MIASMA_DAMAGE_RATIO, enemyHit.stunDurationMs, enemyHit.floatingText, '#10b981', 'Spore Overgrowth Stasis!');
              }
            }
          }
        }

        // Dedicated active boss check
        if (!hitActiveBossInGroup && this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED && this.activeBoss.currentHp > 0) {
          const br = Math.floor(this.activeBoss.y / TILE_SIZE);
          const bc = Math.floor(this.activeBoss.x / TILE_SIZE);
          const bossHit = this.miasmaHazard.checkEnemyCollision(br, bc, true, this.time.now);
          if (bossHit.hit && (bossHit.isStunned || bossHit.isSporeStunned)) {
            this.handleBossHazardHit(this.activeBoss.x, this.activeBoss.y, BOSS_MIASMA_DAMAGE_RATIO, bossHit.stunDurationMs, bossHit.floatingText, '#10b981', 'Spore Overgrowth Stasis!');
          }
        }
      }
    }

    // 13g. Update Chrono Hazard System (Temporal Dilation & Time Collapse)
    if (this.chronoHazard && this.chronoHazard.state !== ChronoLifecycleState.DORMANT) {
      this.chronoHazard.update(delta);
      if (this.chronoHazardAudio) {
        this.chronoHazardAudio.playChronoHazardState(this.chronoHazard.state, this.chronoHazard.getTelegraphPhase(), this.time?.now ?? Date.now());
      }

      if (this.chronoHazard.state === ChronoLifecycleState.TIME_COLLAPSE && !this.isGameOver) {
        // Enemy Collision Check against time collapse
        let hitActiveBossInGroup = false;
        const enemiesList = this.enemies.getChildren();
        for (let i = 0; i < enemiesList.length; i++) {
          const enemy = enemiesList[i] as BaseEntity;
          if (enemy && enemy.active && !enemy.isDead) {
            const er = Math.floor(enemy.y / TILE_SIZE);
            const ec = Math.floor(enemy.x / TILE_SIZE);
            const isBoss = enemy === (this.activeBoss as unknown as BaseEntity);
            if (isBoss) hitActiveBossInGroup = true;
            const enemyHit = this.chronoHazard.checkEnemyCollision(er, ec, isBoss, this.time.now);
            if (enemyHit.hit) {
              if (enemyHit.isDissolved || enemyHit.isDecomposed) {
                this.vaporizeMinionByHazard(
                  enemy,
                  enemyHit.damage,
                  enemyHit.scoreBonus,
                  enemyHit.ultimateChargeBonus,
                  enemyHit.floatingText,
                  '#818cf8'
                );
              } else if (enemyHit.isStunned && isBoss && this.activeBoss) {
                this.handleBossHazardHit(enemy.x, enemy.y, BOSS_CHRONO_DAMAGE_RATIO, enemyHit.stunDurationMs, enemyHit.floatingText, '#818cf8', 'Temporal Stasis Distortion!');
              }
            }
          }
        }

        // Dedicated active boss check
        if (!hitActiveBossInGroup && this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED && this.activeBoss.currentHp > 0) {
          const br = Math.floor(this.activeBoss.y / TILE_SIZE);
          const bc = Math.floor(this.activeBoss.x / TILE_SIZE);
          const bossHit = this.chronoHazard.checkEnemyCollision(br, bc, true, this.time.now);
          if (bossHit.hit && bossHit.isStunned) {
            this.handleBossHazardHit(this.activeBoss.x, this.activeBoss.y, BOSS_CHRONO_DAMAGE_RATIO, bossHit.stunDurationMs, bossHit.floatingText, '#818cf8', 'Temporal Stasis Distortion!');
          }
        }
      }
    }

    // 13h. Update Solar Hazard System (Solar Corona & Superheat Flare)
    if (this.solarHazard && this.solarHazard.state !== SolarLifecycleState.DORMANT) {
      this.solarHazard.update(delta);
      if (this.solarHazardAudio) {
        this.solarHazardAudio.playSolarHazardState(this.solarHazard.state, this.solarHazard.getTelegraphPhase(), undefined, this.time?.now ?? Date.now());
      }

      if (this.solarHazard.state === SolarLifecycleState.SUPERHEAT_FLARE && !this.isGameOver) {
        // Enemy Collision Check against superheat flare
        let hitActiveBossInGroup = false;
        const enemiesList = this.enemies.getChildren();
        for (let i = 0; i < enemiesList.length; i++) {
          const enemy = enemiesList[i] as BaseEntity;
          if (enemy && enemy.active && !enemy.isDead) {
            const er = Math.floor(enemy.y / TILE_SIZE);
            const ec = Math.floor(enemy.x / TILE_SIZE);
            const isBoss = enemy === (this.activeBoss as unknown as BaseEntity);
            if (isBoss) hitActiveBossInGroup = true;
            const enemyHit = this.solarHazard.checkEnemyCollision(er, ec, isBoss, this.time.now);
            if (enemyHit.hit) {
              if (enemyHit.isDissolved || enemyHit.isDecomposed) {
                this.vaporizeMinionByHazard(
                  enemy,
                  enemyHit.damage,
                  enemyHit.scoreBonus,
                  enemyHit.ultimateChargeBonus,
                  enemyHit.floatingText,
                  '#f59e0b'
                );
              } else if (enemyHit.isStunned && isBoss && this.activeBoss) {
                this.handleBossHazardHit(enemy.x, enemy.y, BOSS_SOLAR_DAMAGE_RATIO, enemyHit.stunDurationMs, enemyHit.floatingText, '#f59e0b', 'Solar Corona Stasis!');
              }
            }
          }
        }

        // Dedicated active boss check
        if (!hitActiveBossInGroup && this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED && this.activeBoss.currentHp > 0) {
          const br = Math.floor(this.activeBoss.y / TILE_SIZE);
          const bc = Math.floor(this.activeBoss.x / TILE_SIZE);
          const bossHit = this.solarHazard.checkEnemyCollision(br, bc, true, this.time.now);
          if (bossHit.hit && bossHit.isStunned) {
            this.handleBossHazardHit(this.activeBoss.x, this.activeBoss.y, BOSS_SOLAR_DAMAGE_RATIO, bossHit.stunDurationMs, bossHit.floatingText, '#f59e0b', 'Solar Corona Stasis!');
          }
        }
      }
    }

    // 13i. Update Nebula Hazard System (Astral Nebula & Solar Eclipse)
    if (this.nebulaHazard && this.nebulaHazard.state !== NebulaLifecycleState.DORMANT) {
      this.nebulaHazard.update(delta);
      if (this.nebulaHazardAudio) {
        NebulaHazardAudio.playNebulaHazardState(this.nebulaHazard.state, this.nebulaHazard.getTelegraphPhase(), undefined, this.time?.now ?? Date.now());
      }

      if (this.nebulaHazard.state === NebulaLifecycleState.ECLIPSE_COLLAPSE && !this.isGameOver) {
        // Enemy Collision Check against eclipse collapse
        let hitActiveBossInGroup = false;
        const enemiesList = this.enemies.getChildren();
        for (let i = 0; i < enemiesList.length; i++) {
          const enemy = enemiesList[i] as BaseEntity;
          if (enemy && enemy.active && !enemy.isDead) {
            const er = Math.floor(enemy.y / TILE_SIZE);
            const ec = Math.floor(enemy.x / TILE_SIZE);
            const isBoss = enemy === (this.activeBoss as unknown as BaseEntity);
            if (isBoss) hitActiveBossInGroup = true;
            const enemyHit = this.nebulaHazard.checkEnemyCollision(er, ec, isBoss, this.time.now);
            if (enemyHit.hit) {
              if (enemyHit.isVaporized || enemyHit.isDissolved || enemyHit.isDecomposed) {
                this.vaporizeMinionByHazard(
                  enemy,
                  enemyHit.damage,
                  enemyHit.scoreBonus,
                  enemyHit.ultimateChargeBonus,
                  enemyHit.floatingText,
                  '#a855f7'
                );
              } else if (enemyHit.isStunned && isBoss && this.activeBoss) {
                this.handleBossHazardHit(enemy.x, enemy.y, BOSS_NEBULA_DAMAGE_RATIO, enemyHit.stunDurationMs, enemyHit.floatingText, '#a855f7', 'Astral Stasis!');
              }
            }
          }
        }

        // Dedicated active boss check
        if (!hitActiveBossInGroup && this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED && this.activeBoss.currentHp > 0) {
          const br = Math.floor(this.activeBoss.y / TILE_SIZE);
          const bc = Math.floor(this.activeBoss.x / TILE_SIZE);
          const bossHit = this.nebulaHazard.checkEnemyCollision(br, bc, true, this.time.now);
          if (bossHit.hit && bossHit.isStunned) {
            this.handleBossHazardHit(this.activeBoss.x, this.activeBoss.y, BOSS_NEBULA_DAMAGE_RATIO, bossHit.stunDurationMs, bossHit.floatingText, '#a855f7', 'Astral Stasis!');
          }
        }
      }
    }

    // 13j. Update Abyssal Hazard System (Abyssal Rift & Ocean Trench Maelstrom)
    if (this.abyssalHazard && this.abyssalHazard.state !== AbyssalLifecycleState.DORMANT) {
      this.abyssalHazard.update(delta);
      if (this.abyssalHazardAudio) {
        AbyssalHazardAudio.playAbyssalHazardState(this.abyssalHazard.state, this.abyssalHazard.getTelegraphPhase(), undefined, this.time?.now ?? Date.now());
      }

      if (this.abyssalHazard.state === AbyssalLifecycleState.ABYSSAL_MAELSTROM && !this.isGameOver) {
        // Enemy Collision Check against abyssal maelstrom
        let hitActiveBossInGroup = false;
        const enemiesList = this.enemies.getChildren();
        for (let i = 0; i < enemiesList.length; i++) {
          const enemy = enemiesList[i] as BaseEntity;
          if (enemy && enemy.active && !enemy.isDead) {
            const er = Math.floor(enemy.y / TILE_SIZE);
            const ec = Math.floor(enemy.x / TILE_SIZE);
            const isBoss = enemy === (this.activeBoss as unknown as BaseEntity);
            if (isBoss) hitActiveBossInGroup = true;
            const enemyHit = this.abyssalHazard.checkEnemyCollision(er, ec, isBoss, this.time.now);
            if (enemyHit.hit) {
              if (enemyHit.isCrushed || enemyHit.isVaporized || enemyHit.isDissolved || enemyHit.isDecomposed) {
                this.vaporizeMinionByHazard(
                  enemy,
                  enemyHit.damage,
                  enemyHit.scoreBonus,
                  enemyHit.ultimateChargeBonus,
                  enemyHit.floatingText,
                  '#0ea5e9'
                );
              } else if (enemyHit.isStunned && isBoss && this.activeBoss) {
                this.handleBossHazardHit(enemy.x, enemy.y, BOSS_ABYSSAL_DAMAGE_RATIO, enemyHit.stunDurationMs, enemyHit.floatingText, '#0ea5e9', 'Trench Stasis!');
              }
            }
          }
        }

        // Dedicated active boss check
        if (!hitActiveBossInGroup && this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED && this.activeBoss.currentHp > 0) {
          const br = Math.floor(this.activeBoss.y / TILE_SIZE);
          const bc = Math.floor(this.activeBoss.x / TILE_SIZE);
          const bossHit = this.abyssalHazard.checkEnemyCollision(br, bc, true, this.time.now);
          if (bossHit.hit && bossHit.isStunned) {
            this.handleBossHazardHit(this.activeBoss.x, this.activeBoss.y, BOSS_ABYSSAL_DAMAGE_RATIO, bossHit.stunDurationMs, bossHit.floatingText, '#0ea5e9', 'Trench Stasis!');
          }
        }
      }
    }

    // Single unified hazard rendering pass per tick
    this.renderDynamicHazardGraphics(_time);
  }

  private renderCrisisHazards(time: number): void {
    if (!this.crisisGraphics || !this.crisisManager) return;
    this.crisisGraphics.clear();

    const hazards = this.crisisManager.getActiveHazardTiles();
    for (let hi = 0; hi < hazards.length; hi++) {
      const hazard = hazards[hi];
      const x = hazard.c * TILE_SIZE + TILE_SIZE / 2;
      const y = hazard.r * TILE_SIZE + TILE_SIZE / 2;
      const left = hazard.c * TILE_SIZE;
      const top = hazard.r * TILE_SIZE;

      switch (hazard.type) {
        case HazardType.VOID_RIFT: {
          const pulse = 0.75 + 0.25 * Math.sin(time / 200 + hazard.idx);
          this.crisisGraphics.fillStyle(0x8a2be2, 0.34 * pulse);
          this.crisisGraphics.fillCircle(x, y, 22 * pulse);

          this.crisisGraphics.fillStyle(0xda70d6, 0.38);
          this.crisisGraphics.fillCircle(x, y, 13);

          this.crisisGraphics.fillStyle(0x0a0014, 0.95);
          this.crisisGraphics.fillCircle(x, y, 6);

          this.crisisGraphics.lineStyle(2, 0x00ffff, 0.85);
          this.crisisGraphics.strokeCircle(x, y, 16 * pulse);
          break;
        }
        case HazardType.PURIFICATION_PRISM: {
          const prismPulse = 0.8 + 0.2 * Math.sin(time / 150 + hazard.idx);

          // 3x3 Safe Aura Zone when Prism is Charged (100% Charge / Intensity >= 1.0)
          if ((hazard.data !== undefined && hazard.data >= 100) || hazard.intensity >= 1.0) {
            const auraPulse = 0.75 + 0.25 * Math.sin(time / 200 + hazard.idx);
            // Safe Aura floor fill (3 tiles x 3 tiles = 120x120px)
            this.crisisGraphics.fillStyle(0x38bdf8, 0.12 * auraPulse);
            this.crisisGraphics.fillRoundedRect(x - 60, y - 60, 120, 120, 12);

            // Glowing sanctuary perimeter barrier
            this.crisisGraphics.lineStyle(2, 0x00ffff, 0.65 * auraPulse);
            this.crisisGraphics.strokeRoundedRect(x - 60, y - 60, 120, 120, 12);

            // Shimmering inner sacred halo
            this.crisisGraphics.lineStyle(1.5, 0xa855f7, 0.45 * auraPulse);
            this.crisisGraphics.strokeCircle(x, y, 52 * auraPulse);
          }

          this.crisisGraphics.fillStyle(0x00ffff, 0.25 * prismPulse);
          this.crisisGraphics.fillCircle(x, y, 24 * prismPulse);

          this.crisisGraphics.fillStyle(0x38bdf8, 0.9);
          this.crisisGraphics.beginPath();
          this.crisisGraphics.moveTo(x, y - 15);
          this.crisisGraphics.lineTo(x + 13, y);
          this.crisisGraphics.lineTo(x, y + 15);
          this.crisisGraphics.lineTo(x - 13, y);
          this.crisisGraphics.closePath();
          this.crisisGraphics.fillPath();

          this.crisisGraphics.lineStyle(2, 0xffffff, 0.95);
          this.crisisGraphics.strokePath();

          this.crisisGraphics.fillStyle(0xffd700, 0.9);
          this.crisisGraphics.fillCircle(x, y, 4);
          break;
        }
        case HazardType.VOID_CREEP: {
          this.crisisGraphics.fillStyle(0x4c1d95, 0.36);
          this.crisisGraphics.fillRect(left + 2, top + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          this.crisisGraphics.lineStyle(1.5, 0xa855f7, 0.8);
          this.crisisGraphics.strokeRect(left + 2, top + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          this.crisisGraphics.fillStyle(0xc084fc, 0.7);
          this.crisisGraphics.fillCircle(x, y, 3);
          break;
        }
        case HazardType.LAVA_SURFACE: {
          this.crisisGraphics.fillStyle(0xd97706, 0.38);
          this.crisisGraphics.fillRect(left + 2, top + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          this.crisisGraphics.lineStyle(2, 0xef4444, 0.88);
          this.crisisGraphics.strokeRect(left + 2, top + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          break;
        }
        case HazardType.OBSIDIAN_BLOCK: {
          this.crisisGraphics.fillStyle(0x1e1b4b, 0.38);
          this.crisisGraphics.fillRect(left + 2, top + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          this.crisisGraphics.lineStyle(1.5, 0x6366f1, 0.75);
          this.crisisGraphics.strokeRect(left + 2, top + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          break;
        }
        case HazardType.CONVEYOR_BELT: {
          this.crisisGraphics.fillStyle(0xd97706, 0.24);
          this.crisisGraphics.fillRect(left + 2, top + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          this.crisisGraphics.lineStyle(1.5, 0xfbbf24, 0.7);
          this.crisisGraphics.strokeRect(left + 2, top + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          break;
        }
        case HazardType.DYNAMO_CONDUIT: {
          const isCharged = hazard.data === 1;
          const pulse = 0.8 + 0.2 * Math.sin(time / 150 + hazard.idx);
          this.crisisGraphics.fillStyle(isCharged ? 0x22c55e : 0xf59e0b, 0.28 * pulse);
          this.crisisGraphics.fillCircle(x, y, 16 * pulse);
          this.crisisGraphics.lineStyle(2, isCharged ? 0x4ade80 : 0xfde047, 0.9);
          this.crisisGraphics.strokeCircle(x, y, 13);
          this.crisisGraphics.fillStyle(0xffffff, 0.85);
          this.crisisGraphics.fillCircle(x, y, 4);
          break;
        }
        case HazardType.UPLINK_TERMINAL: {
          const isOverridden = hazard.data === 1;
          const pulse = 0.8 + 0.2 * Math.sin(time / 160 + hazard.idx);
          this.crisisGraphics.fillStyle(isOverridden ? 0x10b981 : 0x38bdf8, 0.26 * pulse);
          this.crisisGraphics.fillRect(left + 4, top + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          this.crisisGraphics.lineStyle(2, isOverridden ? 0x34d399 : 0x7dd3fc, 0.9);
          this.crisisGraphics.strokeRect(left + 4, top + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          this.crisisGraphics.fillStyle(0xffffff, 0.85);
          this.crisisGraphics.fillCircle(x, y, 3.5);
          break;
        }
        case HazardType.CALDERA_VALVE: {
          const pulse = 0.8 + 0.2 * Math.sin(time / 140 + hazard.idx);
          this.crisisGraphics.fillStyle(0xef4444, 0.32 * pulse);
          this.crisisGraphics.fillCircle(x, y, 17 * pulse);
          this.crisisGraphics.lineStyle(2, 0xfacc15, 0.9);
          this.crisisGraphics.strokeCircle(x, y, 14);
          this.crisisGraphics.lineBetween(x - 10, y, x + 10, y);
          this.crisisGraphics.lineBetween(x, y - 10, x, y + 10);
          break;
        }
        case HazardType.DIMENSIONAL_WARP: {
          const pulse = 0.8 + 0.2 * Math.sin(time / 170 + hazard.idx);
          this.crisisGraphics.fillStyle(0x8b5cf6, 0.30 * pulse);
          this.crisisGraphics.fillCircle(x, y, 17 * pulse);
          this.crisisGraphics.lineStyle(2, 0xc4b5fd, 0.88);
          this.crisisGraphics.strokeCircle(x, y, 14 * pulse);
          this.crisisGraphics.lineStyle(1.5, 0x38bdf8, 0.8);
          this.crisisGraphics.strokeCircle(x, y, 8);
          break;
        }
        case HazardType.EMP_PULSE:
        case HazardType.BRASS_COG: {
          this.crisisGraphics.lineStyle(2, 0x38bdf8, 0.85);
          this.crisisGraphics.strokeCircle(x, y, 16);
          break;
        }
        case HazardType.SOLAR_SWEEP: {
          this.crisisGraphics.fillStyle(0xfacc15, 0.34);
          this.crisisGraphics.fillRect(left + 1, top + 1, TILE_SIZE - 2, TILE_SIZE - 2);
          this.crisisGraphics.lineStyle(1.5, 0xf97316, 0.8);
          this.crisisGraphics.strokeRect(left + 1, top + 1, TILE_SIZE - 2, TILE_SIZE - 2);
          break;
        }
        case HazardType.THERMAL_VENT: {
          const isCooled = hazard.data === 1;
          this.crisisGraphics.fillStyle(isCooled ? 0x38bdf8 : 0xfacc15, isCooled ? 0.26 : 0.34);
          this.crisisGraphics.fillRect(left + 2, top + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          this.crisisGraphics.lineStyle(2, isCooled ? 0x7dd3fc : 0xf97316, 0.88);
          this.crisisGraphics.strokeRect(left + 2, top + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          break;
        }
        case HazardType.KINETIC_TARGET:
        case HazardType.KINETIC_CRATER: {
          this.crisisGraphics.lineStyle(2, 0xf43f5e, 0.9);
          this.crisisGraphics.strokeCircle(x, y, 15);
          this.crisisGraphics.lineBetween(x - 18, y, x + 18, y);
          this.crisisGraphics.lineBetween(x, y - 18, x, y + 18);
          break;
        }
        case HazardType.QUANTUM_SPIRE: {
          const pulse = 0.8 + 0.2 * Math.sin(time / 140 + hazard.idx);
          this.crisisGraphics.fillStyle(0x00e5ff, 0.3 * pulse);
          this.crisisGraphics.fillCircle(x, y, 18 * pulse);
          this.crisisGraphics.fillStyle(0x00ffff, 0.9);
          this.crisisGraphics.beginPath();
          this.crisisGraphics.moveTo(x, y - 12);
          this.crisisGraphics.lineTo(x + 10, y);
          this.crisisGraphics.lineTo(x, y + 12);
          this.crisisGraphics.lineTo(x - 10, y);
          this.crisisGraphics.closePath();
          this.crisisGraphics.fillPath();
          this.crisisGraphics.lineStyle(1.5, 0xffffff, 0.9);
          this.crisisGraphics.strokePath();
          break;
        }
        case HazardType.PSIONIC_DISRUPTION: {
          const pulse = 0.8 + 0.2 * Math.sin(time / 160 + hazard.idx);
          this.crisisGraphics.fillStyle(0xec4899, 0.34 * pulse);
          this.crisisGraphics.fillRect(left + 2, top + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          this.crisisGraphics.lineStyle(1.5, 0xf472b6, 0.85);
          this.crisisGraphics.strokeRect(left + 2, top + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          break;
        }
        case HazardType.PSIONIC_ILLUSION:
        case HazardType.PSIONIC_MANIFESTATION: {
          const pulse = 0.8 + 0.2 * Math.sin(time / 140 + hazard.idx);
          this.crisisGraphics.fillStyle(0xdb2777, 0.36 * pulse);
          this.crisisGraphics.fillCircle(x, y, 18 * pulse);
          this.crisisGraphics.fillStyle(0xfbcfe8, 0.9);
          this.crisisGraphics.fillCircle(x, y, 6);
          this.crisisGraphics.lineStyle(2, 0xffffff, 0.9);
          this.crisisGraphics.strokeCircle(x, y, 14 * pulse);
          break;
        }
        default: {
          this.crisisGraphics.fillStyle(0x8b5cf6, 0.4);
          this.crisisGraphics.fillRect(left + 4, top + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          break;
        }
      }
    }

    // If Void Devourer Avatar is active in Outbreak/Climax stage, render Avatar boss visual
    const activeCrisis = this.crisisManager.getActiveCrisis();
    const activeCrisisStage = activeCrisis?.getStage();
    if (
      activeCrisis &&
      (activeCrisisStage === CrisisStage.OUTBREAK || activeCrisisStage === CrisisStage.CLIMAX) &&
      'avatarSpawned' in activeCrisis &&
      (activeCrisis as { avatarSpawned: boolean; avatarHp?: number }).avatarSpawned &&
      ((activeCrisis as { avatarHp?: number }).avatarHp ?? 1) > 0
    ) {
      const ax = 7 * TILE_SIZE + TILE_SIZE / 2;
      const ay = 6 * TILE_SIZE + TILE_SIZE / 2;
      const pulse = 0.8 + 0.2 * Math.sin(time / 160);

      this.crisisGraphics.fillStyle(0x581c87, 0.4 * pulse);
      this.crisisGraphics.fillCircle(ax, ay, 36 * pulse);

      this.crisisGraphics.fillStyle(0x2e1065, 0.9);
      this.crisisGraphics.fillCircle(ax, ay, 26);

      const hasShield = (activeCrisis as { avatarShieldActive?: boolean }).avatarShieldActive !== false;
      if (hasShield) {
        // Intact Iridescent Sugar Shield (impervious outer barrier)
        this.crisisGraphics.lineStyle(2.5, 0x38bdf8, 0.9);
        this.crisisGraphics.strokeCircle(ax, ay, 32 + 3 * Math.sin(time / 140));

        this.crisisGraphics.lineStyle(1.5, 0x00ffff, 0.65);
        this.crisisGraphics.strokeCircle(ax, ay, 36 + 2 * Math.cos(time / 180));
      } else {
        // Shattered Shield: Exposed vulnerable core with warning aura
        const exposedPulse = 0.8 + 0.2 * Math.sin(time / 100);
        this.crisisGraphics.fillStyle(0xf43f5e, 0.25 * exposedPulse);
        this.crisisGraphics.fillCircle(ax, ay, 34 * exposedPulse);

        this.crisisGraphics.lineStyle(2, 0xf43f5e, 0.9);
        this.crisisGraphics.strokeCircle(ax, ay, 28);
      }
    }
  }

  grantQuantumPhaseShift(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    this.dynamicHazardAudio?.playQuantumTunneling(now);
    this.isInvulnerable = true;
    this.shieldInvulnerableUntil = Math.max(this.shieldInvulnerableUntil, now + TUNNELING_INVULNERABILITY_MS);
    this.player.setAlpha(0.65);
    this.player.setTint(0x00ffff);

    // Cleanse conflicting debuff without allocating filter array
    this.removeBuffById('PHASE_JITTER');
    this.phaseJitterRemaining = 0;

    this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_QUANTUM_PHASED, '#00ffff');
    if (this.cameras?.main) {
      this.cameras.main.flash(120, 0, 229, 255);
    }

    this.scheduleDebuffTintClear('QUANTUM_PHASE_INVULN', TUNNELING_INVULNERABILITY_MS);

    this.applyMasterySpeedBurst('QUANTUM_PHASE_SHIFT', 1.30, 2500);
  }

  grantGravitationalEscape(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    this.isInvulnerable = true;
    this.shieldInvulnerableUntil = Math.max(this.shieldInvulnerableUntil, now + ESCAPE_VELOCITY_INVULN_MS);
    this.player.setAlpha(0.75);
    this.player.setTint(0xfbbf24);

    const existing = this.findBuff('GRAVITATIONAL_ESCAPE');
    const wasJustGranted = Boolean(existing && existing.remainingMs >= ESCAPE_VELOCITY_INVULN_MS - 50);
    this.upsertActiveBuff(
      'GRAVITATIONAL_ESCAPE',
      'Escape Velocity',
      '✦',
      '#fbbf24',
      ESCAPE_VELOCITY_INVULN_MS,
      ESCAPE_VELOCITY_INVULN_MS
    );

    if (!wasJustGranted) {
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_GRAVITATIONAL_ESCAPE, '#fbbf24');
      this.gravityHazardAudio?.playGravitationalEscapeChimes();
      if (this.cameras?.main) {
        this.cameras.main.flash(100, 251, 191, 36);
      }
    }

    this.applyMasterySpeedBurst(
      'GRAVITATIONAL_ESCAPE',
      1.0 + ESCAPE_VELOCITY_SPEED_BURST_RATIO,
      ESCAPE_VELOCITY_INVULN_MS,
      true
    );

    this.emitStatsUpdate();
  }

  grantThermalBreak(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    this.isInvulnerable = true;
    this.shieldInvulnerableUntil = Math.max(this.shieldInvulnerableUntil, now + THERMAL_BREAK_INVULN_MS);
    this.player.setAlpha(0.75);
    this.player.setTint(0x38bdf8);

    // Cleanse conflicting debuffs without array allocation
    this.removeBuffById('FROST_CHILL');
    this.removeBuffById('THERMAL_SINGE');

    const existing = this.findBuff('THERMAL_BREAK');
    const wasJustGranted = Boolean(existing && existing.remainingMs >= THERMAL_BREAK_INVULN_MS - 50);
    this.upsertActiveBuff(
      'THERMAL_BREAK',
      'Thermal Break',
      '✦',
      '#38bdf8',
      THERMAL_BREAK_INVULN_MS,
      THERMAL_BREAK_INVULN_MS
    );

    if (!wasJustGranted) {
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_THERMAL_BREAK, '#38bdf8');
      if (this.cameras?.main) {
        this.cameras.main.flash(100, 56, 189, 248);
      }
      if (this.frostHazardAudio) {
        this.frostHazardAudio.playThermalBreak(now);
      }
    }

    this.applyMasterySpeedBurst(
      'THERMAL_BREAK',
      1.0 + THERMAL_BREAK_SPEED_BURST_RATIO,
      THERMAL_BREAK_INVULN_MS,
      true
    );

    this.emitStatsUpdate();
  }

  applyFrostChill(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    if (
      this.isInvulnerable ||
      this.isDashing ||
      this.hasBuff('THERMAL_BREAK') ||
      this.hasBuff('MAGMA_SURF')
    ) {
      return;
    }
    const removedConflict = this.removeBuffById('THERMAL_SINGE');

    const existing = this.findBuff('FROST_CHILL');
    const prevRemaining = existing ? existing.remainingMs : 0;
    this.upsertActiveBuff(
      'FROST_CHILL',
      'Frost Chill',
      '❄️',
      '#93c5fd',
      FROST_CHILL_DURATION_MS,
      FROST_CHILL_DURATION_MS
    );

    if (now - this.lastFrostChillFloatingTextMs >= 2000) {
      this.lastFrostChillFloatingTextMs = now;
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_FROST_CHILL, '#93c5fd');
      if (this.frostHazardAudio) {
        this.frostHazardAudio.playFrostChill(now);
      }
    }

    if (this.player && this.player.active && !this.isInvulnerable) {
      this.player.setTint(0x93c5fd);
      this.scheduleDebuffTintClear(
        'FROST_CHILL',
        FROST_CHILL_DURATION_MS,
        null,
        Boolean(existing),
        prevRemaining
      );
    }

    if (!existing || removedConflict) {
      this.emitStatsUpdate();
    }
  }

  grantSuperconductorDash(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    this.isInvulnerable = true;
    this.shieldInvulnerableUntil = Math.max(
      this.shieldInvulnerableUntil,
      now + SUPERCONDUCTOR_DASH_INVULN_MS
    );
    this.player.setAlpha(0.80);
    this.player.setTint(0xfacc15);

    // Cleanse conflicting debuff without array allocation
    this.removeBuffById('STATIC_SHOCK');

    const existing = this.findBuff('SUPERCONDUCTOR_DASH');
    const wasJustGranted = Boolean(existing && existing.remainingMs >= SUPERCONDUCTOR_DASH_INVULN_MS - 50);
    this.upsertActiveBuff(
      'SUPERCONDUCTOR_DASH',
      'Superconductor Dash',
      '✦',
      '#facc15',
      SUPERCONDUCTOR_DASH_INVULN_MS,
      SUPERCONDUCTOR_DASH_INVULN_MS
    );

    if (!wasJustGranted) {
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_SUPERCONDUCTOR_DASH, '#facc15');
      if (this.cameras?.main) {
        this.cameras.main.flash(100, 250, 204, 21);
      }
      if (this.voltHazardAudio) {
        this.voltHazardAudio.playSuperconductorDash(now);
      }
    }

    this.applyMasterySpeedBurst(
      'SUPERCONDUCTOR_DASH',
      1.0 + SUPERCONDUCTOR_SPEED_BURST_RATIO,
      SUPERCONDUCTOR_DASH_INVULN_MS,
      true
    );

    this.emitStatsUpdate();
  }

  applyStaticShock(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    if (this.isInvulnerable || this.isDashing || this.hasBuff('SUPERCONDUCTOR_DASH')) return;

    const existing = this.findBuff('STATIC_SHOCK');
    const prevRemaining = existing ? existing.remainingMs : 0;
    this.upsertActiveBuff(
      'STATIC_SHOCK',
      'Static Shock',
      '⚡',
      '#eab308',
      STATIC_SHOCK_DURATION_MS,
      STATIC_SHOCK_DURATION_MS
    );

    if (now - this.lastStaticShockFloatingTextMs >= 2000) {
      this.lastStaticShockFloatingTextMs = now;
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_STATIC_SHOCK, '#eab308');
      if (this.voltHazardAudio) {
        this.voltHazardAudio.playStaticShock(now);
      }
    }

    if (this.player && this.player.active && !this.isInvulnerable) {
      this.player.setTint(0xfef08a);
      this.scheduleDebuffTintClear(
        'STATIC_SHOCK',
        STATIC_SHOCK_DURATION_MS,
        null,
        Boolean(existing),
        prevRemaining
      );
    }

    if (!existing) {
      this.emitStatsUpdate();
    }
  }

  grantMagmaSurf(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    this.isInvulnerable = true;
    this.shieldInvulnerableUntil = Math.max(
      this.shieldInvulnerableUntil,
      now + MAGMA_SURF_INVULN_MS
    );
    this.player.setAlpha(0.85);
    this.player.setTint(0xf97316);

    // Cleanse conflicting debuffs without array allocation
    this.removeBuffById('THERMAL_SINGE');
    this.removeBuffById('FROST_CHILL');

    const existing = this.findBuff('MAGMA_SURF');
    const wasJustGranted = Boolean(existing && existing.remainingMs >= MAGMA_SURF_INVULN_MS - 50);
    this.upsertActiveBuff(
      'MAGMA_SURF',
      'Magma Surf',
      '✦',
      '#f97316',
      MAGMA_SURF_INVULN_MS,
      MAGMA_SURF_INVULN_MS
    );

    if (!wasJustGranted) {
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_MAGMA_SURF, '#f97316');
      if (this.cameras?.main) {
        this.cameras.main.flash(100, 249, 115, 22);
      }
      if (this.magmaHazardAudio) {
        this.magmaHazardAudio.playMagmaSurf();
      }
    }

    this.applyMasterySpeedBurst(
      'MAGMA_SURF',
      1.0 + MAGMA_SURF_SPEED_BURST_RATIO,
      MAGMA_SURF_INVULN_MS,
      true
    );

    this.emitStatsUpdate();
  }

  applyThermalSinge(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    if (
      this.isInvulnerable ||
      this.isDashing ||
      this.hasBuff('MAGMA_SURF') ||
      this.hasBuff('THERMAL_BREAK') ||
      this.hasRadiantLeechShield()
    ) {
      return;
    }
    const removedConflict = this.removeBuffById('FROST_CHILL');

    const existing = this.findBuff('THERMAL_SINGE');
    const prevRemaining = existing ? existing.remainingMs : 0;
    this.upsertActiveBuff(
      'THERMAL_SINGE',
      'Thermal Singe',
      '🔥',
      '#ea580c',
      THERMAL_SINGE_DURATION_MS,
      THERMAL_SINGE_DURATION_MS
    );

    if (now - this.lastThermalSingeFloatingTextMs >= 2000) {
      this.lastThermalSingeFloatingTextMs = now;
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_THERMAL_SINGE, '#ea580c');
      if (this.magmaHazardAudio) {
        this.magmaHazardAudio.playThermalSinge(now);
      }
    }

    if (this.player && this.player.active && !this.isInvulnerable) {
      this.player.setTint(0xfdba74);
      this.scheduleDebuffTintClear(
        'THERMAL_SINGE',
        THERMAL_SINGE_DURATION_MS,
        null,
        Boolean(existing),
        prevRemaining
      );
    }

    if (!existing || removedConflict) {
      this.emitStatsUpdate();
    }
  }

  grantSporeSurge(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    this.isInvulnerable = true;
    this.shieldInvulnerableUntil = Math.max(this.shieldInvulnerableUntil, now + SPORE_SURGE_INVULN_MS);

    this.player.setTint(0x10b981);
    this.player.setAlpha(0.85);
    this.removeBuffById('NEUROTOXIN');

    const existing = this.findBuff('SPORE_SURGE');
    const wasJustGranted = Boolean(existing && existing.remainingMs >= SPORE_SURGE_INVULN_MS - 50);
    this.upsertActiveBuff(
      'SPORE_SURGE',
      'Spore Surge',
      '✦',
      '#10b981',
      SPORE_SURGE_INVULN_MS,
      SPORE_SURGE_INVULN_MS
    );

    if (!wasJustGranted) {
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_SPORE_SURGE, '#10b981');
      if (this.cameras?.main) {
        this.cameras.main.flash(100, 16, 185, 129);
      }
      if (this.miasmaHazardAudio) {
        this.miasmaHazardAudio.playSporeSurge();
      }
    }

    this.applyMasterySpeedBurst(
      'SPORE_SURGE',
      1.0 + SPORE_SURGE_SPEED_BURST_RATIO,
      SPORE_SURGE_INVULN_MS,
      true,
      true
    );

    this.emitStatsUpdate();
  }

  applyNeurotoxin(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    if (this.isInvulnerable || this.isDashing || this.hasBuff('SPORE_SURGE')) return;

    const existing = this.findBuff('NEUROTOXIN');
    const prevRemaining = existing ? existing.remainingMs : 0;
    this.upsertActiveBuff(
      'NEUROTOXIN',
      'Neurotoxin',
      '🧪',
      '#84cc16',
      NEUROTOXIN_DURATION_MS,
      NEUROTOXIN_DURATION_MS
    );

    if (now - this.lastNeurotoxinFloatingTextMs >= 2000) {
      this.lastNeurotoxinFloatingTextMs = now;
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_NEUROTOXIN, '#84cc16');
      if (this.miasmaHazardAudio) {
        this.miasmaHazardAudio.playNeurotoxin(now);
      }
    }

    if (this.player && this.player.active && !this.isInvulnerable) {
      this.player.setTint(0xbbf7d0);
      this.scheduleDebuffTintClear(
        'NEUROTOXIN',
        NEUROTOXIN_DURATION_MS,
        null,
        Boolean(existing),
        prevRemaining
      );
    }

    if (!existing) {
      this.emitStatsUpdate();
    }
  }

  grantChronoSurge(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    this.isInvulnerable = true;
    this.shieldInvulnerableUntil = Math.max(this.shieldInvulnerableUntil, now + CHRONO_SURGE_INVULN_MS);

    this.player.setTint(0x818cf8);
    this.player.setAlpha(0.85);
    this.removeBuffById('TEMPORAL_DILATION');

    const existing = this.findBuff('CHRONO_SURGE');
    const wasJustGranted = Boolean(existing && existing.remainingMs >= CHRONO_SURGE_INVULN_MS - 50);
    this.upsertActiveBuff(
      'CHRONO_SURGE',
      'Chrono Surge',
      '⏳',
      '#818cf8',
      CHRONO_SURGE_INVULN_MS,
      CHRONO_SURGE_INVULN_MS
    );

    if (!wasJustGranted) {
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_CHRONO_SURGE, '#818cf8');
      if (this.cameras?.main) {
        this.cameras.main.flash(100, 129, 140, 248);
      }
      if (this.chronoHazardAudio) {
        this.chronoHazardAudio.playChronoSurge();
      }
    }

    this.applyMasterySpeedBurst(
      'CHRONO_SURGE',
      1.0 + CHRONO_SURGE_SPEED_BURST_RATIO,
      CHRONO_SURGE_INVULN_MS,
      true,
      true
    );

    this.emitStatsUpdate();
  }

  applyTemporalDilation(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    if (this.isInvulnerable || this.isDashing || this.hasBuff('CHRONO_SURGE')) return;

    const existing = this.findBuff('TEMPORAL_DILATION');
    const prevRemaining = existing ? existing.remainingMs : 0;
    this.upsertActiveBuff(
      'TEMPORAL_DILATION',
      'Temporal Dilation',
      '⌛',
      '#a5b4fc',
      TEMPORAL_DILATION_DURATION_MS,
      TEMPORAL_DILATION_DURATION_MS
    );

    if (now - this.lastTemporalDilationFloatingTextMs >= 2000) {
      this.lastTemporalDilationFloatingTextMs = now;
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_TEMPORAL_DILATION, '#a5b4fc');
      if (this.chronoHazardAudio) {
        this.chronoHazardAudio.playTemporalDilation(now);
      }
    }

    if (this.player && this.player.active && !this.isInvulnerable) {
      this.player.setTint(0xc7d2fe);
      this.scheduleDebuffTintClear(
        'TEMPORAL_DILATION',
        TEMPORAL_DILATION_DURATION_MS,
        null,
        Boolean(existing),
        prevRemaining
      );
    }

    if (!existing) {
      this.emitStatsUpdate();
    }
  }

  grantSolarSurf(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    this.isInvulnerable = true;
    this.shieldInvulnerableUntil = Math.max(this.shieldInvulnerableUntil, now + SOLAR_SURF_INVULN_MS);

    this.player.setTint(0xfbbf24);
    this.player.setAlpha(0.90);
    this.removeBuffById('SUNSTROKE');

    const existing = this.findBuff('SOLAR_SURF');
    const wasJustGranted = Boolean(existing && existing.remainingMs >= SOLAR_SURF_INVULN_MS - 50);
    this.upsertActiveBuff(
      'SOLAR_SURF',
      'Solar Surf',
      '☀️',
      '#f59e0b',
      SOLAR_SURF_INVULN_MS,
      SOLAR_SURF_INVULN_MS
    );

    if (!wasJustGranted) {
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_SOLAR_SURF, '#fbbf24');
      if (this.cameras?.main) {
        this.cameras.main.flash(100, 251, 191, 36);
      }
      if (this.solarHazardAudio) {
        this.solarHazardAudio.playSolarSurfChimes();
      }
    }

    this.applyMasterySpeedBurst(
      'SOLAR_SURF',
      1.0 + SOLAR_SURF_SPEED_BURST_RATIO,
      SOLAR_SURF_INVULN_MS,
      true,
      true
    );

    this.emitStatsUpdate();
  }

  applySunstroke(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    if (
      this.isInvulnerable ||
      this.isDashing ||
      this.hasBuff('SOLAR_SURF') ||
      this.hasRadiantLeechShield()
    ) {
      return;
    }

    const existing = this.findBuff('SUNSTROKE');
    const prevRemaining = existing ? existing.remainingMs : 0;
    this.upsertActiveBuff(
      'SUNSTROKE',
      'Sunstroke',
      '🥵',
      '#f97316',
      SUNSTROKE_DURATION_MS,
      SUNSTROKE_DURATION_MS
    );

    if (now - this.lastSunstrokeFloatingTextMs >= 2000) {
      this.lastSunstrokeFloatingTextMs = now;
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_SUNSTROKE, '#f97316');
      if (this.solarHazardAudio) {
        this.solarHazardAudio.playCoronaArcSweep();
      }
    }

    if (this.player && this.player.active && !this.isInvulnerable) {
      this.player.setTint(0xfdba74);
      this.scheduleDebuffTintClear(
        'SUNSTROKE',
        SUNSTROKE_DURATION_MS,
        null,
        Boolean(existing),
        prevRemaining
      );
    }
    if (!existing) {
      this.emitStatsUpdate();
    }
  }

  grantAstralGlide(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    this.isInvulnerable = true;
    this.shieldInvulnerableUntil = Math.max(this.shieldInvulnerableUntil, now + ASTRAL_GLIDE_INVULN_MS);

    this.player.setTint(0xc084fc);
    this.player.setAlpha(0.85);
    this.removeBuffById('COSMIC_DAZE');

    const existing = this.findBuff('ASTRAL_GLIDE');
    const wasJustGranted = Boolean(existing && existing.remainingMs >= ASTRAL_GLIDE_INVULN_MS - 50);
    this.upsertActiveBuff(
      'ASTRAL_GLIDE',
      'Astral Glide',
      '🌌',
      '#a855f7',
      ASTRAL_GLIDE_INVULN_MS,
      ASTRAL_GLIDE_INVULN_MS
    );

    if (!wasJustGranted) {
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_ASTRAL_GLIDE, '#c084fc');
      if (this.cameras?.main) {
        this.cameras.main.flash(100, 168, 85, 247);
      }
      if (this.nebulaHazardAudio) {
        this.nebulaHazardAudio.playAstralGlideChimes();
      }
    }

    this.applyMasterySpeedBurst(
      'ASTRAL_GLIDE',
      1.0 + ASTRAL_GLIDE_SPEED_BURST_RATIO,
      ASTRAL_GLIDE_INVULN_MS,
      true,
      true
    );

    this.emitStatsUpdate();
  }

  applyCosmicDaze(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    if (this.isInvulnerable || this.isDashing || this.hasBuff('ASTRAL_GLIDE')) return;

    const existing = this.findBuff('COSMIC_DAZE');
    const prevRemaining = existing ? existing.remainingMs : 0;
    this.upsertActiveBuff(
      'COSMIC_DAZE',
      'Cosmic Daze',
      '💫',
      '#8b5cf6',
      COSMIC_DAZE_DURATION_MS,
      COSMIC_DAZE_DURATION_MS
    );

    if (now - this.lastCosmicDazeFloatingTextMs >= 2000) {
      this.lastCosmicDazeFloatingTextMs = now;
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_COSMIC_DAZE, '#8b5cf6');
      if (this.nebulaHazardAudio) {
        this.nebulaHazardAudio.playCosmicDazeWarning();
      }
    }

    if (this.player && this.player.active && !this.isInvulnerable) {
      this.player.setTint(0xddd6fe);
      this.scheduleDebuffTintClear(
        'COSMIC_DAZE',
        COSMIC_DAZE_DURATION_MS,
        null,
        Boolean(existing),
        prevRemaining
      );
    }
    if (!existing) {
      this.emitStatsUpdate();
    }
  }

  grantAbyssalGlide(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    this.isInvulnerable = true;
    this.shieldInvulnerableUntil = Math.max(this.shieldInvulnerableUntil, now + AQUA_GLIDE_INVULN_MS);

    this.player.setTint(0x06b6d4);
    this.player.setAlpha(0.85);
    this.removeBuffById('HYDROSTATIC_DRAG');
    this.removeBuffById('ABYSSAL_UNDERTOW');

    const existing = this.findBuff('ABYSSAL_GLIDE') ?? this.findBuff('AQUA_GLIDE');
    const wasJustGranted = Boolean(existing && existing.remainingMs >= AQUA_GLIDE_INVULN_MS - 50);
    if (existing) {
      existing.remainingMs = AQUA_GLIDE_INVULN_MS;
      existing.totalMs = AQUA_GLIDE_INVULN_MS;
    } else {
      this.upsertActiveBuff(
        'AQUA_GLIDE',
        'Aqua Glide',
        '🌊',
        '#06b6d4',
        AQUA_GLIDE_INVULN_MS,
        AQUA_GLIDE_INVULN_MS
      );
    }

    if (!wasJustGranted) {
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_AQUA_GLIDE, '#06b6d4');
      if (this.cameras?.main) {
        this.cameras.main.flash(100, 6, 182, 212);
      }
      if (this.abyssalHazardAudio) {
        this.abyssalHazardAudio.playAbyssalGlideChimes();
      }
    }

    this.applyMasterySpeedBurst(
      'AQUA_GLIDE',
      1.0 + AQUA_GLIDE_SPEED_BURST_RATIO,
      AQUA_GLIDE_INVULN_MS,
      true,
      true
    );

    this.emitStatsUpdate();
  }

  grantAquaGlide(): void {
    this.grantAbyssalGlide();
  }

  grantHydroDash(): void {
    this.grantAbyssalGlide();
  }

  applyHydrostaticDrag(): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    if (
      this.isInvulnerable ||
      this.isDashing ||
      this.hasBuff('ABYSSAL_GLIDE') ||
      this.hasBuff('AQUA_GLIDE')
    ) {
      return;
    }

    const existing = this.findBuff('HYDROSTATIC_DRAG') ?? this.findBuff('ABYSSAL_UNDERTOW');
    const prevRemaining = existing ? existing.remainingMs : 0;
    if (existing) {
      existing.remainingMs = ABYSSAL_UNDERTOW_DURATION_MS;
      existing.totalMs = ABYSSAL_UNDERTOW_DURATION_MS;
    } else {
      this.upsertActiveBuff(
        'ABYSSAL_UNDERTOW',
        'Abyssal Undertow',
        '🌊',
        '#0284c7',
        ABYSSAL_UNDERTOW_DURATION_MS,
        ABYSSAL_UNDERTOW_DURATION_MS
      );
    }

    if (now - this.lastHydrostaticDragFloatingTextMs >= 2000) {
      this.lastHydrostaticDragFloatingTextMs = now;
      this.spawnFloatingText(this.player.x, this.player.y - 25, FLOATING_TEXT_ABYSSAL_UNDERTOW, '#0284c7');
      if (this.abyssalHazardAudio) {
        this.abyssalHazardAudio.playHydrostaticDragWarning();
      }
    }

    if (this.player && this.player.active && !this.isInvulnerable) {
      this.player.setTint(0x7dd3fc);
      this.scheduleDebuffTintClear(
        'ABYSSAL_UNDERTOW',
        ABYSSAL_UNDERTOW_DURATION_MS,
        null,
        Boolean(existing),
        prevRemaining
      );
    }
    if (!existing) {
      this.emitStatsUpdate();
    }
  }

  applyAbyssalUndertow(): void {
    this.applyHydrostaticDrag();
  }

  applyPhaseJitter(durationMs: number = PHASE_JITTER_DURATION_MS): void {
    if (this.isGameOver) return;
    const now = this.time?.now ?? Date.now();
    if (this.isInvulnerable || this.isDashing || now < this.shieldInvulnerableUntil) return;
    this.phaseJitterRemaining = Math.max(this.phaseJitterRemaining, durationMs);

    const existing = this.findBuff('PHASE_JITTER');
    const prevRemaining = existing ? existing.remainingMs : 0;
    this.upsertActiveBuff(
      'PHASE_JITTER',
      'Phase Jitter',
      '⚡',
      '#a855f7',
      durationMs,
      durationMs
    );

    if (this.player && this.player.active) {
      this.player.setTint(0xa855f7);
      if (!existing) {
        this.spawnFloatingText(this.player.x, this.player.y - 25, '⚡ PHASE JITTER (-25%)', '#a855f7');
      }
    }

    this.scheduleDebuffTintClear(
      'PHASE_JITTER',
      durationMs,
      null,
      Boolean(existing),
      prevRemaining
    );
    if (!existing) {
      this.emitStatsUpdate();
    }
  }

  grantDistortionBarrier(durationMs: number = 2500): void {
    if (this.isGameOver || !this.player || !this.player.active) return;
    const now = this.time?.now ?? Date.now();
    this.isInvulnerable = true;
    this.shieldInvulnerableUntil = Math.max(this.shieldInvulnerableUntil, now + durationMs);

    this.player.setTint(0xec4899);
    this.player.setAlpha(0.85);

    this.upsertActiveBuff(
      'DISTORTION_BARRIER',
      'Distortion Barrier',
      '🔮',
      '#ec4899',
      durationMs,
      durationMs
    );

    if (this.cameras?.main) {
      this.cameras.main.flash(100, 236, 72, 153, false);
    }

    this.scheduleDebuffTintClear('DISTORTION_BARRIER', durationMs);

    this.emitStatsUpdate();
  }

  private isAnyDynamicHazardRenderable(): boolean {
    const ctx = this.hazardRendererContext;
    if (ctx.dynamicHazard && ctx.dynamicHazard.getState() !== HazardLifecycleState.INACTIVE) return true;
    const fState = ctx.frostHazard?.getState();
    if (ctx.frostHazard && fState !== FrostLifecycleState.DORMANT && fState !== FrostLifecycleState.THAW_COOLDOWN) return true;
    const vState = ctx.voltHazard?.getState();
    if (ctx.voltHazard && vState !== VoltLifecycleState.DORMANT && vState !== VoltLifecycleState.DISCHARGE_COOLDOWN) return true;
    const mState = ctx.magmaHazard?.getState();
    if (ctx.magmaHazard && mState !== MagmaLifecycleState.DORMANT && mState !== MagmaLifecycleState.OBSIDIAN_COOLDOWN) return true;
    const miState = ctx.miasmaHazard?.getState();
    if (ctx.miasmaHazard && miState !== MiasmaLifecycleState.DORMANT && miState !== MiasmaLifecycleState.SPORE_DISSIPATION) return true;
    const cState = ctx.chronoHazard?.getState();
    if (ctx.chronoHazard && cState !== ChronoLifecycleState.DORMANT && cState !== ChronoLifecycleState.TACHYON_RECOVERY) return true;
    const gState = ctx.gravityHazard?.getState();
    if (ctx.gravityHazard && gState !== GravityLifecycleState.DORMANT && gState !== GravityLifecycleState.COOLDOWN) return true;
    const sState = ctx.solarHazard?.getState();
    if (ctx.solarHazard && sState !== SolarLifecycleState.DORMANT && sState !== SolarLifecycleState.CORONA_RECOVERY) return true;
    const nState = ctx.nebulaHazard?.getState();
    if (ctx.nebulaHazard && nState !== NebulaLifecycleState.DORMANT && nState !== NebulaLifecycleState.STELLAR_DAWN) return true;
    const aState = ctx.abyssalHazard?.getState();
    if (ctx.abyssalHazard && aState !== AbyssalLifecycleState.DORMANT && aState !== AbyssalLifecycleState.OCEANIC_CALM) return true;
    return false;
  }

  private renderDynamicHazardGraphics(time: number): void {
    if (!this.hazardGraphics) return;
    if (!this.isAnyDynamicHazardRenderable()) {
      if (this.hazardGraphicsDirty) {
        this.hazardGraphics.clear();
        this.hazardGraphicsDirty = false;
      }
      return;
    }
    HazardRenderer.render(
      this.hazardGraphics,
      this.hazardRendererContext,
      time
    );
    this.hazardGraphicsDirty = true;
  }

  /**
   * Detects active mobile touch environment or screen layout.
   */
  public isMobileDevice(): boolean {
    if (typeof window === 'undefined') return false;
    const hasTouch = ('ontouchstart' in window) ||
      (typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 0);
    const mInput = window.mobileInput;
    const hasActiveTouchInput = Boolean(
      mInput &&
      (mInput.up || mInput.down || mInput.left || mInput.right || mInput.bomb || mInput.dash || mInput.ultimate)
    );
    return Boolean(window.innerWidth < 768 || hasTouch || hasActiveTouchInput);
  }

  /**
   * Smooth Corridor Centering and Corner-Sliding Movement Controller
   */
  private updatePlayerMovement(delta: number = 16.666) {
    if (!this.player || !this.player.body) return;

    const mInput = window.mobileInput || DEFAULT_MOBILE_INPUT;
    const left = Boolean(this.cursors?.left?.isDown || mInput.left);
    const right = Boolean(this.cursors?.right?.isDown || mInput.right);
    const up = Boolean(this.cursors?.up?.isDown || mInput.up);
    const down = Boolean(this.cursors?.down?.isDown || mInput.down);
    const isIdle = !left && !right && !up && !down;

    const px = this.player.x;
    const py = this.player.y;

    const col = Math.floor(px / TILE_SIZE);
    const row = Math.floor(py / TILE_SIZE);

    const colCenterX = col * TILE_SIZE + TILE_SIZE / 2;
    const rowCenterY = row * TILE_SIZE + TILE_SIZE / 2;

    const diffX = px - colCenterX;
    const diffY = py - rowCenterY;

    // Directional intent
    let wantX = 0;
    let wantY = 0;
    if (left && !right) wantX = -1;
    else if (right && !left) wantX = 1;

    if (up && !down) wantY = -1;
    else if (down && !up) wantY = 1;

    let hasSpeedSurge = false;
    let hasPhaseJitter = false;
    let isGravitationalEscapeActive = false;
    let isThermalBreakActive = false;
    let isFrostChillActive = false;
    let isSuperconductorDashActive = false;
    let isStaticShockActive = false;
    let isMagmaSurfActive = false;
    let isThermalSingeActive = false;
    let isSporeSurgeActive = false;
    let isNeurotoxinActive = false;
    let isChronoSurgeActive = false;
    let isTemporalDilationActive = false;
    let isSolarSurfActive = false;
    let isSunstrokeActive = false;
    let isAstralGlideActive = false;
    let isCosmicDazeActive = false;
    let isAbyssalGlideActive = false;
    let isHydrostaticDragActive = false;

    if (this.activeBuffs) {
      for (let i = 0; i < this.activeBuffs.length; i++) {
        const bId = this.activeBuffs[i].id;
        switch (bId) {
          case 'SPEED_SURGE':
            hasSpeedSurge = true;
            break;
          case 'PHASE_JITTER':
            hasPhaseJitter = true;
            break;
          case 'GRAVITATIONAL_ESCAPE':
            isGravitationalEscapeActive = true;
            break;
          case 'THERMAL_BREAK':
            isThermalBreakActive = true;
            break;
          case 'FROST_CHILL':
            isFrostChillActive = true;
            break;
          case 'SUPERCONDUCTOR_DASH':
            isSuperconductorDashActive = true;
            break;
          case 'STATIC_SHOCK':
            isStaticShockActive = true;
            break;
          case 'MAGMA_SURF':
            isMagmaSurfActive = true;
            break;
          case 'THERMAL_SINGE':
            isThermalSingeActive = true;
            break;
          case 'SPORE_SURGE':
            isSporeSurgeActive = true;
            break;
          case 'NEUROTOXIN':
            isNeurotoxinActive = true;
            break;
          case 'CHRONO_SURGE':
            isChronoSurgeActive = true;
            break;
          case 'TEMPORAL_DILATION':
            isTemporalDilationActive = true;
            break;
          case 'SOLAR_SURF':
            isSolarSurfActive = true;
            break;
          case 'SUNSTROKE':
            isSunstrokeActive = true;
            break;
          case 'ASTRAL_GLIDE':
            isAstralGlideActive = true;
            break;
          case 'COSMIC_DAZE':
            isCosmicDazeActive = true;
            break;
          case 'ABYSSAL_GLIDE':
          case 'AQUA_GLIDE':
          case 'HYDRO_DASH':
            isAbyssalGlideActive = true;
            break;
          case 'HYDROSTATIC_DRAG':
          case 'ABYSSAL_UNDERTOW':
            isHydrostaticDragActive = true;
            break;
        }
      }
    }

    const surgeBonus = hasSpeedSurge ? 75 : 0;
    const perkSpeedBonus = this.baseSpeedBonus || 0;
    const isPhaseJittered = hasPhaseJitter || this.phaseJitterRemaining > 0;

    let gravityMultiplier = 1.0;
    if (this.gravityHazard && this.gravityHazard.state !== GravityLifecycleState.DORMANT && this.gravityHazard.state !== GravityLifecycleState.COOLDOWN) {
      const gRes = this.gravityHazard.evaluatePlayer(px, py, this.isDashing, this.time?.now ?? Date.now(), wantX, wantY);
      if (gRes.slingshotGranted) {
        this.grantGravitationalEscape();
      } else if (gRes.hit && gRes.damage > 0 && !this.isInvulnerable && !this.isDashing) {
        this.spawnFloatingText(this.player.x, this.player.y - 14, `-${gRes.damage} SINGULARITY CRUSH`, '#a855f7');
        if (this.cameraTrauma) {
          this.cameraTrauma.addTrauma(0.40);
        }
        this.playerDie();
      }
      gravityMultiplier = gRes.slowFactor;
    }
    if (isGravitationalEscapeActive) {
      gravityMultiplier *= (1.0 + ESCAPE_VELOCITY_SPEED_BURST_RATIO);
    }

    let frostMultiplier = 1.0;
    if (this.frostHazard && this.frostHazard.state !== FrostLifecycleState.DORMANT && this.frostHazard.state !== FrostLifecycleState.THAW_COOLDOWN) {
      const fRes = this.frostHazard.evaluatePlayer(px, py, this.isDashing, this.time?.now ?? Date.now(), wantX, wantY);
      if (fRes.thermalBreakGranted) {
        this.grantThermalBreak();
      } else if (fRes.hit && fRes.damage > 0 && !this.isInvulnerable && !this.isDashing) {
        this.spawnFloatingText(this.player.x, this.player.y - 14, `-${fRes.damage} ABSOLUTE ZERO`, '#38bdf8');
        if (this.cameraTrauma) {
          this.cameraTrauma.addTrauma(0.35);
        }
        this.playerDie();
      } else if (fRes.frostChillInflicted && !this.isDashing && !this.isInvulnerable) {
        this.applyFrostChill();
      }
      frostMultiplier = fRes.slowFactor;
    }
    if (isThermalBreakActive) {
      frostMultiplier *= (1.0 + THERMAL_BREAK_SPEED_BURST_RATIO);
    }
    if (isFrostChillActive) {
      frostMultiplier *= (1.0 - FROST_CHILL_SLOW_RATIO);
    }

    let voltMultiplier = 1.0;
    if (this.voltHazard && this.voltHazard.state !== VoltLifecycleState.DORMANT && this.voltHazard.state !== VoltLifecycleState.DISCHARGE_COOLDOWN) {
      const vRes = this.voltHazard.evaluatePlayer(px, py, this.isDashing, this.time?.now ?? Date.now(), wantX, wantY);
      if (vRes.superconductorDashGranted) {
        this.grantSuperconductorDash();
      } else if (vRes.hit && vRes.damage > 0 && !this.isInvulnerable && !this.isDashing) {
        this.spawnFloatingText(this.player.x, this.player.y - 14, `-${vRes.damage} LIGHTNING BURST`, '#ef4444');
        if (this.cameraTrauma) {
          this.cameraTrauma.addTrauma(0.35);
        }
        this.playerDie();
      } else if (vRes.staticShockInflicted && !this.isDashing && !this.isInvulnerable) {
        this.applyStaticShock();
      }
      voltMultiplier = vRes.slowFactor;
    }
    if (isSuperconductorDashActive) {
      voltMultiplier *= (1.0 + SUPERCONDUCTOR_SPEED_BURST_RATIO);
    }
    if (isStaticShockActive) {
      voltMultiplier *= (1.0 - STATIC_SHOCK_SLOW_RATIO);
    }

    let magmaMultiplier = 1.0;
    if (this.magmaHazard && this.magmaHazard.state !== MagmaLifecycleState.DORMANT && this.magmaHazard.state !== MagmaLifecycleState.OBSIDIAN_COOLDOWN) {
      const mRes = this.magmaHazard.evaluatePlayer(px, py, this.isDashing, this.time?.now ?? Date.now(), wantX, wantY);
      if (mRes.magmaSurfGranted) {
        this.grantMagmaSurf();
      } else if (mRes.hit && mRes.damage > 0 && !this.isInvulnerable && !this.isDashing) {
        this.spawnFloatingText(this.player.x, this.player.y - 14, `-${mRes.damage} PYROCLASTIC BURST`, '#ef4444');
        if (this.cameraTrauma) {
          this.cameraTrauma.addTrauma(0.40);
        }
        this.playerDie();
      } else if (mRes.thermalSingeInflicted && !this.isDashing && !this.isInvulnerable) {
        this.applyThermalSinge();
      }
      magmaMultiplier = mRes.slowFactor;
    }
    if (isMagmaSurfActive) {
      magmaMultiplier *= (1.0 + MAGMA_SURF_SPEED_BURST_RATIO);
    }
    if (isThermalSingeActive) {
      magmaMultiplier *= (1.0 - THERMAL_SINGE_SLOW_RATIO);
    }

    let miasmaMultiplier = 1.0;
    if (this.miasmaHazard && this.miasmaHazard.state !== MiasmaLifecycleState.DORMANT && this.miasmaHazard.state !== MiasmaLifecycleState.SPORE_DISSIPATION) {
      const miRes = this.miasmaHazard.evaluatePlayer(px, py, this.isDashing, this.time?.now ?? Date.now(), wantX, wantY);
      if (miRes.sporeSurgeGranted) {
        this.grantSporeSurge();
      } else if (miRes.hit && miRes.damage > 0 && !this.isInvulnerable && !this.isDashing) {
        this.spawnFloatingText(this.player.x, this.player.y - 14, `-${miRes.damage} CORROSIVE BURST`, '#ef4444');
        if (this.cameraTrauma) {
          this.cameraTrauma.addTrauma(0.40);
        }
        this.playerDie();
      } else if (miRes.neurotoxinInflicted && !this.isDashing && !this.isInvulnerable) {
        this.applyNeurotoxin();
      }
      miasmaMultiplier = miRes.slowFactor;
    }
    if (isSporeSurgeActive) {
      miasmaMultiplier *= (1.0 + SPORE_SURGE_SPEED_BURST_RATIO);
    }
    if (isNeurotoxinActive) {
      miasmaMultiplier *= (1.0 - NEUROTOXIN_SLOW_RATIO);
    }

    let chronoMultiplier = 1.0;
    if (this.chronoHazard && this.chronoHazard.state !== ChronoLifecycleState.DORMANT && this.chronoHazard.state !== ChronoLifecycleState.TACHYON_RECOVERY) {
      const chRes = this.chronoHazard.evaluatePlayer(px, py, this.isDashing, this.time?.now ?? Date.now(), wantX, wantY);
      if (chRes.chronoSurgeGranted) {
        this.grantChronoSurge();
      } else if (chRes.hit && chRes.damage > 0 && !this.isInvulnerable && !this.isDashing) {
        this.spawnFloatingText(this.player.x, this.player.y - 14, `-${chRes.damage} TIME COLLAPSE`, '#818cf8');
        if (this.cameraTrauma) {
          this.cameraTrauma.addTrauma(0.40);
        }
        this.playerDie();
      } else if (chRes.temporalDilationInflicted && !this.isDashing && !this.isInvulnerable) {
        this.applyTemporalDilation();
      }
      chronoMultiplier = chRes.slowFactor;
    }
    if (isChronoSurgeActive) {
      chronoMultiplier *= (1.0 + CHRONO_SURGE_SPEED_BURST_RATIO);
    }
    if (isTemporalDilationActive) {
      chronoMultiplier *= (1.0 - TEMPORAL_DILATION_SLOW_RATIO);
    }

    let solarMultiplier = 1.0;
    if (this.solarHazard && this.solarHazard.state !== SolarLifecycleState.DORMANT && this.solarHazard.state !== SolarLifecycleState.CORONA_RECOVERY) {
      const sRes = this.solarHazard.evaluatePlayer(px, py, this.isDashing, this.time?.now ?? Date.now(), wantX, wantY);
      if (sRes.solarSurfGranted) {
        this.grantSolarSurf();
      } else if (sRes.hit && sRes.damage > 0 && !this.isInvulnerable && !this.isDashing) {
        this.spawnFloatingText(this.player.x, this.player.y - 14, `-${sRes.damage} SUPERHEAT FLARE`, '#f59e0b');
        if (this.cameraTrauma) {
          this.cameraTrauma.addTrauma(0.40);
        }
        this.playerDie();
      } else if (sRes.sunstrokeInflicted && !this.isDashing && !this.isInvulnerable) {
        this.applySunstroke();
      }
      solarMultiplier = sRes.slowFactor;
    }
    if (isSolarSurfActive) {
      solarMultiplier *= (1.0 + SOLAR_SURF_SPEED_BURST_RATIO);
    }
    if (isSunstrokeActive) {
      solarMultiplier *= (1.0 - SUNSTROKE_SLOW_RATIO);
    }

    let nebulaMultiplier = 1.0;
    if (this.nebulaHazard && this.nebulaHazard.state !== NebulaLifecycleState.DORMANT && this.nebulaHazard.state !== NebulaLifecycleState.STELLAR_DAWN) {
      const nRes = this.nebulaHazard.evaluatePlayer(px, py, this.isDashing, this.time?.now ?? Date.now(), wantX, wantY);
      if (nRes.astralGlideGranted) {
        this.grantAstralGlide();
      } else if (nRes.hit && nRes.damage > 0 && !this.isInvulnerable && !this.isDashing) {
        this.spawnFloatingText(this.player.x, this.player.y - 14, `-${nRes.damage} ECLIPSE COLLAPSE`, '#a855f7');
        if (this.cameraTrauma) {
          this.cameraTrauma.addTrauma(0.40);
        }
        this.playerDie();
      } else if (nRes.dazeInflicted && !this.isDashing && !this.isInvulnerable) {
        this.applyCosmicDaze();
      }
      nebulaMultiplier = nRes.slowFactor;
    }
    if (isAstralGlideActive) {
      nebulaMultiplier *= (1.0 + ASTRAL_GLIDE_SPEED_BURST_RATIO);
    }
    if (isCosmicDazeActive) {
      nebulaMultiplier *= (1.0 - COSMIC_DAZE_SLOW_RATIO);
    }

    let abyssalMultiplier = 1.0;
    if (this.abyssalHazard && this.abyssalHazard.state !== AbyssalLifecycleState.DORMANT && this.abyssalHazard.state !== AbyssalLifecycleState.OCEANIC_CALM) {
      const aRes = this.abyssalHazard.evaluatePlayer(px, py, this.isDashing, this.time?.now ?? Date.now(), wantX, wantY);
      if (aRes.abyssalGlideGranted || aRes.aquaGlideGranted || aRes.hydroDashGranted || aRes.isGlideActivated) {
        this.grantAquaGlide();
      } else if (aRes.hit && aRes.damage > 0 && !this.isInvulnerable && !this.isDashing) {
        this.spawnFloatingText(this.player.x, this.player.y - 14, `-${aRes.damage} ABYSSAL MAELSTROM`, '#06b6d4');
        if (this.cameraTrauma) {
          this.cameraTrauma.addTrauma(0.40);
        }
        this.playerDie();
      } else if ((aRes.dazeInflicted || aRes.undertowInflicted || aRes.isUndertow) && !this.isDashing && !this.isInvulnerable) {
        this.applyAbyssalUndertow();
      }
      abyssalMultiplier = aRes.slowFactor;
    }
    if (isAbyssalGlideActive) {
      abyssalMultiplier *= (1.0 + AQUA_GLIDE_SPEED_BURST_RATIO);
    }
    if (isHydrostaticDragActive) {
      abyssalMultiplier *= (1.0 - ABYSSAL_UNDERTOW_SLOW_RATIO);
    }

    // Return here if we are just dashing (so we evaluated hazards, but dash controls velocity)
    if (this.isDashing) {
      return;
    }

    if (isIdle) {
      this.player.setVelocity(0, 0);
      this.player.anims.stop();
      switch (this.playerFacing) {
        case 'down': this.player.setFrame(0); break;
        case 'up': this.player.setFrame(3); break;
        case 'right': this.player.setFlipX(false); this.player.setFrame(6); break;
        case 'left': this.player.setFlipX(true); this.player.setFrame(6); break;
      }
      return;
    }

    const rawCompoundMultiplier = gravityMultiplier * frostMultiplier * voltMultiplier * magmaMultiplier * miasmaMultiplier * chronoMultiplier * solarMultiplier * nebulaMultiplier * abyssalMultiplier;
    const clampedHazardMultiplier = Math.min(1.85, Math.max(0.30, Number.isFinite(rawCompoundMultiplier) && rawCompoundMultiplier > 0 ? rawCompoundMultiplier : 1.0));

    const hazardSlowdownReduction = this.appliedPerkBonuses?.groundSlowdownReduction || 0;
    let effectiveHazardMultiplier = clampedHazardMultiplier;
    if (clampedHazardMultiplier < 1.0 && hazardSlowdownReduction > 0) {
      effectiveHazardMultiplier = 1.0 - (1.0 - clampedHazardMultiplier) * (1.0 - hazardSlowdownReduction);
    }

    const postDashMultiplier = this.dashSpeedBurstRemaining > 0 ? this.dashSpeedBurstMultiplier : 1.0;
    this.speedCalcOptions.baseSpeed = this.playerSpeed;
    this.speedCalcOptions.perkSpeedBonus = perkSpeedBonus;
    this.speedCalcOptions.surgeBonus = surgeBonus;
    this.speedCalcOptions.isDashing = this.isDashing;
    this.speedCalcOptions.dashSpeed = DASH_SPEED;
    this.speedCalcOptions.phaseJitterActive = isPhaseJittered;
    this.speedCalcOptions.speedMultiplier = effectiveHazardMultiplier * postDashMultiplier;
    const speed = calculateClampedPlayerSpeed(this.speedCalcOptions);
    const slideSpeed = speed;
    const snapThreshold = Math.max(2, speed * (delta / 1000));
    const isMobile = this.isMobileDevice();
    const baseTol = this.cornerSlideTolerance || 8;
    const tol = isMobile ? Math.max(baseTol + 4, 14) : baseTol;

    // Resolve dominant axis when multiple inputs are pressed
    let primaryAxis: 'x' | 'y' = 'x';
    if (wantX !== 0 && wantY !== 0) {
      const xOpen = this.isTilePassableForPlayer(row, col + wantX, row, col);
      const yOpen = this.isTilePassableForPlayer(row + wantY, col, row, col);

      if (xOpen && !yOpen) {
        primaryAxis = 'x';
      } else if (yOpen && !xOpen) {
        primaryAxis = 'y';
      } else {
        const timeX = wantX < 0 ? (this.cursors?.left?.timeDown ?? 0) : (this.cursors?.right?.timeDown ?? 0);
        const timeY = wantY < 0 ? (this.cursors?.up?.timeDown ?? 0) : (this.cursors?.down?.timeDown ?? 0);
        primaryAxis = timeY > timeX ? 'y' : 'x';
      }
    } else if (wantX !== 0) {
      primaryAxis = 'x';
    } else if (wantY !== 0) {
      primaryAxis = 'y';
    }

    let vx = 0;
    let vy = 0;

    if (primaryAxis === 'x') {
      vx = wantX * speed;
      this.player.setFlipX(wantX < 0);
      this.playerFacing = wantX < 0 ? 'left' : 'right';
      this.player.anims.play('player_side', true);

      const nextCol = col + wantX;
      const directOpen = this.isTilePassableForPlayer(row, nextCol, row, col);

      if (directOpen) {
        if (Math.abs(diffY) > snapThreshold) {
          vy = -Math.sign(diffY) * slideSpeed;
        } else {
          this.player.y = rowCenterY;
          if (this.player.body && typeof (this.player.body as unknown as { updateFromGameObject?: () => void }).updateFromGameObject === 'function') {
            (this.player.body as unknown as { updateFromGameObject: () => void }).updateFromGameObject();
          }
          vy = 0;
        }
      } else {
        const canRoundUp = diffY <= 0 && Math.abs(diffY) <= tol && this.isTilePassableForPlayer(row - 1, col, row, col) && this.isTilePassableForPlayer(row - 1, nextCol, row, col);
        const canRoundDown = diffY >= 0 && Math.abs(diffY) <= tol && this.isTilePassableForPlayer(row + 1, col, row, col) && this.isTilePassableForPlayer(row + 1, nextCol, row, col);

        if (canRoundUp && canRoundDown) {
          vy = diffY < 0 ? -slideSpeed : diffY > 0 ? slideSpeed : -slideSpeed;
        } else if (canRoundUp) {
          vy = -slideSpeed;
        } else if (canRoundDown) {
          vy = slideSpeed;
        } else {
          vy = 0;
        }
      }
    } else {
      vy = wantY * speed;
      this.playerFacing = wantY < 0 ? 'up' : 'down';
      this.player.anims.play(wantY < 0 ? 'player_up' : 'player_down', true);

      const nextRow = row + wantY;
      const directOpen = this.isTilePassableForPlayer(nextRow, col, row, col);

      if (directOpen) {
        if (Math.abs(diffX) > snapThreshold) {
          vx = -Math.sign(diffX) * slideSpeed;
        } else {
          this.player.x = colCenterX;
          if (this.player.body && typeof (this.player.body as unknown as { updateFromGameObject?: () => void }).updateFromGameObject === 'function') {
            (this.player.body as unknown as { updateFromGameObject: () => void }).updateFromGameObject();
          }
          vx = 0;
        }
      } else {
        const canRoundLeft = diffX <= 0 && Math.abs(diffX) <= tol && this.isTilePassableForPlayer(row, col - 1, row, col) && this.isTilePassableForPlayer(nextRow, col - 1, row, col);
        const canRoundRight = diffX >= 0 && Math.abs(diffX) <= tol && this.isTilePassableForPlayer(row, col + 1, row, col) && this.isTilePassableForPlayer(nextRow, col + 1, row, col);

        if (canRoundLeft && canRoundRight) {
          if (diffX < 0) {
            vx = -slideSpeed;
            this.player.setFlipX(true);
          } else if (diffX > 0) {
            vx = slideSpeed;
            this.player.setFlipX(false);
          } else {
            vx = -slideSpeed;
            this.player.setFlipX(true);
          }
        } else if (canRoundLeft) {
          vx = -slideSpeed;
          this.player.setFlipX(true);
        } else if (canRoundRight) {
          vx = slideSpeed;
          this.player.setFlipX(false);
        } else {
          vx = 0;
        }
      }
    }

    this.player.setVelocity(vx, vy);
  }

  private addOverlappingGroupEntitiesToIgnoringSet(
    group: Phaser.Physics.Arcade.Group | undefined,
    bombBody: Phaser.Physics.Arcade.Body,
    creator: Phaser.GameObjects.GameObject | undefined,
    ignoring: Set<Phaser.GameObjects.GameObject>
  ): void {
    if (!group) return;
    const children = group.getChildren();
    for (let i = 0; i < children.length; i++) {
      const obj = children[i] as Phaser.Physics.Arcade.Sprite;
      if (obj && obj.active && obj !== creator) {
        const ob = obj.body as Phaser.Physics.Arcade.Body;
        if (ob && this.checkBodiesOverlap(ob, bombBody)) {
          ignoring.add(obj);
        }
      }
    }
  }

  private ensureBombIgnoringSet(bomb: Phaser.Physics.Arcade.Sprite): Set<Phaser.GameObjects.GameObject> {
    let ignoring = bomb.getData('ignoringColliders') as Set<Phaser.GameObjects.GameObject> | undefined;
    if (!(ignoring instanceof Set)) {
      ignoring = new Set<Phaser.GameObjects.GameObject>();
      bomb.setData('ignoringColliders', ignoring);
    }
    return ignoring;
  }

  private populateBombIgnoringColliders(
    bomb: Phaser.Physics.Arcade.Sprite,
    creator?: Phaser.GameObjects.GameObject
  ): void {
    const ignoring = this.ensureBombIgnoringSet(bomb);
    ignoring.clear();
    if (creator) {
      ignoring.add(creator);
    }
    const bombBody = bomb.body as Phaser.Physics.Arcade.Body;
    if (!bombBody) {
      return;
    }

    if (this.player?.active && this.player !== creator) {
      const pb = this.player.body as Phaser.Physics.Arcade.Body;
      if (pb && this.checkBodiesOverlap(pb, bombBody)) {
        ignoring.add(this.player);
      }
    }

    this.addOverlappingGroupEntitiesToIgnoringSet(this.enemies, bombBody, creator, ignoring);
    this.addOverlappingGroupEntitiesToIgnoringSet(this.allies, bombBody, creator, ignoring);
    this.addOverlappingGroupEntitiesToIgnoringSet(this.neutrals, bombBody, creator, ignoring);
  }

  private hasActiveBombAtPixel(centerX: number, centerY: number): boolean {
    if (!this.bombs) return false;
    const children = this.bombs.getChildren();
    for (let i = 0; i < children.length; i++) {
      const b = children[i] as Phaser.Physics.Arcade.Sprite;
      if (b && b.active && b.x === centerX && b.y === centerY) {
        return true;
      }
    }
    return false;
  }

  placeBomb() {
    if (this.isGameOver || this.activeBombs >= this.maxBombs) return;

    const col = Math.floor(this.player.x / TILE_SIZE);
    const row = Math.floor(this.player.y / TILE_SIZE);

    const centerX = col * TILE_SIZE + TILE_SIZE / 2;
    const centerY = row * TILE_SIZE + TILE_SIZE / 2;

    // Prevent placing multiple bombs on same tile
    if (this.hasActiveBombAtPixel(centerX, centerY)) return;

    const bomb = this.acquirePooledGroupSprite(this.bombs, centerX, centerY, 'bomb');
    if (!bomb) return;
    this.resetPooledBombState(bomb);
    bomb.setDepth(RENDER_DEPTH.BOMBS);
    (bomb.body as Phaser.Physics.Arcade.Body)?.setSize(32, 32).setOffset(4, 4);
    (bomb.body as Phaser.Physics.Arcade.Body)?.setImmovable(true);
    applyPhysicsBodyInvariantGuard(bomb, 32, 32, 4, 4);

    this.populateBombIgnoringColliders(bomb, this.player);

    if (this.relicManager && this.relicManager.isEquipped(RelicId.VOID_SINGULARITY_LENS)) {
      this.scratchTileCoord.r = row;
      this.scratchTileCoord.c = col;
      const activeEnemies = this.gatherRelicEnemyCandidates();
      const nowMs =
        typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
          ? this.time.now
          : Date.now();
      const pullResult = this.relicManager.onBombPlaced(this.scratchTileCoord, activeEnemies, nowMs);
      if (pullResult.pulledEnemyIds.length > 0) {
        const children = this.enemies.getChildren();
        for (let ei = 0; ei < children.length; ei++) {
          const e = children[ei] as BaseEntity;
          if (!e || !e.active || e.isDead) continue;
          const eId = this.getStableEntityId(e);
          if (pullResult.pulledEnemyIds.includes(eId) && e.body) {
            const dirX = centerX - e.x;
            const dirY = centerY - e.y;
            const len = Math.hypot(dirX, dirY);
            if (len > 1e-6) {
              if (pullResult.rootDurationMs > 0) {
                const pullDist = Math.min(len, TILE_SIZE * 0.75);
                const nx = e.x + (dirX / len) * pullDist;
                const ny = e.y + (dirY / len) * pullDist;
                const nr = Math.floor(ny / TILE_SIZE);
                const nc = Math.floor(nx / TILE_SIZE);
                if (this.map?.[nr]?.[nc] === TILE_EMPTY) {
                  if (typeof e.setPosition === 'function') {
                    e.setPosition(nx, ny);
                  } else {
                    e.x = nx;
                    e.y = ny;
                  }
                  const eb = e.body as Phaser.Physics.Arcade.Body | undefined;
                  eb?.reset?.(nx, ny);
                }
                if (typeof e.applyStun === 'function') {
                  e.applyStun(pullResult.rootDurationMs, nowMs);
                }
              } else {
                let vx = (dirX / len) * 80;
                let vy = (dirY / len) * 80;
                if (Math.abs(vx) < 1e-15) vx = 0;
                if (Math.abs(vy) < 1e-15) vy = 0;
                e.setVelocity(vx, vy);
              }
            } else {
              if (pullResult.rootDurationMs > 0 && typeof e.applyStun === 'function') {
                e.applyStun(pullResult.rootDurationMs, nowMs);
              } else {
                e.setVelocity(0, 0);
              }
            }
          }
        }
      }
    }

    const bombId = this.allocBombId('bomb');
    bomb.setData('id', bombId);
    bomb.setData('owner', 'player');
    bomb.setData('power', this.bombPower);
    bomb.setData('type', this.activeBombType);

    const fuseReductionRatio = Math.max(
      0,
      Math.min(0.6, Number(this.appliedPerkBonuses?.bombCooldownReduction) || 0)
    );
    const baseFuseMs =
      fuseReductionRatio > 0 ? Math.max(800, Math.round(2000 * (1 - fuseReductionRatio))) : 2000;
    let fuseDuration = baseFuseMs;
    let entangledGhostId: number | string | undefined;
    let entangledPairedR: number | undefined;
    let entangledPairedC: number | undefined;
    if (this.dynamicHazard) {
      const hazardInteraction = this.dynamicHazard.onBombPlaced(bombId, row, col, this.bombPower, baseFuseMs);
      fuseDuration = hazardInteraction.modifiedFuseMs;

      // Subspace Hyper-Fuse: fuse compressed to 1500ms when placed on Spire anchor
      if (fuseDuration === HYPER_FUSE_MS) {
        bomb.setTint(0x38bdf8);
        this.dynamicHazardAudio?.playHyperFuseTick();
        this.spawnFloatingText(centerX, centerY - 25, '⚡ HYPER-FUSE (1.5s)', '#38bdf8');
      }

      if (
        hazardInteraction.isEntangled &&
        hazardInteraction.ghostBombId !== undefined &&
        hazardInteraction.pairedR !== undefined &&
        hazardInteraction.pairedC !== undefined
      ) {
        entangledGhostId = hazardInteraction.ghostBombId;
        entangledPairedR = hazardInteraction.pairedR;
        entangledPairedC = hazardInteraction.pairedC;
      }
    }

    if (this.frostHazard && this.frostHazard.state !== FrostLifecycleState.DORMANT && this.frostHazard.state !== FrostLifecycleState.THAW_COOLDOWN) {
      const frostInteraction = this.frostHazard.onBombPlaced(bombId, row, col, this.bombPower, fuseDuration);
      if (frostInteraction.isFrozen) {
        fuseDuration = frostInteraction.modifiedFuseMs;
        bomb.setTint(0x93c5fd);
        this.spawnFloatingText(centerX, centerY - 25, '❄️ GLACIAL FUSE (+1.5s)', '#93c5fd');
      }
    }

    if (this.voltHazard && this.voltHazard.state !== VoltLifecycleState.DORMANT && this.voltHazard.state !== VoltLifecycleState.DISCHARGE_COOLDOWN) {
      const voltInteraction = this.voltHazard.onBombPlaced(bombId, row, col, this.bombPower, fuseDuration);
      if (voltInteraction.isVoltCharged) {
        fuseDuration = voltInteraction.modifiedFuseMs;
        bomb.setTint(voltInteraction.tint ?? 0xfacc15);
        this.spawnFloatingText(centerX, centerY - 25, voltInteraction.floatingText ?? '⚡ VOLT CHARGED (-1.2s)', '#facc15');
      }
    }

    if (this.magmaHazard && this.magmaHazard.state !== MagmaLifecycleState.DORMANT && this.magmaHazard.state !== MagmaLifecycleState.OBSIDIAN_COOLDOWN) {
      const magmaInteraction = this.magmaHazard.onBombPlaced(bombId, row, col, this.bombPower, fuseDuration);
      if (magmaInteraction.isPyroFused) {
        fuseDuration = magmaInteraction.modifiedFuseMs;
        bomb.setTint(magmaInteraction.tint ?? 0xf97316);
        this.spawnFloatingText(centerX, centerY - 25, magmaInteraction.floatingText ?? '🔥 PYRO-FUSED (-1.2s)', '#f97316');
      }
    }

    if (this.miasmaHazard && this.miasmaHazard.state !== MiasmaLifecycleState.DORMANT && this.miasmaHazard.state !== MiasmaLifecycleState.SPORE_DISSIPATION) {
      const miasmaInteraction = this.miasmaHazard.onBombPlaced(bombId, row, col, this.bombPower, fuseDuration);
      if (miasmaInteraction.isBioFused) {
        fuseDuration = miasmaInteraction.modifiedFuseMs;
        bomb.setTint(miasmaInteraction.tint ?? MIASMA_SUPER_BOMB_TINT);
        this.spawnFloatingText(centerX, centerY - 25, miasmaInteraction.floatingText ?? FLOATING_TEXT_BIO_FUSED, '#10b981');
      }
    }

    if (this.chronoHazard && this.chronoHazard.state !== ChronoLifecycleState.DORMANT && this.chronoHazard.state !== ChronoLifecycleState.TACHYON_RECOVERY) {
      const chronoInteraction = this.chronoHazard.onBombPlaced(bombId, row, col, this.bombPower, fuseDuration);
      if (chronoInteraction.isChronoShifted) {
        fuseDuration = chronoInteraction.modifiedFuseMs;
        bomb.setTint(chronoInteraction.tint ?? CHRONO_SUPER_BOMB_TINT);
        this.spawnFloatingText(centerX, centerY - 25, chronoInteraction.floatingText ?? FLOATING_TEXT_CHRONO_SHIFTED, '#818cf8');
      }
    }

    if (this.solarHazard && this.solarHazard.state !== SolarLifecycleState.DORMANT && this.solarHazard.state !== SolarLifecycleState.CORONA_RECOVERY) {
      const solarInteraction = this.solarHazard.onBombPlaced(bombId, row, col, this.bombPower, fuseDuration);
      if (solarInteraction.isSolarFused) {
        fuseDuration = solarInteraction.modifiedFuseMs;
        bomb.setTint(solarInteraction.tint ?? SOLAR_SUPER_BOMB_TINT);
        this.spawnFloatingText(centerX, centerY - 25, solarInteraction.floatingText ?? FLOATING_TEXT_SOLAR_FUSED, '#f59e0b');
      }
    }

    if (this.nebulaHazard && this.nebulaHazard.state !== NebulaLifecycleState.DORMANT && this.nebulaHazard.state !== NebulaLifecycleState.STELLAR_DAWN) {
      const nebulaInteraction = this.nebulaHazard.onBombPlaced(bombId, row, col, this.bombPower, fuseDuration);
      if (nebulaInteraction.isAccelerated) {
        fuseDuration = Math.max(800, fuseDuration - nebulaInteraction.fuseAccelerationMs);
        bomb.setTint(nebulaInteraction.bombTint ?? NEBULA_SUPER_BOMB_TINT);
        this.spawnFloatingText(centerX, centerY - 25, nebulaInteraction.floatingText ?? FLOATING_TEXT_NEBULA_FUSED, '#a855f7');
      }
    }

    if (this.abyssalHazard && this.abyssalHazard.state !== AbyssalLifecycleState.DORMANT && this.abyssalHazard.state !== AbyssalLifecycleState.OCEANIC_CALM) {
      const abyssalInteraction = this.abyssalHazard.onBombPlaced(bombId, row, col, this.bombPower, fuseDuration);
      if (abyssalInteraction.isAccelerated) {
        fuseDuration = Math.max(800, fuseDuration - abyssalInteraction.fuseAccelerationMs);
        bomb.setTint(abyssalInteraction.bombTint ?? ABYSSAL_SUPER_BOMB_TINT);
        this.spawnFloatingText(centerX, centerY - 25, abyssalInteraction.floatingText ?? FLOATING_TEXT_ABYSSAL_FUSED, '#0ea5e9');
      }
    }

    // Apply special bomb variant properties & visual tints
    if (this.activeBombType === 'REMOTE_BOMB') {
      bomb.setData('isRemoteBomb', true);
      bomb.setTint(0xef4444);
      fuseDuration = Math.max(fuseDuration, 8000);
    } else if (this.activeBombType === 'LANDMINE') {
      const nowMs =
        typeof this.time?.now === 'number' && Number.isFinite(this.time.now) ? this.time.now : Date.now();
      bomb.setData('isLandmine', true);
      bomb.setData('landmineArmed', false);
      bomb.setData('armedAtMs', nowMs + 400);
      bomb.setTint(0xf59e0b);
      fuseDuration = Math.max(fuseDuration, 12000);
    } else if (this.activeBombType === 'ICE_BOMB') {
      bomb.setTint(0x38bdf8);
    } else if (this.activeBombType === 'POISON_MIST') {
      bomb.setTint(0x10b981);
    } else if (this.activeBombType === 'CLUSTER_BOMB') {
      bomb.setTint(0xa855f7);
    } else if (this.activeBombType === 'PIERCING_BOMB') {
      bomb.setTint(0xf97316);
    } else if (this.activeBombType === 'RICOCHET_BOMB') {
      bomb.setTint(0xec4899);
    }

    // Quantum Entanglement: Ghost bomb spawned at paired spire with finalized fuse & bomb variant
    if (
      entangledGhostId !== undefined &&
      entangledPairedR !== undefined &&
      entangledPairedC !== undefined
    ) {
      const ghostSpawned = this.spawnGhostBomb(
        entangledGhostId,
        bombId,
        entangledPairedR,
        entangledPairedC,
        this.bombPower,
        fuseDuration,
        this.activeBombType
      );
      if (!ghostSpawned) {
        this.dynamicHazard?.releaseBombEntanglement(entangledGhostId);
      }
    }

    const placedBombVariant = this.activeBombType;
    const scale = fuseDuration / 2000;
    // Multi-stage 4-phase asymmetric accelerating pulse tween chain with 100ms pre-detonation whiteout contraction
    const tweenChain = this.tweens.chain({
      targets: bomb,
      tweens: [
        // Phase 1: Asymmetric Rhythmic Heartbeat (scaled)
        {
          scaleX: 1.14,
          scaleY: 1.04,
          duration: 250 * scale,
          yoyo: true,
          repeat: 1,
          ease: 'Sine.easeInOut',
        },
        // Phase 2: Boiling Pressure Amber Swell (scaled)
        {
          scaleX: 1.22,
          scaleY: 0.92,
          duration: 150 * scale,
          yoyo: true,
          repeat: 1,
          ease: 'Quad.easeInOut',
          onStart: () => {
            if (bomb.active && placedBombVariant === 'REGULAR') {
              bomb.setTint(fuseDuration === HYPER_FUSE_MS ? 0x0284c7 : 0xff8844);
            }
          },
        },
        // Phase 3: Critical Detonation Hyper-Pulse & Micro-Jitter (scaled)
        {
          scaleX: 1.32,
          scaleY: 1.12,
          angle: 3.5,
          duration: 50 * scale,
          yoyo: true,
          repeat: 2,
          ease: 'Back.easeOut',
          onStart: () => {
            if (bomb.active && placedBombVariant === 'REGULAR') {
              bomb.setTint(fuseDuration === HYPER_FUSE_MS ? 0x0ea5e9 : 0xff2222);
            }
          },
        },
        // Phase 4: Detonation Anticipation Gasp & Whiteout Contraction (scaled)
        {
          scaleX: 0.80,
          scaleY: 0.80,
          duration: 100 * scale,
          ease: 'Quad.easeIn',
          onStart: () => {
            if (bomb.active) {
              bomb.setTint(0xffffff);
              bomb.setAngle(0);
            }
          },
        },
      ],
    });

    const fuseTimer = this.time.delayedCall(fuseDuration, () => {
      if (bomb && bomb.active) {
        const curCol = Math.floor(bomb.x / TILE_SIZE);
        const curRow = Math.floor(bomb.y / TILE_SIZE);
        this.explodeBomb(bomb, curRow, curCol);
      }
    });
    if (this.isTimeFrozen && fuseTimer) {
      fuseTimer.paused = true;
      if (tweenChain && typeof tweenChain.pause === 'function') {
        tweenChain.pause();
      }
    }
    bomb.setData('fuseTimer', fuseTimer);
    bomb.setData('tweenChain', tweenChain);

    this.activeBombs++;
    this.emitStatsUpdate();
  }

  /**
   * Spawns an Entangled Ghost Bomb at the paired Spire crystal
   * Cloned properties, holographic visuals, and synchronized detonation
   */
  spawnGhostBomb(
    ghostId: number | string,
    parentBombId: string,
    row: number,
    col: number,
    power: number,
    fuseMs: number,
    bombType: ItemType | 'REGULAR' = this.activeBombType || 'REGULAR'
  ): boolean {
    const centerX = col * TILE_SIZE + TILE_SIZE / 2;
    const centerY = row * TILE_SIZE + TILE_SIZE / 2;

    if (this.hasActiveBombAtPixel(centerX, centerY)) return false;

    const ghostBomb = this.acquirePooledGroupSprite(this.bombs, centerX, centerY, 'bomb');
    if (!ghostBomb) return false;
    this.resetPooledBombState(ghostBomb);
    ghostBomb.setDepth(RENDER_DEPTH.BOMBS);
    (ghostBomb.body as Phaser.Physics.Arcade.Body)?.setSize(32, 32).setOffset(4, 4);
    (ghostBomb.body as Phaser.Physics.Arcade.Body)?.setImmovable(true);
    applyPhysicsBodyInvariantGuard(ghostBomb, 32, 32, 4, 4);
    this.populateBombIgnoringColliders(ghostBomb);

    ghostBomb.setData('id', ghostId);
    ghostBomb.setData('parentBombId', parentBombId);
    ghostBomb.setData('owner', 'player');
    ghostBomb.setData('power', power);
    ghostBomb.setData('type', bombType || 'REGULAR');
    if (bombType === 'REMOTE_BOMB') {
      ghostBomb.setData('isRemoteBomb', true);
    } else if (bombType === 'LANDMINE') {
      const nowMs =
        typeof this.time?.now === 'number' && Number.isFinite(this.time.now) ? this.time.now : Date.now();
      ghostBomb.setData('isLandmine', true);
      ghostBomb.setData('landmineArmed', false);
      ghostBomb.setData('armedAtMs', nowMs + 400);
    }
    ghostBomb.setData('isGhostBomb', true);

    // Translucent cyan holographic appearance (GDD spec)
    ghostBomb.setTint(0x00ffff);
    ghostBomb.setAlpha(0.8);

    const scale = fuseMs / 2000;
    const tweenChain = this.tweens.chain({
      targets: ghostBomb,
      tweens: [
        {
          scaleX: 1.14,
          scaleY: 1.04,
          duration: 250 * scale,
          yoyo: true,
          repeat: 1,
          ease: 'Sine.easeInOut',
        },
        {
          scaleX: 1.22,
          scaleY: 0.92,
          duration: 150 * scale,
          yoyo: true,
          repeat: 1,
          ease: 'Quad.easeInOut',
          onStart: () => {
            if (ghostBomb.active) ghostBomb.setTint(0x38bdf8);
          },
        },
        {
          scaleX: 1.32,
          scaleY: 1.12,
          angle: 3.5,
          duration: 50 * scale,
          yoyo: true,
          repeat: 2,
          ease: 'Back.easeOut',
          onStart: () => {
            if (ghostBomb.active) ghostBomb.setTint(0x67e8f9);
          },
        },
        {
          scaleX: 0.80,
          scaleY: 0.80,
          duration: 100 * scale,
          ease: 'Quad.easeIn',
          onStart: () => {
            if (ghostBomb.active) {
              ghostBomb.setTint(0xffffff);
              ghostBomb.setAngle(0);
            }
          },
        },
      ],
    });

    const fuseTimer = this.time.delayedCall(fuseMs, () => {
      if (ghostBomb && ghostBomb.active) {
        const curCol = Math.floor(ghostBomb.x / TILE_SIZE);
        const curRow = Math.floor(ghostBomb.y / TILE_SIZE);
        this.explodeBomb(ghostBomb, curRow, curCol);
      }
    });
    if (this.isTimeFrozen && fuseTimer) {
      fuseTimer.paused = true;
      if (tweenChain && typeof tweenChain.pause === 'function') {
        tweenChain.pause();
      }
    }
    ghostBomb.setData('fuseTimer', fuseTimer);
    ghostBomb.setData('tweenChain', tweenChain);

    this.spawnFloatingText(centerX, centerY - 25, '✦ QUANTUM ENTANGLED', '#00ffff');
    return true;
  }

  placeEnemyBomb(enemy: Phaser.GameObjects.GameObject, row: number, col: number, power: number, fuseMs: number = 2000): boolean {
    if (this.isGameOver) return false;

    // Hard ceiling: max 2 active enemy bombs on arena
    let enemyBombCount = 0;
    const bombChildren = this.bombs.getChildren();
    for (let i = 0; i < bombChildren.length; i++) {
      const b = bombChildren[i] as Phaser.Physics.Arcade.Sprite;
      if (b && b.active && b.getData('owner') === 'enemy') {
        enemyBombCount++;
        if (enemyBombCount >= 2) return false;
      }
    }

    const centerX = col * TILE_SIZE + TILE_SIZE / 2;
    const centerY = row * TILE_SIZE + TILE_SIZE / 2;

    // Prevent placing multiple bombs on same tile
    if (this.hasActiveBombAtPixel(centerX, centerY)) return false;

    const bomb = this.acquirePooledGroupSprite(this.bombs, centerX, centerY, 'bomb');
    if (!bomb) return false;
    this.resetPooledBombState(bomb);
    bomb.setDepth(RENDER_DEPTH.BOMBS);
    (bomb.body as Phaser.Physics.Arcade.Body)?.setSize(32, 32).setOffset(4, 4);
    (bomb.body as Phaser.Physics.Arcade.Body)?.setImmovable(true);
    applyPhysicsBodyInvariantGuard(bomb, 32, 32, 4, 4);

    this.populateBombIgnoringColliders(bomb, enemy as Phaser.GameObjects.GameObject);

    const bombId = this.allocBombId('bomb_e');
    bomb.setData('id', bombId);
    bomb.setData('owner', 'enemy');
    bomb.setData('enemy', enemy);
    const enemySpawnGen = (enemy as unknown as { spawnGeneration?: number })?.spawnGeneration;
    if (typeof enemySpawnGen === 'number') {
      bomb.setData('ownerSpawnGen', enemySpawnGen);
    }
    bomb.setData('power', power);

    // Distinct purple/amethyst pulse tint (0xd946ef)
    bomb.setTint(0xd946ef);

    // Multi-stage 4-phase accelerating pulse tween chain with purple/amethyst theme & 100ms pre-detonation whiteout
    const p1 = Math.round(fuseMs * 0.50 / 4);
    const p2 = Math.round(fuseMs * 0.30 / 4);
    const p3 = Math.round(fuseMs * 0.15 / 6);
    const p4 = Math.max(50, fuseMs - (p1 * 4 + p2 * 4 + p3 * 6));

    const tweenChain = this.tweens.chain({
      targets: bomb,
      tweens: [
        {
          scaleX: 1.14,
          scaleY: 1.04,
          duration: p1,
          yoyo: true,
          repeat: 1,
          ease: 'Sine.easeInOut',
        },
        {
          scaleX: 1.22,
          scaleY: 0.92,
          duration: p2,
          yoyo: true,
          repeat: 1,
          ease: 'Quad.easeInOut',
          onStart: () => {
            if (bomb.active) bomb.setTint(0xc084fc);
          },
        },
        {
          scaleX: 1.32,
          scaleY: 1.12,
          angle: 3.5,
          duration: p3,
          yoyo: true,
          repeat: 2,
          ease: 'Back.easeOut',
          onStart: () => {
            if (bomb.active) bomb.setTint(0xa855f7);
          },
        },
        {
          scaleX: 0.80,
          scaleY: 0.80,
          duration: p4,
          ease: 'Quad.easeIn',
          onStart: () => {
            if (bomb.active) {
              bomb.setTint(0xffffff);
              bomb.setAngle(0);
            }
          },
        },
      ],
    });

    const fuseTimer = this.time.delayedCall(fuseMs, () => {
      if (bomb && bomb.active) {
        const curCol = Math.floor(bomb.x / TILE_SIZE);
        const curRow = Math.floor(bomb.y / TILE_SIZE);
        this.explodeBomb(bomb, curRow, curCol);
      }
    });
    if (this.isTimeFrozen && fuseTimer) {
      fuseTimer.paused = true;
      if (tweenChain && typeof tweenChain.pause === 'function') {
        tweenChain.pause();
      }
    }
    bomb.setData('fuseTimer', fuseTimer);
    bomb.setData('tweenChain', tweenChain);

    return true;
  }

  placeAllyBomb(ally: MiniBomberAlly, row: number, col: number, power: number): boolean {
    if (this.isGameOver) return false;

    const centerX = col * TILE_SIZE + TILE_SIZE / 2;
    const centerY = row * TILE_SIZE + TILE_SIZE / 2;

    if (this.hasActiveBombAtPixel(centerX, centerY)) return false;

    const bomb = this.acquirePooledGroupSprite(this.bombs, centerX, centerY, 'bomb');
    if (!bomb) return false;
    this.resetPooledBombState(bomb);
    bomb.setDepth(RENDER_DEPTH.BOMBS);
    (bomb.body as Phaser.Physics.Arcade.Body)?.setSize(32, 32).setOffset(4, 4);
    (bomb.body as Phaser.Physics.Arcade.Body)?.setImmovable(true);
    applyPhysicsBodyInvariantGuard(bomb, 32, 32, 4, 4);

    this.populateBombIgnoringColliders(bomb, ally as Phaser.GameObjects.GameObject);

    const bombId = this.allocBombId('bomb_a');
    bomb.setData('id', bombId);
    bomb.setData('owner', 'ally');
    bomb.setData('ally', ally);
    if (typeof ally?.spawnGeneration === 'number') {
      bomb.setData('ownerSpawnGen', ally.spawnGeneration);
    }
    bomb.setData('power', power);
    bomb.setTint(0x06b6d4); // Cyan tint for ally bombs

    const tweenChain = this.tweens.chain({
      targets: bomb,
      tweens: [
        {
          scaleX: 1.14,
          scaleY: 1.04,
          duration: 300,
          yoyo: true,
          repeat: 1,
          ease: 'Sine.easeInOut',
        },
        {
          scaleX: 1.22,
          scaleY: 0.92,
          duration: 180,
          yoyo: true,
          repeat: 1,
          ease: 'Quad.easeInOut',
          onStart: () => {
            if (bomb.active) bomb.setTint(0x38bdf8);
          },
        },
        {
          scaleX: 1.32,
          scaleY: 1.12,
          angle: 3.5,
          duration: 60,
          yoyo: true,
          repeat: 2,
          ease: 'Back.easeOut',
          onStart: () => {
            if (bomb.active) bomb.setTint(0x0284c7);
          },
        },
        {
          scaleX: 0.80,
          scaleY: 0.80,
          duration: 100,
          ease: 'Quad.easeIn',
          onStart: () => {
            if (bomb.active) {
              bomb.setTint(0xffffff);
              bomb.setAngle(0);
            }
          },
        },
      ],
    });
    bomb.setData('tweenChain', tweenChain);

    const fuseTimer = this.time.delayedCall(2500, () => {
      if (bomb && bomb.active) {
        const curCol = Math.floor(bomb.x / TILE_SIZE);
        const curRow = Math.floor(bomb.y / TILE_SIZE);
        this.explodeBomb(bomb, curRow, curCol);
      }
    });
    if (this.isTimeFrozen && fuseTimer) {
      fuseTimer.paused = true;
      if (tweenChain && typeof tweenChain.pause === 'function') {
        tweenChain.pause();
      }
    }
    bomb.setData('fuseTimer', fuseTimer);
    return true;
  }

  private handleBombBossCollision(
    bomb: Phaser.Physics.Arcade.Sprite,
    bRow: number,
    bCol: number,
    detonateInCutscene: boolean = false
  ): void {
    if (!bomb.active || !this.activeBoss) return;
    const st = this.activeBoss.bossState;
    if (st === BossState.DEFEATED) return;
    if (st === BossState.INTRO || st === BossState.INTERMISSION) {
      if (detonateInCutscene) {
        this.explodeBomb(bomb, bRow, bCol);
      }
      return;
    }

    // 1. Stun FIRST so kinetic/aerial/shielded bosses (Hamster, GummyBear, QueenBee, Titan, Flora)
    // open their tactical vulnerability window before single-hit bomb collision damage is applied.
    this.activeBoss.applyStun(2.5);

    // 2. Single-hit bomb damage guard (1 hit per bombId across collision + blast)
    const bId =
      typeof bomb.getData === 'function' ? (bomb.getData('id') as string | undefined) : undefined;
    if (!bId || !this.bossHitBombIds.has(bId)) {
      this.recordBossHitBombId(bId);
      const hit = this.activeBoss.takeBombDamage(1, 'bomb');
      if (hit && this.bossHUD) {
        this.bossHUD.setHp(this.activeBoss.currentHp);
      }
    }

    // 3. Trigger stun HUD only if boss survived and remains STUNNED (preserves DEFEATED on lethal hit)
    if (
      this.activeBoss &&
      (this.activeBoss.bossState as BossState) === BossState.STUNNED &&
      this.bossHUD
    ) {
      this.bossHUD.triggerStun(2.5, 'Bomb Collision Stun!');
    }

    // 4. Detonate bomb
    this.explodeBomb(bomb, bRow, bCol);
  }

  explodeBomb(bomb: Phaser.Physics.Arcade.Sprite, row?: number, col?: number) {
    if (!bomb.active) return;

    // Clean up timers & tweens (unpause first so Phaser Clock GC sweeps paused timers cleanly)
    const timer = bomb.getData('fuseTimer') as Phaser.Time.TimerEvent | undefined;
    if (timer && timer !== (bomb as unknown)) {
      timer.paused = false;
      if (typeof timer.remove === 'function') {
        timer.remove(false);
      }
      if (typeof (this.time as unknown as { removeEvent?: (ev: Phaser.Time.TimerEvent) => void })?.removeEvent === 'function') {
        this.time.removeEvent(timer);
      }
    }
    const chain = bomb.getData('tweenChain') as Phaser.Tweens.TweenChain | undefined;
    if (chain && chain !== (bomb as unknown) && typeof chain.stop === 'function') chain.stop();
    bomb.setData('fuseTimer', undefined);
    bomb.setData('tweenChain', undefined);

    const owner = (bomb.getData('owner') as string) || 'player';
    const bombPower = (bomb.getData('power') as number) || this.bombPower;
    const bombId = (bomb.getData('id') as string) || this.allocBombId('bomb');
    const detonatingParentBombId = bomb.getData('parentBombId') as string | number | undefined;
    const bombType = (bomb.getData('type') as string) || 'REGULAR';
    const isClusterSub = Boolean(bomb.getData('isClusterSubBomb'));
    const isChainDetonated = Boolean(bomb.getData('isChainDetonated'));

    // Compute dynamic detonation coordinates from sprite position (PHYS-02)
    const curCol = Math.floor(bomb.x / TILE_SIZE);
    const curRow = Math.floor(bomb.y / TILE_SIZE);
    const actualRow = Number.isFinite(curRow) && curRow >= 0 && curRow < ROWS ? curRow : (row ?? 0);
    const actualCol = Number.isFinite(curCol) && curCol >= 0 && curCol < COLS ? curCol : (col ?? 0);

    this.safeDisableSpriteBody(bomb);
    bomb.setData('parentBombId', undefined);
    bomb.setData('isSliding', false);
    bomb.setData('isChainDetonated', false);
    bomb.setData('isClusterSubBomb', false);
    bomb.setData('isLandmine', false);
    bomb.setData('landmineArmed', false);
    bomb.setData('isRemoteBomb', false);
    const ignoring = bomb.getData('ignoringColliders') as Set<Phaser.GameObjects.GameObject> | undefined;
    if (ignoring instanceof Set) {
      ignoring.clear();
    }

    const isGhostBomb = Boolean(bomb.getData('isGhostBomb'));
    const enemyOwnerRef = bomb.getData('enemy') as (BaseEntity | BomberEnemy) | undefined;
    const allyOwnerRef = bomb.getData('ally') as MiniBomberAlly | undefined;
    const ownerSpawnGen = bomb.getData('ownerSpawnGen') as number | undefined;
    bomb.setData('enemy', undefined);
    bomb.setData('ally', undefined);
    bomb.setData('ownerSpawnGen', undefined);

    // Isolated capacity management (ghost bombs do not consume regular bomb slots)
    this.releaseBombOwnerCapacity(owner, isGhostBomb, enemyOwnerRef, allyOwnerRef, true, ownerSpawnGen);

    // Chain Reaction Perk Bonus (+25%/+50% chain combo score & +5%/+10% ultimate charge per chained bomb)
    if (owner === 'player' && isChainDetonated && this.appliedPerkBonuses) {
      const rawScoreBonus = Number(this.appliedPerkBonuses.chainScoreBonus) || 0;
      const rawUltBonus = Number(this.appliedPerkBonuses.chainUltChargeBonus) || 0;
      const cScore =
        rawScoreBonus > 0
          ? rawScoreBonus <= 2
            ? Math.round(200 * rawScoreBonus)
            : Math.round(rawScoreBonus)
          : 0;
      const cUlt =
        rawUltBonus > 0
          ? rawUltBonus <= 1
            ? Math.round((this.ultimateMax || 100) * rawUltBonus)
            : rawUltBonus
          : 0;
      if (cScore > 0 || cUlt > 0) {
        if (cScore > 0) this.score += cScore;
        if (cUlt > 0) this.addUltimateCharge(cUlt);
        this.emitStatsUpdate();
      }
    }

    // Dynamic Hazard Tactical Bomb Interactions:
    // 1. Tachyon Overcharge (+2 blast power inside active beam)
    // 2. Synchronized Entanglement Detonation
    let effectivePower = bombPower;
    let isPiercing = bombType === 'PIERCING_BOMB';
    const entanglementStackBase = this.scratchChainStackTop;

    const hasExplicitParentLink =
      detonatingParentBombId !== undefined &&
      detonatingParentBombId !== null &&
      detonatingParentBombId !== (bomb as unknown);
    let pairedIdsRef: Array<number | string> | undefined;

    if (this.dynamicHazard) {
      const detResult = this.dynamicHazard.onBombDetonated(bombId, actualRow, actualCol, bombPower);
      if (detResult.overcharged) {
        effectivePower = detResult.modifiedPower;
        isPiercing = detResult.piercing;
        this.dynamicHazardAudio?.playTachyonOvercharge();
        const cX = actualCol * TILE_SIZE + TILE_SIZE / 2;
        const cY = actualRow * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(cX, cY - 25, '⚡ TACHYON OVERCHARGE (+2)', '#38bdf8');
      }
      if (detResult.pairedGhostBombIds && detResult.pairedGhostBombIds.length > 0) {
        pairedIdsRef = detResult.pairedGhostBombIds;
      }
    }

    // Queue synchronized entanglement partners (via DynamicHazard pool or persisted parentBombId)
    if (this.bombs) {
      const allBombs = this.bombs.getChildren();
      for (let i = 0; i < allBombs.length; i++) {
        const b = allBombs[i] as Phaser.Physics.Arcade.Sprite;
        if (!b || !b.active || b === bomb) continue;
        const bId = b.getData?.('id') as string | number | undefined;
        const bParentId = b.getData?.('parentBombId') as string | number | undefined;
        const hasValidBParent =
          bParentId !== undefined && bParentId !== null && bParentId !== (b as unknown);

        let isPartner = false;
        if (
          hasValidBParent &&
          (bParentId === bombId ||
            (typeof bParentId !== typeof bombId && String(bParentId) === String(bombId)))
        ) {
          isPartner = true;
        } else if (
          hasExplicitParentLink &&
          bId !== undefined &&
          bId !== null &&
          (bId === detonatingParentBombId ||
            (typeof bId !== typeof detonatingParentBombId &&
              String(bId) === String(detonatingParentBombId)))
        ) {
          isPartner = true;
        } else if (pairedIdsRef) {
          for (let pi = 0; pi < pairedIdsRef.length; pi++) {
            const pTarget = pairedIdsRef[pi];
            if (
              (bId !== undefined &&
                (bId === pTarget || (typeof bId !== typeof pTarget && String(bId) === String(pTarget)))) ||
              (hasValidBParent &&
                (bParentId === pTarget ||
                  (typeof bParentId !== typeof pTarget && String(bParentId) === String(pTarget))))
            ) {
              isPartner = true;
              break;
            }
          }
        }
        if (isPartner) {
          this.scratchChainStack[this.scratchChainStackTop++] = b;
        }
      }
    }

    if (this.frostHazard && this.frostHazard.state !== FrostLifecycleState.DORMANT && this.frostHazard.state !== FrostLifecycleState.THAW_COOLDOWN) {
      const fDet = this.frostHazard.onBombDetonated(bombId, actualRow, actualCol, effectivePower);
      if (fDet.isThermalShock) {
        effectivePower = fDet.modifiedPower;
        isPiercing = isPiercing || fDet.piercing;
        const cX = actualCol * TILE_SIZE + TILE_SIZE / 2;
        const cY = actualRow * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(cX, cY - 25, fDet.floatingText, '#38bdf8');
        this.score += fDet.bonusScore;
        this.emitStatsUpdate();
      }
    } else if (this.frostHazard) {
      this.frostHazard.releaseCryoBomb(bombId);
    }

    if (this.voltHazard && this.voltHazard.state !== VoltLifecycleState.DORMANT && this.voltHazard.state !== VoltLifecycleState.DISCHARGE_COOLDOWN) {
      const vDet = this.voltHazard.onBombDetonated(bombId, actualRow, actualCol, effectivePower);
      if (vDet.isChainLightning) {
        effectivePower = vDet.modifiedPower;
        isPiercing = isPiercing || vDet.piercing;
        const cX = actualCol * TILE_SIZE + TILE_SIZE / 2;
        const cY = actualRow * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(cX, cY - 25, vDet.floatingText || '⚡ CHAIN LIGHTNING (+200)', '#facc15');
        this.score += vDet.bonusScore;
        this.emitStatsUpdate();
      }
    }

    if (this.magmaHazard && this.magmaHazard.state !== MagmaLifecycleState.DORMANT && this.magmaHazard.state !== MagmaLifecycleState.OBSIDIAN_COOLDOWN) {
      const mDet = this.magmaHazard.onBombDetonated(bombId, actualRow, actualCol, effectivePower);
      if (mDet.isPyroclastic) {
        effectivePower = mDet.modifiedPower;
        isPiercing = isPiercing || mDet.piercing;
        const cX = actualCol * TILE_SIZE + TILE_SIZE / 2;
        const cY = actualRow * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(cX, cY - 25, mDet.floatingText || '🔥 PYROCLASTIC DETONATION (+200)', '#f97316');
        this.score += mDet.bonusScore;
        this.emitStatsUpdate();
      }
    }

    if (this.miasmaHazard && this.miasmaHazard.state !== MiasmaLifecycleState.DORMANT && this.miasmaHazard.state !== MiasmaLifecycleState.SPORE_DISSIPATION) {
      const miDet = this.miasmaHazard.onBombDetonated(bombId, actualRow, actualCol, effectivePower);
      if (miDet.isCatalytic) {
        effectivePower = miDet.modifiedPower;
        isPiercing = isPiercing || miDet.piercing;
        const cX = actualCol * TILE_SIZE + TILE_SIZE / 2;
        const cY = actualRow * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(cX, cY - 25, miDet.floatingText || FLOATING_TEXT_CATALYTIC_DETONATION, '#10b981');
        this.score += miDet.bonusScore;
        this.emitStatsUpdate();
      }
    }

    if (this.chronoHazard && this.chronoHazard.state !== ChronoLifecycleState.DORMANT && this.chronoHazard.state !== ChronoLifecycleState.TACHYON_RECOVERY) {
      const chDet = this.chronoHazard.onBombDetonated(bombId, actualRow, actualCol, effectivePower);
      if (chDet.isTemporalImplosion) {
        effectivePower = chDet.modifiedPower;
        isPiercing = isPiercing || chDet.piercing;
        const cX = actualCol * TILE_SIZE + TILE_SIZE / 2;
        const cY = actualRow * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(cX, cY - 25, chDet.floatingText || FLOATING_TEXT_TEMPORAL_IMPLOSION, '#818cf8');
        this.score += chDet.bonusScore;
        this.emitStatsUpdate();
      }
    }

    if (this.solarHazard && this.solarHazard.state !== SolarLifecycleState.DORMANT && this.solarHazard.state !== SolarLifecycleState.CORONA_RECOVERY) {
      const solDet = this.solarHazard.onBombDetonated(bombId, actualRow, actualCol, effectivePower);
      if (solDet.isSupernova) {
        effectivePower = solDet.modifiedPower;
        isPiercing = isPiercing || solDet.piercing;
        const cX = actualCol * TILE_SIZE + TILE_SIZE / 2;
        const cY = actualRow * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(cX, cY - 25, solDet.floatingText || FLOATING_TEXT_SUPERNOVA, '#f59e0b');
        this.score += solDet.bonusScore;
        this.emitStatsUpdate();
      }
    }

    if (this.nebulaHazard && this.nebulaHazard.state !== NebulaLifecycleState.DORMANT && this.nebulaHazard.state !== NebulaLifecycleState.STELLAR_DAWN) {
      const nebDet = this.nebulaHazard.onBombDetonated(bombId, actualRow, actualCol, effectivePower);
      if (nebDet.isSingularity) {
        effectivePower += nebDet.extraPower;
        isPiercing = true;
        const cX = actualCol * TILE_SIZE + TILE_SIZE / 2;
        const cY = actualRow * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(cX, cY - 25, nebDet.floatingText || FLOATING_TEXT_SINGULARITY_BURST, '#a855f7');
        this.score += nebDet.bonusScore;
        this.emitStatsUpdate();
      }
    }

    if (this.abyssalHazard && this.abyssalHazard.state !== AbyssalLifecycleState.DORMANT && this.abyssalHazard.state !== AbyssalLifecycleState.OCEANIC_CALM) {
      const abysDet = this.abyssalHazard.onBombDetonated(bombId, actualRow, actualCol, effectivePower);
      if (abysDet.isMaelstrom) {
        effectivePower += abysDet.extraPower;
        isPiercing = true;
        const cX = actualCol * TILE_SIZE + TILE_SIZE / 2;
        const cY = actualRow * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(cX, cY - 25, abysDet.floatingText || FLOATING_TEXT_MAELSTROM_BURST, '#0ea5e9');
        this.score += abysDet.bonusScore;
        this.addUltimateCharge(abysDet.ultimateChargeBonus || 10);
        this.emitStatsUpdate();
      }
    }

    if (this.gravityHazard) {
      this.gravityHazard.clearBombCoreArrival(bombId);
      if (
        this.gravityHazard.state === GravityLifecycleState.ACCRETION_SWIRL ||
        this.gravityHazard.state === GravityLifecycleState.SINGULARITY_BURST
      ) {
        const gDet = this.gravityHazard.onBombDetonatedInSingularity(actualRow, actualCol, effectivePower);
        if (gDet.collapsed) {
          const cX = actualCol * TILE_SIZE + TILE_SIZE / 2;
          const cY = actualRow * TILE_SIZE + TILE_SIZE / 2;
          this.spawnFloatingText(cX, cY - 25, gDet.floatingText || '🌀 SINGULARITY COLLAPSED!', '#c084fc');
          this.gravityHazardAudio?.playSingularityDissipation();
          this.score += 250;
          this.emitStatsUpdate();
        }
      }
    }

    this.applyBlastTileHazardImpacts(actualRow, actualCol);

    // Crisis blast interaction (clearing void creep, charging prisms, psionic disruption)
    if (this.crisisManager && this.crisisManager.getActiveCrisis()) {
      const activeCrisis = this.crisisManager.getActiveCrisis();
      const isPsychic = activeCrisis && (activeCrisis.id === 'psychic_invasion' || (activeCrisis as unknown as { type?: CrisisType }).type === CrisisType.PSYCHIC_INVASION);
      let psionicBefore = 0;
      const psychicCrisis = activeCrisis as unknown as { manifestations?: Array<{ isDestroyed: boolean }> } | null;
      if (isPsychic && psychicCrisis && Array.isArray(psychicCrisis.manifestations)) {
        for (let mi = 0; mi < psychicCrisis.manifestations.length; mi++) {
          if (psychicCrisis.manifestations[mi].isDestroyed) psionicBefore++;
        }
      }

      this.crisisManager.handleBombBlast(actualRow, actualCol, effectivePower);

      if (isPsychic && psychicCrisis && Array.isArray(psychicCrisis.manifestations)) {
        let psionicAfter = 0;
        for (let mi = 0; mi < psychicCrisis.manifestations.length; mi++) {
          if (psychicCrisis.manifestations[mi].isDestroyed) psionicAfter++;
        }
        if (psionicAfter > psionicBefore) {
          this.score += 500;
          this.addUltimateCharge(10);
          this.spawnFloatingText(actualCol * TILE_SIZE + 20, actualRow * TILE_SIZE + 20, '🧠 PSIONIC DISRUPTED! +500', '#ec4899');
          this.emitStatsUpdate();
        }
      }
    }

    // Mutant Flora boss root overgrowth cleanse
    const floraBoss = this.activeBoss as unknown as { cleanseRootsAt?: (r: number, c: number, p: number) => number } | null;
    if (floraBoss && typeof floraBoss.cleanseRootsAt === 'function') {
      const cleansed = floraBoss.cleanseRootsAt(actualRow, actualCol, effectivePower);
      if (cleansed > 0) {
        this.score += 150 * cleansed;
        this.spawnFloatingText(actualCol * TILE_SIZE + 20, actualRow * TILE_SIZE + 20, `🌿 OVERGROWTH CLEARED! +${150 * cleansed}`, '#10b981');
        this.emitStatsUpdate();
      }
    }

    // Relic proc on bomb exploded: Pyroclastic Prism (ARCH-RELIC-01)
    if (owner === 'player' && this.relicManager) {
      const detNowMs =
        typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
          ? this.time.now
          : Date.now();
      this.scratchTileCoord.r = actualRow;
      this.scratchTileCoord.c = actualCol;
      const relicExp = this.relicManager.onBombExploded(this.scratchTileCoord, detNowMs);
      if (relicExp.spawnDiagonalShards) {
        const hasCosmicSupernova = this.relicManager.hasSynergy(
          RelicId.PYROCLASTIC_PRISM,
          RelicId.VOID_SINGULARITY_LENS
        );
        const shardLiveEnemies = hasCosmicSupernova && this.enemies ? this.enemies.getChildren() : [];
        const shardStackBase = this.scratchChainStackTop;
        const shardActiveBombs = this.bombs ? this.bombs.getChildren() : [];
        for (let si = 0; si < relicExp.shards.length; si++) {
          const shard = relicExp.shards[si];
          for (let step = 1; step <= shard.maxDist; step++) {
            const sr = actualRow + shard.dr * step;
            const sc = actualCol + shard.dc * step;
            if (sr >= 0 && sr < ROWS && sc >= 0 && sc < COLS) {
              if (this.map[sr][sc] === TILE_WALL) break;
              this.applyBlastTileHazardImpacts(sr, sc);
              if (this.crisisManager && this.crisisManager.getActiveCrisis()) {
                this.crisisManager.handleBombBlast(sr, sc, 0);
              }
              this.spawnExplosion(sr, sc, false, owner, bombId, isPiercing, bombType);
              if (hasCosmicSupernova && shardLiveEnemies.length > 0) {
                for (let sei = 0; sei < shardLiveEnemies.length; sei++) {
                  const se = shardLiveEnemies[sei] as BaseEntity;
                  if (!se || !se.active || se.isDead) continue;
                  if (Math.floor(se.y / TILE_SIZE) === sr && Math.floor(se.x / TILE_SIZE) === sc) {
                    if (typeof se.takeDamage === 'function') {
                      const died = Boolean(se.takeDamage(2, 'player', detNowMs));
                      if (died || se.isDead || !se.active) {
                        this.handlePlayerEnemyKillRewards(se, true);
                      }
                    }
                  }
                }
              }
              const shardKey = TILE_KEY_LUT[sr * COLS + sc];
              if (this.map[sr][sc] === TILE_BLOCK || this.destroyedBlocksThisTick.has(shardKey)) {
                this.destroyedBlocksThisTick.add(shardKey);
                if (this.map[sr][sc] === TILE_BLOCK) {
                  this.destroyBlock(sr, sc);
                }
                break;
              }
              for (let bIdx = 0; bIdx < shardActiveBombs.length; bIdx++) {
                const otherBomb = shardActiveBombs[bIdx] as Phaser.Physics.Arcade.Sprite;
                if (otherBomb && otherBomb.active) {
                  const bCol = Math.floor(otherBomb.x / TILE_SIZE);
                  const bRow = Math.floor(otherBomb.y / TILE_SIZE);
                  if (bRow === sr && bCol === sc) {
                    this.scratchChainStack[this.scratchChainStackTop++] = otherBomb;
                  }
                }
              }
            }
          }
        }
        this.detonateStackedChainRange(shardStackBase);
      }

      if (this.relicManager.hasAnyDetonationEnemyRelic()) {
        const psionicEnemies = this.gatherRelicEnemyCandidates();
        const psionicEnemyChildren = this.enemies ? this.enemies.getChildren() : [];
        const cX = actualCol * TILE_SIZE + TILE_SIZE / 2;
        const cY = actualRow * TILE_SIZE + TILE_SIZE / 2;

        // Relic proc on bomb exploded: Psionic Feedback Crystal & Precognitive Resonance
        const psionicProc = this.relicManager.onBombDetonationPsionicPulse(
          actualRow,
          actualCol,
          psionicEnemies,
          this.crisisManager ? this.crisisManager.isCrisisActive() : false,
          this.matchSecondsRemaining ?? 60,
          detNowMs
        );
        if (psionicProc && psionicProc.triggered) {
          let psionicDispelledCount = 0;
          if (this.crisisManager?.isCrisisActive()) {
            const rBound = Math.ceil(psionicProc.pulseRadius);
            const minPR = Math.max(1, actualRow - rBound);
            const maxPR = Math.min(ROWS - 2, actualRow + rBound);
            const minPC = Math.max(1, actualCol - rBound);
            const maxPC = Math.min(COLS - 2, actualCol + rBound);
            for (let pr = minPR; pr <= maxPR; pr++) {
              for (let pc = minPC; pc <= maxPC; pc++) {
                if (Math.hypot(pr - actualRow, pc - actualCol) <= psionicProc.pulseRadius) {
                  if (this.crisisManager.dispelPsionicIllusionAt(pr, pc)) {
                    psionicDispelledCount++;
                    this.score += 150;
                  }
                }
              }
            }
            if (psionicDispelledCount > 0) {
              this.grantDistortionBarrier();
              this.emitStatsUpdate();
            }
          }
          if (psionicProc.affectedEnemyIds.length > 0 || psionicDispelledCount > 0) {
            this.spawnFloatingText(
              cX,
              cY - 25,
              psionicProc.isStunned ? '🧠 PRECOGNITIVE STUN!' : '🔮 PSIONIC PULSE!',
              '#c084fc'
            );
          }
          for (let ei = 0; ei < psionicEnemyChildren.length; ei++) {
            const e = psionicEnemyChildren[ei] as BaseEntity;
            if (!e || !e.active || e.isDead) continue;
            const eId = this.getStableEntityId(e);
            if (psionicProc.affectedEnemyIds.includes(eId)) {
              if (psionicProc.isStunned) {
                if (typeof e.applyStun === 'function') {
                  e.applyStun(1000, detNowMs);
                }
              } else if (typeof e.applySpeedMultiplier === 'function') {
                e.applySpeedMultiplier(0.5, 1500, detNowMs);
              }
            }
          }
        }

        // Relic proc: Quantum Warp Prism & Quantum Event Horizon
        let activeEnemies = this.gatherRelicEnemyCandidates();
        let enemyChildren = this.enemies ? this.enemies.getChildren() : [];
        const warpProc = this.relicManager.onBombDetonationQuantumWarp(
          actualRow,
          actualCol,
          activeEnemies,
          detNowMs
        );
        if (warpProc && warpProc.warpedEnemyIds.length > 0) {
          this.spawnFloatingText(
            cX,
            cY - 25,
            warpProc.isEmpowered ? '🌀 EVENT HORIZON!' : '🌌 QUANTUM WARP!',
            warpProc.isEmpowered ? '#a855f7' : '#38bdf8'
          );
          let warpKilledAny = false;
          for (let ei = 0; ei < enemyChildren.length; ei++) {
            const e = enemyChildren[ei] as BaseEntity;
            if (!e || !e.active || e.isDead) continue;
            const eId = this.getStableEntityId(e);
            if (warpProc.warpedEnemyIds.includes(eId)) {
              let died = false;
              if (typeof e.takeDamage === 'function') {
                died = Boolean(e.takeDamage(warpProc.damage, 'player', detNowMs));
              }
              if (died || e.isDead || !e.active) {
                warpKilledAny = true;
                this.handlePlayerEnemyKillRewards(e, false);
              } else if (e.active && !e.isDead) {
                if (warpProc.phaseDurationMs > 0 && typeof e.applySpeedMultiplier === 'function') {
                  e.applySpeedMultiplier(0.55, warpProc.phaseDurationMs, detNowMs);
                }
                if (warpProc.singularityPull) {
                  const angle = Phaser.Math.Angle.Between(e.x, e.y, cX, cY);
                  e.setVelocity(Math.cos(angle) * 180, Math.sin(angle) * 180);
                }
              }
            }
          }
          if (warpKilledAny) {
            activeEnemies = this.gatherRelicEnemyCandidates();
            enemyChildren = this.enemies ? this.enemies.getChildren() : [];
          }
        }

        // Relic proc: Cryo Glacial Core & Thermal Shock Reaction
        const cryoProc = this.relicManager.onBombDetonationCryoGlacial(
          actualRow,
          actualCol,
          activeEnemies,
          detNowMs
        );
        if (cryoProc && cryoProc.chilledEnemyIds.length > 0) {
          this.spawnFloatingText(
            cX,
            cY - 25,
            cryoProc.isThermalShock ? '🔥❄️ THERMAL SHATTER!' : '❄️ CRYO GLACIAL BURST!',
            cryoProc.isThermalShock ? '#f97316' : '#38bdf8'
          );
          let cryoKilledAny = false;
          for (let ei = 0; ei < enemyChildren.length; ei++) {
            const e = enemyChildren[ei] as BaseEntity;
            if (!e || !e.active || e.isDead) continue;
            const eId = this.getStableEntityId(e);
            if (cryoProc.chilledEnemyIds.includes(eId)) {
              let died = false;
              if (typeof e.takeDamage === 'function') {
                died = Boolean(e.takeDamage(cryoProc.damage, 'player', detNowMs));
              }
              const slowable = e as unknown as {
                applySpeedMultiplier?: (ratio: number, durationMs: number, nowOverrideMs?: number) => void;
              };
              if (died || e.isDead || !e.active) {
                cryoKilledAny = true;
                this.handlePlayerEnemyKillRewards(e, false);
              } else if (e.active && !e.isDead && typeof slowable.applySpeedMultiplier === 'function') {
                slowable.applySpeedMultiplier(1.0 - cryoProc.slowRatio, cryoProc.chillDurationMs, detNowMs);
              }
            }
          }
          if (cryoKilledAny) {
            activeEnemies = this.gatherRelicEnemyCandidates();
            enemyChildren = this.enemies ? this.enemies.getChildren() : [];
          }
        }

        // Relic proc: Tesla Overcharge Coil & Electro-Cryo Superconductor
        const teslaProc = this.relicManager.onBombDetonationTeslaCoil(
          actualRow,
          actualCol,
          activeEnemies,
          detNowMs
        );
        if (teslaProc && teslaProc.shockedEnemyIds.length > 0) {
          this.spawnFloatingText(
            cX,
            cY - 25,
            teslaProc.isSuperconductor ? '⚡❄️ SUPERCONDUCTOR!' : '⚡ CHAIN LIGHTNING!',
            teslaProc.isSuperconductor ? '#38bdf8' : '#facc15'
          );
          this.score += teslaProc.isSuperconductor ? 350 : 150;
          this.addUltimateCharge(5);
          this.emitStatsUpdate();

          let teslaKilledAny = false;
          for (let ei = 0; ei < enemyChildren.length; ei++) {
            const e = enemyChildren[ei] as BaseEntity;
            if (!e || !e.active || e.isDead) continue;
            const eId = this.getStableEntityId(e);
            if (teslaProc.shockedEnemyIds.includes(eId)) {
              let died = false;
              if (typeof e.takeDamage === 'function') {
                died = Boolean(e.takeDamage(teslaProc.damage, 'player', detNowMs));
              }
              if (died || e.isDead || !e.active) {
                teslaKilledAny = true;
                this.handlePlayerEnemyKillRewards(e, false);
              } else if (e.active && !e.isDead) {
                if (typeof e.applySpeedMultiplier === 'function') {
                  e.applySpeedMultiplier(1.0 - teslaProc.slowRatio, teslaProc.shockDurationMs, detNowMs);
                }
                if (typeof e.applyStun === 'function') {
                  e.applyStun(teslaProc.isSuperconductor ? 2000 : 1000, detNowMs);
                }
              }
            }
          }
          if (teslaKilledAny) {
            activeEnemies = this.gatherRelicEnemyCandidates();
            enemyChildren = this.enemies ? this.enemies.getChildren() : [];
          }
        }

        // Relic proc: Corrosive Miasmic Flask & Bio-Electric Neuro-Overload
        const miasmaProc = this.relicManager.onBombDetonationMiasmicFlask(
          actualRow,
          actualCol,
          activeEnemies,
          detNowMs
        );
        if (miasmaProc && miasmaProc.poisonedEnemyIds.length > 0) {
          this.spawnFloatingText(
            cX,
            cY - 25,
            miasmaProc.isNeuroOverload ? '⚡☣️ NEURO-OVERLOAD!' : '☣️ MIASMIC CORROSION!',
            miasmaProc.isNeuroOverload ? '#a855f7' : '#10b981'
          );
          this.score += miasmaProc.isNeuroOverload ? 350 : 150;
          this.addUltimateCharge(5);
          this.emitStatsUpdate();

          let miasmaKilledAny = false;
          for (let ei = 0; ei < enemyChildren.length; ei++) {
            const e = enemyChildren[ei] as BaseEntity;
            if (!e || !e.active || e.isDead) continue;
            const eId = this.getStableEntityId(e);
            if (miasmaProc.poisonedEnemyIds.includes(eId)) {
              let died = false;
              if (typeof e.takeDamage === 'function') {
                died = Boolean(e.takeDamage(miasmaProc.damage, 'player', detNowMs));
              }
              if (died || e.isDead || !e.active) {
                miasmaKilledAny = true;
                this.handlePlayerEnemyKillRewards(e, false);
              } else if (e.active && !e.isDead) {
                if (typeof e.applySpeedMultiplier === 'function') {
                  e.applySpeedMultiplier(1.0 - miasmaProc.slowRatio, miasmaProc.poisonDurationMs, detNowMs);
                }
                if (miasmaProc.isNeuroOverload && typeof e.applyStun === 'function') {
                  e.applyStun(2000, detNowMs);
                }
              }
            }
          }
          if (miasmaKilledAny) {
            activeEnemies = this.gatherRelicEnemyCandidates();
            enemyChildren = this.enemies ? this.enemies.getChildren() : [];
          }
        }

        // Relic proc: Abyssal Maelstrom Pearl & Hadal Brine Maelstrom (15th Relic + 11th Synergy)
        const abyssalProc = this.relicManager.onBombDetonationAbyssalPearl(
          actualRow,
          actualCol,
          activeEnemies,
          detNowMs
        );
        if (abyssalProc && abyssalProc.pulledEnemyIds.length > 0) {
          const isBrine = abyssalProc.isHadalBrineMaelstrom;
          this.playAbyssalRelicAudioCue(isBrine, detNowMs);
          this.spawnFloatingText(
            cX,
            cY - 25,
            isBrine ? '🌊☣️ HADAL BRINE MAELSTROM!' : '🌊 TIDAL MAELSTROM!',
            isBrine ? '#06b6d4' : '#0ea5e9'
          );

          // Pooled Zero-GC concentric maelstrom vortex rings
          if (this.circlePool && this.tweens) {
            const cPool = this.circlePool;
            const outerRing = cPool.acquire();
            if (outerRing) {
              outerRing
                .setActive(true)
                .setVisible(true)
                .setPosition(cX, cY)
                .setRadius(isBrine ? 56 : 44)
                .setFillStyle(isBrine ? 0x06b6d4 : 0x0ea5e9, 0.22)
                .setStrokeStyle(3, isBrine ? 0x10b981 : 0x38bdf8, 0.9)
                .setAlpha(0.95)
                .setScale(1.0)
                .setDepth(RENDER_DEPTH.EXPLOSIONS);
              let outerReleased = false;
              let unregisterOuter: (() => void) | undefined;
              const releaseOuter = () => {
                if (outerReleased) return;
                outerReleased = true;
                unregisterOuter?.();
                unregisterOuter = undefined;
                this.tweens?.killTweensOf?.(outerRing);
                outerRing.setStrokeStyle(0, 0, 0);
                if (this.circlePool === cPool) {
                  cPool.release(outerRing);
                }
              };
              unregisterOuter = this.registerTransientVfxCleanup?.(releaseOuter);
              this.tweens.add({
                targets: outerRing,
                scale: 0.2,
                alpha: 0,
                duration: 340,
                ease: 'Cubic.easeIn',
                onComplete: releaseOuter,
                onStop: releaseOuter,
              });
            }
          }

          let maelstromKills = 0;
          for (let ei = 0; ei < enemyChildren.length; ei++) {
            const e = enemyChildren[ei] as BaseEntity;
            if (!e || !e.active || e.isDead) continue;
            const eId = this.getStableEntityId(e);
            if (abyssalProc.pulledEnemyIds.includes(eId)) {
              const wasAlive = !e.isDead;
              const dx = cX - e.x;
              const dy = cY - e.y;
              const dist = Math.hypot(dx, dy);
              if (dist > 4 && typeof e.setVelocity === 'function') {
                const vx = (dx / dist) * abyssalProc.pullSpeedPx;
                const vy = (dy / dist) * abyssalProc.pullSpeedPx;
                e.setVelocity(vx, vy);
              }
              let died = false;
              if (typeof e.takeDamage === 'function') {
                died = Boolean(e.takeDamage(abyssalProc.damage, 'player', detNowMs));
              }
              if (wasAlive && (died || e.isDead || !e.active)) {
                maelstromKills++;
                this.handlePlayerEnemyKillRewards(e, false);
              } else if (e.active && !e.isDead) {
                if (typeof e.applySpeedMultiplier === 'function') {
                  e.applySpeedMultiplier(1.0 - abyssalProc.slowRatio, abyssalProc.undertowDurationMs, detNowMs);
                }
                if (abyssalProc.stunDurationMs > 0 && typeof e.applyStun === 'function') {
                  e.applyStun(abyssalProc.stunDurationMs, detNowMs);
                }
              }
            }
          }

          this.score += (isBrine ? 350 : 150) + maelstromKills * 100;
          this.addUltimateCharge(5 + maelstromKills * CHARGE_VALUES.ENEMY_DEFEATED);
          this.emitStatsUpdate();
        }
      }

      // Relic proc: Orbital Targeting Core (Zero-GC scalar coordinate capture)
      const orbitalProc = this.relicManager.onBombDetonationOrbitalTargeting(
        actualRow,
        actualCol,
        detNowMs
      );
      if (orbitalProc && orbitalProc.targetTiles.length > 0) {
        let t0 = -1;
        let t1 = -1;
        let t2 = -1;
        let t3 = -1;
        let t4 = -1;
        let validTileCount = 0;
        for (let ti = 0; ti < orbitalProc.targetTiles.length && validTileCount < 5; ti++) {
          const t = orbitalProc.targetTiles[ti];
          if (t.r >= 0 && t.r < ROWS && t.c >= 0 && t.c < COLS) {
            const packed = t.r * COLS + t.c;
            if (validTileCount === 0) t0 = packed;
            else if (validTileCount === 1) t1 = packed;
            else if (validTileCount === 2) t2 = packed;
            else if (validTileCount === 3) t3 = packed;
            else t4 = packed;
            validTileCount++;
          }
        }
        if (validTileCount > 0) {
          const strikeDamage = orbitalProc.damage;
          const strikeBombId = this.allocBombId('orbital');
          const scheduleOrbital = this.scheduleTransientCall
            ? (ms: number, cb: () => void) => this.scheduleTransientCall(ms, cb)
            : (ms: number, cb: () => void) => this.time?.delayedCall?.(ms, cb);
          scheduleOrbital(orbitalProc.delayMs, () => {
            if (this.isGameOver || (this.scene && typeof this.scene.isActive === 'function' && !this.scene.isActive())) {
              return;
            }
            const strikeNowMs =
              typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
                ? this.time.now
                : Date.now();
            const liveEnemies = this.enemies ? this.enemies.getChildren() : [];
            const liveBombs = this.bombs ? this.bombs.getChildren() : [];
            const orbitalStackBase = this.scratchChainStackTop;
            for (let ti = 0; ti < validTileCount; ti++) {
              const packed = ti === 0 ? t0 : ti === 1 ? t1 : ti === 2 ? t2 : ti === 3 ? t3 : t4;
              if (packed >= 0) {
                const tr = Math.floor(packed / COLS);
                const tc = packed % COLS;
                if (this.map[tr]?.[tc] === TILE_WALL) continue;
                this.applyBlastTileHazardImpacts(tr, tc);
                if (this.crisisManager && this.crisisManager.getActiveCrisis()) {
                  this.crisisManager.handleBombBlast(tr, tc, 0);
                }
                if (this.map[tr]?.[tc] === TILE_BLOCK) {
                  this.destroyedBlocksThisTick.add(TILE_KEY_LUT[tr * COLS + tc]);
                  this.destroyBlock(tr, tc);
                }
                this.spawnExplosion(tr, tc, ti === 0, 'player', strikeBombId, true);
                for (let ei = 0; ei < liveEnemies.length; ei++) {
                  const e = liveEnemies[ei] as BaseEntity;
                  if (!e || !e.active || e.isDead) continue;
                  if (Math.floor(e.y / TILE_SIZE) === tr && Math.floor(e.x / TILE_SIZE) === tc) {
                    if (typeof e.takeDamage === 'function') {
                      const died = Boolean(e.takeDamage(strikeDamage, 'player', strikeNowMs));
                      if (died || e.isDead || !e.active) {
                        this.handlePlayerEnemyKillRewards(e, true);
                      }
                    }
                  }
                }
                for (let bi = 0; bi < liveBombs.length; bi++) {
                  const otherBomb = liveBombs[bi] as Phaser.Physics.Arcade.Sprite;
                  if (otherBomb && otherBomb.active) {
                    const bCol = Math.floor(otherBomb.x / TILE_SIZE);
                    const bRow = Math.floor(otherBomb.y / TILE_SIZE);
                    if (bRow === tr && bCol === tc) {
                      this.scratchChainStack[this.scratchChainStackTop++] = otherBomb;
                    }
                  }
                }
              }
            }
            this.detonateStackedChainRange(orbitalStackBase);
          });
        }
      }
    }

    this.detonateStackedChainRange(entanglementStackBase);

    // 1. Tactile Camera Trauma & Debounced Hit-Stop (Juice M3)
    if (this.cameraTrauma) {
      this.cameraTrauma.addTrauma(0.35);
    }
    this.triggerHitStop(35);

    // 2. High-Impact Screen Flash (warm golden-white flash)
    this.cameras.main.flash(80, 255, 230, 160, false);

    // 3. Dynamic Expanding Shockwave Ring
    const centerX = actualCol * TILE_SIZE + TILE_SIZE / 2;
    const centerY = actualRow * TILE_SIZE + TILE_SIZE / 2;
    const shockwavePoolRef = this.graphicsPool;
    const shockwave = shockwavePoolRef ? shockwavePoolRef.acquire() : null;
    if (shockwave) {
      shockwave.setActive(true).setVisible(true);
      shockwave.setAlpha?.(1);
      shockwave.setDepth(RENDER_DEPTH.SHOCKWAVES);
      let shockwaveReleased = false;
      let shockwaveTween: Phaser.Tweens.Tween | undefined;
      let unregisterShockwave: (() => void) | undefined;
      const releaseShockwave = () => {
        if (shockwaveReleased) return;
        shockwaveReleased = true;
        unregisterShockwave?.();
        unregisterShockwave = undefined;
        if (shockwaveTween) {
          const tw = shockwaveTween;
          shockwaveTween = undefined;
          tw.stop?.();
        }
        if (this.graphicsPool === shockwavePoolRef) {
          shockwavePoolRef?.release(shockwave);
        }
      };
      unregisterShockwave = this.registerTransientVfxCleanup?.(releaseShockwave);
      shockwaveTween = this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 220,
        ease: 'Quad.easeOut',
        onUpdate: (tween) => {
          if (shockwaveReleased || !shockwave.active) return;
          const t = tween.getValue() ?? 0;
          shockwave.clear();
          shockwave.lineStyle(3 * (1 - t) + 0.5, 0xffe066, 0.85 * (1 - t));
          shockwave.strokeCircle(centerX, centerY, 8 + t * (TILE_SIZE * 1.3));
        },
        onComplete: () => {
          shockwaveTween = undefined;
          releaseShockwave();
        },
        onStop: () => {
          shockwaveTween = undefined;
          releaseShockwave();
        },
      });
    }

    // Spawn Epicenter Explosion (isCenter = true, passing bombId for PHYS-06)
    this.spawnExplosion(actualRow, actualCol, true, owner, bombId, isPiercing, bombType);

    // Epicenter chain reaction: detonate any other active bombs stacked on the same tile (Zero-GC re-entrant stack)
    const epicenterStackBase = this.scratchChainStackTop;
    const bombChildren = this.bombs.getChildren();
    for (let cIdx = 0; cIdx < bombChildren.length; cIdx++) {
      const otherBomb = bombChildren[cIdx] as Phaser.Physics.Arcade.Sprite;
      if (otherBomb && otherBomb.active && otherBomb !== bomb) {
        const bCol = Math.floor(otherBomb.x / TILE_SIZE);
        const bRow = Math.floor(otherBomb.y / TILE_SIZE);
        if (bRow === actualRow && bCol === actualCol) {
          this.scratchChainStack[this.scratchChainStackTop++] = otherBomb;
        }
      }
    }
    this.detonateStackedChainRange(epicenterStackBase);

    for (let dIdx = 0; dIdx < CARDINAL_DIRECTIONS.length; dIdx++) {
      const dir = CARDINAL_DIRECTIONS[dIdx];
      let blocksPierced = 0;
      for (let i = 1; i <= effectivePower; i++) {
        const nr = actualRow + dir.dr * i;
        const nc = actualCol + dir.dc * i;

        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) break;

        if (this.map[nr][nc] === TILE_WALL) {
          break; // Stop at unbreakable wall
        }

        this.applyBlastTileHazardImpacts(nr, nc);

        // PHYS-05: Prevent simultaneous blast ray piercing through destroyed blocks
        const key = TILE_KEY_LUT[nr * COLS + nc];
        const isBlock = this.map[nr][nc] === TILE_BLOCK || this.destroyedBlocksThisTick.has(key);

        if (isBlock) {
          this.destroyedBlocksThisTick.add(key);
          if (this.map[nr][nc] === TILE_BLOCK) {
            this.destroyBlock(nr, nc);
          }
          this.spawnExplosion(nr, nc, false, owner, bombId, isPiercing, bombType);
          if (!isPiercing || ++blocksPierced >= 3) {
            break;
          }
          continue;
        }

        // Empty tile, spawn explosion
        this.spawnExplosion(nr, nc, false, owner, bombId, isPiercing, bombType);

        // Check for chain reaction with other bombs (Zero-GC re-entrant stack snapshot)
        const rayStackBase = this.scratchChainStackTop;
        const activeBombsList = this.bombs.getChildren();
        for (let bIdx = 0; bIdx < activeBombsList.length; bIdx++) {
          const otherBomb = activeBombsList[bIdx] as Phaser.Physics.Arcade.Sprite;
          if (otherBomb && otherBomb.active) {
            const bCol = Math.floor(otherBomb.x / TILE_SIZE);
            const bRow = Math.floor(otherBomb.y / TILE_SIZE);
            if (bRow === nr && bCol === nc) {
              this.scratchChainStack[this.scratchChainStackTop++] = otherBomb;
            }
          }
        }
        this.detonateStackedChainRange(rayStackBase);
      }
    }

    // Cluster Bomb secondary sub-munitions (non-recursive 4-cardinal scatter)
    if (bombType === 'CLUSTER_BOMB' && !isClusterSub) {
      for (let dIdx = 0; dIdx < CARDINAL_DIRECTIONS.length; dIdx++) {
        const dir = CARDINAL_DIRECTIONS[dIdx];
        this.spawnClusterSubBomb(actualRow + dir.dr, actualCol + dir.dc, owner);
      }
    }
  }

  private applyBlastTileHazardImpacts(r: number, c: number): void {
    if (this.frostHazard) {
      this.frostHazard.onBombBlastImpact(r, c);
    }
    if (this.voltHazard) {
      this.voltHazard.onBombBlastImpact(r, c);
    }
    if (this.magmaHazard) {
      const quenchRes = this.magmaHazard.onBombBlastImpact(r, c);
      if (quenchRes.quenched) {
        const px = c * TILE_SIZE + TILE_SIZE / 2;
        const py = r * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(px, py - 20, quenchRes.floatingText, '#6366f1');
        if (this.magmaHazardAudio) {
          this.magmaHazardAudio.playObsidianQuenchSnap();
        }
      }
    }
    if (this.miasmaHazard) {
      const cleanseRes = this.miasmaHazard.onBombBlastImpact(r, c);
      if (cleanseRes.cleansed) {
        const px = c * TILE_SIZE + TILE_SIZE / 2;
        const py = r * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(px, py - 20, cleanseRes.floatingText, '#10b981');
        if (this.miasmaHazardAudio) {
          this.miasmaHazardAudio.playFloralCleanseSnap();
        }
      }
    }
    if (this.chronoHazard) {
      const stabRes = this.chronoHazard.onBombBlastImpact(r, c);
      if (stabRes.stabilized) {
        const px = c * TILE_SIZE + TILE_SIZE / 2;
        const py = r * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(px, py - 20, stabRes.floatingText, '#818cf8');
        if (this.chronoHazardAudio) {
          this.chronoHazardAudio.playTimelineStabilizeSnap();
        }
      }
    }
    if (this.solarHazard) {
      const calmRes = this.solarHazard.onBombBlastImpact(r, c);
      if (calmRes.quenched) {
        const px = c * TILE_SIZE + TILE_SIZE / 2;
        const py = r * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(px, py - 20, calmRes.floatingText, '#fbbf24');
        if (this.solarHazardAudio) {
          this.solarHazardAudio.playSolarCalmResolution();
        }
      }
    }
    if (this.nebulaHazard) {
      const calmRes = this.nebulaHazard.onBombBlastImpact(r, c);
      if (calmRes.cleanedTilesCount > 0) {
        const px = c * TILE_SIZE + TILE_SIZE / 2;
        const py = r * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(px, py - 20, calmRes.floatingText, '#c084fc');
        if (this.nebulaHazardAudio) {
          this.nebulaHazardAudio.playStardustCalmSnap();
        }
      }
    }
    if (this.abyssalHazard) {
      const calmRes = this.abyssalHazard.onBombBlastImpact(r, c);
      if (calmRes.cleanedTilesCount > 0) {
        const px = c * TILE_SIZE + TILE_SIZE / 2;
        const py = r * TILE_SIZE + TILE_SIZE / 2;
        this.spawnFloatingText(px, py - 20, calmRes.floatingText, '#38bdf8');
        if (this.abyssalHazardAudio) {
          this.abyssalHazardAudio.playOceanicCalmSnap();
        }
      }
    }
    if (this.crisisManager && this.crisisManager.dispelPsionicIllusionAt(r, c)) {
      const px = c * TILE_SIZE + TILE_SIZE / 2;
      const py = r * TILE_SIZE + TILE_SIZE / 2;
      this.score += 150;
      this.emitStatsUpdate();
      this.spawnFloatingText(px, py - 20, '+150 DISPELLED!', '#ec4899');
      this.grantDistortionBarrier();
    }
    if (this.dynamicHazard) {
      const impact = this.dynamicHazard.onBombBlastImpact(r, c);
      if (impact.polarized) {
        const px = c * TILE_SIZE + TILE_SIZE / 2;
        const py = r * TILE_SIZE + TILE_SIZE / 2;
        this.dynamicHazardAudio?.playPolarizationStrike(this.time?.now ?? Date.now());
        this.spawnFloatingText(px, py - 20, '★ POLARIZATION STRIKE (8.0s)', '#facc15');
        this.score += 350;
        this.emitStatsUpdate();

        // Purge 3x3 surrounding tiles if crisis manager is active
        if (this.crisisManager && this.crisisManager.getActiveCrisis()) {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              this.crisisManager.handleBombBlast(r + dr, c + dc, 1);
            }
          }
        }
      }
    }
  }

  public createExplosionSprite(x: number, y: number, owner: string = 'player'): Phaser.Physics.Arcade.Sprite | null {
    const exp = this.acquirePooledGroupSprite(this.explosions, x, y, 'explosion');
    if (!exp) return null;
    const prevCleanup =
      typeof exp.getData === 'function'
        ? (exp.getData('expCleanupTimer') as Phaser.Time.TimerEvent | undefined)
        : undefined;
    if (prevCleanup && prevCleanup !== (exp as unknown)) {
      prevCleanup.paused = false;
      prevCleanup.remove?.(false);
      if (typeof (this.time as unknown as { removeEvent?: (ev: Phaser.Time.TimerEvent) => void })?.removeEvent === 'function') {
        this.time.removeEvent(prevCleanup);
      }
      exp.setData('expCleanupTimer', undefined);
    }
    this.tweens?.killTweensOf?.(exp);
    exp.setAlpha?.(1);
    exp.setScale?.(1, 1);
    exp.clearTint?.();
    exp.setDepth(RENDER_DEPTH.EXPLOSIONS);
    exp.setData('owner', owner);
    exp.setData('bombType', 'REGULAR');

    // PHYS-04 & PHYS-REV-02: Inset hitbox by 2px on all sides (36x36 at offset 2,2) with invariant guard
    (exp.body as Phaser.Physics.Arcade.Body)?.setSize(36, 36).setOffset(2, 2);
    applyPhysicsBodyInvariantGuard(exp, 36, 36, 2, 2);
    return exp;
  }

  spawnExplosion(
    row: number,
    col: number,
    isCenter: boolean = false,
    owner: string = 'player',
    bombId?: string,
    isOverchargedPiercing: boolean = false,
    bombType: string = 'REGULAR'
  ) {
    const x = col * TILE_SIZE + TILE_SIZE / 2;
    const y = row * TILE_SIZE + TILE_SIZE / 2;

    const exp = this.createExplosionSprite(x, y, owner);
    if (exp) {
      exp.setData('bombType', bombType);
      // Center core has bright brilliant tint, arms have hot orange tint, tachyon overcharge has electric cyan tint
      if (bombType === 'ICE_BOMB') {
        exp.setTint(0x7dd3fc);
      } else if (bombType === 'POISON_MIST') {
        exp.setTint(0x34d399);
      } else if (isOverchargedPiercing) {
        exp.setTint(0x00ffff);
      } else if (isCenter) {
        exp.setTint(0xffffcc);
      } else {
        exp.setTint(0xff7722);
      }

      // Explosive bloom easing: pop in with easeOut, then rapid fade (Zero-GC scalar alpha & transient cleanup)
      exp.setScale(0.7);
      let expReleased = false;
      let unregisterExp: (() => void) | undefined;
      const releaseExp = () => {
        if (expReleased) return;
        expReleased = true;
        unregisterExp?.();
        unregisterExp = undefined;
        if (exp.active) {
          this.safeDisableSpriteBody(exp);
        }
      };
      if (this.tweens?.add) {
        unregisterExp = this.registerTransientVfxCleanup?.(releaseExp);
        this.tweens.add({
          targets: exp,
          scaleX: isCenter ? 1.35 : 1.2,
          scaleY: isCenter ? 1.35 : 1.2,
          alpha: 0.1,
          duration: 320,
          ease: 'Quad.easeOut',
          onComplete: releaseExp,
          onStop: releaseExp,
        });
      } else {
        const cleanupTimer = this.scheduleTransientCall(320, () => {
          exp.setData?.('expCleanupTimer', undefined);
          releaseExp();
        });
        exp.setData?.('expCleanupTimer', cleanupTimer);
      }
    }

    if (bombType === 'POISON_MIST') {
      this.setPoisonMistTile(row, col, 3500);
    } else if (bombType === 'ICE_BOMB' && this.enemies) {
      const iceNowMs =
        typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
          ? this.time.now
          : undefined;
      const enemiesList = this.enemies.getChildren();
      for (let ei = 0; ei < enemiesList.length; ei++) {
        const enemy = enemiesList[ei] as BaseEntity;
        if (!enemy || !enemy.active || enemy.isDead) continue;
        const er = Math.floor(enemy.y / TILE_SIZE);
        const ec = Math.floor(enemy.x / TILE_SIZE);
        if (er === row && ec === col) {
          enemy.applyStun?.(3000, iceNowMs);
          enemy.applySpeedMultiplier?.(0.35, 3500, iceNowMs);
          if (typeof enemy.applyTempTint === 'function') {
            enemy.applyTempTint(0x38bdf8);
          } else {
            enemy.setTint?.(0x38bdf8);
          }
        }
      }
    }

    // Check hit on active boss (PHYS-06: exactly 1 hit per bombId)
    if (this.activeBoss && this.activeBoss.bossState !== BossState.DEFEATED) {
      if (this.activeBoss instanceof MutantFloraBoss) {
        this.activeBoss.cleanseRootsAt(row, col, 0);
      }
      const dist = Phaser.Math.Distance.Between(x, y, this.activeBoss.x, this.activeBoss.y);
      if (dist < (this.activeBoss.config.colliderRadius || 35) + 20) {
        if (!bombId || !this.bossHitBombIds.has(bombId)) {
          this.recordBossHitBombId(bombId);
          if (this.activeBoss instanceof SteamToyTitanBoss && this.activeBoss.checkGearDeflection(x, y)) {
            this.activeBoss.spawnDeflectedGearShard(x, y);
            this.spawnFloatingText(this.activeBoss.x, this.activeBoss.y - 24, '⚙️ GEAR DEFLECTED!', '#f59e0b');
          } else if (
            this.activeBoss instanceof QueenBeeBoss &&
            this.activeBoss.isFlying &&
            this.activeBoss.activeShieldCount > 0
          ) {
            const popped = this.activeBoss.popShield();
            if (popped) {
              if (this.activeBoss.activeShieldCount === 0) {
                this.spawnFloatingText(
                  this.activeBoss.x,
                  this.activeBoss.y - 24,
                  '🧁 ALL SHIELDS SHATTERED (3.0s STUN)!',
                  '#fbbf24'
                );
                this.bossHUD?.triggerStun(3.0, '🧁 All Shields Shattered!');
              } else {
                this.spawnFloatingText(
                  this.activeBoss.x,
                  this.activeBoss.y - 24,
                  `🧁 SHIELD POPPED (${this.activeBoss.activeShieldCount}/4)!`,
                  '#fde047'
                );
              }
            }
          } else if (this.activeBoss instanceof HamsterBoss && !this.activeBoss.canTakeDamage()) {
            this.activeBoss.takeBombDamage(1, 'bomb');
            this.spawnFloatingText(this.activeBoss.x, this.activeBoss.y - 24, '🐹 GYRO SHIELD DEFLECTED!', '#22d3ee');
          } else if (this.activeBoss instanceof GummyBearBoss && !this.activeBoss.canTakeDamage()) {
            this.activeBoss.takeBombDamage(1, 'bomb');
            this.spawnFloatingText(this.activeBoss.x, this.activeBoss.y - 24, '🐻 GELATIN SKIN DEFLECTED!', '#f43f5e');
          } else {
            const hit = this.activeBoss.takeBombDamage(1, 'bomb');
            if (hit && this.bossHUD) {
              this.bossHUD.setHp(this.activeBoss.currentHp);
              if (this.activeBoss.bossState === BossState.STUNNED) {
                this.bossHUD.triggerStun(this.activeBoss.stunTimerMs / 1000, 'Bomb Blast Combo!');
              }
            }
            if (
              this.activeBoss &&
              (this.activeBoss.currentHp <= 0 ||
                (this.activeBoss.bossState as BossState) === BossState.DEFEATED)
            ) {
              this.handleActiveBossDefeated();
            }
          }
        }
      }
    }
  }

  spawnSpecificItem(type: ItemType, row: number, col: number, spawnTime?: number) {
    this.spawnItem(row, col, type, spawnTime);
  }

  applyStompSlow(slowPct: number = 0.30, durationMs: number = 1500) {
    const rawClampedPct = Math.max(0, Math.min(0.8, Number.isFinite(slowPct) ? slowPct : 0.3));
    const slowReduction = Math.max(
      0,
      Math.min(0.9, Number(this.appliedPerkBonuses?.groundSlowdownReduction) || 0)
    );
    const clampedPct = rawClampedPct * (1 - slowReduction);
    if (this.activeStompSlowTimer) {
      this.activeStompSlowTimer.remove?.(false);
      this.activeStompSlowTimer = null;
    }
    if (this.activeStompSlowDelta > 0) {
      this.playerSpeed += this.activeStompSlowDelta;
      this.activeStompSlowDelta = 0;
    }
    this.activeStompSlowFraction = 0;
    const permBaseSpeed = this.getPermanentBaseSpeed();
    let totalActiveDelta = 0;
    for (const entry of this.activeMasterySpeedBonuses.values()) {
      totalActiveDelta += entry.delta;
    }
    const preSlowSpeed =
      permBaseSpeed +
      totalActiveDelta +
      this.activeChronoSpeedBoost +
      this.activeAegisSpeedBonus;
    const targetSpeed = Math.max(70, preSlowSpeed * (1 - clampedPct));
    this.activeStompSlowDelta = Math.max(0, preSlowSpeed - targetSpeed);
    this.activeStompSlowFraction = clampedPct;
    this.playerSpeed = targetSpeed;
    if (this.time?.delayedCall) {
      this.activeStompSlowTimer = this.time.delayedCall(durationMs, () => {
        const curBaseSpeed = this.getPermanentBaseSpeed();
        this.activeStompSlowDelta = 0;
        this.activeStompSlowFraction = 0;
        this.activeStompSlowTimer = null;
        this.recomputeEffectivePlayerSpeed(curBaseSpeed);
      });
    }
  }

  destroyBlock(row: number, col: number) {
    this.map[row][col] = TILE_EMPTY;
    this.addUltimateCharge(CHARGE_VALUES.BLOCK_DESTROYED);
    const centerX = col * TILE_SIZE + TILE_SIZE / 2;
    const centerY = row * TILE_SIZE + TILE_SIZE / 2;

    let isChest = false;
    const blockChildren = this.blocks.getChildren();
    for (let bi = blockChildren.length - 1; bi >= 0; bi--) {
      const b = blockChildren[bi] as Phaser.Physics.Arcade.Sprite;
      if (b && b.active && b.getData('row') === row && b.getData('col') === col) {
        if (b.getData('isChest')) {
          isChest = true;
        }
        // Clean up ambient occlusion shadow
        const ao = b.getData('aoShadow') as Phaser.GameObjects.Rectangle | undefined;
        if (ao) {
          if (this.rectPool) this.rectPool.release(ao);
          b.setData('aoShadow', undefined);
        }

        // Zero-GC particle emitter
        if (this.blockDebrisEmitter) {
          this.blockDebrisEmitter.explode(8, centerX, centerY);
        } else {
          // Fallback if emitter not initialized (headless test environment)
          const rectPoolRef = this.rectPool;
          for (let fi = 0; fi < BLOCK_DEBRIS_FALLBACK_OFFSETS.length; fi++) {
            const off = BLOCK_DEBRIS_FALLBACK_OFFSETS[fi];
            const frag = rectPoolRef ? rectPoolRef.acquire() : null;
            if (!frag) continue;
            frag.setStrokeStyle?.(0, 0, 0);
            frag
              .setActive(true)
              .setVisible(true)
              .setPosition(centerX + off[0], centerY + off[1])
              .setSize(8, 8)
              .setFillStyle(isChest ? 0xfbbf24 : 0xb87333)
              .setAlpha(1)
              .setAngle(0)
              .setScale(1);
            frag.setDepth(RENDER_DEPTH.DEBRIS_PARTICLES);
            let fragReleased = false;
            let unregisterFrag: (() => void) | undefined;
            const releaseFrag = () => {
              if (fragReleased) return;
              fragReleased = true;
              unregisterFrag?.();
              unregisterFrag = undefined;
              this.tweens?.killTweensOf?.(frag);
              if (this.rectPool === rectPoolRef) {
                rectPoolRef?.release(frag);
              }
            };
            unregisterFrag = this.registerTransientVfxCleanup?.(releaseFrag);
            this.tweens.add({
              targets: frag,
              x: frag.x + off[2],
              y: frag.y + off[3],
              alpha: 0,
              angle: 45,
              duration: 220,
              onComplete: releaseFrag,
              onStop: releaseFrag,
            });
          }
        }

        b.destroy();
      }
    }

    if (this.destroyedBlocksThisTick.size >= 3) {
      this.triggerHitStop(45);
    }

    // 45% drop chance with anti-snowballing (+ sweet_tooth perk bonus, or 100% Rare/Epic guaranteed for gilded chests)
    const droppedItem = rollItemDrop(
      Math.random,
      this.populateScratchDropStats(),
      isChest ? 'CHEST' : 'BLOCK',
      this.appliedPerkBonuses?.itemDropRateBonus ?? 0,
      this.appliedPerkBonuses?.maxBombCapacity ?? MAX_BOMBS_CAP
    );
    if (droppedItem) {
      this.spawnItem(row, col, droppedItem);
    }
    if (isChest) {
      this.tryAwardRolledRelic(false, true, centerX, centerY);
    }
  }

  playerDie() {
    if (this.isGameOver) return;
    if (this.isInvulnerable) return;

    const hadSolarShield = Boolean(this.relicManager?.hasSolarShield);
    this.relicManager?.onPlayerDamaged();

    if (hadSolarShield || this.hasShield) {
      if (hadSolarShield) {
        // Radiant Overshield absorbs the hit FIRST without consuming Bubble Shield charges or perk shield tally
        this.hasShield = this.shieldCharges > 0;
      } else {
        if (this.shieldCharges <= this.appliedStartingShields) {
          this.shieldsLostThisRun++;
        }
        if (this.shieldCharges > 1) {
          this.shieldCharges--;
          this.hasShield = true;
        } else {
          this.shieldCharges = 0;
          this.hasShield = false;
        }
      }
      this.isInvulnerable = true;
      const shieldGrace = this.isMobileDevice() ? (SHIELD_INVULN_MS + 300) : SHIELD_INVULN_MS;
      this.shieldInvulnerableUntil = updateInvulnerabilityExpiry(this.shieldInvulnerableUntil, shieldGrace, this.time.now);
      if (this.cameraTrauma) {
        this.cameraTrauma.addTrauma(0.40);
      }
      this.triggerHitStop(50);

      // Spawn shield shatter burst
      const shieldCirclePool = this.circlePool;
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const spark = shieldCirclePool ? shieldCirclePool.acquire() : null;
        if (!spark) continue;
        spark.setStrokeStyle?.(0, 0, 0);
        spark.setActive(true).setVisible(true).setPosition(this.player.x, this.player.y)
          .setRadius(4).setFillStyle(0x38bdf8, 0.9).setAlpha(0.9).setScale(1);
        spark.setDepth(RENDER_DEPTH.DEBRIS_PARTICLES);
        let sparkReleased = false;
        let unregisterShieldSpark: (() => void) | undefined;
        const releaseSpark = () => {
          if (sparkReleased) return;
          sparkReleased = true;
          unregisterShieldSpark?.();
          unregisterShieldSpark = undefined;
          this.tweens?.killTweensOf?.(spark);
          if (this.circlePool === shieldCirclePool) {
            shieldCirclePool?.release(spark);
          }
        };
        unregisterShieldSpark = this.registerTransientVfxCleanup?.(releaseSpark);
        this.tweens.add({
          targets: spark,
          x: this.player.x + Math.cos(angle) * 25,
          y: this.player.y + Math.sin(angle) * 25,
          alpha: 0,
          scale: 0.2,
          duration: 250,
          onComplete: releaseSpark,
          onStop: releaseSpark,
        });
      }

      // 1.5s i-frame blink (+300ms on mobile)
      const shieldBlinkRepeats = this.isMobileDevice() ? 8 : 7;
      this.tweens?.killTweensOf?.(this.player);
      this.tweens.add({
        targets: this.player,
        alpha: 0.3,
        duration: 100,
        yoyo: true,
        repeat: shieldBlinkRepeats,
        onComplete: () => {
          if (this.player && this.player.active) {
            const restoredAlpha = this.isCloaked ? 0.35 : 1;
            this.player.alpha = restoredAlpha;
            this.player.setAlpha?.(restoredAlpha);
            if (!this.isDashing && !this.isAegisOverdriveActive && this.time.now >= this.shieldInvulnerableUntil) {
              this.isInvulnerable = false;
            }
          }
        },
        onStop: () => {
          if (this.player && this.player.active && !this.isGameOver) {
            const restoredAlpha = this.isCloaked ? 0.35 : 1;
            this.player.alpha = restoredAlpha;
            this.player.setAlpha?.(restoredAlpha);
          }
        },
      });

      this.emitStatsUpdate();
      return;
    }

    if (this.extraLives > 0) {
      this.extraLives--;
      this.isInvulnerable = true;
      const reviveGrace = this.isMobileDevice() ? 3300 : 3000;
      this.shieldInvulnerableUntil = updateInvulnerabilityExpiry(this.shieldInvulnerableUntil, reviveGrace, this.time.now);
      this.spawnFloatingText(this.player.x, this.player.y - 12, '1-UP REVIVED!', '#fb7185');
      this.cameras.main.flash(300, 251, 113, 133);

      // 3.0s i-frame blink and safe vulnerability restoration (PHYS-01, +300ms on mobile)
      const reviveBlinkRepeats = this.isMobileDevice() ? 16 : 14;
      this.tweens?.killTweensOf?.(this.player);
      this.tweens.add({
        targets: this.player,
        alpha: 0.3,
        duration: 100,
        yoyo: true,
        repeat: reviveBlinkRepeats,
        onComplete: () => {
          if (this.player && this.player.active) {
            const restoredAlpha = this.isCloaked ? 0.35 : 1;
            this.player.alpha = restoredAlpha;
            this.player.setAlpha?.(restoredAlpha);
            if (!this.isDashing && !this.isAegisOverdriveActive && this.time.now >= this.shieldInvulnerableUntil) {
              this.isInvulnerable = false;
            }
          }
        },
        onStop: () => {
          if (this.player && this.player.active && !this.isGameOver) {
            const restoredAlpha = this.isCloaked ? 0.35 : 1;
            this.player.alpha = restoredAlpha;
            this.player.setAlpha?.(restoredAlpha);
          }
        },
      });

      this.emitStatsUpdate();
      return;
    }

    // Check Second Wind perk (ARCH-PERK-01)
    if (this.perkManager?.triggerSecondWind()) {
      this.secondWindConsumed = true;
      this.isInvulnerable = true;
      const secondWindGrace = this.isMobileDevice() ? 3300 : 3000;
      this.shieldInvulnerableUntil = updateInvulnerabilityExpiry(this.shieldInvulnerableUntil, secondWindGrace, this.time.now);
      this.dashSpeedBurstRemaining = Math.max(this.dashSpeedBurstRemaining, secondWindGrace);
      this.dashSpeedBurstMultiplier = Math.max(this.dashSpeedBurstMultiplier, 1.5);
      this.hasShield = true;
      this.shieldCharges = 1;
      this.spawnFloatingText(this.player.x, this.player.y - 12, 'SECOND WIND!', '#fbbf24');
      this.cameras.main.flash(300, 251, 191, 36);

      // Golden shield VFX burst
      const secondWindCirclePool = this.circlePool;
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const spark = secondWindCirclePool ? secondWindCirclePool.acquire() : null;
        if (!spark) continue;
        spark.setStrokeStyle?.(0, 0, 0);
        spark.setActive(true).setVisible(true).setPosition(this.player.x, this.player.y)
          .setRadius(5).setFillStyle(0xfbbf24, 0.95).setAlpha(0.95).setScale(1);
        spark.setDepth(RENDER_DEPTH.DEBRIS_PARTICLES);
        let sparkReleased = false;
        let unregisterSwSpark: (() => void) | undefined;
        const releaseSpark = () => {
          if (sparkReleased) return;
          sparkReleased = true;
          unregisterSwSpark?.();
          unregisterSwSpark = undefined;
          this.tweens?.killTweensOf?.(spark);
          if (this.circlePool === secondWindCirclePool) {
            secondWindCirclePool?.release(spark);
          }
        };
        unregisterSwSpark = this.registerTransientVfxCleanup?.(releaseSpark);
        this.tweens.add({
          targets: spark,
          x: this.player.x + Math.cos(angle) * 35,
          y: this.player.y + Math.sin(angle) * 35,
          alpha: 0,
          scale: 0.2,
          duration: 350,
          onComplete: releaseSpark,
          onStop: releaseSpark,
        });
      }

      // 3.0s i-frame blink and safe vulnerability restoration (+300ms on mobile)
      const secondWindBlinkRepeats = this.isMobileDevice() ? 16 : 14;
      this.tweens?.killTweensOf?.(this.player);
      this.tweens.add({
        targets: this.player,
        alpha: 0.3,
        duration: 100,
        yoyo: true,
        repeat: secondWindBlinkRepeats,
        onComplete: () => {
          if (this.player && this.player.active) {
            const restoredAlpha = this.isCloaked ? 0.35 : 1;
            this.player.alpha = restoredAlpha;
            this.player.setAlpha?.(restoredAlpha);
            if (!this.isDashing && !this.isAegisOverdriveActive && this.time.now >= this.shieldInvulnerableUntil) {
              this.isInvulnerable = false;
            }
          }
        },
        onStop: () => {
          if (this.player && this.player.active && !this.isGameOver) {
            const restoredAlpha = this.isCloaked ? 0.35 : 1;
            this.player.alpha = restoredAlpha;
            this.player.setAlpha?.(restoredAlpha);
          }
        },
      });

      this.emitStatsUpdate();
      return;
    }

    this.isGameOver = true;
    this.releaseShieldVisual();
    if (this.activeChronoFreezeTimer) {
      this.activeChronoFreezeTimer.remove?.(false);
      this.activeChronoFreezeTimer = null;
    }
    if (this.chronoStasisVisual) {
      this.chronoStasisVisual.destroy();
      this.chronoStasisVisual = null;
    }
    if (this.aegisDomeVisual) {
      this.aegisDomeVisual.destroy();
      this.aegisDomeVisual = null;
    }
    if (this.cameraTrauma) {
      this.cameraTrauma.addTrauma(0.60);
    }
    this.triggerHitStop(70);
    if (this.player) {
      this.tweens?.killTweensOf?.(this.player);
      this.player.setScale?.(1, 1);
      this.player.setAngle?.(0);
      this.player.alpha = 1.0;
      this.player.setAlpha?.(1.0);
      this.player.setVelocity(0, 0);
      this.player.anims.play('player_defeat');
    }
    this.physics.pause();
    this.emitStatsUpdate();

    const triggerRestart = () => {
      if (!this.isGameOver) return;
      this.isGameOver = false;
      this.activeBombs = 0;
      this.playerFacing = 'down';
      this.scene.restart();
    };
    if (this.scheduleTransientCall) {
      this.scheduleTransientCall(1000, triggerRestart);
    } else {
      this.time?.delayedCall?.(1000, triggerRestart);
    }
  }

  public getStats(): PlayerStats {
    const solarBonus = this.relicManager?.hasSolarShield ? 1 : 0;
    return {
      speed: this.playerSpeed,
      speedLevel: this.speedLevel,
      maxBombs: this.maxBombs,
      activeBombs: this.activeBombs,
      bombPower: this.bombPower,
      hasKick: this.hasKick,
      hasShield: this.hasShield || solarBonus > 0,
      shieldCharges: this.shieldCharges + solarBonus,
      maxShields: this.maxShields,
      extraLives: this.extraLives,
      hasWallPass: this.hasWallPass,
      hasBombPass: this.hasBombPass,
      hasMagnet: this.hasMagnet,
      hasBlastDeflector: this.hasBlastDeflector,
      hasBlastResist: this.hasBlastResist,
      hasVampiric: this.hasVampiric,
      activeBombType: this.activeBombType,
      dashCooldownRemaining: Math.max(0, Math.ceil(this.dashCooldownRemaining)),
      activeBuffs: [...this.activeBuffs],
      inventory: { ...this.inventory },
      itemsCollectedTotal: this.itemsCollectedTotal,
      itemsCollected: { ...this.itemsCollected },
      ultimateGauge: this.ultimateGauge,
      ultimateMax: this.ultimateMax,
      isUltimateReady: this.isUltimateReady,
      ultimateLockoutRemaining: Math.max(0, Math.ceil(this.ultimateLockoutRemaining)),
      activeUltimate: this.activeUltimate,
      score: this.score,
      isGameOver: this.isGameOver,
    };
  }

  public emitStatsUpdate() {
    if (this.game && this.game.events) {
      const eventsObj = this.game.events as {
        emit: (event: string, ...args: unknown[]) => boolean;
        listenerCount?: (event: string) => number;
      };
      if (
        typeof eventsObj.listenerCount === 'function' &&
        eventsObj.listenerCount('stats-update') === 0
      ) {
        return;
      }
      eventsObj.emit('stats-update', this.getStats());
    }
  }

  public addUltimateCharge(points: number): number {
    if (this.isGameOver) return 0;
    if (this.ultimateLockoutRemaining > 0) return 0;

    const prev = this.ultimateGauge;
    this.ultimateGauge = Math.min(this.ultimateMax, Math.max(0, this.ultimateGauge + points));
    const delta = this.ultimateGauge - prev;

    const wasReady = this.isUltimateReady;
    this.isUltimateReady = this.ultimateGauge >= this.ultimateMax && this.ultimateLockoutRemaining <= 0;

    if (!wasReady && this.isUltimateReady) {
      webAudioSynth.playUltimateReadyChime();
    }

    if (delta > 0) {
      this.emitStatsUpdate();
    }
    return delta;
  }

  public setUltimateSkill(skillId: UltimateSkillId): void {
    if (ULTIMATE_SKILLS[skillId]) {
      this.activeUltimate = skillId;
      this.emitStatsUpdate();
    }
  }

  public triggerUltimate(skillId: UltimateSkillId = this.activeUltimate): boolean {
    if (this.isGameOver) return false;
    if (this.ultimateGauge < this.ultimateMax || this.ultimateLockoutRemaining > 0) {
      return false;
    }

    const skill = ULTIMATE_SKILLS[skillId];
    if (!skill) return false;

    // Consume gauge and initiate anti-snowball lockout
    this.ultimateGauge = 0;
    this.isUltimateReady = false;
    this.ultimateLockoutRemaining = skill.lockoutMs;
    this.emitStatsUpdate();

    switch (skillId) {
      case 'METEOR_STRIKE':
        this.executeMeteorStrike(skill);
        break;
      case 'SUPER_NOVA':
        this.executeSuperNova(skill);
        break;
      case 'CHRONO_FREEZE':
        this.executeChronoFreeze(skill);
        break;
      case 'NUCLEAR_BARRAGE':
        this.executeNuclearBarrage(skill);
        break;
      case 'AEGIS_OVERDRIVE':
        this.executeAegisOverdrive(skill);
        break;
    }

    return true;
  }

  private executeMeteorStrike(skill: UltimateSkillDefinition): void {
    webAudioSynth.playMeteorWhistleAndBoom();
    this.cameraTrauma.addTrauma(skill.traumaPerImpact ?? 0.35);

    const minCount = skill.meteorCountMin ?? 8;
    const maxCount = skill.meteorCountMax ?? 10;
    const count = Math.min(this.scratchMeteorTargetsR.length, Phaser.Math.Between(minCount, maxCount));
    const usedMask = this.scratchMeteorUsedMask;
    usedMask.fill(0);
    let targetCount = 0;

    // 1. Live enemies (Zero-GC flat mask lookup)
    const enemyChildren = this.enemies ? this.enemies.getChildren() : [];
    for (let i = 0; i < enemyChildren.length && targetCount < 5; i++) {
      const e = enemyChildren[i] as Phaser.Physics.Arcade.Sprite;
      if (e && e.active) {
        const er = Math.floor(e.y / TILE_SIZE);
        const ec = Math.floor(e.x / TILE_SIZE);
        if (er > 0 && er < ROWS - 1 && ec > 0 && ec < COLS - 1) {
          const idx = er * COLS + ec;
          if (usedMask[idx] === 0) {
            usedMask[idx] = 1;
            this.scratchMeteorTargetsR[targetCount] = er;
            this.scratchMeteorTargetsC[targetCount] = ec;
            targetCount++;
          }
        }
      }
    }

    // 2. Soft blocks
    for (let r = 1; r < ROWS - 1 && targetCount < count - 2; r++) {
      for (let c = 1; c < COLS - 1 && targetCount < count - 2; c++) {
        if (this.map[r][c] === TILE_BLOCK) {
          const idx = r * COLS + c;
          if (usedMask[idx] === 0 && Math.random() < 0.4) {
            usedMask[idx] = 1;
            this.scratchMeteorTargetsR[targetCount] = r;
            this.scratchMeteorTargetsC[targetCount] = c;
            targetCount++;
          }
        }
      }
    }

    // 3. Fallback open arena tiles (with bounded retry guard)
    let fallbackAttempts = 0;
    while (targetCount < count && fallbackAttempts < 256) {
      fallbackAttempts++;
      const r = Phaser.Math.Between(1, ROWS - 2);
      const c = Phaser.Math.Between(1, COLS - 2);
      const idx = r * COLS + c;
      if (usedMask[idx] === 0 && this.map[r][c] !== TILE_WALL) {
        usedMask[idx] = 1;
        this.scratchMeteorTargetsR[targetCount] = r;
        this.scratchMeteorTargetsC[targetCount] = c;
        targetCount++;
      }
    }

    let meteorCastHitBoss = false;
    for (let idx = 0; idx < targetCount; idx++) {
      const targetR = this.scratchMeteorTargetsR[idx];
      const targetC = this.scratchMeteorTargetsC[idx];
      const targetX = targetC * TILE_SIZE + TILE_SIZE / 2;
      const targetY = targetR * TILE_SIZE + TILE_SIZE / 2;
      const delay = idx * 75;

      const expectedGen = this.runGenerationId;
      this.scheduleTransientCall(delay, () => {
        if (this.isGameOver || !this.map || this.runGenerationId !== expectedGen) return;
        renderMeteorReticle(this, targetX, targetY, skill.warningMs ?? 600, () => {
          if (this.isGameOver || !this.map || this.runGenerationId !== expectedGen) return;
          renderMeteorStreak(this, targetX, targetY, () => {
            if (this.isGameOver || !this.map || this.runGenerationId !== expectedGen) return;
            webAudioSynth.playSubBassBoom(0.45, 65, 20);
            renderScorchDecal(this, targetX, targetY, skill.scorchDecalMs ?? 2000);
            this.cameraTrauma.addTrauma(skill.traumaPerImpact ?? 0.35);

            // 3x3 footprint blast
            const meteorStackBase = this.scratchChainStackTop;
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                const tr = targetR + dr;
                const tc = targetC + dc;
                if (tr > 0 && tr < ROWS - 1 && tc > 0 && tc < COLS - 1) {
                  this.applyBlastTileHazardImpacts(tr, tc);
                  if (this.crisisManager?.getActiveCrisis()) {
                    this.crisisManager.handleBombBlast(tr, tc, 0);
                  }
                  if (!meteorCastHitBoss && this.applyUltimateSkillImpactToBoss(tr, tc)) {
                    meteorCastHitBoss = true;
                  }
                  if (this.map[tr]?.[tc] === TILE_BLOCK) {
                    this.destroyedBlocksThisTick.add(TILE_KEY_LUT[tr * COLS + tc]);
                    this.destroyBlock(tr, tc);
                  }

                  const liveEnemies = this.enemies ? this.enemies.getChildren() : [];
                  for (let ei = 0; ei < liveEnemies.length; ei++) {
                    const e = liveEnemies[ei] as Phaser.Physics.Arcade.Sprite;
                    if (e && e.active) {
                      const er = Math.floor(e.y / TILE_SIZE);
                      const ec = Math.floor(e.x / TILE_SIZE);
                      if (er === tr && ec === tc) {
                        const targetEntity = e as unknown as {
                          invulnerableTimer?: number;
                          takeDamage?: (damage: number, source: string, time: number) => boolean;
                        };
                        if (typeof targetEntity.takeDamage === 'function') {
                          if (typeof targetEntity.invulnerableTimer === 'number') {
                            targetEntity.invulnerableTimer = 0;
                          }
                          const died = targetEntity.takeDamage(100, 'player', this.time.now);
                          if (died) {
                            this.handlePlayerEnemyKillRewards(e as unknown as BaseEntity, true);
                          }
                        } else {
                          if (e.active) { this.safeDisableSpriteBody(e); }
                          this.handlePlayerEnemyKillRewards(e as unknown as BaseEntity, true);
                        }
                      }
                    }
                  }

                  const liveBombs = this.bombs ? this.bombs.getChildren() : [];
                  for (let bi = 0; bi < liveBombs.length; bi++) {
                    const b = liveBombs[bi] as Phaser.Physics.Arcade.Sprite;
                    if (b && b.active) {
                      const br = Math.floor(b.y / TILE_SIZE);
                      const bc = Math.floor(b.x / TILE_SIZE);
                      if (br === tr && bc === tc) {
                        this.scratchChainStack[this.scratchChainStackTop++] = b;
                      }
                    }
                  }
                }
              }
            }
            this.detonateStackedChainRange(meteorStackBase);
          });
        });
      });
    }
  }

  private executeSuperNova(skill: UltimateSkillDefinition): void {
    // 1. Implosion & Hit-stop
    this.physics.world.pause();
    this.player.setTint(0xffffff);
    this.player.setScale(0.75);
    webAudioSynth.playSuperNovaShockwave();

    let hitStopCleaned = false;
    let unregisterHitStop: (() => void) | undefined;
    const restoreSuperNovaHitStop = () => {
      if (hitStopCleaned) return;
      hitStopCleaned = true;
      unregisterHitStop?.();
      unregisterHitStop = undefined;
      if (!this.isGameOver && this.physics?.world?.isPaused) {
        this.physics.world.resume();
      }
      if (this.player && this.player.active) {
        this.player.clearTint();
        this.player.setScale(1.0);
        const restoredAlpha = this.isCloaked ? 0.35 : 1.0;
        this.player.alpha = restoredAlpha;
        this.player.setAlpha?.(restoredAlpha);
      }
    };
    unregisterHitStop = this.registerTransientVfxCleanup?.(restoreSuperNovaHitStop);

    this.scheduleTransientCall(skill.hitStopMs ?? 60, restoreSuperNovaHitStop);

    // 2. Concentric wavefront detonation
    this.scheduleTransientCall(skill.implosionMs ?? 300, () => {
      if (this.isGameOver || !this.player || !this.player.active || !this.map) return;
      this.cameras.main.flash(120, 255, 255, 240);
      this.cameraTrauma.addTrauma(skill.trauma ?? 1.0);
      renderSuperNovaWave(this, this.player.x, this.player.y, 240, 400);

      const pCol = Math.floor(this.player.x / TILE_SIZE);
      const pRow = Math.floor(this.player.y / TILE_SIZE);
      const maxRadius = skill.maxRadiusTiles ?? 5;
      const waveDelay = skill.tileWaveDelayMs ?? 40;

      let superNovaCastHitBoss = false;
      for (let r = 1; r < ROWS - 1; r++) {
        for (let c = 1; c < COLS - 1; c++) {
          const dist = Math.abs(r - pRow) + Math.abs(c - pCol);
          if (dist <= maxRadius) {
            const delay = dist * waveDelay;
            this.scheduleTransientCall(delay, () => {
              if (this.isGameOver || !this.map?.[r]) return;
              this.applyBlastTileHazardImpacts(r, c);
              if (this.crisisManager?.getActiveCrisis()) {
                this.crisisManager.handleBombBlast(r, c, 0);
              }
              if (!superNovaCastHitBoss && this.applyUltimateSkillImpactToBoss(r, c)) {
                superNovaCastHitBoss = true;
              }
              if (this.map[r][c] === TILE_BLOCK) {
                this.destroyedBlocksThisTick.add(TILE_KEY_LUT[r * COLS + c]);
                this.destroyBlock(r, c);
              }

              const liveEnemies = this.enemies ? this.enemies.getChildren() : [];
              for (let ei = 0; ei < liveEnemies.length; ei++) {
                const enemy = liveEnemies[ei] as Phaser.Physics.Arcade.Sprite;
                if (enemy && enemy.active) {
                  const er = Math.floor(enemy.y / TILE_SIZE);
                  const ec = Math.floor(enemy.x / TILE_SIZE);
                  if (er === r && ec === c) {
                    const targetEntity = enemy as unknown as {
                      invulnerableTimer?: number;
                      takeDamage?: (damage: number, source: string, time: number) => boolean;
                    };
                    if (typeof targetEntity.takeDamage === 'function') {
                      if (typeof targetEntity.invulnerableTimer === 'number') {
                        targetEntity.invulnerableTimer = 0;
                      }
                      const died = targetEntity.takeDamage(100, 'player', this.time.now);
                      if (died) {
                        this.handlePlayerEnemyKillRewards(enemy as unknown as BaseEntity, true);
                      }
                    } else {
                      if (enemy.active) { this.safeDisableSpriteBody(enemy); }
                      this.handlePlayerEnemyKillRewards(enemy as unknown as BaseEntity, true);
                    }
                  }
                }
              }

              const novaStackBase = this.scratchChainStackTop;
              const liveBombs = this.bombs ? this.bombs.getChildren() : [];
              for (let bi = 0; bi < liveBombs.length; bi++) {
                const b = liveBombs[bi] as Phaser.Physics.Arcade.Sprite;
                if (b && b.active) {
                  const br = Math.floor(b.y / TILE_SIZE);
                  const bc = Math.floor(b.x / TILE_SIZE);
                  if (br === r && bc === c) {
                    this.scratchChainStack[this.scratchChainStackTop++] = b;
                  }
                }
              }
              this.detonateStackedChainRange(novaStackBase);
            });
          }
        }
      }
    });
  }

  private executeChronoFreeze(skill: UltimateSkillDefinition): void {
    webAudioSynth.playChronoFreeze();
    const baseSpeed = this.getPermanentBaseSpeed();
    if (this.activeChronoFreezeTimer) {
      this.activeChronoFreezeTimer.remove?.(false);
      this.activeChronoFreezeTimer = null;
    }
    this.activeChronoSpeedBoost = 0;
    if (this.chronoStasisVisual) {
      this.chronoStasisVisual.destroy();
      this.chronoStasisVisual = null;
    }
    this.chronoStasisVisual = renderChronoStasisVFX(this, skill.durationMs ?? 5000);

    this.isTimeFrozen = true;
    this.isUltimateChronoFrozen = true;
    const speedBoost = baseSpeed * ((skill.playerSpeedMultiplier ?? 1.20) - 1);
    this.activeChronoSpeedBoost = speedBoost;
    this.recomputeEffectivePlayerSpeed(baseSpeed);

    // Pause active bomb fuse timers safely
    this.setActiveBombsFrozen(true);

    for (let ti = 0; ti < GameScene.CHRONO_TICK_DELAYS_MS.length; ti++) {
      this.scheduleTransientCall(GameScene.CHRONO_TICK_DELAYS_MS[ti], () => {
        if (!this.isGameOver && this.isUltimateChronoFrozen) {
          webAudioSynth.playChronoTick();
        }
      });
    }

    this.activeChronoFreezeTimer = this.time.delayedCall(skill.durationMs ?? 5000, () => {
      this.activeChronoFreezeTimer = null;
      if (this.chronoStasisVisual) {
        this.chronoStasisVisual.destroy();
        this.chronoStasisVisual = null;
      }
      const curBaseSpeed = this.getPermanentBaseSpeed();
      this.isUltimateChronoFrozen = false;
      this.isTimeFrozen = this.hasBuff('TIME_FREEZE');
      this.activeChronoSpeedBoost = 0;
      this.recomputeEffectivePlayerSpeed(curBaseSpeed);
      if (!this.isGameOver) {
        webAudioSynth.playChronoResume();
        this.cameraTrauma?.addTrauma(skill.traumaOnResume ?? 0.60);
      }

      if (!this.isTimeFrozen) {
        this.setActiveBombsFrozen(false);
      }
    });
  }

  private executeNuclearBarrage(skill: UltimateSkillDefinition): void {
    webAudioSynth.playNuclearLaunch();
    const pCol = Math.floor(this.player.x / TILE_SIZE);
    const pRow = Math.floor(this.player.y / TILE_SIZE);

    const maxDepth = skill.maxDepthPerArm ?? 4;
    const baseFuse = skill.fuseMs ?? 1200;
    const stepDelay = skill.cascadeStepDelayMs ?? 70;
    const barrageCirclePool = this.circlePool;
    let barrageCastHitBoss = false;

    for (let dIdx = 0; dIdx < CARDINAL_DIRECTIONS.length; dIdx++) {
      const dir = CARDINAL_DIRECTIONS[dIdx];
      for (let k = 1; k <= maxDepth; k++) {
        const r = pRow + dir.dr * k;
        const c = pCol + dir.dc * k;
        if (r <= 0 || r >= ROWS - 1 || c <= 0 || c >= COLS - 1) break;
        if (this.map[r][c] === TILE_WALL) break;

        const targetX = c * TILE_SIZE + TILE_SIZE / 2;
        const targetY = r * TILE_SIZE + TILE_SIZE / 2;
        const fuseTime = baseFuse + k * stepDelay;

        const warhead = barrageCirclePool ? barrageCirclePool.acquire() : null;
        let warheadReleased = false;
        let unregisterWarhead: (() => void) | undefined;
        const releaseWarhead = () => {
          if (warheadReleased) return;
          warheadReleased = true;
          unregisterWarhead?.();
          unregisterWarhead = undefined;
          if (warhead) {
            this.tweens?.killTweensOf?.(warhead);
            if (this.circlePool === barrageCirclePool) {
              barrageCirclePool?.release(warhead);
            }
          }
        };
        if (warhead) {
          unregisterWarhead = this.registerTransientVfxCleanup?.(releaseWarhead);
          warhead.setStrokeStyle?.(0, 0, 0);
          warhead.setActive(true).setVisible(true).setPosition(targetX, targetY)
            .setRadius(14).setFillStyle(0xd90429, 0.9).setAlpha(0.9).setScale(1);
          warhead.setDepth(RENDER_DEPTH.BOMBS);
          this.tweens.add({
            targets: warhead,
            scale: 1.25,
            alpha: 0.6,
            yoyo: true,
            repeat: Math.floor(fuseTime / 200),
            duration: 100,
            onStop: releaseWarhead,
          });
        }

        this.scheduleTransientCall(fuseTime, () => {
          releaseWarhead();
          if (this.isGameOver || !this.map?.[r]) {
            return;
          }
          webAudioSynth.playCarpetDetonation(k);
          this.cameraTrauma.addTrauma(skill.traumaPerStep ?? 0.15);
          this.applyBlastTileHazardImpacts(r, c);
          if (this.crisisManager?.getActiveCrisis()) {
            this.crisisManager.handleBombBlast(r, c, 0);
          }
          if (!barrageCastHitBoss && this.applyUltimateSkillImpactToBoss(r, c)) {
            barrageCastHitBoss = true;
          }

          if (this.map[r][c] === TILE_BLOCK) {
            this.destroyedBlocksThisTick.add(TILE_KEY_LUT[r * COLS + c]);
            this.destroyBlock(r, c);
          }

          const enemyList = this.enemies ? this.enemies.getChildren() : [];
          for (let ei = 0; ei < enemyList.length; ei++) {
            const enemy = enemyList[ei] as Phaser.Physics.Arcade.Sprite;
            if (enemy && enemy.active) {
              const er = Math.floor(enemy.y / TILE_SIZE);
              const ec = Math.floor(enemy.x / TILE_SIZE);
              if (er === r && ec === c) {
                const targetEntity = enemy as unknown as {
                  invulnerableTimer?: number;
                  takeDamage?: (damage: number, source: string, time: number) => boolean;
                };
                if (typeof targetEntity.takeDamage === 'function') {
                  if (typeof targetEntity.invulnerableTimer === 'number') {
                    targetEntity.invulnerableTimer = 0;
                  }
                  const died = targetEntity.takeDamage(100, 'player', this.time.now);
                  if (died) {
                    this.handlePlayerEnemyKillRewards(enemy as unknown as BaseEntity, true);
                  }
                } else {
                  if (enemy.active) { this.safeDisableSpriteBody(enemy); }
                  this.handlePlayerEnemyKillRewards(enemy as unknown as BaseEntity, true);
                }
              }
            }
          }

          const barrageStackBase = this.scratchChainStackTop;
          const liveBombs = this.bombs ? this.bombs.getChildren() : [];
          for (let bi = 0; bi < liveBombs.length; bi++) {
            const b = liveBombs[bi] as Phaser.Physics.Arcade.Sprite;
            if (b && b.active) {
              const br = Math.floor(b.y / TILE_SIZE);
              const bc = Math.floor(b.x / TILE_SIZE);
              if (br === r && bc === c) {
                this.scratchChainStack[this.scratchChainStackTop++] = b;
              }
            }
          }
          this.detonateStackedChainRange(barrageStackBase);

          const exp = this.createExplosionSprite(targetX, targetY, 'player');
          if (exp) {
            let expReleased = false;
            let unregisterBarrageExp: (() => void) | undefined;
            const releaseBarrageExp = () => {
              if (expReleased) return;
              expReleased = true;
              unregisterBarrageExp?.();
              unregisterBarrageExp = undefined;
              exp.setData?.('expCleanupTimer', undefined);
              if (exp.active) {
                this.safeDisableSpriteBody(exp);
              }
            };
            unregisterBarrageExp = this.registerTransientVfxCleanup?.(releaseBarrageExp);
            const cleanupTimer = this.scheduleTransientCall(280, releaseBarrageExp);
            exp.setData?.('expCleanupTimer', cleanupTimer);
          }
        });

        if (this.map[r][c] === TILE_BLOCK) break;
      }
    }
  }

  private executeAegisOverdrive(skill: UltimateSkillDefinition): void {
    webAudioSynth.playAegisChime();
    const baseSpeed = this.getPermanentBaseSpeed();
    this.isAegisOverdriveActive = true;
    this.isInvulnerable = true;
    this.aegisDurationMs = skill.durationMs ?? 6000;
    this.activeAegisSpeedBonus = skill.speedBonus ?? 40;
    this.recomputeEffectivePlayerSpeed(baseSpeed);

    if (this.aegisDomeVisual) {
      this.aegisDomeVisual.destroy();
      this.aegisDomeVisual = null;
    }
    this.aegisDomeVisual = createAegisDomeVisual(this, this.player);
  }

  private performDash() {
    this.isDashing = true;
    this.isInvulnerable = true;
    this.dashElapsedMs = 0;
    this.dashStartTime = this.lastFrameTimeMs >= 0 ? this.lastFrameTimeMs : (this.time?.now ?? 0);
    const perkReduction = this.appliedPerkBonuses?.dashCooldownReductionMs || 0;
    this.dashCooldownRemaining = Math.max(1500, DASH_COOLDOWN_MS - perkReduction);

    // Creative Agent 5: Gravitational Escape when dashing inside pull field
    if (this.gravityHazard && this.gravityHazard.state !== GravityLifecycleState.DORMANT && this.gravityHazard.state !== GravityLifecycleState.COOLDOWN) {
      const pull = this.gravityHazard.evaluatePull(this.player.x, this.player.y);
      if (pull.inAccretionField) {
        this.grantGravitationalEscape();
      }
    }

    // Player Mastery: Thermal Break when dashing inside glaciated frost
    if (this.frostHazard && this.frostHazard.state !== FrostLifecycleState.DORMANT && this.frostHazard.state !== FrostLifecycleState.THAW_COOLDOWN) {
      if (this.frostHazard.isPointGlaciated(this.player.x, this.player.y)) {
        this.grantThermalBreak();
      }
    }

    // Player Mastery: Superconductor Dash when dashing inside electrified volt zone
    if (this.voltHazard && this.voltHazard.state !== VoltLifecycleState.DORMANT && this.voltHazard.state !== VoltLifecycleState.DISCHARGE_COOLDOWN) {
      if (this.voltHazard.isPointElectrified(this.player.x, this.player.y)) {
        this.grantSuperconductorDash();
      }
    }

    // Player Mastery: Magma Surf when dashing inside molten magma zone
    if (this.magmaHazard && this.magmaHazard.state !== MagmaLifecycleState.DORMANT && this.magmaHazard.state !== MagmaLifecycleState.OBSIDIAN_COOLDOWN) {
      if (this.magmaHazard.isPointMolten(this.player.x, this.player.y)) {
        this.grantMagmaSurf();
      }
    }

    // Player Mastery: Spore Surge when dashing inside miasma spore zone
    if (this.miasmaHazard && this.miasmaHazard.state !== MiasmaLifecycleState.DORMANT && this.miasmaHazard.state !== MiasmaLifecycleState.SPORE_DISSIPATION) {
      if (this.miasmaHazard.isPointInSporeZone(this.player.x, this.player.y)) {
        this.grantSporeSurge();
      }
    }

    // Player Mastery: Chrono Surge when dashing inside temporal dilation / collapse zone
    if (this.chronoHazard && this.chronoHazard.state !== ChronoLifecycleState.DORMANT && this.chronoHazard.state !== ChronoLifecycleState.TACHYON_RECOVERY) {
      if (this.chronoHazard.isPointDilation(this.player.x, this.player.y) || this.chronoHazard.isPointLethal(this.player.x, this.player.y)) {
        this.grantChronoSurge();
      }
    }

    // Player Mastery: Solar Surf when dashing inside solar corona / superheat flare zone
    if (this.solarHazard && this.solarHazard.state !== SolarLifecycleState.DORMANT && this.solarHazard.state !== SolarLifecycleState.CORONA_RECOVERY) {
      if (this.solarHazard.isPointCorona(this.player.x, this.player.y) || this.solarHazard.isPointLethal(this.player.x, this.player.y)) {
        this.grantSolarSurf();
      }
    }

    // Player Mastery: Astral Glide when dashing inside nebula / eclipse zone
    if (this.nebulaHazard && this.nebulaHazard.state !== NebulaLifecycleState.DORMANT && this.nebulaHazard.state !== NebulaLifecycleState.STELLAR_DAWN) {
      if (this.nebulaHazard.isPointInNebula(this.player.x, this.player.y) || this.nebulaHazard.isPointLethal(this.player.x, this.player.y)) {
        this.grantAstralGlide();
      }
    }

    // Player Mastery: Aqua Glide when dashing inside abyssal / maelstrom zone
    if (this.abyssalHazard && this.abyssalHazard.state !== AbyssalLifecycleState.DORMANT && this.abyssalHazard.state !== AbyssalLifecycleState.OCEANIC_CALM) {
      if (this.abyssalHazard.isPointInAbyss(this.player.x, this.player.y) || this.abyssalHazard.isPointLethal(this.player.x, this.player.y)) {
        this.grantAquaGlide();
      }
    }

    // Player Mastery: Dispel Psychic Invasion illusions on dash origin tile
    const dashOriginRow = Math.floor(this.player.y / TILE_SIZE);
    const dashOriginCol = Math.floor(this.player.x / TILE_SIZE);
    this.tryDispelPsychicAtPlayerTile(dashOriginRow, dashOriginCol);

    // Perk: Dash Decoy (spawns pooled cyan hologram decoy at dash origin, dazzles adjacent enemies, & taunts nearby enemies for 1.5s)
    if (this.appliedPerkBonuses?.hasDashDecoy) {
      const decoyOriginX = this.player.x;
      const decoyOriginY = this.player.y;
      const decoyNowMs = this.lastFrameTimeMs >= 0 ? this.lastFrameTimeMs : (this.time?.now ?? 0);
      this.dashDecoyTarget.x = decoyOriginX;
      this.dashDecoyTarget.y = decoyOriginY;
      this.dashDecoyTarget.active = true;
      this.dashDecoyTarget.isDead = false;
      if (this.dashDecoyTimer) {
        this.dashDecoyTimer.remove?.(false);
        this.dashDecoyTimer = null;
      }
      if (this.time?.delayedCall) {
        this.dashDecoyTimer = this.time.delayedCall(1500, () => {
          this.dashDecoyTarget.active = false;
          this.dashDecoyTimer = null;
        });
      }
      const decoySpritePool = this.spritePool;
      const decoy = decoySpritePool ? decoySpritePool.acquire() : null;
      if (decoy) {
        decoy.setActive(true).setVisible(true).setPosition(decoyOriginX, decoyOriginY);
        if (typeof decoy.setTexture === 'function') {
          decoy.setTexture('player', this.player.frame?.name);
        }
        decoy.setFlipX(this.player.flipX);
        decoy.setAlpha(0.85);
        decoy.setScale(1.06);
        decoy.setTint(0x22d3ee);
        decoy.setDepth(RENDER_DEPTH.ENTITY_Y_BASE + decoyOriginY * RENDER_DEPTH.ENTITY_Y_SCALE);
        let decoyReleased = false;
        let unregisterDecoy: (() => void) | undefined;
        const releaseDecoy = () => {
          if (decoyReleased) return;
          decoyReleased = true;
          unregisterDecoy?.();
          unregisterDecoy = undefined;
          this.tweens?.killTweensOf?.(decoy);
          if (this.spritePool === decoySpritePool) {
            decoySpritePool?.release(decoy);
          }
        };
        if (this.tweens?.add) {
          unregisterDecoy = this.registerTransientVfxCleanup?.(releaseDecoy);
          this.tweens.add({
            targets: decoy,
            alpha: 0,
            scale: 1.22,
            duration: 650,
            onComplete: releaseDecoy,
            onStop: releaseDecoy,
          });
        } else {
          releaseDecoy();
        }
      }
      if (this.enemies) {
        const dazzleRadiusSq = (TILE_SIZE * 2.5) * (TILE_SIZE * 2.5);
        const tauntRadiusSq = (TILE_SIZE * 4.5) * (TILE_SIZE * 4.5);
        const enemiesList = this.enemies.getChildren();
        for (let ei = 0; ei < enemiesList.length; ei++) {
          const enemy = enemiesList[ei] as BaseEntity;
          if (!enemy || !enemy.active || enemy.isDead) continue;
          const dx = enemy.x - decoyOriginX;
          const dy = enemy.y - decoyOriginY;
          const distSq = dx * dx + dy * dy;
          if (distSq <= dazzleRadiusSq) {
            enemy.applyStun?.(650, decoyNowMs);
          }
          if (distSq <= tauntRadiusSq) {
            enemy.tauntTarget = this.dashDecoyTarget as unknown as BaseEntity;
            enemy.tauntedUntil = Math.max(enemy.tauntedUntil || 0, decoyNowMs + 1500);
          }
        }
      }
    }

    let dirX = 0;
    let dirY = 0;
    switch (this.playerFacing) {
      case 'left': dirX = -1; break;
      case 'right': dirX = 1; break;
      case 'up': dirY = -1; break;
      case 'down': dirY = 1; break;
    }

    this.player.setVelocity(dirX * DASH_SPEED, dirY * DASH_SPEED);

    // 3 Ghost afterimages
    const dashSpritePool = this.spritePool;
    for (let i = 0; i < 3; i++) {
      this.scheduleTransientCall(i * 40, () => {
        if (!this.player || !this.player.active) return;
        const ghost = dashSpritePool ? dashSpritePool.acquire() : null;
        if (!ghost) return;
        ghost.setActive(true).setVisible(true).setPosition(this.player.x, this.player.y);
        if (typeof ghost.setTexture === 'function') {
          ghost.setTexture('player', this.player.frame?.name);
        }
        ghost.setFlipX(this.player.flipX);
        ghost.setAlpha(0.5);
        ghost.setScale(1);
        ghost.setTint(0x38bdf8);
        const pDepth = RENDER_DEPTH.ENTITY_Y_BASE + this.player.y * RENDER_DEPTH.ENTITY_Y_SCALE;
        ghost.setDepth(pDepth + RENDER_DEPTH.OFFSET_SHADOW);
        let ghostReleased = false;
        let unregisterGhost: (() => void) | undefined;
        const releaseGhost = () => {
          if (ghostReleased) return;
          ghostReleased = true;
          unregisterGhost?.();
          unregisterGhost = undefined;
          this.tweens?.killTweensOf?.(ghost);
          if (this.spritePool === dashSpritePool) {
            dashSpritePool?.release(ghost);
          }
        };
        unregisterGhost = this.registerTransientVfxCleanup?.(releaseGhost);
        this.tweens.add({
          targets: ghost,
          alpha: 0,
          scale: 0.8,
          duration: 200,
          onComplete: releaseGhost,
          onStop: releaseGhost,
        });
      });
    }

    this.scheduleTransientCall(DASH_DURATION_MS, () => {
      this.isDashing = false;
      this.dashElapsedMs = 0;
      if (this.time.now >= this.shieldInvulnerableUntil && !this.isAegisOverdriveActive) {
        this.isInvulnerable = false;
      }
      if (this.player && this.player.active) {
        this.player.setVelocity(0, 0);
      }
      if (this.appliedPerkBonuses?.dashSpeedBurstRatio && this.appliedPerkBonuses.dashSpeedBurstRatio > 0) {
        this.dashSpeedBurstRemaining = 1000;
        this.dashSpeedBurstMultiplier = 1.0 + this.appliedPerkBonuses.dashSpeedBurstRatio;
      }
    });

    this.emitStatsUpdate();
  }

  private warpPlayer(toRow: number, toCol: number) {
    if (!this.player || !this.player.active) return;
    this.portalCooldown = PORTAL_COOLDOWN_MS;
    const targetX = toCol * TILE_SIZE + TILE_SIZE / 2;
    const targetY = toRow * TILE_SIZE + TILE_SIZE / 2;

    if (this.cameras?.main) {
      this.cameras.main.flash(100, 56, 189, 248, false);
    }

    const registerPortalDestinationBombs = () => {
      if (!this.bombs || !this.player) return;
      const bombChildren = this.bombs.getChildren();
      for (let bi = 0; bi < bombChildren.length; bi++) {
        const b = bombChildren[bi] as Phaser.Physics.Arcade.Sprite;
        if (b && b.active) {
          const bCol = Math.floor(b.x / TILE_SIZE);
          const bRow = Math.floor(b.y / TILE_SIZE);
          if (bRow === toRow && bCol === toCol) {
            this.ensureBombIgnoringSet(b).add(this.player);
          }
        }
      }
    };

    if (this.tweens) {
      this.tweens.add({
        targets: this.player,
        scaleX: 0.1,
        scaleY: 0.1,
        duration: 100,
        yoyo: true,
        ease: 'Back.easeIn',
        onYoyo: () => {
          if (this.player && this.player.active && !this.isGameOver) {
            this.player.setPosition(targetX, targetY);
            this.player.body?.reset(targetX, targetY);
            registerPortalDestinationBombs();
          }
        },
        onStop: () => {
          if (this.player) {
            this.player.setScale?.(1, 1);
          }
        },
      });
    } else {
      this.player.setPosition(targetX, targetY);
      this.player.body?.reset(targetX, targetY);
      registerPortalDestinationBombs();
    }
  }

  spawnItem(row: number, col: number, type: ItemType, spawnTimeOverride?: number) {
    const centerX = col * TILE_SIZE + TILE_SIZE / 2;
    const centerY = row * TILE_SIZE + TILE_SIZE / 2;

    const def = ITEM_DEFINITIONS[type];
    const textureKey = def ? def.iconKey : 'item_bomb';
    const item = this.acquirePooledGroupSprite(this.items, centerX, centerY, textureKey);
    if (!item) return;

    this.releaseItemAuxVisuals(item);
    item.setData('bobTweenKilled', false);

    item.setDepth(RENDER_DEPTH.ITEMS);
    (item.body as Phaser.Physics.Arcade.Body)?.setSize(24, 24).setOffset(4, 4);
    item.setData('itemType', type);
    const resolvedSpawnTime =
      typeof spawnTimeOverride === 'number' && Number.isFinite(spawnTimeOverride)
        ? spawnTimeOverride
        : this.time.now;
    item.setData('spawnTime', resolvedSpawnTime);
    item.setData('row', row);
    item.setData('col', col);

    // 600ms grace period golden glow ring (strictly clamped alpha <= 0.36 for floor non-occlusion;
    // skipped when restoring items whose explosion-protection window has already elapsed)
    const nowForGraceMs =
      typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
        ? this.time.now
        : resolvedSpawnTime;
    const shouldShowGraceGlow =
      spawnTimeOverride === undefined ||
      isItemProtectedFromExplosion(resolvedSpawnTime, nowForGraceMs);
    const glowCirclePool = shouldShowGraceGlow ? this.circlePool : null;
    const glow = glowCirclePool ? glowCirclePool.acquire() : null;
    if (glow) {
      glow.setStrokeStyle?.(1.5, 0xfef08a, 0.40);
      glow.setActive(true).setVisible(true).setPosition(centerX, centerY)
        .setRadius(18).setFillStyle(0xfbbf24, 0.36).setAlpha(0.36).setScale(1);
      glow.setDepth(RENDER_DEPTH.ITEM_GLOW);
      let glowReleased = false;
      let unregisterGlow: (() => void) | undefined;
      const releaseGlow = () => {
        if (glowReleased) return;
        glowReleased = true;
        unregisterGlow?.();
        unregisterGlow = undefined;
        if (item.getData?.('itemGlowRelease') === releaseGlow) {
          item.setData?.('itemGlowRelease', null);
        }
        this.tweens?.killTweensOf?.(glow);
        glow.setStrokeStyle?.(0, 0, 0);
        if (this.circlePool === glowCirclePool) {
          glowCirclePool?.release(glow);
        }
      };
      item.setData('itemGlowRelease', releaseGlow);
      if (this.tweens?.add) {
        unregisterGlow = this.registerTransientVfxCleanup?.(releaseGlow);
        this.tweens.add({
          targets: glow,
          scaleX: 1.3,
          scaleY: 1.3,
          alpha: 0,
          duration: ITEM_GRACE_PERIOD_MS,
          ease: 'Sine.easeOut',
          onComplete: releaseGlow,
          onStop: releaseGlow,
        });
      } else {
        releaseGlow();
      }
    }

    // Floating bobbing animation & item hover shadow (Juice M3)
    this.tweens.add({
      targets: item,
      y: centerY - 4,
      duration: 450,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    if (this.textures && this.textures.exists('shadow_ellipse')) {
      const itemShadow = this.shadowPool ? this.shadowPool.acquire() : null;
      if (itemShadow) {
        itemShadow.setActive(true).setVisible(true).setPosition(centerX, centerY + 14);
        itemShadow.setDepth(3);
        itemShadow.setAlpha(0.35);
        itemShadow.setScale(0.75, 0.5);
        item.setData('itemShadow', itemShadow);

        this.tweens.add({
          targets: itemShadow,
          scaleX: 0.60,
          scaleY: 0.38,
          alpha: 0.22,
          duration: 450,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });

        const hasHook = item.getData?.('hasShadowDestroyHook');
        if (!hasHook && typeof item.once === 'function') {
          item.setData('hasShadowDestroyHook', true);
          item.once(Phaser.GameObjects.Events.DESTROY, () => {
            this.releaseItemAuxVisuals(item);
          });
        }
      }
    }
  }

  collectItem(type: ItemType, x: number, y: number) {
    const permBaseSpeed = this.getPermanentBaseSpeed();
    const currentStats = this.populateScratchDropStats();
    currentStats.speed = permBaseSpeed;
    const result = applyItemEffect(type, currentStats, this, this.scratchItemEffectResult);

    // Sync instance variables without baking transient speed or crisis bomb-slot modifiers into permanent stats
    this.recomputeEffectivePlayerSpeed(currentStats.speed);
    this.speedLevel = currentStats.speedLevel;
    this.maxBombs = currentStats.maxBombs + this.crisisBonusBombSlotsApplied;
    this.bombPower = currentStats.bombPower;
    this.hasKick = currentStats.hasKick;
    this.hasShield = currentStats.hasShield;
    this.shieldCharges = currentStats.shieldCharges;
    this.maxShields = currentStats.maxShields;
    this.extraLives = currentStats.extraLives;
    this.hasWallPass = currentStats.hasWallPass;
    this.hasBombPass = currentStats.hasBombPass;
    this.hasMagnet = currentStats.hasMagnet;
    this.hasBlastDeflector = currentStats.hasBlastDeflector;
    this.hasBlastResist = currentStats.hasBlastResist;
    this.hasVampiric = currentStats.hasVampiric;
    this.activeBombType = currentStats.activeBombType;
    this.activeBuffs = currentStats.activeBuffs;
    this.inventory = currentStats.inventory;
    this.itemsCollectedTotal = currentStats.itemsCollectedTotal;
    this.itemsCollected = currentStats.itemsCollected;
    this.score = currentStats.score;

    // Relic Synergy: Chrono Attraction (Magnetron Dial + Pocket Chronometer)
    if (
      this.relicManager &&
      this.relicManager.hasSynergy(RelicId.MAGNETRON_DIAL, RelicId.POCKET_CHRONOMETER) &&
      this.chronoBonusSecondsGranted < 15
    ) {
      this.chronoBonusSecondsGranted++;
      this.matchSecondsRemaining = (this.matchSecondsRemaining ?? 60) + 1;
      this.spawnFloatingText(x, y - 24, '⏱️ +1s CHRONO!', '#38bdf8');
    }

    this.spawnFloatingText(x, y - 8, result.label, result.color);
    this.spawnPickupParticles(x, y, result.color);

    if (this.hasGameEventListener('item-collected')) {
      this.game?.events?.emit('item-collected', {
        item: ITEM_DEFINITIONS[type],
        x,
        y,
      });
    }

    this.emitStatsUpdate();
  }

  tryKickBomb(player: Phaser.Physics.Arcade.Sprite, bomb: Phaser.Physics.Arcade.Sprite) {
    if (!this.hasKick || !bomb.active || bomb.getData('isSliding')) return;

    let dirX = 0;
    let dirY = 0;
    const dx = bomb.x - player.x;
    const dy = bomb.y - player.y;

    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    if (absDx > absDy) {
      dirX = Math.sign(dx);
    } else if (absDy > absDx) {
      dirY = Math.sign(dy);
    } else if (absDx > 0 && absDy > 0) {
      // 45° diagonal tie: use playerFacing as decisive tie-breaker if aligned
      if ((this.playerFacing === 'left' && dx < 0) || (this.playerFacing === 'right' && dx > 0)) {
        dirX = Math.sign(dx);
      } else if ((this.playerFacing === 'up' && dy < 0) || (this.playerFacing === 'down' && dy > 0)) {
        dirY = Math.sign(dy);
      } else {
        dirY = Math.sign(dy);
      }
    } else if (absDy > 0) {
      dirY = Math.sign(dy);
    } else {
      switch (this.playerFacing) {
        case 'left': dirX = -1; break;
        case 'right': dirX = 1; break;
        case 'up': dirY = -1; break;
        case 'down': dirY = 1; break;
      }
    }

    if (dirX === 0 && dirY === 0) return;

    const bCol = Math.floor(bomb.x / TILE_SIZE);
    const bRow = Math.floor(bomb.y / TILE_SIZE);
    const targetC = bCol + dirX;
    const targetR = bRow + dirY;

    // Check if next tile is open (or soft block pierceable via CLOCKWORK_SPRING)
    if (targetR < 0 || targetR >= ROWS || targetC < 0 || targetC >= COLS) return;
    const nextTile = this.map[targetR][targetC];
    const hasClockworkSpring = Boolean(this.relicManager?.isEquipped(RelicId.CLOCKWORK_SPRING));
    if (nextTile === TILE_WALL) return;
    if (nextTile !== TILE_EMPTY && !(nextTile === TILE_BLOCK && hasClockworkSpring)) return;

    // Check for another bomb at target
    const bombChildren = this.bombs.getChildren();
    for (let bi = 0; bi < bombChildren.length; bi++) {
      const b = bombChildren[bi] as Phaser.Physics.Arcade.Sprite;
      if (b && b.active && b !== bomb) {
        const br = Math.floor(b.y / TILE_SIZE);
        const bc = Math.floor(b.x / TILE_SIZE);
        if (br === targetR && bc === targetC) return;
      }
    }

    // Snap orthogonal axis to tile center to prevent conveyor scraping into pillars
    if (dirX !== 0) {
      bomb.y = bRow * TILE_SIZE + TILE_SIZE / 2;
    } else if (dirY !== 0) {
      bomb.x = bCol * TILE_SIZE + TILE_SIZE / 2;
    }

    // Initiate sliding bomb
    let kickSpeed = BOMB_KICK_SPEED;
    let softBlockPierces = 0;
    let rebounds = bomb.getData('reboundsLeft') as number | undefined;
    if (rebounds === undefined) {
      const bombType = bomb.getData('type') || this.activeBombType;
      rebounds = bombType === 'RICOCHET_BOMB' ? 3 : 0;
    }
    const kickNowMs =
      typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
        ? this.time.now
        : Date.now();
    if (this.relicManager) {
      const relicKick = this.relicManager.onBombKicked(kickNowMs);
      if (relicKick.velocityPxPerSec > kickSpeed) {
        kickSpeed = relicKick.velocityPxPerSec;
        softBlockPierces = relicKick.softBlockPierceCount;
        this.spawnFloatingText(bomb.x, bomb.y - 20, '⚙️ CLOCKWORK KICK!', '#fbbf24');
      } else if (nextTile === TILE_BLOCK) {
        // Clockwork Spring was on ICD; cannot pierce adjacent soft block
        return;
      }
      if (
        relicKick.softBlockPierceCount > 0 &&
        this.relicManager.hasSynergy(RelicId.CLOCKWORK_SPRING, RelicId.GELATINOUS_CORE)
      ) {
        rebounds = Math.max(rebounds ?? 0, 2);
        kickSpeed = Math.max(kickSpeed, 675);
        bomb.setData('kineticPinballEnemyBonus', true);
      }
    }
    bomb.setData('softBlockPiercesRemaining', softBlockPierces);
    if (this.miasmaHazard && this.miasmaHazard.state !== MiasmaLifecycleState.DORMANT) {
      const kickRes = this.miasmaHazard.onBombKicked(bomb.getData('id') || 'bomb', bRow, bCol, kickSpeed);
      if (kickRes.isBioSlick) {
        kickSpeed = Math.max(kickSpeed, kickRes.modifiedSpeed || BOMB_KICK_MIASMA_SPEED);
        const txt = kickRes.floatingText || FLOATING_TEXT_BIO_SLICK_GLIDE;
        this.spawnFloatingText(bomb.x, bomb.y - 20, txt, '#10b981');
        if (this.miasmaHazardAudio) {
          this.miasmaHazardAudio.playBioSlickKick();
        }
      }
    }
    if (this.chronoHazard && this.chronoHazard.state !== ChronoLifecycleState.DORMANT) {
      const kickRes = this.chronoHazard.onBombKicked(bomb.getData('id') || 'bomb', bRow, bCol, kickSpeed);
      if (kickRes.isSlipstream) {
        kickSpeed = Math.max(kickSpeed, kickRes.modifiedSpeed || BOMB_KICK_CHRONO_SPEED);
        const txt = kickRes.floatingText || FLOATING_TEXT_CHRONO_SLIPSTREAM;
        this.spawnFloatingText(bomb.x, bomb.y - 20, txt, '#818cf8');
        if (this.chronoHazardAudio) {
          this.chronoHazardAudio.playChronoSlipstreamKick();
        }
      }
    }
    if (this.solarHazard && this.solarHazard.state !== SolarLifecycleState.DORMANT) {
      const kickRes = this.solarHazard.onBombKicked(bomb.getData('id') || 'bomb', bRow, bCol, kickSpeed);
      if (kickRes.isSlipstream) {
        kickSpeed = Math.max(kickSpeed, kickRes.modifiedSpeed || BOMB_KICK_SOLAR_SPEED);
        const txt = kickRes.floatingText || FLOATING_TEXT_SOLAR_SLIPSTREAM;
        this.spawnFloatingText(bomb.x, bomb.y - 20, txt, '#f59e0b');
        if (this.solarHazardAudio) {
          this.solarHazardAudio.playCoronaArcSweep();
        }
      }
    }
    if (this.nebulaHazard && this.nebulaHazard.state !== NebulaLifecycleState.DORMANT) {
      const kickRes = this.nebulaHazard.onBombKicked(bomb.getData('id') || 'bomb', bRow, bCol, kickSpeed);
      if (kickRes.isSlipstreamKick) {
        kickSpeed = Math.max(kickSpeed, kickRes.kickSpeed || BOMB_KICK_NEBULA_SPEED);
        const txt = kickRes.floatingText || FLOATING_TEXT_ASTRAL_SLIPSTREAM;
        this.spawnFloatingText(bomb.x, bomb.y - 20, txt, '#a855f7');
        if (this.nebulaHazardAudio) {
          this.nebulaHazardAudio.playOpticalLensKick();
        }
      }
    }
    if (this.abyssalHazard && this.abyssalHazard.state !== AbyssalLifecycleState.DORMANT) {
      const kickRes = this.abyssalHazard.onBombKicked(bomb.getData('id') || 'bomb', bRow, bCol, kickSpeed);
      if (kickRes.isSlipstreamKick) {
        kickSpeed = Math.max(kickSpeed, kickRes.kickSpeed || BOMB_KICK_ABYSSAL_SPEED);
        const txt = kickRes.floatingText || FLOATING_TEXT_HYDRO_SLIPSTREAM;
        this.spawnFloatingText(bomb.x, bomb.y - 20, txt, '#0ea5e9');
        if (this.abyssalHazardAudio) {
          this.abyssalHazardAudio.playHydroSlipstreamKick();
        }
      }
    }
    bomb.setData('reboundsLeft', rebounds);

    bomb.setData('isSliding', true);
    bomb.setData('slideSpeed', kickSpeed);
    let slideDir = bomb.getData('slideDir') as { x: number; y: number } | undefined;
    if (!slideDir) {
      slideDir = { x: dirX, y: dirY };
      bomb.setData('slideDir', slideDir);
    } else {
      slideDir.x = dirX;
      slideDir.y = dirY;
    }
    (bomb.body as Phaser.Physics.Arcade.Body)?.setImmovable(false);
    bomb.setVelocity(dirX * kickSpeed, dirY * kickSpeed);
  }

  private handleBossHazardHit(
    x: number,
    y: number,
    damageRatio: number,
    stunDurationMs: number,
    floatingText: string,
    color: string,
    banner: string
  ): void {
    if (!this.activeBoss || !Number.isFinite(damageRatio) || damageRatio <= 0) return;
    const stunSec = Number.isFinite(stunDurationMs) && stunDurationMs > 0 ? stunDurationMs / 1000 : 1.5;
    const nowMs =
      typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
        ? this.time.now
        : Date.now();

    if (typeof this.activeBoss.takeHazardDamage === 'function') {
      const hRes = this.activeBoss.takeHazardDamage(damageRatio * 100, stunSec, nowMs);
      if (hRes.damage <= 0) return;
      if (floatingText) {
        this.spawnFloatingText(x, y - 14, floatingText, color);
      }
      if (this.bossHUD) {
        this.bossHUD.triggerStun(stunSec, banner);
      }
      if (hRes.defeated || this.activeBoss.currentHp <= 0) {
        this.handleActiveBossDefeated();
      }
      return;
    }

    const damage = Math.max(1, Math.floor(this.activeBoss.maxHp * damageRatio));
    this.activeBoss.takeBombDamage(damage);
    if (floatingText) {
      this.spawnFloatingText(x, y - 14, floatingText, color);
    }
    if (this.bossHUD) {
      this.bossHUD.triggerStun(stunSec, banner);
    }
    if (this.activeBoss.currentHp <= 0 || this.activeBoss.bossState === BossState.DEFEATED) {
      this.handleActiveBossDefeated();
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !text) return;
    const currentTime =
      typeof this.time?.now === 'number' && Number.isFinite(this.time.now)
        ? this.time.now
        : Date.now();
    const clampedX = Math.max(36, Math.min(COLS * TILE_SIZE - 36, x));

    const fPool = this.floatingTextPool;
    const floating = fPool
      ? fPool.acquire()
      : this.add?.text
        ? this.add
            .text(clampedX, y, text, {
              fontSize: '12px',
              fontStyle: 'bold',
              fontFamily: 'monospace, "Press Start 2P", Arial, sans-serif',
              color,
              stroke: '#000000',
              strokeThickness: 3,
            })
            .setOrigin(0.5, 0.5)
        : null;

    if (!floating) return;

    const cascadeOffset = this.floatingTextManager
      ? Math.min(160, this.floatingTextManager.getCascadeOffset(clampedX, y, currentTime))
      : 0;
    const startY = Math.max(-20, Math.min(ROWS * TILE_SIZE - 16, y - cascadeOffset));
    const targetY = startY - 22;

    floating.setActive(true).setVisible(true).setPosition(clampedX, startY).setText(text).setColor(color).setAlpha(1);
    floating.setDepth(RENDER_DEPTH.FLOATING_TEXT);

    let released = false;
    let unregisterFloating: (() => void) | undefined;
    const releaseFloating = () => {
      if (released) return;
      released = true;
      unregisterFloating?.();
      unregisterFloating = undefined;
      this.tweens?.killTweensOf?.(floating);
      if (fPool) {
        if (this.floatingTextPool === fPool) {
          fPool.release(floating);
        }
      } else {
        floating.destroy();
      }
    };

    if (this.tweens?.add) {
      unregisterFloating = this.registerTransientVfxCleanup?.(releaseFloating);
      this.tweens.add({
        targets: floating,
        y: targetY,
        alpha: 0,
        duration: 650,
        ease: 'Quad.easeOut',
        onComplete: releaseFloating,
        onStop: releaseFloating,
      });
    } else {
      releaseFloating();
    }
  }

  private spawnPickupParticles(x: number, y: number, colorStr: string) {
    const colorNum = parseHexColorFast(colorStr);
    const cPool = this.circlePool;
    if (!cPool) return;
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const spark = cPool.acquire();
      if (!spark) continue;
      spark.setStrokeStyle?.(0, 0, 0);
      spark.setActive(true).setVisible(true).setPosition(x, y).setRadius(3).setFillStyle(colorNum, 1).setAlpha(1).setScale(1);
      spark.setDepth(RENDER_DEPTH.DEBRIS_PARTICLES);
      let sparkReleased = false;
      let unregisterSpark: (() => void) | undefined;
      const releaseSpark = () => {
        if (sparkReleased) return;
        sparkReleased = true;
        unregisterSpark?.();
        unregisterSpark = undefined;
        this.tweens?.killTweensOf?.(spark);
        if (this.circlePool === cPool) {
          cPool.release(spark);
        }
      };
      if (this.tweens?.add) {
        unregisterSpark = this.registerTransientVfxCleanup?.(releaseSpark);
        this.tweens.add({
          targets: spark,
          x: x + Math.cos(angle) * 18,
          y: y + Math.sin(angle) * 18,
          alpha: 0,
          scale: 0.3,
          duration: 280,
          onComplete: releaseSpark,
          onStop: releaseSpark,
        });
      } else {
        releaseSpark();
      }
    }
  }

  private generateItemTextures(): void {
    generateProceduralItemTextures(this);
  }

  public ensureJuiceTextures(): void {
    ensureProceduralJuiceTextures(this);
  }
}

function parseHexColorFast(colorStr: string): number {
  if (!colorStr) return 0xffffff;
  let start = 0;
  const c0 = colorStr.charCodeAt(0);
  if (c0 === 35) {
    start = 1;
  } else if (
    c0 === 48 &&
    (colorStr.charCodeAt(1) === 120 || colorStr.charCodeAt(1) === 88)
  ) {
    start = 2;
  }
  let val = 0;
  let digits = 0;
  for (let i = start; i < colorStr.length && digits < 6; i++) {
    const code = colorStr.charCodeAt(i);
    let nibble = -1;
    if (code >= 48 && code <= 57) nibble = code - 48;
    else if (code >= 65 && code <= 70) nibble = code - 55;
    else if (code >= 97 && code <= 102) nibble = code - 87;
    else break;
    val = (val << 4) | nibble;
    digits++;
  }
  return digits > 0 ? val >>> 0 : 0xffffff;
}

