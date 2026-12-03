/**
 * BossAttackManager.ts — Zero-GC Boss Projectile, Hazard, and Telegraph Subsystem
 *
 * Implements Contiguous ObjectPool for Sunflower Gatling seeds, Candy Stingers,
 * EMP Mines, Pollen Pods, Falling Candies, Ground Shockwaves, and Telegraph Tiles.
 * Guarantees zero heap allocations during the 60 FPS update loop.
 */

import { ObjectPool } from '../pooling/ObjectPool.ts';
import {
  BossProjectileType,
  type BossProjectile,
  type BossShockwave,
  type BossMinion,
  type TelegraphTile,
} from './BossTypes.ts';

export class BossAttackManager {
  public readonly projectilePool: ObjectPool<BossProjectile>;
  public readonly shockwavePool: ObjectPool<BossShockwave>;
  public readonly minionPool: ObjectPool<BossMinion>;
  public readonly telegraphPool: ObjectPool<TelegraphTile>;

  constructor() {
    // 1. Boss Projectile Pool (64 capacity)
    this.projectilePool = new ObjectPool<BossProjectile>({
      capacity: 64,
      factory: (i) => ({
        id: i,
        active: false,
        type: BossProjectileType.GATLING_SEED,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 6,
        damage: 1,
        timerMs: 0,
        maxDurationMs: 3000,
        homing: false,
        targetX: 0,
        targetY: 0,
      }),
      reset: (p) => {
        p.active = false;
        p.type = BossProjectileType.GATLING_SEED;
        p.x = 0;
        p.y = 0;
        p.vx = 0;
        p.vy = 0;
        p.radius = 6;
        p.damage = 1;
        p.timerMs = 0;
        p.maxDurationMs = 3000;
        p.homing = false;
        p.targetX = 0;
        p.targetY = 0;
      },
    });

    // 2. Boss Shockwave Pool (16 capacity)
    this.shockwavePool = new ObjectPool<BossShockwave>({
      capacity: 16,
      factory: (i) => ({
        id: i,
        active: false,
        originX: 0,
        originY: 0,
        currentRadius: 0,
        maxRadius: 160,
        expansionSpeed: 200,
        damage: 1,
        playerHit: false,
        affectedTilesBitmask: new Uint8Array(195),
      }),
      reset: (s) => {
        s.active = false;
        s.originX = 0;
        s.originY = 0;
        s.currentRadius = 0;
        s.maxRadius = 160;
        s.expansionSpeed = 200;
        s.damage = 1;
        s.playerHit = false;
        s.affectedTilesBitmask.fill(0);
      },
    });

    // 3. Boss Minion Pool (8 capacity, max 4 active)
    this.minionPool = new ObjectPool<BossMinion>({
      capacity: 8,
      factory: (i) => ({
        id: i,
        active: false,
        type: 'GUMMY_CUB' as const,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        hp: 1,
        maxHp: 1,
        state: 0,
        targetTileIdx: -1,
        carriedBombId: -1,
      }),
      reset: (m) => {
        m.active = false;
        m.type = 'GUMMY_CUB';
        m.x = 0;
        m.y = 0;
        m.vx = 0;
        m.vy = 0;
        m.hp = 1;
        m.maxHp = 1;
        m.state = 0;
        m.targetTileIdx = -1;
        m.carriedBombId = -1;
      },
    });

    // 4. Telegraph Tile Pool (64 capacity)
    this.telegraphPool = new ObjectPool<TelegraphTile>({
      capacity: 64,
      factory: (i) => ({
        id: i,
        active: false,
        row: 0,
        col: 0,
        tier: 1,
        timerMs: 0,
        durationMs: 2000,
      }),
      reset: (t) => {
        t.active = false;
        t.row = 0;
        t.col = 0;
        t.tier = 1;
        t.timerMs = 0;
        t.durationMs = 2000;
      },
    });
  }

  /**
   * Spawns a directional projectile from pool in O(1).
   */
  public spawnProjectile(
    type: BossProjectileType,
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number = 6,
    durationMs: number = 3000,
    damage: number = 1
  ): BossProjectile | null {
    const p = this.projectilePool.acquire();
    if (!p) return null;

    p.active = true;
    p.type = type;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.radius = radius;
    p.damage = Number.isFinite(damage) && damage > 0 ? damage : 1;
    p.timerMs = durationMs;
    p.maxDurationMs = durationMs;
    return p;
  }

  /**
   * Spawns an expanding ground shockwave from pool in O(1).
   */
  public spawnShockwave(
    originX: number,
    originY: number,
    maxRadius: number = 160,
    speed: number = 200,
    damage: number = 1
  ): BossShockwave | null {
    const s = this.shockwavePool.acquire();
    if (!s) return null;

    s.active = true;
    s.originX = originX;
    s.originY = originY;
    s.currentRadius = 0;
    s.maxRadius = maxRadius;
    s.expansionSpeed = speed;
    s.damage = Number.isFinite(damage) && damage > 0 ? damage : 1;
    s.playerHit = false;
    return s;
  }

  /**
   * Registers a 3-tier floor danger telegraph.
   */
  public addTelegraphTile(
    row: number,
    col: number,
    durationMs: number = 2000
  ): TelegraphTile | null {
    const t = this.telegraphPool.acquire();
    if (!t) return null;

    t.active = true;
    t.row = row;
    t.col = col;
    t.tier = 1;
    t.timerMs = durationMs;
    t.durationMs = durationMs;
    return t;
  }

  /**
   * Spawns a boss minion from pool in O(1).
   */
  public spawnMinion(
    type: 'GUMMY_CUB' | 'WORKER_BEE' = 'GUMMY_CUB',
    x: number = 0,
    y: number = 0,
    vx: number = 0,
    vy: number = 0
  ): BossMinion | null {
    const m = this.minionPool.acquire();
    if (!m) return null;

    m.active = true;
    m.type = type;
    m.x = x;
    m.y = y;
    m.vx = vx;
    m.vy = vy;
    m.hp = 1;
    m.maxHp = 1;
    m.state = 0;
    m.targetTileIdx = -1;
    m.carriedBombId = -1;
    return m;
  }

  /**
   * Alias for addTelegraphTile for simulation API compatibility.
   */
  public spawnTelegraphTile(
    row: number,
    col: number,
    durationMs: number = 2000
  ): TelegraphTile | null {
    return this.addTelegraphTile(row, col, durationMs);
  }

  /**
   * Per-frame zero-allocation update loop.
   */
  public update(
    dt: number,
    playerX: number,
    playerY: number,
    onPlayerHit: (dmg: number) => void
  ): void {
    const safeDt = typeof dt === 'number' && Number.isFinite(dt) && dt > 0 ? dt : 0;
    const dtSec = safeDt / 1000;
    const validPlayerPos = Number.isFinite(playerX) && Number.isFinite(playerY);

    // 1. Update Projectiles (Zero-GC reverse indexed iteration)
    for (let i = this.projectilePool.activeCount - 1; i >= 0; i--) {
      const p = this.projectilePool.getActive(i);
      if (!p) continue;
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.timerMs)) {
        this.projectilePool.release(p);
        continue;
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.timerMs -= safeDt;

      // Check collision with player
      if (validPlayerPos) {
        const dx = playerX - p.x;
        const dy = playerY - p.y;
        if (dx * dx + dy * dy <= (p.radius + 12) * (p.radius + 12)) {
          onPlayerHit(p.damage);
          this.projectilePool.release(p);
          continue;
        }
      }

      if (p.timerMs <= 0 || p.x < 0 || p.x > 600 || p.y < 0 || p.y > 520) {
        this.projectilePool.release(p);
      }
    }

    // 2. Update Shockwaves (Zero-GC reverse indexed iteration, swept ring check & single-hit guard)
    for (let i = this.shockwavePool.activeCount - 1; i >= 0; i--) {
      const s = this.shockwavePool.getActive(i);
      if (!s) continue;
      if (!Number.isFinite(s.currentRadius) || !Number.isFinite(s.maxRadius) || s.expansionSpeed <= 0) {
        this.shockwavePool.release(s);
        continue;
      }
      const prevRadius = s.currentRadius;
      s.currentRadius += s.expansionSpeed * dtSec;
      if (validPlayerPos && !s.playerHit) {
        const dx = playerX - s.originX;
        const dy = playerY - s.originY;
        const dist = Math.hypot(dx, dy);

        if (
          Math.abs(dist - s.currentRadius) < 14 ||
          (dist >= prevRadius - 14 && dist <= s.currentRadius + 14)
        ) {
          s.playerHit = true;
          onPlayerHit(s.damage);
        }
      }

      if (s.currentRadius >= s.maxRadius) {
        this.shockwavePool.release(s);
      }
    }

    // 3. Update Telegraphs (Progression Tier 1 -> Tier 2 -> Tier 3, Zero-GC reverse indexed iteration)
    for (let i = this.telegraphPool.activeCount - 1; i >= 0; i--) {
      const t = this.telegraphPool.getActive(i);
      if (!t) continue;
      if (!Number.isFinite(t.timerMs)) {
        this.telegraphPool.release(t);
        continue;
      }
      t.timerMs -= safeDt;
      const safeDur = Number.isFinite(t.durationMs) && t.durationMs > 0 ? t.durationMs : 1;
      const remainingRatio = t.timerMs / safeDur;
      if (remainingRatio > 0.75) {
        t.tier = 1; // Yellow pre-warning
      } else if (remainingRatio > 0.25) {
        t.tier = 2; // Amber active threat
      } else {
        t.tier = 3; // Flashing ruby red impact
      }

      if (t.timerMs <= 0) {
        this.telegraphPool.release(t);
      }
    }
  }

  public resetAll(): void {
    this.projectilePool.reset();
    this.shockwavePool.reset();
    this.minionPool.reset();
    this.telegraphPool.reset();
  }

  public destroy(): void {
    this.projectilePool.destroy();
    this.shockwavePool.destroy();
    this.minionPool.destroy();
    this.telegraphPool.destroy();
  }

  public dispose(): void {
    this.destroy();
  }
}
