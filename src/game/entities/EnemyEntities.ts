import Phaser from 'phaser';
import { BaseEntity, applyPhysicsBodyInvariantGuard } from './BaseEntity.ts';
import { ENEMY_ARCHETYPES, FACTIONS } from './types.ts';
import {
  ROWS,
  COLS,
  TILE_SIZE,
  TILE_WALL,
  TILE_BLOCK,
  TILE_EMPTY,
  type GridCoord,
  findPathBFS,
  findTargetBlockBFS,
  findCorneringBombTile,
  getSafeDemolitionApproaches,
  getSafeBombEscapePath,
  FlatHazardMask,
  isTileInHazardMask,
  clearCoordPathInPlace,
  shiftCoordPathInPlace,
  copyCoordPathInPlace,
} from '../pathfinding.ts';

/**
 * Enemy AI States
 */
export const EnemyState = {
  IDLE: 'IDLE',
  PATROL: 'PATROL',
  TRACKING: 'TRACKING',
  HUNTING: 'HUNTING',
  WINDUP: 'WINDUP',
  ATTACK: 'ATTACK',
  COOLDOWN: 'COOLDOWN',
  EVADING: 'EVADING',
  ENRAGED: 'ENRAGED',
  PHASING: 'PHASING',
  MATERIALIZED: 'MATERIALIZED',
  STUNNED: 'STUNNED',
} as const;

export type EnemyState = typeof EnemyState[keyof typeof EnemyState];

/**
 * Static frozen directional offsets for Zero-GC patrol and bulldozing
 */
const CARDINAL_PATROL_DIRS = Object.freeze([
  Object.freeze({ dr: -1, dc: 0 }),
  Object.freeze({ dr: 1, dc: 0 }),
  Object.freeze({ dr: 0, dc: -1 }),
  Object.freeze({ dr: 0, dc: 1 }),
]);

const TANK_BULLDOZE_DELTAS = Object.freeze([
  Object.freeze({ dr: 0, dc: 0 }),
  Object.freeze({ dr: -1, dc: 0 }),
  Object.freeze({ dr: 1, dc: 0 }),
  Object.freeze({ dr: 0, dc: -1 }),
  Object.freeze({ dr: 0, dc: 1 }),
]);

const MINI_SPLITTER_CONFIG = Object.freeze({
  ...ENEMY_ARCHETYPES.SPLITTER,
  maxHp: 1,
  trackSpeed: 100,
  name: 'Splitter: Mini',
});

function steerAlongPath(entity: BaseEntity, path: GridCoord[], speed: number): boolean {
  while (path.length > 0) {
    const next = path[0];
    const targetX = next.c * TILE_SIZE + TILE_SIZE / 2;
    const targetY = next.r * TILE_SIZE + TILE_SIZE / 2;
    const dx = targetX - entity.x;
    const dy = targetY - entity.y;
    if (Math.abs(dx) < 4 && Math.abs(dy) < 4) {
      shiftCoordPathInPlace(path);
      continue;
    }
    if (Math.abs(dx) > Math.abs(dy)) {
      entity.setVelocity(Math.sign(dx) * speed, 0);
    } else {
      entity.setVelocity(0, Math.sign(dy) * speed);
    }
    return true;
  }
  return false;
}

const sharedEnemyPosScratch: GridCoord = { r: 0, c: 0 };
const sharedEnemyTargetScratch: GridCoord = { r: 0, c: 0 };
const sharedTrapTileScratch: GridCoord = { r: 0, c: 0 };
const sharedTempPathScratch: GridCoord[] = [];
const sharedAltApproachesScratch: GridCoord[] = [];

function clearPathInPlace(path: GridCoord[]): GridCoord[] {
  return clearCoordPathInPlace(path);
}

/**
 * 1. ChaserEnemy: High speed, 350ms telegraph windup before 240 px/s corridor dash, 900ms stun on wall impact.
 */
export class ChaserEnemy extends BaseEntity {
  public aiState: EnemyState = EnemyState.PATROL;
  public config = ENEMY_ARCHETYPES.CHASER;

  public canDropBombs: boolean = true;
  public activeBombs: number = 0;
  public maxBombs: number = 1;
  public bombCooldownTimer: number = 2000;
  public bombPower: number = 2;
  public escapePath: GridCoord[] = [];
  public evadeTimeoutMs: number = 0;

  private stateTimer: number = 0;
  private pathRecalcTimer: number = 0;
  private currentPath: GridCoord[] = [];
  private approachPath: GridCoord[] = [];
  private demoRecalcTimer: number = 0;
  private lastDemoEr: number = -1;
  private lastDemoEc: number = -1;
  private lastDemoPr: number = -1;
  private lastDemoPc: number = -1;
  private cachedDemoBlockR: number = -1;
  private cachedDemoBlockC: number = -1;
  private attackDir: { x: number; y: number } = { x: 0, y: 0 };
  private dashTargetTile: GridCoord | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string = 'enemy_tracker') {
    super(
      scene,
      x,
      y,
      texture,
      FACTIONS.ENEMY,
      ENEMY_ARCHETYPES.CHASER.maxHp,
      ENEMY_ARCHETYPES.CHASER.name,
      'CHASER',
      24,
      ENEMY_ARCHETYPES.CHASER.hpBarColor
    );
    this.moveSpeed = this.config.trackSpeed;
    this.mass = 1.0;
    this.collisionRadius = 12;
    this.setTint(0xff4444);
    this.changeState(EnemyState.TRACKING);
  }

  public override reset(): void {
    super.reset();
    this.moveSpeed = this.config.trackSpeed;
    this.activeBombs = 0;
    this.bombCooldownTimer = 2000;
    this.escapePath = clearPathInPlace(this.escapePath);
    this.currentPath = clearPathInPlace(this.currentPath);
    this.approachPath = clearPathInPlace(this.approachPath);
    this.demoRecalcTimer = 0;
    this.lastDemoEr = -1;
    this.lastDemoEc = -1;
    this.lastDemoPr = -1;
    this.lastDemoPc = -1;
    this.cachedDemoBlockR = -1;
    this.cachedDemoBlockC = -1;
    this.evadeTimeoutMs = 0;
    this.stateTimer = 0;
    this.pathRecalcTimer = 0;
    this.attackDir.x = 0;
    this.attackDir.y = 0;
    this.dashTargetTile = null;
    this.setTint(0xff4444);
    this.aiState = EnemyState.PATROL;
    this.changeState(EnemyState.TRACKING);
  }

  public override applyStun(durationMs: number, nowOverrideMs?: number): void {
    if (!Number.isFinite(durationMs) || durationMs <= 0 || this.isDead) return;
    if (this.aiState === EnemyState.WINDUP || this.aiState === EnemyState.ATTACK) {
      this.stateTimer = 0;
      this.attackDir.x = 0;
      this.attackDir.y = 0;
      this.dashTargetTile = null;
      this.aiState = EnemyState.TRACKING;
    }
    super.applyStun(durationMs, nowOverrideMs);
  }

  public changeState(newState: EnemyState) {
    if (this.aiState === newState) return;
    this.aiState = newState;

    switch (newState) {
      case EnemyState.IDLE:
        this.overheadUI.setIntent('...', true);
        break;
      case EnemyState.PATROL:
        this.overheadUI.setIntent('', false);
        break;
      case EnemyState.TRACKING:
      case EnemyState.HUNTING:
        this.overheadUI.setIntent('!', true);
        break;
      case EnemyState.EVADING:
        this.overheadUI.setIntent('💨', true);
        this.evadeTimeoutMs = 2500;
        break;
      case EnemyState.WINDUP:
        this.overheadUI.setIntent('⚠️', true);
        this.setVelocity(0, 0);
        this.stateTimer = this.config.windupMs;
        break;
      case EnemyState.ATTACK:
        this.overheadUI.setIntent('⚡', true);
        this.setVelocity(
          this.attackDir.x * this.config.dashSpeed,
          this.attackDir.y * this.config.dashSpeed
        );
        this.stateTimer = 600; // max dash duration
        break;
      case EnemyState.COOLDOWN:
        this.overheadUI.setIntent('💫', true);
        this.setVelocity(0, 0);
        this.isStunned = true;
        this.stunUntil = this.getEntityClockNow() + this.config.stunMs;
        this.stateTimer = this.config.stunMs;
        break;
      case EnemyState.STUNNED:
        this.overheadUI.setIntent('💫', true);
        this.setVelocity(0, 0);
        this.isStunned = true;
        break;
    }
  }

  public onBombExploded(): void {
    if (this.isDead || !this.active) return;
    if (this.activeBombs > 0) {
      this.activeBombs--;
    }
    if (this.aiState === EnemyState.EVADING && this.activeBombs === 0) {
      this.escapePath = clearPathInPlace(this.escapePath);
      this.changeState(EnemyState.TRACKING);
    }
  }

  public resumeBombEvasion(
    map: number[][],
    bombTiles: Set<string> | Uint8Array | FlatHazardMask,
    bombPower: number = this.bombPower
  ): boolean {
    const er = Math.floor(this.y / TILE_SIZE);
    const ec = Math.floor(this.x / TILE_SIZE);
    sharedEnemyPosScratch.r = er;
    sharedEnemyPosScratch.c = ec;
    const safeEscape = getSafeBombEscapePath(
      sharedEnemyPosScratch,
      bombPower,
      map,
      bombTiles,
      8,
      undefined,
      sharedTempPathScratch
    );
    if (safeEscape && safeEscape.length > 0) {
      this.escapePath = copyCoordPathInPlace(this.escapePath, safeEscape);
      this.changeState(EnemyState.EVADING);
      return true;
    }
    this.escapePath = clearPathInPlace(this.escapePath);
    return false;
  }

  public updateAI(
    delta: number,
    currentTime: number,
    player: Phaser.Physics.Arcade.Sprite | null,
    map: number[][],
    bombTiles: Set<string> | Uint8Array | FlatHazardMask,
    dropBombCallback?: (r: number, c: number, fuseMs?: number) => boolean
  ) {
    if (this.isDead || !this.active) return;
    this.updateEntity(delta, currentTime);

    this.bombCooldownTimer -= delta;

    // AI-03: Stun & cooldown state recovery. Do NOT cancel external stuns early when stateTimer <= 0
    if (this.isStunned) {
      this.setVelocity(0, 0);
      if (this.stateTimer > 0) {
        this.stateTimer -= delta;
      }
      if (currentTime >= this.stunUntil) {
        this.isStunned = false;
        if (this.aiState === EnemyState.COOLDOWN || this.aiState === EnemyState.STUNNED) {
          this.changeState(EnemyState.TRACKING);
        }
      }
      return;
    }

    if (this.aiState === EnemyState.COOLDOWN) {
      this.setVelocity(0, 0);
      this.stateTimer -= delta;
      if (this.stateTimer <= 0) {
        this.changeState(EnemyState.TRACKING);
      }
      return;
    }

    if (this.aiState === EnemyState.EVADING) {
      this.evadeTimeoutMs -= delta;
      if (this.evadeTimeoutMs <= 0) {
        this.escapePath = clearPathInPlace(this.escapePath);
        this.changeState(EnemyState.TRACKING);
        return;
      }
      if (!this.overheadUI.isIntentVisible) {
        this.overheadUI.setIntent('💨', true);
      }

      if (!steerAlongPath(this, this.escapePath, this.config.trackSpeed)) {
        this.setVelocity(0, 0);
      }
      return;
    }

    // Committed corridor windup/dash completes even if player cloaks mid-charge
    if (this.aiState === EnemyState.WINDUP) {
      this.setVelocity(0, 0);
      this.stateTimer -= delta;
      if (this.stateTimer <= 0) {
        this.changeState(EnemyState.ATTACK);
      }
      return;
    }

    if (this.aiState === EnemyState.ATTACK) {
      this.stateTimer -= delta;
      const er = Math.floor(this.y / TILE_SIZE);
      const ec = Math.floor(this.x / TILE_SIZE);
      const nextR = er + this.attackDir.y;
      const nextC = ec + this.attackDir.x;
      const hitWall =
        nextR < 0 ||
        nextR >= ROWS ||
        nextC < 0 ||
        nextC >= COLS ||
        map[nextR][nextC] === TILE_WALL ||
        map[nextR][nextC] === TILE_BLOCK;

      if (this.stateTimer <= 0 || hitWall) {
        this.changeState(EnemyState.COOLDOWN);
      } else {
        this.setVelocity(
          this.attackDir.x * this.config.dashSpeed,
          this.attackDir.y * this.config.dashSpeed
        );
      }
      return;
    }

    if (!player || !player.active) {
      this.setVelocity(0, 0);
      return;
    }

    const er = Math.floor(this.y / TILE_SIZE);
    const ec = Math.floor(this.x / TILE_SIZE);
    const pr = Math.floor(player.y / TILE_SIZE);
    const pc = Math.floor(player.x / TILE_SIZE);
    const dist = Math.abs(er - pr) + Math.abs(ec - pc);

    switch (this.aiState) {
      case EnemyState.PATROL:
      case EnemyState.TRACKING:
      case EnemyState.HUNTING: {
        if (this.aiState !== EnemyState.PATROL && !this.overheadUI.isIntentVisible) {
          this.overheadUI.setIntent('!', true);
        }
        // Line-of-sight check for corridor charge
        if ((er === pr || ec === pc) && dist <= 4) {
          if (this.hasLineOfSight(er, ec, pr, pc, map)) {
            const dirX = er === pr ? Math.sign(pc - ec) : 0;
            const dirY = ec === pc ? Math.sign(pr - er) : 0;
            this.attackDir.x = dirX;
            this.attackDir.y = dirY;
            if (!this.dashTargetTile) {
              this.dashTargetTile = { r: pr, c: pc };
            } else {
              this.dashTargetTile.r = pr;
              this.dashTargetTile.c = pc;
            }
            this.changeState(EnemyState.WINDUP);
            return;
          }
        }

        // BFS pathfinding towards player (Zero-GC in-place path buffer)
        this.pathRecalcTimer -= delta;
        if (this.pathRecalcTimer <= 0) {
          this.pathRecalcTimer = 200;
          sharedEnemyPosScratch.r = er;
          sharedEnemyPosScratch.c = ec;
          sharedEnemyTargetScratch.r = pr;
          sharedEnemyTargetScratch.c = pc;
          this.currentPath = findPathBFS(
            sharedEnemyPosScratch,
            sharedEnemyTargetScratch,
            map,
            bombTiles,
            false,
            undefined,
            this.currentPath
          );
        }

        const hasDirectPath =
          this.currentPath.length > 0 &&
          this.currentPath[this.currentPath.length - 1].r === pr &&
          this.currentPath[this.currentPath.length - 1].c === pc;

        if (hasDirectPath) {
          this.demoRecalcTimer = 0;
          // Offensive Cornering / Trap Bombing (R2):
          if (
            this.canDropBombs &&
            this.bombCooldownTimer <= 0 &&
            this.activeBombs < this.maxBombs &&
            dist <= 2
          ) {
            sharedEnemyPosScratch.r = er;
            sharedEnemyPosScratch.c = ec;
            sharedEnemyTargetScratch.r = pr;
            sharedEnemyTargetScratch.c = pc;
            const trapTile = findCorneringBombTile(
              sharedEnemyPosScratch,
              sharedEnemyTargetScratch,
              map,
              bombTiles,
              true,
              undefined,
              sharedTrapTileScratch
            );
            if (trapTile && trapTile.r === er && trapTile.c === ec) {
              sharedEnemyPosScratch.r = er;
              sharedEnemyPosScratch.c = ec;
              const safeEscape = getSafeBombEscapePath(
                sharedEnemyPosScratch,
                this.bombPower,
                map,
                bombTiles,
                8,
                undefined,
                sharedTempPathScratch
              );
              if (safeEscape && safeEscape.length > 0) {
                const placed = dropBombCallback ? dropBombCallback(er, ec, 2000) : false;
                if (placed) {
                  this.activeBombs++;
                  this.bombCooldownTimer = 2500;
                  this.escapePath = copyCoordPathInPlace(this.escapePath, safeEscape);
                  this.changeState(EnemyState.EVADING);
                  return;
                }
              }
            }
          }

          if (this.currentPath.length > 0) {
            if (!steerAlongPath(this, this.currentPath, this.config.trackSpeed)) {
              this.setVelocity(0, 0);
            }
          }
        } else {
          // Path to player is blocked by soft blocks: Aggressive Demolition (R1)!
          this.demoRecalcTimer -= delta;
          const isBombReady =
            this.canDropBombs &&
            this.bombCooldownTimer <= 0 &&
            this.activeBombs < this.maxBombs;

          const canReuseCachedApproach =
            !isBombReady &&
            this.demoRecalcTimer > 0 &&
            er === this.lastDemoEr &&
            ec === this.lastDemoEc &&
            pr === this.lastDemoPr &&
            pc === this.lastDemoPc &&
            this.cachedDemoBlockR >= 0 &&
            map[this.cachedDemoBlockR]?.[this.cachedDemoBlockC] === TILE_BLOCK &&
            this.approachPath.length > 0 &&
            map[this.approachPath[0].r]?.[this.approachPath[0].c] === TILE_EMPTY &&
            !isTileInHazardMask(bombTiles, this.approachPath[0].r, this.approachPath[0].c);

          if (canReuseCachedApproach) {
            if (steerAlongPath(this, this.approachPath, this.config.trackSpeed)) {
              return;
            }
          }

          sharedEnemyPosScratch.r = er;
          sharedEnemyPosScratch.c = ec;
          sharedEnemyTargetScratch.r = pr;
          sharedEnemyTargetScratch.c = pc;
          const demoTarget = findTargetBlockBFS(sharedEnemyPosScratch, sharedEnemyTargetScratch, map, bombTiles);
          this.lastDemoEr = er;
          this.lastDemoEc = ec;
          this.lastDemoPr = pr;
          this.lastDemoPc = pc;
          this.demoRecalcTimer = 180;

          if (demoTarget) {
            const { targetBlock, approachTile } = demoTarget;
            this.cachedDemoBlockR = targetBlock.r;
            this.cachedDemoBlockC = targetBlock.c;
            const isAtApproach = er === approachTile.r && ec === approachTile.c;
            const isAdjacentToBlock = Math.abs(er - targetBlock.r) + Math.abs(ec - targetBlock.c) === 1;

            if ((isAtApproach || isAdjacentToBlock) && isBombReady) {
              sharedEnemyPosScratch.r = er;
              sharedEnemyPosScratch.c = ec;
              const safeEscape = getSafeBombEscapePath(
                sharedEnemyPosScratch,
                this.bombPower,
                map,
                bombTiles,
                8,
                undefined,
                sharedTempPathScratch
              );

              if (safeEscape && safeEscape.length > 0) {
                const placed = dropBombCallback ? dropBombCallback(er, ec, 2000) : false;
                if (placed) {
                  this.activeBombs++;
                  this.bombCooldownTimer = 2500;
                  this.escapePath = copyCoordPathInPlace(this.escapePath, safeEscape);
                  this.changeState(EnemyState.EVADING);
                  return;
                }
              } else {
                // Multi-angle evaluation: check alternative safe approach tiles for this block
                const safeApproaches = getSafeDemolitionApproaches(
                  targetBlock,
                  map,
                  bombTiles,
                  this.bombPower,
                  8,
                  undefined,
                  sharedAltApproachesScratch
                );
                for (let ai = 0; ai < safeApproaches.length; ai++) {
                  const alt = safeApproaches[ai];
                  if (alt.r === er && alt.c === ec) continue;
                  sharedEnemyPosScratch.r = er;
                  sharedEnemyPosScratch.c = ec;
                  const pathToAlt = findPathBFS(
                    sharedEnemyPosScratch,
                    alt,
                    map,
                    bombTiles,
                    false,
                    undefined,
                    sharedTempPathScratch
                  );
                  if (pathToAlt.length > 0 && pathToAlt[pathToAlt.length - 1].r === alt.r && pathToAlt[pathToAlt.length - 1].c === alt.c) {
                    this.approachPath = copyCoordPathInPlace(this.approachPath, pathToAlt);
                    if (steerAlongPath(this, this.approachPath, this.config.trackSpeed)) {
                      return;
                    }
                  }
                }
              }
            }

            if (!isAtApproach) {
              sharedEnemyPosScratch.r = er;
              sharedEnemyPosScratch.c = ec;
              const pathToApproach = findPathBFS(
                sharedEnemyPosScratch,
                approachTile,
                map,
                bombTiles,
                false,
                undefined,
                this.approachPath
              );
              if (pathToApproach.length > 0 && steerAlongPath(this, this.approachPath, this.config.trackSpeed)) {
                return;
              }
            } else {
              this.approachPath = clearPathInPlace(this.approachPath);
            }
          } else {
            this.cachedDemoBlockR = -1;
            this.cachedDemoBlockC = -1;
            this.approachPath = clearPathInPlace(this.approachPath);
          }

          if (this.currentPath.length > 0 && steerAlongPath(this, this.currentPath, this.config.trackSpeed)) {
            // Followed remaining waypoints along currentPath
          } else {
            // Anti-freeze fallback patrol: wander/patrol to an adjacent open tile
            let moved = false;
            for (let pi = 0; pi < CARDINAL_PATROL_DIRS.length; pi++) {
              const pd = CARDINAL_PATROL_DIRS[pi];
              const nr = er + pd.dr;
              const nc = ec + pd.dc;
              if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && map[nr][nc] === TILE_EMPTY) {
                const isBomb = isTileInHazardMask(bombTiles, nr, nc);
                if (!isBomb) {
                  const targetX = nc * TILE_SIZE + TILE_SIZE / 2;
                  const targetY = nr * TILE_SIZE + TILE_SIZE / 2;
                  const dx = targetX - this.x;
                  const dy = targetY - this.y;
                  if (Math.abs(dx) > Math.abs(dy)) {
                    this.setVelocity(Math.sign(dx) * this.config.patrolSpeed, 0);
                  } else {
                    this.setVelocity(0, Math.sign(dy) * this.config.patrolSpeed);
                  }
                  moved = true;
                  break;
                }
              }
            }
            if (!moved) {
              this.setVelocity(0, 0);
            }
          }
        }
        break;
      }
    }
  }

  private hasLineOfSight(r1: number, c1: number, r2: number, c2: number, map: number[][]): boolean {
    if (r1 === r2) {
      const minC = Math.min(c1, c2);
      const maxC = Math.max(c1, c2);
      for (let c = minC + 1; c < maxC; c++) {
        if (map[r1][c] !== TILE_EMPTY) return false;
      }
      return true;
    }
    if (c1 === c2) {
      const minR = Math.min(r1, r2);
      const maxR = Math.max(r1, r2);
      for (let r = minR + 1; r < maxR; r++) {
        if (map[r][c1] !== TILE_EMPTY) return false;
      }
      return true;
    }
    return false;
  }
}

/**
 * 2. BomberEnemy: 2 HP, strategic bomb planting with suicide prevention, 1 HP enraged mode with 1200ms quick-fuse bombs.
 */
export class BomberEnemy extends BaseEntity {
  public aiState: EnemyState = EnemyState.PATROL;
  public config = ENEMY_ARCHETYPES.BOMBER;

  public canDropBombs: boolean = true;
  public activeBombs: number = 0;
  public maxBombs: number = 1;
  public bombCooldownTimer: number = 2500;
  public bombPower: number = 2;

  private currentPath: GridCoord[] = [];
  private approachPath: GridCoord[] = [];
  private escapePath: GridCoord[] = [];
  private escapeTargetTile: GridCoord | null = null;
  private pathRecalcTimer: number = 0;
  private demoRecalcTimer: number = 0;
  private lastDemoEr: number = -1;
  private lastDemoEc: number = -1;
  private lastDemoPr: number = -1;
  private lastDemoPc: number = -1;
  private cachedDemoBlockR: number = -1;
  private cachedDemoBlockC: number = -1;
  public evadeTimeoutMs: number = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string = 'enemy') {
    super(
      scene,
      x,
      y,
      texture,
      FACTIONS.ENEMY,
      ENEMY_ARCHETYPES.BOMBER.maxHp,
      ENEMY_ARCHETYPES.BOMBER.name,
      'BOMBER',
      24,
      ENEMY_ARCHETYPES.BOMBER.hpBarColor
    );
    this.moveSpeed = this.config.trackSpeed;
    this.mass = 1.0;
    this.collisionRadius = 12;
    this.setTint(0xc084fc);
    this.changeState(EnemyState.HUNTING);
  }

  public override reset(): void {
    super.reset();
    this.moveSpeed = this.config.trackSpeed;
    this.activeBombs = 0;
    this.bombCooldownTimer = 2500;
    this.currentPath = clearPathInPlace(this.currentPath);
    this.approachPath = clearPathInPlace(this.approachPath);
    this.escapePath = clearPathInPlace(this.escapePath);
    this.escapeTargetTile = null;
    this.pathRecalcTimer = 0;
    this.demoRecalcTimer = 0;
    this.lastDemoEr = -1;
    this.lastDemoEc = -1;
    this.lastDemoPr = -1;
    this.lastDemoPc = -1;
    this.cachedDemoBlockR = -1;
    this.cachedDemoBlockC = -1;
    this.evadeTimeoutMs = 0;
    this.setTint(0xc084fc);
    this.aiState = EnemyState.PATROL;
    this.changeState(EnemyState.HUNTING);
  }

  public changeState(newState: EnemyState) {
    if (this.aiState === newState) return;
    this.aiState = newState;

    switch (newState) {
      case EnemyState.PATROL:
        this.overheadUI.setIntent('', false);
        break;
      case EnemyState.HUNTING:
      case EnemyState.TRACKING:
        this.overheadUI.setIntent('💣', true);
        break;
      case EnemyState.EVADING:
        this.overheadUI.setIntent('💨', true);
        this.evadeTimeoutMs = 2500; // AI-04: 2500ms evasion watchdog
        break;
      case EnemyState.ENRAGED:
        this.overheadUI.setIntent('😈', true);
        this.moveSpeed = this.config.enragedSpeed;
        this.setTint(0xec4899);
        break;
    }
  }

  public onBombExploded(): void {
    if (this.isDead || !this.active) return;
    if (this.activeBombs > 0) {
      this.activeBombs--;
    }
    if (this.aiState === EnemyState.EVADING && this.activeBombs === 0) {
      this.escapePath = clearPathInPlace(this.escapePath);
      this.changeState(this.hp === 1 ? EnemyState.ENRAGED : EnemyState.HUNTING);
    }
  }

  public resumeBombEvasion(
    map: number[][],
    bombTiles: Set<string> | Uint8Array | FlatHazardMask,
    bombPower: number = this.bombPower
  ): boolean {
    const er = Math.floor(this.y / TILE_SIZE);
    const ec = Math.floor(this.x / TILE_SIZE);
    sharedEnemyPosScratch.r = er;
    sharedEnemyPosScratch.c = ec;
    const safeEscape = getSafeBombEscapePath(
      sharedEnemyPosScratch,
      bombPower,
      map,
      bombTiles,
      8,
      undefined,
      sharedTempPathScratch
    );
    if (safeEscape && safeEscape.length > 0) {
      this.escapePath = copyCoordPathInPlace(this.escapePath, safeEscape);
      this.changeState(EnemyState.EVADING);
      return true;
    }
    this.escapePath = clearPathInPlace(this.escapePath);
    return false;
  }

  public override takeDamage(amount: number, sourceBombOwner?: string, currentTime: number = 0): boolean {
    const died = super.takeDamage(amount, sourceBombOwner, currentTime);
    if (!died && this.hp === 1) {
      if (this.aiState === EnemyState.EVADING && (this.escapePath.length > 0 || this.activeBombs > 0)) {
        this.moveSpeed = this.config.enragedSpeed;
        this.setTint(0xec4899);
      } else {
        this.changeState(EnemyState.ENRAGED);
      }
    }
    return died;
  }

  public updateAI(
    delta: number,
    currentTime: number,
    player: Phaser.Physics.Arcade.Sprite | null,
    map: number[][],
    bombTiles: Set<string> | Uint8Array | FlatHazardMask,
    dropBombCallback?: (r: number, c: number, fuseMs: number) => boolean
  ) {
    if (this.isDead || !this.active) return;
    this.updateEntity(delta, currentTime);

    if (this.isStunned) {
      this.setVelocity(0, 0);
      return;
    }

    this.bombCooldownTimer -= delta;

    // Prioritize active bomb evasion BEFORE player cloak/null checks so Bomber never freezes on its own bomb
    if (this.aiState === EnemyState.EVADING) {
      // AI-04: Watchdog timeout to prevent evasion deadlock
      this.evadeTimeoutMs -= delta;
      if (this.evadeTimeoutMs <= 0) {
        this.escapePath = clearPathInPlace(this.escapePath);
        this.changeState(this.hp === 1 ? EnemyState.ENRAGED : EnemyState.HUNTING);
        return;
      }
      if (!this.overheadUI.isIntentVisible) {
        this.overheadUI.setIntent('💨', true);
      }

      const currentSpeed = this.hp === 1 ? this.config.enragedSpeed : this.config.evadeSpeed;
      if (!steerAlongPath(this, this.escapePath, currentSpeed)) {
        this.setVelocity(0, 0);
      }
      return;
    }

    if (!player || !player.active) {
      this.setVelocity(0, 0);
      return;
    }

    if (this.aiState !== EnemyState.PATROL && !this.overheadUI.isIntentVisible) {
      this.overheadUI.setIntent(
        this.aiState === EnemyState.ENRAGED || this.hp === 1 ? '😈' : '💣',
        true
      );
    }

    const er = Math.floor(this.y / TILE_SIZE);
    const ec = Math.floor(this.x / TILE_SIZE);
    const pr = Math.floor(player.y / TILE_SIZE);
    const pc = Math.floor(player.x / TILE_SIZE);
    const dist = Math.abs(er - pr) + Math.abs(ec - pc);

    // Update pathfinding towards player (Zero-GC in-place path buffer)
    this.pathRecalcTimer -= delta;
    if (this.pathRecalcTimer <= 0) {
      this.pathRecalcTimer = 250;
      sharedEnemyPosScratch.r = er;
      sharedEnemyPosScratch.c = ec;
      sharedEnemyTargetScratch.r = pr;
      sharedEnemyTargetScratch.c = pc;
      this.currentPath = findPathBFS(
        sharedEnemyPosScratch,
        sharedEnemyTargetScratch,
        map,
        bombTiles,
        false,
        undefined,
        this.currentPath
      );
    }

    const hasDirectPath =
      this.currentPath.length > 0 &&
      this.currentPath[this.currentPath.length - 1].r === pr &&
      this.currentPath[this.currentPath.length - 1].c === pc;

    if (hasDirectPath) {
      this.demoRecalcTimer = 0;
      // Offensive Bombing & Cornering (R2): gated on bomb readiness to avoid redundant 60-FPS checks
      if (
        this.canDropBombs &&
        this.bombCooldownTimer <= 0 &&
        this.activeBombs < this.maxBombs
      ) {
        let shouldAttemptPlant = dist <= this.bombPower;
        if (!shouldAttemptPlant) {
          sharedEnemyPosScratch.r = er;
          sharedEnemyPosScratch.c = ec;
          sharedEnemyTargetScratch.r = pr;
          sharedEnemyTargetScratch.c = pc;
          const trapTile = findCorneringBombTile(
            sharedEnemyPosScratch,
            sharedEnemyTargetScratch,
            map,
            bombTiles,
            true,
            undefined,
            sharedTrapTileScratch
          );
          shouldAttemptPlant = trapTile !== null && trapTile.r === er && trapTile.c === ec;
        }
        if (shouldAttemptPlant) {
          sharedEnemyPosScratch.r = er;
          sharedEnemyPosScratch.c = ec;
          const safeEscape = getSafeBombEscapePath(
            sharedEnemyPosScratch,
            this.bombPower,
            map,
            bombTiles,
            8,
            undefined,
            sharedTempPathScratch
          );

          if (safeEscape && safeEscape.length > 0) {
            const fuseMs = this.hp === 1 ? this.config.quickFuseMs : 2500;
            const placed = dropBombCallback ? dropBombCallback(er, ec, fuseMs) : false;
            if (placed) {
              this.activeBombs++;
              this.bombCooldownTimer = this.hp === 1 ? 1800 : 3000;
              this.escapePath = copyCoordPathInPlace(this.escapePath, safeEscape);
              this.changeState(EnemyState.EVADING);
              return;
            }
          }
        }
      }

      // Follow direct path towards player
      if (this.currentPath.length > 0) {
        const currentSpeed = this.hp === 1 ? this.config.enragedSpeed : this.config.trackSpeed;
        if (!steerAlongPath(this, this.currentPath, currentSpeed)) {
          this.setVelocity(0, 0);
        }
      }
    } else {
      // Blocked by soft blocks: Aggressive Territory Expansion & Demolition (R1)!
      this.demoRecalcTimer -= delta;
      const isBombReady =
        this.canDropBombs &&
        this.bombCooldownTimer <= 0 &&
        this.activeBombs < this.maxBombs;

      const canReuseCachedApproach =
        !isBombReady &&
        this.demoRecalcTimer > 0 &&
        er === this.lastDemoEr &&
        ec === this.lastDemoEc &&
        pr === this.lastDemoPr &&
        pc === this.lastDemoPc &&
        this.cachedDemoBlockR >= 0 &&
        map[this.cachedDemoBlockR]?.[this.cachedDemoBlockC] === TILE_BLOCK &&
        this.approachPath.length > 0 &&
        map[this.approachPath[0].r]?.[this.approachPath[0].c] === TILE_EMPTY &&
        !isTileInHazardMask(bombTiles, this.approachPath[0].r, this.approachPath[0].c);

      if (canReuseCachedApproach) {
        const currentSpeed = this.hp === 1 ? this.config.enragedSpeed : this.config.trackSpeed;
        if (steerAlongPath(this, this.approachPath, currentSpeed)) {
          return;
        }
      }

      sharedEnemyPosScratch.r = er;
      sharedEnemyPosScratch.c = ec;
      sharedEnemyTargetScratch.r = pr;
      sharedEnemyTargetScratch.c = pc;
      const demoTarget = findTargetBlockBFS(sharedEnemyPosScratch, sharedEnemyTargetScratch, map, bombTiles);
      this.lastDemoEr = er;
      this.lastDemoEc = ec;
      this.lastDemoPr = pr;
      this.lastDemoPc = pc;
      this.demoRecalcTimer = 180;

      if (demoTarget) {
        const { targetBlock, approachTile } = demoTarget;
        this.cachedDemoBlockR = targetBlock.r;
        this.cachedDemoBlockC = targetBlock.c;
        const isAtApproach = er === approachTile.r && ec === approachTile.c;
        const isAdjacentToBlock = Math.abs(er - targetBlock.r) + Math.abs(ec - targetBlock.c) === 1;

        if ((isAtApproach || isAdjacentToBlock) && isBombReady) {
          sharedEnemyPosScratch.r = er;
          sharedEnemyPosScratch.c = ec;
          const safeEscape = getSafeBombEscapePath(
            sharedEnemyPosScratch,
            this.bombPower,
            map,
            bombTiles,
            8,
            undefined,
            sharedTempPathScratch
          );

          if (safeEscape && safeEscape.length > 0) {
            const fuseMs = this.hp === 1 ? this.config.quickFuseMs : 2500;
            const placed = dropBombCallback ? dropBombCallback(er, ec, fuseMs) : false;
            if (placed) {
              this.activeBombs++;
              this.bombCooldownTimer = this.hp === 1 ? 1800 : 3000;
              this.escapePath = copyCoordPathInPlace(this.escapePath, safeEscape);
              this.changeState(EnemyState.EVADING);
              return;
            }
          } else {
            // Multi-angle evaluation: check alternative safe approach tiles for this block
            const safeApproaches = getSafeDemolitionApproaches(
              targetBlock,
              map,
              bombTiles,
              this.bombPower,
              8,
              undefined,
              sharedAltApproachesScratch
            );
            for (let ai = 0; ai < safeApproaches.length; ai++) {
              const alt = safeApproaches[ai];
              if (alt.r === er && alt.c === ec) continue;
              sharedEnemyPosScratch.r = er;
              sharedEnemyPosScratch.c = ec;
              const pathToAlt = findPathBFS(
                sharedEnemyPosScratch,
                alt,
                map,
                bombTiles,
                false,
                undefined,
                sharedTempPathScratch
              );
              if (pathToAlt.length > 0 && pathToAlt[pathToAlt.length - 1].r === alt.r && pathToAlt[pathToAlt.length - 1].c === alt.c) {
                this.approachPath = copyCoordPathInPlace(this.approachPath, pathToAlt);
                const currentSpeed = this.hp === 1 ? this.config.enragedSpeed : this.config.trackSpeed;
                if (steerAlongPath(this, this.approachPath, currentSpeed)) {
                  return;
                }
              }
            }
          }
        }

        if (!isAtApproach) {
          sharedEnemyPosScratch.r = er;
          sharedEnemyPosScratch.c = ec;
          const pathToApproach = findPathBFS(
            sharedEnemyPosScratch,
            approachTile,
            map,
            bombTiles,
            false,
            undefined,
            this.approachPath
          );
          const currentSpeed = this.hp === 1 ? this.config.enragedSpeed : this.config.trackSpeed;
          if (pathToApproach.length > 0 && steerAlongPath(this, this.approachPath, currentSpeed)) {
            return;
          }
        } else {
          this.approachPath = clearPathInPlace(this.approachPath);
        }
      } else {
        this.cachedDemoBlockR = -1;
        this.cachedDemoBlockC = -1;
        this.approachPath = clearPathInPlace(this.approachPath);
      }

      // Fallback: move along whatever currentPath exists
      const fallbackSpeed = this.hp === 1 ? this.config.enragedSpeed : this.config.trackSpeed;
      if (this.currentPath.length > 0 && steerAlongPath(this, this.currentPath, fallbackSpeed)) {
        // Followed remaining waypoints along currentPath
      } else {
        // Anti-freeze fallback patrol: wander/patrol to an adjacent open tile
        let moved = false;
        for (let pi = 0; pi < CARDINAL_PATROL_DIRS.length; pi++) {
          const pd = CARDINAL_PATROL_DIRS[pi];
          const nr = er + pd.dr;
          const nc = ec + pd.dc;
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && map[nr][nc] === TILE_EMPTY) {
            const isBomb = isTileInHazardMask(bombTiles, nr, nc);
            if (!isBomb) {
              const targetX = nc * TILE_SIZE + TILE_SIZE / 2;
              const targetY = nr * TILE_SIZE + TILE_SIZE / 2;
              const dx = targetX - this.x;
              const dy = targetY - this.y;
              const patrolSpeed = this.config.patrolSpeed;
              if (Math.abs(dx) > Math.abs(dy)) {
                this.setVelocity(Math.sign(dx) * patrolSpeed, 0);
              } else {
                this.setVelocity(0, Math.sign(dy) * patrolSpeed);
              }
              moved = true;
              break;
            }
          }
        }
        if (!moved) {
          this.setVelocity(0, 0);
        }
      }
    }
  }
}

/**
 * 3. TankEnemy: 4 HP, 1200ms i-frame armor, bulldozes TILE_BLOCK, ground stomp slow wave.
 */
export class TankEnemy extends BaseEntity {
  public config = ENEMY_ARCHETYPES.TANK;
  private stompTimer: number = 4500;
  private stompIntentTimerMs: number = 0;
  private pathRecalcTimer: number = 0;
  private currentPath: GridCoord[] = [];

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string = 'enemy') {
    super(
      scene,
      x,
      y,
      texture,
      FACTIONS.ENEMY,
      ENEMY_ARCHETYPES.TANK.maxHp,
      ENEMY_ARCHETYPES.TANK.name,
      'TANK',
      24,
      ENEMY_ARCHETYPES.TANK.hpBarColor
    );
    this.iFrameDurationMs = this.config.iFrameMs;
    this.moveSpeed = this.config.walkSpeed;
    this.mass = 3.0;
    this.collisionRadius = 14;
    this.setTint(0x64748b);
    this.setScale(1.2, 1.2);
    applyPhysicsBodyInvariantGuard(this, 28, 28, 6, 6);
    this.defaultIntentGlyph = '🛡️';
    this.overheadUI.setIntent('🛡️', true);
  }

  public override reset(): void {
    super.reset();
    this.iFrameDurationMs = this.config.iFrameMs;
    this.moveSpeed = this.config.walkSpeed;
    this.stompTimer = 4500;
    this.stompIntentTimerMs = 0;
    this.pathRecalcTimer = 0;
    this.currentPath = clearPathInPlace(this.currentPath);
    this.setTint(0x64748b);
    this.setScale(1.2, 1.2);
    this.defaultIntentGlyph = '🛡️';
    this.overheadUI.setIntent('🛡️', true);
  }

  public updateAI(
    delta: number,
    currentTime: number,
    player: Phaser.Physics.Arcade.Sprite | null,
    map: number[][],
    bombTiles: Set<string> | Uint8Array | FlatHazardMask,
    destroyBlockCallback?: (r: number, c: number) => void,
    applyStompSlowCallback?: (slowPct: number, durationMs: number) => void
  ) {
    if (this.isDead || !this.active) return;
    this.updateEntity(delta, currentTime);

    if (this.isStunned) {
      this.setVelocity(0, 0);
      return;
    }

    if (this.stompIntentTimerMs > 0) {
      this.stompIntentTimerMs -= delta;
      if (this.stompIntentTimerMs <= 0) {
        this.stompIntentTimerMs = 0;
        this.overheadUI.setIntent('🛡️', true);
      }
    } else if (!this.overheadUI.isIntentVisible) {
      this.overheadUI.setIntent('🛡️', true);
    }

    const er = Math.floor(this.y / TILE_SIZE);
    const ec = Math.floor(this.x / TILE_SIZE);

    // Bulldoze soft blocks upon walking onto/touching them
    for (let di = 0; di < TANK_BULLDOZE_DELTAS.length; di++) {
      const d = TANK_BULLDOZE_DELTAS[di];
      const nr = er + d.dr;
      const nc = ec + d.dc;
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
        if (map[nr][nc] === TILE_BLOCK) {
          const distPx = Phaser.Math.Distance.Between(
            this.x,
            this.y,
            nc * TILE_SIZE + TILE_SIZE / 2,
            nr * TILE_SIZE + TILE_SIZE / 2
          );
          if (distPx < 28) {
            map[nr][nc] = TILE_EMPTY;
            if (destroyBlockCallback) {
              destroyBlockCallback(nr, nc);
            }
          }
        }
      }
    }

    // Ground stomp slow pulse
    this.stompTimer -= delta;
    if (this.stompTimer <= 0) {
      this.stompTimer = 5000;
      this.stompIntentTimerMs = 1200;
      this.overheadUI.setIntent('💥', true);

      if (player && player.active) {
        const pr = Math.floor(player.y / TILE_SIZE);
        const pc = Math.floor(player.x / TILE_SIZE);
        const dist = Math.abs(er - pr) + Math.abs(ec - pc);
        if (dist <= 4 && applyStompSlowCallback) {
          applyStompSlowCallback(this.config.stompSlowPct, this.config.stompDurationMs);
        }
      }
    }

    if (!player || !player.active) {
      this.setVelocity(0, 0);
      return;
    }

    // Pathfinding directly towards player (treating blocks as passable since Tank crushes them)
    this.pathRecalcTimer -= delta;
    if (this.pathRecalcTimer <= 0) {
      this.pathRecalcTimer = 350;
      const pr = Math.floor(player.y / TILE_SIZE);
      const pc = Math.floor(player.x / TILE_SIZE);
      sharedEnemyPosScratch.r = er;
      sharedEnemyPosScratch.c = ec;
      sharedEnemyTargetScratch.r = pr;
      sharedEnemyTargetScratch.c = pc;
      this.currentPath = findPathBFS(
        sharedEnemyPosScratch,
        sharedEnemyTargetScratch,
        map,
        bombTiles,
        true,
        undefined,
        this.currentPath
      );
    }

    if (!steerAlongPath(this, this.currentPath, this.config.walkSpeed)) {
      this.setVelocity(0, 0);
    }
  }
}

/**
 * 4. GhostEnemy: 1 HP, phases through TILE_BLOCK, ether dash towards player, materializes for 1500ms.
 */
export class GhostEnemy extends BaseEntity {
  public config = ENEMY_ARCHETYPES.GHOST;
  private pathRecalcTimer: number = 0;
  private dashCooldownTimer: number = 4000;
  public isMaterialized: boolean = false;
  private materializeUntil: number = 0;
  private _pendingMaterializeDurationMs: number = 0;
  private currentPath: GridCoord[] = [];
  public isDashing: boolean = false;
  public dashRemainingMs: number = 0;
  public dashDir: { x: number; y: number } = { x: 0, y: 0 };

  public get aiState(): EnemyState {
    return this.isDashing
      ? EnemyState.ATTACK
      : this.isMaterialized
        ? EnemyState.MATERIALIZED
        : EnemyState.PHASING;
  }

  public getRemainingMaterializeMs(): number {
    if (!this.isMaterialized) return 0;
    if (this._pendingMaterializeDurationMs > 0 && this._lastEntityTimeMs < 0) {
      return Math.max(0, Math.round(this._pendingMaterializeDurationMs));
    }
    return Math.max(0, Math.round(this.materializeUntil - this.getEntityClockNow()));
  }

  public restoreMaterializedWindow(durationMs: number, fallbackNowMs: number = 0): void {
    if (!Number.isFinite(durationMs) || durationMs <= 0) return;
    const safeNow = Number.isFinite(fallbackNowMs) && fallbackNowMs >= 0 ? fallbackNowMs : 0;
    this.isMaterialized = true;
    this.materializeUntil = safeNow + durationMs;
    this._pendingMaterializeDurationMs = this._lastEntityTimeMs < 0 ? durationMs : 0;
    this.setAlpha(1.0);
    this.overheadUI.setIntent('⚡', true);
  }

  public getDashCooldownMs(): number {
    return Number.isFinite(this.dashCooldownTimer) && this.dashCooldownTimer > 0
      ? Math.round(this.dashCooldownTimer)
      : 0;
  }

  public restoreDashState(
    dashCooldownMs?: number,
    dashRemainingMs?: number,
    dashDirX?: number,
    dashDirY?: number
  ): void {
    if (typeof dashCooldownMs === 'number' && Number.isFinite(dashCooldownMs) && dashCooldownMs >= 0) {
      this.dashCooldownTimer = dashCooldownMs;
    }
    if (
      typeof dashRemainingMs === 'number' &&
      Number.isFinite(dashRemainingMs) &&
      dashRemainingMs > 0
    ) {
      const dx = typeof dashDirX === 'number' && Number.isFinite(dashDirX) ? Math.sign(dashDirX) : 0;
      const dy = typeof dashDirY === 'number' && Number.isFinite(dashDirY) ? Math.sign(dashDirY) : 0;
      if (dx !== 0 || dy !== 0) {
        this.isDashing = true;
        this.dashRemainingMs = dashRemainingMs;
        this.dashDir.x = dx;
        this.dashDir.y = dy;
        this.setAlpha(1.0);
        this.overheadUI.setIntent('⚡', true);
        this.setVelocity(dx * this.config.dashSpeed, dy * this.config.dashSpeed);
      }
    }
  }

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string = 'enemy') {
    super(
      scene,
      x,
      y,
      texture,
      FACTIONS.ENEMY,
      ENEMY_ARCHETYPES.GHOST.maxHp,
      ENEMY_ARCHETYPES.GHOST.name,
      'GHOST',
      24,
      ENEMY_ARCHETYPES.GHOST.hpBarColor
    );
    this.moveSpeed = this.config.phaseSpeed;
    this.mass = 0.2;
    this.collisionRadius = 10;
    this.isPhasing = true;
    this.setTint(0x67e8f9);
    this.setAlpha(0.65);
    this.defaultIntentGlyph = '👻';
    this.overheadUI.setIntent('👻', true);
  }

  public override reset(): void {
    super.reset();
    this.moveSpeed = this.config.phaseSpeed;
    this.isPhasing = true;
    this.pathRecalcTimer = 0;
    this.dashCooldownTimer = 4000;
    this.isMaterialized = false;
    this.materializeUntil = 0;
    this._pendingMaterializeDurationMs = 0;
    this.currentPath = clearPathInPlace(this.currentPath);
    this.isDashing = false;
    this.dashRemainingMs = 0;
    this.dashDir.x = 0;
    this.dashDir.y = 0;
    this.setTint(0x67e8f9);
    this.setAlpha(0.65);
    this.defaultIntentGlyph = '👻';
    this.overheadUI.setIntent('👻', true);
  }

  public override applyStun(durationMs: number, nowOverrideMs?: number): void {
    if (!Number.isFinite(durationMs) || durationMs <= 0 || this.isDead) return;
    if (this.isDashing) {
      this.isDashing = false;
      this.dashRemainingMs = 0;
      this.dashDir.x = 0;
      this.dashDir.y = 0;
    }
    super.applyStun(durationMs, nowOverrideMs);
  }

  public updateAI(
    delta: number,
    currentTime: number,
    player: Phaser.Physics.Arcade.Sprite | null,
    map: number[][],
    bombTiles: Set<string> | Uint8Array | FlatHazardMask
  ) {
    if (this.isDead || !this.active) return;
    if (
      this._lastEntityTimeMs < 0 &&
      this._pendingMaterializeDurationMs > 0 &&
      this.isMaterialized &&
      typeof currentTime === 'number' &&
      Number.isFinite(currentTime)
    ) {
      const safeDelta = Number.isFinite(delta) && delta > 0 ? delta : 0;
      this.materializeUntil = (currentTime - safeDelta) + this._pendingMaterializeDurationMs;
      this._pendingMaterializeDurationMs = 0;
    }
    this.updateEntity(delta, currentTime);

    if (this.isStunned) {
      if (this.isMaterialized && currentTime >= this.materializeUntil) {
        this.isMaterialized = false;
        this.setAlpha(0.65);
      }
      this.setVelocity(0, 0);
      return;
    }

    if (this.isMaterialized) {
      if (currentTime >= this.materializeUntil) {
        this.isMaterialized = false;
        this.setAlpha(0.65);
        this.overheadUI.setIntent('👻', true);
      } else {
        this.setAlpha(1.0);
      }
    }

    this.dashCooldownTimer -= delta;

    // AI-05: Maintain dash velocity across entire dash duration (even if player cloaks mid-dash)
    if (this.isDashing) {
      this.dashRemainingMs -= delta;
      if (this.dashRemainingMs <= 0) {
        this.isDashing = false;
      } else {
        this.setVelocity(this.dashDir.x * this.config.dashSpeed, this.dashDir.y * this.config.dashSpeed);
        return;
      }
    }

    if (!player || !player.active) {
      this.setVelocity(0, 0);
      return;
    }

    const er = Math.floor(this.y / TILE_SIZE);
    const ec = Math.floor(this.x / TILE_SIZE);
    const pr = Math.floor(player.y / TILE_SIZE);
    const pc = Math.floor(player.x / TILE_SIZE);
    const dist = Math.abs(er - pr) + Math.abs(ec - pc);

    // Ghost pathfinding: Treats TILE_BLOCK as passable, but halts at TILE_WALL
    this.pathRecalcTimer -= delta;
    if (this.pathRecalcTimer <= 0) {
      this.pathRecalcTimer = 250;
      sharedEnemyPosScratch.r = er;
      sharedEnemyPosScratch.c = ec;
      sharedEnemyTargetScratch.r = pr;
      sharedEnemyTargetScratch.c = pc;
      this.currentPath = findPathBFS(
        sharedEnemyPosScratch,
        sharedEnemyTargetScratch,
        map,
        bombTiles,
        true,
        undefined,
        this.currentPath
      );
    }

    // AI-05: Ether dash if close and off cooldown
    if (!this.isMaterialized && !this.isDashing && this.dashCooldownTimer <= 0 && dist <= 4) {
      this.dashCooldownTimer = 5000;
      this.isMaterialized = true;
      this.materializeUntil = currentTime + this.config.materializeDelayMs;
      this.isDashing = true;
      this.dashRemainingMs = 450; // 450ms dash duration
      this.setAlpha(1.0);
      this.overheadUI.setIntent('⚡', true);

      const dx = player.x - this.x;
      const dy = player.y - this.y;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.dashDir.x = Math.sign(dx);
        this.dashDir.y = 0;
      } else {
        this.dashDir.x = 0;
        this.dashDir.y = Math.sign(dy);
      }
      this.setVelocity(this.dashDir.x * this.config.dashSpeed, this.dashDir.y * this.config.dashSpeed);
      return;
    }

    const speed = this.isMaterialized ? this.config.phaseSpeed * 0.7 : this.config.phaseSpeed;
    if (!steerAlongPath(this, this.currentPath, speed)) {
      this.setVelocity(0, 0);
    }
  }
}

/**
 * 5. SplitterEnemy: 2 HP parent, upon defeat spawns 2 fast mini-slimes at adjacent open tiles.
 */
export class SplitterEnemy extends BaseEntity {
  public config = ENEMY_ARCHETYPES.SPLITTER;
  public spawnedMinis: MiniSplitterEnemy[] = [];
  private pathRecalcTimer: number = 0;
  private currentPath: GridCoord[] = [];

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string = 'enemy') {
    super(
      scene,
      x,
      y,
      texture,
      FACTIONS.ENEMY,
      ENEMY_ARCHETYPES.SPLITTER.maxHp,
      ENEMY_ARCHETYPES.SPLITTER.name,
      'SPLITTER',
      24,
      ENEMY_ARCHETYPES.SPLITTER.hpBarColor
    );
    this.moveSpeed = this.config.parentSpeed;
    this.mass = 0.8;
    this.collisionRadius = 10;
    this.setTint(0x22c55e);
    this.setScale(1.15, 1.15);
    this.defaultIntentGlyph = '🟢';
    this.overheadUI.setIntent('🟢', true);
  }

  public override reset(): void {
    super.reset();
    this.moveSpeed = this.config.parentSpeed;
    this.spawnedMinis.length = 0;
    this.pathRecalcTimer = 0;
    this.currentPath = clearPathInPlace(this.currentPath);
    this.setTint(0x22c55e);
    this.setScale(1.15, 1.15);
    this.defaultIntentGlyph = '🟢';
    this.overheadUI.setIntent('🟢', true);
  }

  private static readonly CANDIDATE_OFFSETS: readonly (readonly [number, number])[] = Object.freeze([
    Object.freeze([0, -1] as const),
    Object.freeze([0, 1] as const),
    Object.freeze([-1, 0] as const),
    Object.freeze([1, 0] as const),
    Object.freeze([-1, -1] as const),
    Object.freeze([-1, 1] as const),
    Object.freeze([1, -1] as const),
    Object.freeze([1, 1] as const),
  ]);

  protected override onDeath(_currentTime?: number): void {
    void _currentTime;
    const er = Math.floor(this.y / TILE_SIZE);
    const ec = Math.floor(this.x / TILE_SIZE);

    if (this.scene) {
      // AI-08: Zero-GC tile validity and map emptiness check before placing mini-slimes
      const map = (this.scene as unknown as { map?: number[][] }).map;
      let p1r = er;
      let p1c = ec;
      let p2r = er;
      let p2c = ec;
      let foundCount = 0;

      for (let i = 0; i < SplitterEnemy.CANDIDATE_OFFSETS.length; i++) {
        const offset = SplitterEnemy.CANDIDATE_OFFSETS[i];
        const cr = er + offset[0];
        const cc = ec + offset[1];
        if (cr < 1 || cr >= ROWS - 1 || cc < 1 || cc >= COLS - 1) continue;
        if (map && map[cr]?.[cc] !== TILE_EMPTY) continue;
        if (foundCount === 0) {
          p1r = cr;
          p1c = cc;
          p2r = cr;
          p2c = cc;
          foundCount = 1;
        } else {
          p2r = cr;
          p2c = cc;
          break;
        }
      }

      const sceneRef = this.scene as unknown as {
        enemies?: Phaser.Physics.Arcade.Group;
        attachEntityDropShadow?: (entity: Phaser.GameObjects.Sprite, scale?: number) => void;
      };
      const acquireMini = (spawnX: number, spawnY: number): MiniSplitterEnemy => {
        if (sceneRef.enemies && typeof sceneRef.enemies.getChildren === 'function') {
          const children = sceneRef.enemies.getChildren();
          for (let i = 0; i < children.length; i++) {
            const candidate = children[i] as unknown as MiniSplitterEnemy;
            if (
              candidate &&
              !candidate.active &&
              candidate.scene &&
              candidate instanceof MiniSplitterEnemy
            ) {
              return candidate.reviveAt(spawnX, spawnY);
            }
          }
        }
        const created = new MiniSplitterEnemy(this.scene, spawnX, spawnY);
        (created as unknown as { archetype?: string }).archetype = 'SPLITTER_MINI';
        if (sceneRef.enemies && typeof sceneRef.enemies.add === 'function') {
          sceneRef.enemies.add(created);
        }
        return created;
      };

      const mini1 = acquireMini(
        p1c * TILE_SIZE + TILE_SIZE / 2,
        p1r * TILE_SIZE + TILE_SIZE / 2
      );
      const mini2 = acquireMini(
        p2c * TILE_SIZE + TILE_SIZE / 2,
        p2r * TILE_SIZE + TILE_SIZE / 2
      );

      this.spawnedMinis.length = 0;
      this.spawnedMinis.push(mini1, mini2);

      if (typeof sceneRef.attachEntityDropShadow === 'function') {
        sceneRef.attachEntityDropShadow(mini1, 0.72);
        sceneRef.attachEntityDropShadow(mini2, 0.72);
      }
    }
  }

  public updateAI(
    delta: number,
    currentTime: number,
    player: Phaser.Physics.Arcade.Sprite | null,
    map: number[][],
    bombTiles: Set<string> | Uint8Array | FlatHazardMask
  ) {
    if (this.isDead || !this.active) return;
    this.updateEntity(delta, currentTime);

    if (this.isStunned) {
      this.setVelocity(0, 0);
      return;
    }

    if (!player || !player.active) {
      this.setVelocity(0, 0);
      return;
    }

    const er = Math.floor(this.y / TILE_SIZE);
    const ec = Math.floor(this.x / TILE_SIZE);
    const pr = Math.floor(player.y / TILE_SIZE);
    const pc = Math.floor(player.x / TILE_SIZE);

    this.pathRecalcTimer -= delta;
    if (this.pathRecalcTimer <= 0) {
      this.pathRecalcTimer = 300;
      sharedEnemyPosScratch.r = er;
      sharedEnemyPosScratch.c = ec;
      sharedEnemyTargetScratch.r = pr;
      sharedEnemyTargetScratch.c = pc;
      this.currentPath = findPathBFS(
        sharedEnemyPosScratch,
        sharedEnemyTargetScratch,
        map,
        bombTiles,
        false,
        undefined,
        this.currentPath
      );
    }

    if (!steerAlongPath(this, this.currentPath, this.config.parentSpeed)) {
      this.setVelocity(0, 0);
    }
  }
}

/**
 * Mini-Slime spawned by SplitterEnemy upon defeat.
 */
export class MiniSplitterEnemy extends BaseEntity {
  public config = MINI_SPLITTER_CONFIG;
  private pathRecalcTimer: number = 0;
  private currentPath: GridCoord[] = [];

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string = 'enemy') {
    super(
      scene,
      x,
      y,
      texture,
      FACTIONS.ENEMY,
      1,
      'Splitter: Mini',
      'SPLITTER_MINI',
      16,
      ENEMY_ARCHETYPES.SPLITTER.hpBarColor
    );
    this.moveSpeed = 100;
    this.mass = 0.4;
    this.collisionRadius = 8;
    this.dropShadowScale = 0.72;
    this.setTint(0x84cc16);
    this.setScale(0.7, 0.7);
    applyPhysicsBodyInvariantGuard(this, 18, 18, 11, 11);
    this.defaultIntentGlyph = '🟢';
    this.overheadUI.setIntent('🟢', true);
  }

  public override reset(): void {
    super.reset();
    this.moveSpeed = 100;
    this.dropShadowScale = 0.72;
    this.pathRecalcTimer = 0;
    this.currentPath = clearPathInPlace(this.currentPath);
    this.setTint(0x84cc16);
    this.setScale(0.7, 0.7);
    this.defaultIntentGlyph = '🟢';
    this.overheadUI.setIntent('🟢', true);
  }

  public updateAI(
    delta: number,
    currentTime: number,
    player: Phaser.Physics.Arcade.Sprite | null,
    map: number[][],
    bombTiles: Set<string> | Uint8Array | FlatHazardMask
  ) {
    if (this.isDead || !this.active) return;
    this.updateEntity(delta, currentTime);

    if (this.isStunned) {
      this.setVelocity(0, 0);
      return;
    }

    if (!player || !player.active) {
      this.setVelocity(0, 0);
      return;
    }

    const er = Math.floor(this.y / TILE_SIZE);
    const ec = Math.floor(this.x / TILE_SIZE);
    const pr = Math.floor(player.y / TILE_SIZE);
    const pc = Math.floor(player.x / TILE_SIZE);

    this.pathRecalcTimer -= delta;
    if (this.pathRecalcTimer <= 0) {
      this.pathRecalcTimer = 180;
      sharedEnemyPosScratch.r = er;
      sharedEnemyPosScratch.c = ec;
      sharedEnemyTargetScratch.r = pr;
      sharedEnemyTargetScratch.c = pc;
      this.currentPath = findPathBFS(
        sharedEnemyPosScratch,
        sharedEnemyTargetScratch,
        map,
        bombTiles,
        false,
        undefined,
        this.currentPath
      );
    }

    if (!steerAlongPath(this, this.currentPath, this.config.trackSpeed)) {
      this.setVelocity(0, 0);
    }
  }
}
