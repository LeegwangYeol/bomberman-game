/**
 * PersistenceTypes.ts — Universal types and interfaces for Game State Persistence,
 * Checksum Verification, Dual-Tier Storage, and API 429 Circuit Breaking.
 */

import type { PlayerStats } from '../gameplay_mechanics.ts';
import { GameModeType } from '../progression/ProgressionTypes.ts';
export { GameModeType };
import type {
  MetaProfile,
  RunProgressionState,
} from '../progression/ProgressionTypes.ts';
import type {
  SerializedCrisisState,
  SituationLogState,
} from '../crises/CrisisTypes.ts';
export type { SerializedCrisisState, SituationLogState };

export const STORAGE_KEY_ACTIVE_RUN = 'bomberman_save_active';
export const STORAGE_KEY_META_PROFILE = 'bomberman_profile_v1';
export const STORAGE_SCHEMA_VERSION = 1;
export const EXPORT_APP_IDENTIFIER = 'bomberman-infinite-evolution';

export type SaveTriggerType =
  | 'auto'
  | 'pause'
  | 'stage_clear'
  | 'quota_429'
  | 'page_hide'
  | 'manual';

export interface SerializedBoard {
  rows: number;
  cols: number;
  mapRLE: string; // Run-Length Encoded 2D tile matrix
  map?: number[][];
  gildedChests?: Array<{ row: number; col: number }>;
  conveyors?: Array<{ x: number; y: number; direction: 'up' | 'down' | 'left' | 'right' }>;
  portals?: {
    portalA: { x: number; y: number };
    portalB: { x: number; y: number };
  };
}

export interface SerializedPlayer {
  x: number;
  y: number;
  gridRow: number;
  gridCol: number;
  facing: 'up' | 'down' | 'left' | 'right';
  stats: PlayerStats;
  hp: number;
  invulnerableRemainingMs?: number;
  secondWindConsumed?: boolean;
  isAegisOverdriveActive?: boolean;
  aegisDurationMs?: number;
  isUltimateChronoFrozen?: boolean;
  chronoFreezeRemainingMs?: number;
}

export interface SerializedBomb {
  id: string | number;
  x: number;
  y: number;
  row: number;
  col: number;
  fuseRemainingMs: number;
  power: number;
  owner: string;
  bombType: string;
  isGhostBomb?: boolean;
  isClusterSubBomb?: boolean;
  parentBombId?: string | number;
  ownerEntityId?: string | number;
  landmineArmed?: boolean;
  armedRemainingMs?: number;
  isSliding?: boolean;
  slideDirX?: number;
  slideDirY?: number;
  slideSpeed?: number;
  reboundsLeft?: number;
  softBlockPiercesRemaining?: number;
  kineticPinballEnemyBonus?: boolean;
}

export interface SerializedEntity {
  id: string | number;
  archetype: string;
  faction: 'enemy' | 'neutral' | 'ally';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  aiState: string;
  invulnerableRemainingMs?: number;
  stunRemainingMs?: number;
  speedMultiplier?: number;
  slowRemainingMs?: number;
  bombCooldownMs?: number;
  tradeCooldownMs?: number;
  materializeRemainingMs?: number;
  dashCooldownMs?: number;
  dashRemainingMs?: number;
  dashDirX?: number;
  dashDirY?: number;
  isBossMinion?: boolean;
}

export interface SerializedItem {
  row: number;
  col: number;
  itemType: string;
  spawnTime: number;
}

export interface SerializedFloraRootState {
  x: number;
  y: number;
  col: number;
  row: number;
  radius: number;
  timerMs: number;
  durationMs: number;
  damage: number;
  isTelegraph: boolean;
}

export interface SerializedBossProjectileState {
  type: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  timerMs: number;
  maxDurationMs: number;
  homing?: boolean;
  targetX?: number;
  targetY?: number;
}

export interface SerializedBossShockwaveState {
  originX: number;
  originY: number;
  currentRadius: number;
  maxRadius: number;
  expansionSpeed: number;
  damage: number;
  playerHit?: boolean;
}

export interface SerializedBossTelegraphState {
  row: number;
  col: number;
  tier: 1 | 2 | 3;
  timerMs: number;
  durationMs: number;
}

export interface SerializedBossState {
  bossId: string;
  x: number;
  y: number;
  currentHp: number;
  maxHp: number;
  bossState: string;
  phase: number;
  enrageGauge: number;
  bossRushIndex?: number;
  currentSpeed?: number;
  stateTimerMs?: number;
  iFrameTimerMs?: number;
  stunRecoveryImmunityTimerMs?: number;
  activeShieldCount?: number;
  stunTimerMs?: number;
  isSquashedPancake?: boolean;
  leapCount?: number;
  activeCubCount?: number;
  facingAngle?: number;
  isUnderground?: boolean;
  undergroundTimerMs?: number;
  activeRoots?: SerializedFloraRootState[];
  bossProjectiles?: SerializedBossProjectileState[];
  bossShockwaves?: SerializedBossShockwaveState[];
  bossTelegraphs?: SerializedBossTelegraphState[];
  titanGearProjectiles?: SerializedBossProjectileState[];
  isDashing?: boolean;
  isReving?: boolean;
  revWindupTimerMs?: number;
  dashDirectionX?: number;
  dashDirectionY?: number;
  dashSpeed?: number;
  remainingRebounds?: number;
  gatlingTimerMs?: number;
  isGrounded?: boolean;
  altitude?: number;
  shieldRotationRad?: number;
  isDiving?: boolean;
  diveTimerMs?: number;
  targetDiveX?: number;
  targetDiveY?: number;
  flightTimeSec?: number;
  timeUntilNextDiveMs?: number;
  stingerTimerMs?: number;
  isAirborne?: boolean;
  leapElevation?: number;
  leapTimerMs?: number;
  leapDurationMs?: number;
  targetLandingX?: number;
  targetLandingY?: number;
  attackCooldownMs?: number;
  malletCooldownTimerMs?: number;
  isMalletWindingUp?: boolean;
  malletWindupTimerMs?: number;
  malletImpactActive?: boolean;
  malletImpactTimerMs?: number;
  malletImpactX?: number;
  malletImpactY?: number;
  malletPlayerHit?: boolean;
  steamVentCooldownTimerMs?: number;
  isSteamVenting?: boolean;
  steamVentDurationTimerMs?: number;
  gearRotationAngle?: number;
  rootTimerMs?: number;
  pollenTimerMs?: number;
  vineWhipCooldownMs?: number;
}

export interface SerializedPoisonMistTile {
  row: number;
  col: number;
  remainingMs: number;
}

export interface SerializedRunMeta {
  runId: string;
  stageIndex: number;
  gameMode: GameModeType;
  score: number;
  elapsedTimeMs: number;
  activeCrisesCount?: number;
  bossEncounterActive?: boolean;
  starCandies?: number;
  cosmicEssence?: number;
  matchSecondsRemaining?: number;
  chronoBonusSecondsGranted?: number;
  bossRushIndex?: number;
  nextBossDelayMs?: number;
  nextCrisisDelayMs?: number;
}

export interface SerializedRelicRuntimeState {
  equippedRelics: string[];
  discoveredRelics: string[];
  maxSlots: number;
  vampiricKillStreak: number;
  solarChargeElapsedMs: number;
  hasSolarShield: boolean;
}

export interface SerializedRunState {
  version: number;
  timestamp: number;
  saveTrigger: SaveTriggerType;
  meta: SerializedRunMeta;
  player: SerializedPlayer;
  board: SerializedBoard;
  activeBombs: SerializedBomb[];
  activeEntities: SerializedEntity[];
  activeAllies?: SerializedEntity[];
  activeNeutrals?: SerializedEntity[];
  activeItems: SerializedItem[];
  activeBoss?: SerializedBossState | null;
  activePoisonMist?: SerializedPoisonMistTile[];
  progression?: RunProgressionState;
  crisis?: SerializedCrisisState | null;
  situationLog?: SituationLogState | null;
  relicState?: SerializedRelicRuntimeState | null;
  checksum: string;
}

export interface SerializedMetaProfileEnvelope {
  version: number;
  timestamp: number;
  profile: MetaProfile;
  checksum: string;
}

export interface GameSaveExportPackage {
  version: number;
  exportTimestamp: number;
  exportApp: typeof EXPORT_APP_IDENTIFIER;
  runState: SerializedRunState | null;
  metaProfile: MetaProfile;
  checksum: string;
}

export interface IStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
}

export const CircuitBreakerState = {
  CLOSED: 'CLOSED',
  OPEN: 'OPEN',
  HALF_OPEN: 'HALF_OPEN',
} as const;

export type CircuitBreakerState =
  typeof CircuitBreakerState[keyof typeof CircuitBreakerState];

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  resetTimeoutMs?: number;
  initialBackoffMs?: number;
  maxBackoffMs?: number;
  jitterRatio?: number;
  maxQueueSize?: number;
  onStateChange?: (from: CircuitBreakerState, to: CircuitBreakerState) => void;
  onQuotaError?: (error: unknown) => void;
}

export interface QueuedApiRequest<T = unknown> {
  id: string;
  execute: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
  retries: number;
  timestamp: number;
}
