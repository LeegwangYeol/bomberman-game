/**
 * Gameplay Mechanics, Item Drop Tables, Stat Clamping, Skills & Gimmicks Engine.
 */

export type ItemType =
  | 'PIERCING_BOMB'
  | 'REMOTE_BOMB'
  | 'CLUSTER_BOMB'
  | 'LANDMINE'
  | 'ICE_BOMB'
  | 'RICOCHET_BOMB'
  | 'SPEED_UP'
  | 'BOMB_UP'
  | 'FIRE_UP'
  | 'MEGA_FIRE'
  | 'ARMOR_UP'
  | 'BLAST_RESIST'
  | 'KICK'
  | 'WALL_PASS'
  | 'BOMB_PASS'
  | 'TIME_FREEZE'
  | 'MAGNET'
  | 'EXTRA_LIFE'
  | 'SHIELD'
  | 'CLOAK'
  | 'DEFLECTOR'
  | 'SPEED_SURGE'
  | 'VAMPIRIC'
  | 'POISON_MIST';

export type ItemCategory = 'bomb' | 'stat' | 'utility' | 'buff';
export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic';

export interface ItemDefinition {
  id: ItemType;
  name: string;
  category: ItemCategory;
  rarity: ItemRarity;
  iconKey: string;
  description: string;
  mechanics: string;
  badge: string;
  color: string;
  bgColor: number;
  ringColor: number;
}

export interface ActiveBuff {
  id: string;
  name: string;
  icon: string;
  color: string;
  remainingMs: number;
  totalMs: number;
}

export interface PlayerStats {
  speed: number;
  speedLevel: number;        // 1 to 5
  maxBombs: number;          // 1 to 8
  activeBombs: number;       // Current placed on board by player
  bombPower: number;         // 2 to 8 (blast radius in tiles)
  hasKick: boolean;          // Bomb kick unlocked
  hasShield: boolean;        // Shield active (absorbs 1 fatal hit)
  shieldCharges: number;     // 0, 1, 2
  maxShields: number;        // 1 or 2
  extraLives: number;        // 0 to 3
  hasWallPass: boolean;      // Walk through soft blocks
  hasBombPass: boolean;      // Walk through bombs
  hasMagnet: boolean;        // Pull items towards player
  hasBlastDeflector: boolean;// Reflect blasts during dash
  hasBlastResist: boolean;   // 50% resist friendly blasts
  hasVampiric: boolean;      // 35% chance on enemy kill to restore shield
  activeBombType: ItemType | 'REGULAR';
  dashCooldownRemaining: number; // 0 = ready, > 0 = ms left
  activeBuffs: ActiveBuff[];
  inventory: Record<ItemType, number>;
  itemsCollectedTotal: number;
  itemsCollected: {
    speedUp: number;
    bombUp: number;
    fireUp: number;
    kick: number;
    shield: number;
  };
  ultimateGauge: number;     // 0 to 100
  ultimateMax: number;       // 100
  isUltimateReady: boolean;
  ultimateLockoutRemaining: number; // ms remaining in lockout
  activeUltimate?: string;
  score: number;
  isGameOver: boolean;
}

export const ITEM_DROP_RATE = 0.45; // 45% drop probability on block destruction

// Weighted proportions: Bomb Up 38%, Fire Up 38%, Speed Up 16%, Kick 4%, Shield 4%
export const ITEM_WEIGHTS = {
  BOMB_UP: 0.38,
  FIRE_UP: 0.38,
  SPEED_UP: 0.16,
  KICK: 0.04,
  SHIELD: 0.04,
} as const;

export const TIER_WEIGHTS = {
  common: 0.60,
  uncommon: 0.22,
  rare: 0.13,
  epic: 0.05,
} as const;

export const ITEM_DEFINITIONS: Record<ItemType, ItemDefinition> = {
  PIERCING_BOMB: {
    id: 'PIERCING_BOMB',
    name: 'Spike Penetrator Bomb',
    category: 'bomb',
    rarity: 'rare',
    iconKey: 'item_piercing_bomb',
    description: 'Titanium spike-tipped bomb capable of vaporizing reinforced obstacles.',
    mechanics: 'Blast rays penetrate through all soft blocks along cardinal directions.',
    badge: '💣 PIERCE',
    color: '#06b6d4',
    bgColor: 0x1e293b,
    ringColor: 0x06b6d4,
  },
  REMOTE_BOMB: {
    id: 'REMOTE_BOMB',
    name: 'Radio Detonator Bomb',
    category: 'bomb',
    rarity: 'rare',
    iconKey: 'item_remote_bomb',
    description: 'Military-grade C4 linked to an encrypted shortwave transmitter.',
    mechanics: 'Fuses do not tick down; press [R] or detonate button to detonate active bombs.',
    badge: '📡 REMOTE',
    color: '#ef4444',
    bgColor: 0x881337,
    ringColor: 0xfbbf24,
  },
  CLUSTER_BOMB: {
    id: 'CLUSTER_BOMB',
    name: 'Scatter Cluster Bomb',
    category: 'bomb',
    rarity: 'epic',
    iconKey: 'item_cluster_bomb',
    description: 'Volatile secondary munitions packed into a pressurized fragmentation shell.',
    mechanics: 'Primary blast launches 4 sub-munitions into adjacent tiles that explode after 400ms.',
    badge: '💥 CLUSTER',
    color: '#a855f7',
    bgColor: 0x3b0764,
    ringColor: 0xe879f9,
  },
  LANDMINE: {
    id: 'LANDMINE',
    name: 'Stealth Proximity Mine',
    category: 'bomb',
    rarity: 'common',
    iconKey: 'item_landmine',
    description: 'Pressure-actuated subterranean mine designed for corridor ambush.',
    mechanics: 'Arms in 0.4s and fades into stealth. Detonates instantly when stepped on.',
    badge: '⚠️ MINE',
    color: '#f59e0b',
    bgColor: 0x334155,
    ringColor: 0xeab308,
  },
  ICE_BOMB: {
    id: 'ICE_BOMB',
    name: 'Absolute Zero Cryo Bomb',
    category: 'bomb',
    rarity: 'rare',
    iconKey: 'item_ice_bomb',
    description: 'Liquid nitrogen core that flash-freezes matter to near absolute zero.',
    mechanics: 'Freezes enemies caught in blast for 3 seconds; freezes player for 1.5s in cryo shell.',
    badge: '❄️ ICE',
    color: '#38bdf8',
    bgColor: 0x082f49,
    ringColor: 0x38bdf8,
  },
  RICOCHET_BOMB: {
    id: 'RICOCHET_BOMB',
    name: 'Elastic Ricochet Bomb',
    category: 'bomb',
    rarity: 'uncommon',
    iconKey: 'item_ricochet_bomb',
    description: 'High-density vulcanized rubber shell encasing an explosive core.',
    mechanics: 'Kicked bombs rebound off obstacles up to 3 times before coming to rest.',
    badge: '🔄 RICOCHET',
    color: '#22c55e',
    bgColor: 0x581c87,
    ringColor: 0x22c55e,
  },
  SPEED_UP: {
    id: 'SPEED_UP',
    name: 'Swift Roller Boots',
    category: 'stat',
    rarity: 'common',
    iconKey: 'item_speed',
    description: 'Pneumatic spring skates that reduce friction across the arena grid.',
    mechanics: '+25 px/s movement speed (Capped at 250 px/s / Level 5).',
    badge: '⚡ SPEED',
    color: '#22d3ee',
    bgColor: 0x06b6d4,
    ringColor: 0x22d3ee,
  },
  BOMB_UP: {
    id: 'BOMB_UP',
    name: 'Ammunition Bandolier',
    category: 'stat',
    rarity: 'common',
    iconKey: 'item_bomb',
    description: 'Modular combat bandolier providing rapid ordnance reload.',
    mechanics: '+1 maximum concurrent placed bombs (Capped at 8 bombs).',
    badge: '💣 BOMB',
    color: '#e2e8f0',
    bgColor: 0x334155,
    ringColor: 0x94a3b8,
  },
  FIRE_UP: {
    id: 'FIRE_UP',
    name: 'High-Octane Gunpowder',
    category: 'stat',
    rarity: 'common',
    iconKey: 'item_fire',
    description: 'Refined nitroglycerin additive that supercharges explosive combustion.',
    mechanics: '+1 tile explosion flame radius in all cardinal directions (Capped at 8 tiles).',
    badge: '🔥 FIRE',
    color: '#f87171',
    bgColor: 0xe11d48,
    ringColor: 0xfb7185,
  },
  MEGA_FIRE: {
    id: 'MEGA_FIRE',
    name: 'Golden Supernova Canister',
    category: 'stat',
    rarity: 'epic',
    iconKey: 'item_mega_fire',
    description: 'Concentrated solar plasma fuel sealed inside an ancient golden urn.',
    mechanics: 'Instantly maximizes explosion blast length to full level 8.',
    badge: '☀️ MEGA FIRE',
    color: '#facc15',
    bgColor: 0xea580c,
    ringColor: 0xfde047,
  },
  ARMOR_UP: {
    id: 'ARMOR_UP',
    name: 'Heavy Blast Plate',
    category: 'stat',
    rarity: 'uncommon',
    iconKey: 'item_armor_up',
    description: 'Composite ceramic-titanium armor plating designed to absorb high-yield concussions.',
    mechanics: 'Unlocks 2nd shield storage slot and immediately grants +1 shield charge.',
    badge: '🛡️ ARMOR',
    color: '#60a5fa',
    bgColor: 0x1e3a5f,
    ringColor: 0x60a5fa,
  },
  BLAST_RESIST: {
    id: 'BLAST_RESIST',
    name: 'Blast Deflection Lining',
    category: 'stat',
    rarity: 'rare',
    iconKey: 'item_blast_resist',
    description: 'Asbestos-insulated hazard suit certified against high-temperature blast waves.',
    mechanics: '50% chance to shrug off friendly bomb blasts without losing a shield.',
    badge: '🦺 RESIST',
    color: '#f97316',
    bgColor: 0xc2410c,
    ringColor: 0xf97316,
  },
  KICK: {
    id: 'KICK',
    name: 'Cleated Power Boots',
    category: 'utility',
    rarity: 'common',
    iconKey: 'item_kick',
    description: 'Spring-loaded magnetic cleat boots that propel heavy ordnance with precision.',
    mechanics: 'Walk into any placed bomb to kick it sliding down the corridor at 300 px/s.',
    badge: '👟 KICK',
    color: '#4ade80',
    bgColor: 0x16a34a,
    ringColor: 0x4ade80,
  },
  WALL_PASS: {
    id: 'WALL_PASS',
    name: 'Quantum Phasing Treads',
    category: 'utility',
    rarity: 'epic',
    iconKey: 'item_wall_pass',
    description: 'Experimental quantum phase-shifter allowing molecular de-densification.',
    mechanics: 'Pass freely through soft destructible blocks. Escape dead-ends with ease!',
    badge: '👻 WALL PASS',
    color: '#c084fc',
    bgColor: 0x581c87,
    ringColor: 0xc084fc,
  },
  BOMB_PASS: {
    id: 'BOMB_PASS',
    name: 'Displacement Belt',
    category: 'utility',
    rarity: 'uncommon',
    iconKey: 'item_bomb_pass',
    description: 'Harmonic dimensional tether that permits safe transit through armed explosives.',
    mechanics: 'Walk directly over planted bombs without being blocked.',
    badge: '🌀 BOMB PASS',
    color: '#818cf8',
    bgColor: 0x312e81,
    ringColor: 0x818cf8,
  },
  TIME_FREEZE: {
    id: 'TIME_FREEZE',
    name: 'Chrono Stop Pocketwatch',
    category: 'utility',
    rarity: 'epic',
    iconKey: 'item_time_freeze',
    description: 'Relic of an ancient chronomancer, locking local spacetime into absolute stasis.',
    mechanics: 'Freezes all enemies and bomb countdown fuses for 4 seconds while you move freely.',
    badge: '⏱️ TIME FREEZE',
    color: '#facc15',
    bgColor: 0x78350f,
    ringColor: 0xfacc15,
  },
  MAGNET: {
    id: 'MAGNET',
    name: 'Electro-Magnetic Attractor',
    category: 'utility',
    rarity: 'uncommon',
    iconKey: 'item_magnet',
    description: 'High-intensity neodymium electromagnets tuned to power-up metallic shells.',
    mechanics: 'Automatically pulls all dropped items within a 3-tile radius directly to you.',
    badge: '🧲 MAGNET',
    color: '#38bdf8',
    bgColor: 0x172554,
    ringColor: 0x38bdf8,
  },
  EXTRA_LIFE: {
    id: 'EXTRA_LIFE',
    name: 'Golden Cherub Heart',
    category: 'utility',
    rarity: 'epic',
    iconKey: 'item_extra_life',
    description: 'Sacred heart infused with phoenix essence, defying fatal demise.',
    mechanics: 'Grants +1 extra life (up to 3). Fatal hits revive you in place with 3s invulnerability.',
    badge: '❤️ 1-UP',
    color: '#fb7185',
    bgColor: 0x881337,
    ringColor: 0xfbbf24,
  },
  SHIELD: {
    id: 'SHIELD',
    name: 'Aegis Force Barrier',
    category: 'buff',
    rarity: 'common',
    iconKey: 'item_shield',
    description: 'Hexagonal energy field enveloping the user in an impenetrable kinetic barrier.',
    mechanics: 'Completely absorbs 1 fatal hit and triggers 1.5s of emergency invulnerability.',
    badge: '🛡️ SHIELD',
    color: '#fbbf24',
    bgColor: 0xd97706,
    ringColor: 0xfbbf24,
  },
  CLOAK: {
    id: 'CLOAK',
    name: 'Phantom Cloak',
    category: 'buff',
    rarity: 'rare',
    iconKey: 'item_cloak',
    description: 'Cloak woven from dark matter threads that bend light and thermal signatures.',
    mechanics: 'Renders you completely invisible to enemies for 6 seconds, canceling pursuit.',
    badge: '👤 CLOAK',
    color: '#c084fc',
    bgColor: 0x0f172a,
    ringColor: 0x818cf8,
  },
  DEFLECTOR: {
    id: 'DEFLECTOR',
    name: 'Prismatic Mirror Aegis',
    category: 'buff',
    rarity: 'rare',
    iconKey: 'item_deflector',
    description: 'Prismatic alloy that absorbs explosive shockwaves and redirects their force.',
    mechanics: 'Dashing through explosions deflects flame shockwaves away from you.',
    badge: '🪞 DEFLECT',
    color: '#2dd4bf',
    bgColor: 0x0f766e,
    ringColor: 0x2dd4bf,
  },
  SPEED_SURGE: {
    id: 'SPEED_SURGE',
    name: 'Adrenaline Turbo Injector',
    category: 'buff',
    rarity: 'uncommon',
    iconKey: 'item_speed_surge',
    description: 'Hyper-concentrated adrenaline stimulant that pushes motor limits.',
    mechanics: '+75 px/s speed burst and halves Dash cooldown for 8 seconds.',
    badge: '⚡ SURGE',
    color: '#84cc16',
    bgColor: 0x15803d,
    ringColor: 0x84cc16,
  },
  VAMPIRIC: {
    id: 'VAMPIRIC',
    name: 'Crimson Soul Phylactery',
    category: 'buff',
    rarity: 'uncommon',
    iconKey: 'item_vampiric',
    description: 'Dark crystalline phylactery that siphons ambient soul energy upon enemy defeat.',
    mechanics: 'Defeating enemies has a 35% chance to siphon energy and restore a lost shield.',
    badge: '🩸 VAMPIRIC',
    color: '#f87171',
    bgColor: 0x450a0a,
    ringColor: 0xef4444,
  },
  POISON_MIST: {
    id: 'POISON_MIST',
    name: 'Toxic Venom Cloud Bomb',
    category: 'bomb',
    rarity: 'uncommon',
    iconKey: 'item_poison_mist',
    description: 'Bio-chemical gas bomb that releases dense, paralyzing neurotoxin mist.',
    mechanics: 'Detonations leave a 3.5s toxic gas cloud that slows enemies by 60%.',
    badge: '☠️ POISON',
    color: '#10b981',
    bgColor: 0x064e3b,
    ringColor: 0x10b981,
  },
};

export const ITEMS_BY_TIER: Record<ItemRarity, { item: ItemType; weight: number }[]> = {
  common: [
    { item: 'BOMB_UP', weight: 0.18 },
    { item: 'FIRE_UP', weight: 0.18 },
    { item: 'SPEED_UP', weight: 0.12 },
    { item: 'KICK', weight: 0.04 },
    { item: 'SHIELD', weight: 0.04 },
    { item: 'LANDMINE', weight: 0.04 },
  ],
  uncommon: [
    { item: 'RICOCHET_BOMB', weight: 0.035 },
    { item: 'SPEED_SURGE', weight: 0.035 },
    { item: 'ARMOR_UP', weight: 0.030 },
    { item: 'BOMB_PASS', weight: 0.030 },
    { item: 'MAGNET', weight: 0.030 },
    { item: 'POISON_MIST', weight: 0.030 },
    { item: 'VAMPIRIC', weight: 0.030 },
  ],
  rare: [
    { item: 'PIERCING_BOMB', weight: 0.025 },
    { item: 'REMOTE_BOMB', weight: 0.025 },
    { item: 'ICE_BOMB', weight: 0.020 },
    { item: 'BLAST_RESIST', weight: 0.020 },
    { item: 'CLOAK', weight: 0.020 },
    { item: 'DEFLECTOR', weight: 0.020 },
  ],
  epic: [
    { item: 'CLUSTER_BOMB', weight: 0.010 },
    { item: 'MEGA_FIRE', weight: 0.010 },
    { item: 'WALL_PASS', weight: 0.010 },
    { item: 'TIME_FREEZE', weight: 0.010 },
    { item: 'EXTRA_LIFE', weight: 0.010 },
  ],
};

export const BASE_PLAYER_SPEED = 150;
export const SPEED_UP_DELTA = 25;
export const MAX_PLAYER_SPEED = 250; // Cap at 250 px/s (Level 5)
export const MIN_PLAYER_SPEED = 50; // Strict absolute movement floor
export const MAX_PLAYER_SPEED_CLAMP = 350; // Strict absolute movement ceiling

export const BASE_MAX_BOMBS = 1;
export const MAX_BOMBS_CAP = 8;

export const BASE_BOMB_POWER = 2;
export const MAX_BOMB_POWER_CAP = 8;

export const DASH_SPEED = 350;
export const DASH_DURATION_MS = 140;
export const DASH_COOLDOWN_MS = 3500;

export const BOMB_KICK_SPEED = 300;
export const ITEM_GRACE_PERIOD_MS = 600;
export const SHIELD_INVULN_MS = 1500;

export const CONVEYOR_DRIFT_SPEED = 60; // px/s
export const PORTAL_COOLDOWN_MS = 1200; // ms

export interface ConveyorConfig {
  row: number;
  col: number;
  dirX: number;
  dirY: number;
}

export interface PortalPair {
  portalA: { row: number; col: number };
  portalB: { row: number; col: number };
}

export const DEFAULT_CONVEYORS: ConveyorConfig[] = [
  { row: 7, col: 4, dirX: 1, dirY: 0 },
  { row: 7, col: 5, dirX: 1, dirY: 0 },
  { row: 7, col: 6, dirX: 1, dirY: 0 },
  { row: 7, col: 7, dirX: 1, dirY: 0 },
  { row: 7, col: 8, dirX: 1, dirY: 0 },
  { row: 7, col: 9, dirX: 1, dirY: 0 },
  { row: 7, col: 10, dirX: 1, dirY: 0 },
];

export const DEFAULT_PORTALS: PortalPair = {
  portalA: { row: 1, col: 13 },
  portalB: { row: 11, col: 1 },
};

export function calculateSpeedLevel(speed: number): number {
  return Math.min(5, Math.max(1, Math.floor((speed - BASE_PLAYER_SPEED) / SPEED_UP_DELTA) + 1));
}

export interface SpeedCalculationOptions {
  baseSpeed?: number;
  itemSpeed?: number;
  perkSpeedBonus?: number;
  surgeBonus?: number;
  isDashing?: boolean;
  dashSpeed?: number;
  phaseJitterActive?: boolean;
  slowdownRatio?: number;
  speedMultiplier?: number;
  customBonus?: number;
}

/**
 * Calculates effective player movement speed with strict bounds enforcement:
 * - Strictly clamped within [50, 350] px/s
 * - Handles buff stacking (Speed Up, Speed Surge, Dash, Second Wind, Perks)
 * - Handles debuff stacking (Phase Jitter, Floor Slowdown)
 * - Rejects and sanitizes corrupt, negative, NaN, Infinity, and non-numeric inputs
 */
export function calculateClampedPlayerSpeed(options?: SpeedCalculationOptions): number {
  if (!options || typeof options !== 'object') {
    return BASE_PLAYER_SPEED;
  }

  // 1. Base speed resolution & sanitization
  const rawBase = options.itemSpeed !== undefined ? options.itemSpeed : options.baseSpeed;
  const base =
    typeof rawBase === 'number' && Number.isFinite(rawBase)
      ? Math.max(0, rawBase)
      : BASE_PLAYER_SPEED;

  // 2. Additive bonuses (perks, surge, custom)
  const perkBonus =
    typeof options.perkSpeedBonus === 'number' && Number.isFinite(options.perkSpeedBonus)
      ? Math.max(0, options.perkSpeedBonus)
      : 0;
  const surgeBonus =
    typeof options.surgeBonus === 'number' && Number.isFinite(options.surgeBonus)
      ? Math.max(0, options.surgeBonus)
      : 0;
  const customBonus =
    typeof options.customBonus === 'number' && Number.isFinite(options.customBonus)
      ? options.customBonus
      : 0;

  // 3. Dash base velocity replacement
  let currentSpeed = base + perkBonus;
  if (options.isDashing) {
    const dSpeed =
      typeof options.dashSpeed === 'number' && Number.isFinite(options.dashSpeed) && options.dashSpeed > 0
        ? options.dashSpeed
        : DASH_SPEED;
    currentSpeed = dSpeed;
  }

  // Add surge and custom additive bonuses
  currentSpeed += surgeBonus + customBonus;

  // 4. Multipliers (e.g. Second Wind +50% -> 1.5, Phase Shift +30% -> 1.3)
  if (
    typeof options.speedMultiplier === 'number' &&
    Number.isFinite(options.speedMultiplier) &&
    options.speedMultiplier > 0
  ) {
    currentSpeed *= options.speedMultiplier;
  }

  // 5. Debuff multipliers:
  // Phase Jitter debuff reduces speed by -25% (0.75x)
  if (options.phaseJitterActive) {
    currentSpeed *= 0.75;
  }

  // Floor hazard slowdown (e.g. 0.5 for -50%)
  if (
    typeof options.slowdownRatio === 'number' &&
    Number.isFinite(options.slowdownRatio) &&
    options.slowdownRatio > 0
  ) {
    const clampedSlow = Math.min(0.9, Math.max(0, options.slowdownRatio));
    currentSpeed *= 1 - clampedSlow;
  }

  // 6. Strict Clamp within [MIN_PLAYER_SPEED, MAX_PLAYER_SPEED_CLAMP] = [50, 350]
  if (!Number.isFinite(currentSpeed) || Number.isNaN(currentSpeed)) {
    return BASE_PLAYER_SPEED;
  }

  return Math.min(MAX_PLAYER_SPEED_CLAMP, Math.max(MIN_PLAYER_SPEED, Math.round(currentSpeed)));
}

/**
 * Ensures invulnerability expiry timestamps cannot be overwritten by lesser durations,
 * and strictly rejects negative/NaN values.
 */
export function updateInvulnerabilityExpiry(
  currentExpiryMs: number,
  newDurationMs: number,
  nowMs: number
): number {
  const safeCurrent =
    typeof currentExpiryMs === 'number' && Number.isFinite(currentExpiryMs)
      ? Math.max(0, currentExpiryMs)
      : 0;

  if (typeof newDurationMs !== 'number' || !Number.isFinite(newDurationMs) || newDurationMs <= 0) {
    return safeCurrent;
  }

  const safeNow =
    typeof nowMs === 'number' && Number.isFinite(nowMs)
      ? Math.max(0, nowMs)
      : 0;

  const targetExpiry = safeNow + newDurationMs;
  return Math.max(safeCurrent, targetExpiry);
}

export function createInitialPlayerStats(): PlayerStats {
  const inventory: Record<ItemType, number> = {
    PIERCING_BOMB: 0,
    REMOTE_BOMB: 0,
    CLUSTER_BOMB: 0,
    LANDMINE: 0,
    ICE_BOMB: 0,
    RICOCHET_BOMB: 0,
    SPEED_UP: 0,
    BOMB_UP: 0,
    FIRE_UP: 0,
    MEGA_FIRE: 0,
    ARMOR_UP: 0,
    BLAST_RESIST: 0,
    KICK: 0,
    WALL_PASS: 0,
    BOMB_PASS: 0,
    TIME_FREEZE: 0,
    MAGNET: 0,
    EXTRA_LIFE: 0,
    SHIELD: 0,
    CLOAK: 0,
    DEFLECTOR: 0,
    SPEED_SURGE: 0,
    VAMPIRIC: 0,
    POISON_MIST: 0,
  };

  return {
    speed: BASE_PLAYER_SPEED,
    speedLevel: 1,
    maxBombs: BASE_MAX_BOMBS,
    activeBombs: 0,
    bombPower: BASE_BOMB_POWER,
    hasKick: false,
    hasShield: false,
    shieldCharges: 0,
    maxShields: 1,
    extraLives: 0,
    hasWallPass: false,
    hasBombPass: false,
    hasMagnet: false,
    hasBlastDeflector: false,
    hasBlastResist: false,
    hasVampiric: false,
    activeBombType: 'REGULAR',
    dashCooldownRemaining: 0,
    activeBuffs: [],
    inventory,
    itemsCollectedTotal: 0,
    itemsCollected: {
      speedUp: 0,
      bombUp: 0,
      fireUp: 0,
      kick: 0,
      shield: 0,
    },
    ultimateGauge: 0,
    ultimateMax: 100,
    isUltimateReady: false,
    ultimateLockoutRemaining: 0,
    score: 0,
    isGameOver: false,
  };
}

/**
 * Probabilistic Item Drop Selection (Legacy 5-item compatibility)
 */
export function determineItemDrop(
  dropRoll: number = Math.random(),
  typeRoll: number = Math.random()
): ItemType | null {
  if (dropRoll >= ITEM_DROP_RATE) return null;

  if (typeRoll < 0.38) {
    return 'BOMB_UP';
  } else if (typeRoll < 0.76) {
    return 'FIRE_UP';
  } else if (typeRoll < 0.92) {
    return 'SPEED_UP';
  } else if (typeRoll < 0.96) {
    return 'KICK';
  } else {
    return 'SHIELD';
  }
}

const scratchFilteredTierItems: Array<{ item: ItemType; weight: number }> = [];

/**
 * Dynamic 24-Item Drop Table with Tiered Weights, Gilded Chests & Anti-Snowball Cap Redirection
 */
export function rollItemDrop(
  rng: (() => number) | number = Math.random,
  playerStats?: PlayerStats,
  blockType: string = 'BLOCK',
  dropRateBonus: number = 0,
  maxBombsCap: number = MAX_BOMBS_CAP
): ItemType | null {
  const isFnRng = typeof rng === 'function';

  // Chests guarantee 100% Rare or Epic drop
  const isChest = blockType === 'CHEST' || blockType === 'TILE_CHEST';
  if (!isChest) {
    const safeBonus = Number.isFinite(dropRateBonus) ? Math.max(0, Math.min(0.50, dropRateBonus)) : 0;
    const effectiveDropRate = Math.min(0.95, ITEM_DROP_RATE + safeBonus);
    const dropRoll = isFnRng ? rng() : rng;
    if (dropRoll >= effectiveDropRate) return null;
  }

  let tier: ItemRarity;
  if (isChest) {
    // 72% Rare, 28% Epic
    tier = (isFnRng ? rng() : rng) < 0.72 ? 'rare' : 'epic';
  } else {
    const tierRoll = isFnRng ? rng() : rng;
    if (tierRoll < 0.60) {
      tier = 'common';
    } else if (tierRoll < 0.82) {
      tier = 'uncommon';
    } else if (tierRoll < 0.95) {
      tier = 'rare';
    } else {
      tier = 'epic';
    }
  }

  // Filter out items that have reached hard caps or unique unlocks (Zero-GC scratch array)
  const basePool = ITEMS_BY_TIER[tier];
  let pool = basePool;
  const effectiveMaxBombsCap =
    typeof maxBombsCap === 'number' && Number.isFinite(maxBombsCap) && maxBombsCap > MAX_BOMBS_CAP
      ? Math.floor(maxBombsCap)
      : MAX_BOMBS_CAP;
  if (playerStats) {
    scratchFilteredTierItems.length = 0;
    for (let i = 0; i < basePool.length; i++) {
      const entry = basePool[i];
      const item = entry.item;
      if (item === 'SPEED_UP' && playerStats.speed >= MAX_PLAYER_SPEED) continue;
      if (item === 'BOMB_UP' && playerStats.maxBombs >= effectiveMaxBombsCap) continue;
      if (item === 'FIRE_UP' && playerStats.bombPower >= MAX_BOMB_POWER_CAP) continue;
      if (item === 'MEGA_FIRE' && playerStats.bombPower >= MAX_BOMB_POWER_CAP) continue;
      if (item === 'KICK' && playerStats.hasKick) continue;
      if (item === 'WALL_PASS' && playerStats.hasWallPass) continue;
      if (item === 'BOMB_PASS' && playerStats.hasBombPass) continue;
      if (item === 'MAGNET' && playerStats.hasMagnet) continue;
      if (item === 'DEFLECTOR' && playerStats.hasBlastDeflector) continue;
      if (item === 'BLAST_RESIST' && playerStats.hasBlastResist) continue;
      if (item === 'VAMPIRIC' && playerStats.hasVampiric) continue;
      if (item === 'EXTRA_LIFE' && (playerStats.extraLives ?? 0) >= 3) continue;
      scratchFilteredTierItems.push(entry);
    }
    if (scratchFilteredTierItems.length > 0) {
      pool = scratchFilteredTierItems;
    }
  }

  let totalWeight = 0;
  for (let i = 0; i < pool.length; i++) {
    totalWeight += pool[i].weight;
  }
  let roll = (isFnRng ? rng() : rng) * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    const entry = pool[i];
    if (roll < entry.weight) {
      return entry.item;
    }
    roll -= entry.weight;
  }

  return pool[0]?.item || 'BOMB_UP';
}

function findActiveBuff(buffs: ActiveBuff[], id: string): ActiveBuff | undefined {
  for (let i = 0; i < buffs.length; i++) {
    if (buffs[i].id === id) return buffs[i];
  }
  return undefined;
}

export interface ItemEffectResult {
  upgraded: boolean;
  label: string;
  color: string;
}

function writeItemEffectResult(
  out: ItemEffectResult | undefined,
  upgraded: boolean,
  label: string,
  color: string
): ItemEffectResult {
  if (out) {
    out.upgraded = upgraded;
    out.label = label;
    out.color = color;
    return out;
  }
  return { upgraded, label, color };
}

/**
 * Apply Item Effect for all 24 items with genuine stat/buff mutations
 */
export function applyItemEffect(
  itemType: ItemType,
  stats: PlayerStats,
  scene?: unknown,
  out?: ItemEffectResult
): ItemEffectResult {
  const isEpic = ITEM_DEFINITIONS[itemType]?.rarity === 'epic';
  stats.score += isEpic ? 500 : 100;

  if (!stats.inventory) {
    stats.inventory = {} as Record<ItemType, number>;
  }
  stats.inventory[itemType] = (stats.inventory[itemType] || 0) + 1;
  stats.itemsCollectedTotal = (stats.itemsCollectedTotal || 0) + 1;

  if (!stats.activeBuffs) {
    stats.activeBuffs = [];
  }

  const def = ITEM_DEFINITIONS[itemType] || {
    badge: itemType,
    color: '#fbbf24',
  };

  switch (itemType) {
    case 'SPEED_UP': {
      const prev = stats.speed;
      stats.speed = Math.min(MAX_PLAYER_SPEED, stats.speed + SPEED_UP_DELTA);
      stats.speedLevel = calculateSpeedLevel(stats.speed);
      if (stats.itemsCollected) stats.itemsCollected.speedUp++;
      return writeItemEffectResult(out, stats.speed > prev, '+SPEED!', def.color);
    }
    case 'BOMB_UP': {
      const prev = stats.maxBombs;
      const perkCap = (
        scene as { appliedPerkBonuses?: { maxBombCapacity?: number } } | undefined
      )?.appliedPerkBonuses?.maxBombCapacity;
      const effectiveCap =
        typeof perkCap === 'number' && Number.isFinite(perkCap) && perkCap > MAX_BOMBS_CAP
          ? Math.floor(perkCap)
          : MAX_BOMBS_CAP;
      stats.maxBombs = Math.max(prev, Math.min(effectiveCap, prev + 1));
      if (stats.itemsCollected) stats.itemsCollected.bombUp++;
      return writeItemEffectResult(out, stats.maxBombs > prev, '+BOMB!', def.color);
    }
    case 'FIRE_UP': {
      const prev = stats.bombPower;
      stats.bombPower = Math.min(MAX_BOMB_POWER_CAP, stats.bombPower + 1);
      if (stats.itemsCollected) stats.itemsCollected.fireUp++;
      return writeItemEffectResult(out, stats.bombPower > prev, '+FIRE!', def.color);
    }
    case 'MEGA_FIRE': {
      const prev = stats.bombPower;
      stats.bombPower = MAX_BOMB_POWER_CAP;
      return writeItemEffectResult(out, stats.bombPower > prev, 'MAX FIRE POWER!', def.color);
    }
    case 'ARMOR_UP': {
      stats.maxShields = Math.max(2, stats.maxShields || 1);
      const prev = stats.shieldCharges || 0;
      stats.shieldCharges = Math.max(prev, Math.min(stats.maxShields, prev + 1));
      stats.hasShield = true;
      return writeItemEffectResult(out, stats.shieldCharges > prev, 'ARMOR UP (+1 SHIELD)!', def.color);
    }
    case 'BLAST_RESIST': {
      const prev = stats.hasBlastResist;
      stats.hasBlastResist = true;
      return writeItemEffectResult(out, !prev, 'BLAST RESIST!', def.color);
    }
    case 'KICK': {
      const prev = stats.hasKick;
      stats.hasKick = true;
      if (stats.itemsCollected) stats.itemsCollected.kick++;
      return writeItemEffectResult(out, !prev, 'BOMB KICK!', def.color);
    }
    case 'WALL_PASS': {
      const prev = stats.hasWallPass;
      stats.hasWallPass = true;
      return writeItemEffectResult(out, !prev, 'WALL PASS!', def.color);
    }
    case 'BOMB_PASS': {
      const prev = stats.hasBombPass;
      stats.hasBombPass = true;
      return writeItemEffectResult(out, !prev, 'BOMB PASS!', def.color);
    }
      case 'TIME_FREEZE': {
      const existing = findActiveBuff(stats.activeBuffs, 'TIME_FREEZE');
      if (existing) {
        existing.remainingMs = 4000;
        existing.totalMs = 4000;
      } else {
        const poolHost = scene as
          | {
              upsertActiveBuff?: (
                id: string,
                name: string,
                icon: string,
                color: string,
                remainingMs: number,
                totalMs: number,
                targetList?: ActiveBuff[]
              ) => ActiveBuff;
            }
          | undefined;
        if (poolHost && typeof poolHost.upsertActiveBuff === 'function') {
          poolHost.upsertActiveBuff('TIME_FREEZE', 'Time Freeze', '⏱️', '#facc15', 4000, 4000, stats.activeBuffs);
        } else {
          stats.activeBuffs.push({
            id: 'TIME_FREEZE',
            name: 'Time Freeze',
            icon: '⏱️',
            color: '#facc15',
            remainingMs: 4000,
            totalMs: 4000,
          });
        }
      }
      if (scene && typeof scene === 'object') {
        const s = scene as {
          isTimeFrozen?: boolean;
          setActiveBombsFrozen?: (frozen: boolean) => void;
          cameras?: { main?: { flash?: (d: number, r: number, g: number, b: number) => void } };
        };
        s.isTimeFrozen = true;
        s.setActiveBombsFrozen?.(true);
        s.cameras?.main?.flash?.(200, 250, 204, 21);
      }
      return writeItemEffectResult(out, true, 'TIME FREEZE (4s)!', def.color);
    }
    case 'MAGNET': {
      const prev = stats.hasMagnet;
      stats.hasMagnet = true;
      return writeItemEffectResult(out, !prev, 'ITEM MAGNET!', def.color);
    }
    case 'EXTRA_LIFE': {
      const prev = stats.extraLives || 0;
      stats.extraLives = Math.max(prev, Math.min(3, prev + 1));
      return writeItemEffectResult(out, stats.extraLives > prev, '1-UP EXTRA LIFE!', def.color);
    }
    case 'SHIELD': {
      stats.hasShield = true;
      const maxS = stats.maxShields || 1;
      const prev = stats.shieldCharges || 0;
      stats.shieldCharges = Math.max(prev, Math.min(maxS, prev + 1));
      if (stats.itemsCollected) stats.itemsCollected.shield++;
      return writeItemEffectResult(out, true, 'SHIELD ON!', def.color);
    }
    case 'CLOAK': {
      const existing = findActiveBuff(stats.activeBuffs, 'CLOAK');
      if (existing) {
        existing.remainingMs = 6000;
        existing.totalMs = 6000;
      } else {
        const poolHost = scene as
          | {
              upsertActiveBuff?: (
                id: string,
                name: string,
                icon: string,
                color: string,
                remainingMs: number,
                totalMs: number,
                targetList?: ActiveBuff[]
              ) => ActiveBuff;
            }
          | undefined;
        if (poolHost && typeof poolHost.upsertActiveBuff === 'function') {
          poolHost.upsertActiveBuff('CLOAK', 'Cloak', '👤', '#c084fc', 6000, 6000, stats.activeBuffs);
        } else {
          stats.activeBuffs.push({
            id: 'CLOAK',
            name: 'Cloak',
            icon: '👤',
            color: '#c084fc',
            remainingMs: 6000,
            totalMs: 6000,
          });
        }
      }
      if (scene && typeof scene === 'object') {
        const s = scene as { isCloaked?: boolean; player?: { setAlpha?: (a: number) => void } };
        s.isCloaked = true;
        s.player?.setAlpha?.(0.35);
      }
      return writeItemEffectResult(out, true, 'CLOAK (6s)!', def.color);
    }
    case 'DEFLECTOR': {
      const prev = stats.hasBlastDeflector;
      stats.hasBlastDeflector = true;
      return writeItemEffectResult(out, !prev, 'BLAST DEFLECTOR!', def.color);
    }
    case 'SPEED_SURGE': {
      const existing = findActiveBuff(stats.activeBuffs, 'SPEED_SURGE');
      if (existing) {
        existing.remainingMs = 8000;
        existing.totalMs = 8000;
      } else {
        const poolHost = scene as
          | {
              upsertActiveBuff?: (
                id: string,
                name: string,
                icon: string,
                color: string,
                remainingMs: number,
                totalMs: number,
                targetList?: ActiveBuff[]
              ) => ActiveBuff;
            }
          | undefined;
        if (poolHost && typeof poolHost.upsertActiveBuff === 'function') {
          poolHost.upsertActiveBuff('SPEED_SURGE', 'Speed Surge', '⚡', '#84cc16', 8000, 8000, stats.activeBuffs);
        } else {
          stats.activeBuffs.push({
            id: 'SPEED_SURGE',
            name: 'Speed Surge',
            icon: '⚡',
            color: '#84cc16',
            remainingMs: 8000,
            totalMs: 8000,
          });
        }
      }
      return writeItemEffectResult(out, true, 'SPEED SURGE (8s)!', def.color);
    }
    case 'VAMPIRIC': {
      const prev = stats.hasVampiric;
      stats.hasVampiric = true;
      return writeItemEffectResult(out, !prev, 'VAMPIRIC SIPHON!', def.color);
    }
    case 'PIERCING_BOMB':
    case 'REMOTE_BOMB':
    case 'CLUSTER_BOMB':
    case 'LANDMINE':
    case 'ICE_BOMB':
    case 'RICOCHET_BOMB':
    case 'POISON_MIST': {
      const prev = stats.activeBombType;
      stats.activeBombType = itemType;
      return writeItemEffectResult(out, prev !== itemType, `${def.badge}!`, def.color);
    }
  }
}

/**
 * Apply Item Pickup Mutator with Strict Clamping (Delegates to applyItemEffect)
 */
export function applyItemUpgrade(
  stats: PlayerStats,
  itemType: ItemType
): { upgraded: boolean; label: string; color: string } {
  return applyItemEffect(itemType, stats);
}

/**
 * Check if item is within 600ms grace window preventing immediate blast incineration
 */
export function isItemProtectedFromExplosion(spawnTime: number, explosionTime: number): boolean {
  return (explosionTime - spawnTime) <= ITEM_GRACE_PERIOD_MS;
}

export interface BombKickSlideOptions {
  bombTiles?: Set<string>;
  enemyTiles?: Set<string>;
  maxRebounds?: number;
}

export interface BombKickSlideResult {
  endCol: number;
  endRow: number;
  steps: number;
  rebounds: number;
  detonatedOnEnemy: boolean;
  trajectory: { col: number; row: number }[];
}

/**
 * Simulate Bomb Kick Slide Trajectory
 * Supports wall rebounds, continuous swept path, clean tile snapping, and immediate detonation on enemy impact.
 */
const EMPTY_TILE_KEY_SET: Set<string> = new Set<string>();

export function simulateBombKickSlide(
  startCol: number,
  startRow: number,
  dirX: number,
  dirY: number,
  map: number[][],
  bombTilesOrOptions?: Set<string> | BombKickSlideOptions,
  maxReboundsParam: number = 0,
  enemyTilesParam?: Set<string>
): BombKickSlideResult {
  let bombTiles: Set<string>;
  let enemyTiles: Set<string>;
  let maxRebounds: number;

  if (bombTilesOrOptions instanceof Set) {
    bombTiles = bombTilesOrOptions;
    maxRebounds = maxReboundsParam;
    enemyTiles = enemyTilesParam || EMPTY_TILE_KEY_SET;
  } else if (bombTilesOrOptions && typeof bombTilesOrOptions === 'object') {
    bombTiles = bombTilesOrOptions.bombTiles || EMPTY_TILE_KEY_SET;
    enemyTiles = bombTilesOrOptions.enemyTiles || EMPTY_TILE_KEY_SET;
    maxRebounds = bombTilesOrOptions.maxRebounds || 0;
  } else {
    bombTiles = EMPTY_TILE_KEY_SET;
    enemyTiles = EMPTY_TILE_KEY_SET;
    maxRebounds = 0;
  }

  if (!Number.isFinite(startCol) || !Number.isFinite(startRow) || !Number.isFinite(dirX) || !Number.isFinite(dirY)) {
    return { endCol: 0, endRow: 0, steps: 0, rebounds: 0, detonatedOnEnemy: false, trajectory: [] };
  }

  let currentCol = Math.floor(startCol);
  let currentRow = Math.floor(startRow);
  let currentDirX = Math.sign(dirX);
  let currentDirY = Math.sign(dirY);
  let steps = 0;
  let rebounds = 0;
  let remainingRebounds = Number.isFinite(maxRebounds) ? Math.min(32, Math.max(0, Math.floor(maxRebounds))) : 0;
  let detonatedOnEnemy = false;
  const trajectory: { col: number; row: number }[] = [{ col: currentCol, row: currentRow }];

  if (!map || map.length === 0 || !map[0] || (currentDirX === 0 && currentDirY === 0)) {
    return { endCol: currentCol, endRow: currentRow, steps: 0, rebounds: 0, detonatedOnEnemy: false, trajectory };
  }

  const rows = map.length;
  const cols = map[0].length;
  const maxSteps = Math.max(rows, cols) * (remainingRebounds + 1) * 2;

  while (steps < maxSteps) {
    const nextCol = currentCol + currentDirX;
    const nextRow = currentRow + currentDirY;

    // Check bounds
    const outOfBounds = nextRow < 0 || nextRow >= rows || nextCol < 0 || nextCol >= cols;
    // Check impassable wall or block (non-zero)
    const isObstacle = outOfBounds || map[nextRow][nextCol] !== 0;

    if (isObstacle) {
      if (remainingRebounds > 0) {
        remainingRebounds--;
        rebounds++;
        currentDirX = -currentDirX;
        currentDirY = -currentDirY;
        // Check if rebound path is also immediately blocked to avoid infinite oscillation in 1x1 trapped cell
        const testCol = currentCol + currentDirX;
        const testRow = currentRow + currentDirY;
        if (testRow < 0 || testRow >= rows || testCol < 0 || testCol >= cols || map[testRow][testCol] !== 0) {
          break; // Trapped cell, snap and stop cleanly
        }
        continue;
      } else {
        break; // No rebounds remaining, snap to current tile
      }
    }

    // Check if another bomb occupies next tile (stop right before it with zero overlap)
    if (bombTiles.has(`${nextRow},${nextCol}`)) {
      break;
    }

    // Check if an enemy occupies next tile: immediate impact & detonation!
    if (enemyTiles.has(`${nextRow},${nextCol}`)) {
      currentCol = nextCol;
      currentRow = nextRow;
      steps++;
      detonatedOnEnemy = true;
      trajectory.push({ col: currentCol, row: currentRow });
      break;
    }

    currentCol = nextCol;
    currentRow = nextRow;
    steps++;
    trajectory.push({ col: currentCol, row: currentRow });
  }

  return {
    endCol: currentCol,
    endRow: currentRow,
    steps,
    rebounds,
    detonatedOnEnemy,
    trajectory,
  };
}
