import Phaser from 'phaser';
import { BaseEntity } from './BaseEntity.ts';
import { ALLY_ARCHETYPES, FACTIONS } from './types.ts';
import {
  ROWS,
  COLS,
  TILE_SIZE,
  type GridCoord,
  findPathBFS,
  getBlastTiles,
  findEscapePathBFS,
  FlatHazardMask,
  cloneBombTilesAsSet,
  clearCoordPathInPlace,
  shiftCoordPathInPlace,
  copyCoordPathInPlace,
} from '../pathfinding.ts';

const sharedMiniBomberBlastMask = new FlatHazardMask(ROWS * COLS);
const sharedMiniBomberSimBombsMask = new FlatHazardMask(ROWS * COLS);
const sharedAllyPosScratch: GridCoord = { r: 0, c: 0 };
const sharedPlayerPosScratch: GridCoord = { r: 0, c: 0 };
const sharedAllyTempEscapeScratch: GridCoord[] = [];

/**
 * 1. Mini-Bomber Buddy ("Pom-Pom"):
 * 3 HP, dynamic leash following player (2-6 tiles), drops bombs ONLY when player is outside
 * blast danger zone (ZERO friendly fire!), flees safely.
 */
export class MiniBomberAlly extends BaseEntity {
  public config = ALLY_ARCHETYPES.MINI_BOMBER;
  public activeBombs: number = 0;
  public maxBombs: number = 1;
  public bombPower: number = 2;
  public bombCooldownTimer: number = 3000;

  private pathRecalcTimer: number = 0;
  private currentPath: GridCoord[] = [];
  private escapePath: GridCoord[] = [];
  public evadeTimeoutMs: number = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string = 'player') {
    super(
      scene,
      x,
      y,
      texture,
      FACTIONS.ALLY,
      ALLY_ARCHETYPES.MINI_BOMBER.maxHp,
      ALLY_ARCHETYPES.MINI_BOMBER.name,
      'MINI_BOMBER',
      24,
      ALLY_ARCHETYPES.MINI_BOMBER.hpBarColor
    );
    this.moveSpeed = 100;
    this.mass = 1.0;
    this.collisionRadius = 12;
    this.setTint(0x06b6d4);
    this.defaultIntentGlyph = '🛡️';
    this.overheadUI.setIntent('🛡️', true);
  }

  public override reset(): void {
    super.reset();
    this.moveSpeed = 100;
    this.activeBombs = 0;
    this.bombCooldownTimer = 3000;
    this.pathRecalcTimer = 0;
    this.currentPath = clearCoordPathInPlace(this.currentPath);
    this.escapePath = clearCoordPathInPlace(this.escapePath);
    this.evadeTimeoutMs = 0;
    this.setTint(0x06b6d4);
    this.defaultIntentGlyph = '🛡️';
    this.overheadUI.setIntent('🛡️', true);
  }

  public get aiState(): string {
    return this.escapePath.length > 0 ? 'EVADING' : 'FOLLOWING';
  }

  public onBombExploded(): void {
    if (this.isDead || !this.active) return;
    if (this.activeBombs > 0) {
      this.activeBombs--;
    }
    if (this.activeBombs === 0) {
      this.escapePath = clearCoordPathInPlace(this.escapePath);
      this.overheadUI.setIntent('🛡️', true);
    }
  }

  public resumeBombEvasion(
    map: number[][],
    bombTiles: Set<string> | Uint8Array | FlatHazardMask,
    bombPower: number = this.bombPower
  ): boolean {
    const ar = Math.floor(this.y / TILE_SIZE);
    const ac = Math.floor(this.x / TILE_SIZE);
    if (ar < 0 || ar >= ROWS || ac < 0 || ac >= COLS) return false;

    sharedMiniBomberBlastMask.clear();
    cloneBombTilesAsSet(bombTiles, sharedMiniBomberSimBombsMask);

    let hadBombTile = false;
    const simArr = sharedMiniBomberSimBombsMask.mask;
    for (let idx = 0; idx < simArr.length; idx++) {
      if (simArr[idx] !== 0) {
        hadBombTile = true;
        sharedAllyPosScratch.r = (idx / COLS) | 0;
        sharedAllyPosScratch.c = idx % COLS;
        getBlastTiles(sharedAllyPosScratch, bombPower, map, sharedMiniBomberBlastMask);
      }
    }

    if (!hadBombTile) {
      sharedAllyPosScratch.r = ar;
      sharedAllyPosScratch.c = ac;
      getBlastTiles(sharedAllyPosScratch, bombPower, map, sharedMiniBomberBlastMask);
      sharedMiniBomberSimBombsMask.setCoord(ar, ac, 1);
    }

    if (!sharedMiniBomberBlastMask.isHazard(ar, ac)) {
      this.escapePath = clearCoordPathInPlace(this.escapePath);
      return false;
    }

    sharedAllyPosScratch.r = ar;
    sharedAllyPosScratch.c = ac;
    const escape = findEscapePathBFS(
      sharedAllyPosScratch,
      sharedMiniBomberBlastMask,
      map,
      sharedMiniBomberSimBombsMask,
      8,
      undefined,
      sharedAllyTempEscapeScratch
    );
    if (escape && escape.length > 0) {
      this.escapePath = copyCoordPathInPlace(this.escapePath, escape);
      this.evadeTimeoutMs = 2500;
      this.overheadUI.setIntent('💨', true);
      return true;
    }
    this.escapePath = clearCoordPathInPlace(this.escapePath);
    return false;
  }

  public updateAI(
    delta: number,
    currentTime: number,
    player: Phaser.Physics.Arcade.Sprite | null,
    map: number[][],
    bombTiles: Set<string> | Uint8Array | FlatHazardMask,
    dropBombCallback?: (r: number, c: number, power: number) => boolean
  ) {
    if (this.isDead || !this.active) return;
    this.updateEntity(delta, currentTime);

    if (this.isStunned) {
      this.setVelocity(0, 0);
      return;
    }

    this.bombCooldownTimer -= delta;

    // Evasion handling with watchdog timer (completes self-bomb escape even if player is inactive)
    if (this.escapePath.length > 0) {
      this.evadeTimeoutMs -= delta;
      if (this.evadeTimeoutMs <= 0) {
        this.escapePath = clearCoordPathInPlace(this.escapePath);
        this.overheadUI.setIntent('🛡️', true);
        return;
      }

      this.overheadUI.setIntent('💨', true);
      const evadeSpeed = 110;
      let steeredEscape = false;
      while (this.escapePath.length > 0) {
        const next = this.escapePath[0];
        const targetX = next.c * TILE_SIZE + TILE_SIZE / 2;
        const targetY = next.r * TILE_SIZE + TILE_SIZE / 2;
        const dx = targetX - this.x;
        const dy = targetY - this.y;

        if (Math.abs(dx) < 4 && Math.abs(dy) < 4) {
          shiftCoordPathInPlace(this.escapePath);
          continue;
        }

        if (Math.abs(dx) > Math.abs(dy)) {
          this.setVelocity(Math.sign(dx) * evadeSpeed, 0);
        } else {
          this.setVelocity(0, Math.sign(dy) * evadeSpeed);
        }
        steeredEscape = true;
        break;
      }
      if (!steeredEscape) {
        this.setVelocity(0, 0);
        this.overheadUI.setIntent('🛡️', true);
      }
      return;
    }

    if (!player || !player.active) {
      this.setVelocity(0, 0);
      return;
    }

    const ar = Math.floor(this.y / TILE_SIZE);
    const ac = Math.floor(this.x / TILE_SIZE);
    const pr = Math.floor(player.y / TILE_SIZE);
    const pc = Math.floor(player.x / TILE_SIZE);
    const distToPlayer = Math.abs(ar - pr) + Math.abs(ac - pc);

    // Bomb placement evaluation with strict friendly fire immunity invariant (Zero-GC FlatHazardMask):
    if (this.bombCooldownTimer <= 0 && this.activeBombs < this.maxBombs) {
      sharedMiniBomberBlastMask.clear();
      sharedAllyPosScratch.r = ar;
      sharedAllyPosScratch.c = ac;
      getBlastTiles(sharedAllyPosScratch, this.bombPower, map, sharedMiniBomberBlastMask);
      const playerInDanger =
        pr >= 0 && pr < ROWS && pc >= 0 && pc < COLS && sharedMiniBomberBlastMask.isHazard(pr, pc);

      // FRIENDLY FIRE SAFETY: NEVER plant bomb if blast intersects player!
      if (!playerInDanger) {
        cloneBombTilesAsSet(bombTiles, sharedMiniBomberSimBombsMask);
        sharedMiniBomberSimBombsMask.setCoord(ar, ac, 1);
        sharedAllyPosScratch.r = ar;
        sharedAllyPosScratch.c = ac;
        const escape = findEscapePathBFS(
          sharedAllyPosScratch,
          sharedMiniBomberBlastMask,
          map,
          sharedMiniBomberSimBombsMask,
          4,
          undefined,
          sharedAllyTempEscapeScratch
        );

        if (escape && escape.length > 0) {
          const placed =
            typeof dropBombCallback === 'function' ? dropBombCallback(ar, ac, this.bombPower) : false;
          if (placed) {
            this.activeBombs++;
            this.bombCooldownTimer = 4500;
            this.escapePath = copyCoordPathInPlace(this.escapePath, escape);
            this.evadeTimeoutMs = 2500; // AI-04: 2500ms evasion watchdog
            this.overheadUI.setIntent('💣', true);
            return;
          }
        }
      }
    }

    // Dynamic leash following player
    const speed = distToPlayer > this.config.leashMaxTiles ? this.config.sprintSpeed : 100;
    if (distToPlayer > this.config.leashMaxTiles) {
      this.overheadUI.setIntent('🏃', true);
    } else {
      this.overheadUI.setIntent('🛡️', true);
    }

    if (distToPlayer > this.config.leashMinTiles) {
      this.pathRecalcTimer -= delta;
      if (this.pathRecalcTimer <= 0) {
        this.pathRecalcTimer = 220;
        sharedAllyPosScratch.r = ar;
        sharedAllyPosScratch.c = ac;
        sharedPlayerPosScratch.r = pr;
        sharedPlayerPosScratch.c = pc;
        this.currentPath = findPathBFS(
          sharedAllyPosScratch,
          sharedPlayerPosScratch,
          map,
          bombTiles,
          false,
          undefined,
          this.currentPath
        );
      }

      let steered = false;
      while (this.currentPath.length > 0) {
        const next = this.currentPath[0];
        const targetX = next.c * TILE_SIZE + TILE_SIZE / 2;
        const targetY = next.r * TILE_SIZE + TILE_SIZE / 2;
        const dx = targetX - this.x;
        const dy = targetY - this.y;

        if (Math.abs(dx) < 4 && Math.abs(dy) < 4) {
          shiftCoordPathInPlace(this.currentPath);
          continue;
        }

        if (Math.abs(dx) > Math.abs(dy)) {
          this.setVelocity(Math.sign(dx) * speed, 0);
        } else {
          this.setVelocity(0, Math.sign(dy) * speed);
        }
        steered = true;
        break;
      }
      if (!steered) {
        this.setVelocity(0, 0);
      }
    } else {
      clearCoordPathInPlace(this.currentPath);
      this.setVelocity(0, 0);
    }
  }
}

/**
 * 2. Pet Drone ("Gizmo"):
 * 2 HP, flies over obstacles, orbits player, vacuums power-up items within 6 tiles,
 * peashooter stun bolt at enemies every 3s.
 */
export class PetDroneAlly extends BaseEntity {
  public config = ALLY_ARCHETYPES.PET_DRONE;
  private shootTimer: number = 3000;
  private shotIntentTimerMs: number = 0;
  private orbitAngle: number = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string = 'player') {
    super(
      scene,
      x,
      y,
      texture,
      FACTIONS.ALLY,
      ALLY_ARCHETYPES.PET_DRONE.maxHp,
      ALLY_ARCHETYPES.PET_DRONE.name,
      'PET_DRONE',
      20,
      ALLY_ARCHETYPES.PET_DRONE.hpBarColor
    );
    this.moveSpeed = this.config.flightSpeed;
    this.mass = 0.3;
    this.collisionRadius = 8;
    this.isPhasing = true;
    this.setTint(0x38bdf8);
    this.setScale(0.75, 0.75);
    this.defaultIntentGlyph = '🚁';
    this.overheadUI.setIntent('🚁', true);
  }

  public override reset(): void {
    super.reset();
    this.moveSpeed = this.config.flightSpeed;
    this.isPhasing = true;
    this.shootTimer = 3000;
    this.shotIntentTimerMs = 0;
    this.orbitAngle = 0;
    this.setTint(0x38bdf8);
    this.setScale(0.75, 0.75);
    this.defaultIntentGlyph = '🚁';
    this.overheadUI.setIntent('🚁', true);
  }

  public updateAI(
    delta: number,
    currentTime: number,
    player: Phaser.Physics.Arcade.Sprite | null,
    items: Phaser.GameObjects.GameObject[],
    enemies: BaseEntity[]
  ) {
    if (this.isDead || !this.active) return;
    this.updateEntity(delta, currentTime);

    if (this.isStunned) {
      this.setVelocity(0, 0);
      return;
    }

    if (this.shotIntentTimerMs > 0) {
      this.shotIntentTimerMs = Math.max(0, this.shotIntentTimerMs - delta);
    }

    if (!player || !player.active) {
      this.setVelocity(0, 0);
      return;
    }

    // 1. Vacuum item fetcher within fetchRadiusTiles (6 tiles)
    let closestItem: Phaser.Physics.Arcade.Sprite | null = null;
    let closestItemDist = Infinity;
    const maxFetchDistPx = this.config.fetchRadiusTiles * TILE_SIZE;

    for (let ii = 0; ii < items.length; ii++) {
      const item = items[ii] as Phaser.Physics.Arcade.Sprite;
      if (item && item.active) {
        const dist = Phaser.Math.Distance.Between(this.x, this.y, item.x, item.y);
        if (dist <= maxFetchDistPx && dist < closestItemDist) {
          closestItemDist = dist;
          closestItem = item;
        }
      }
    }

    if (closestItem) {
      this.overheadUI.setIntent('🧲', true);
      // AI-07: Tractor beam pulls item towards player with delta scaling (150 px/s)
      const angle = Phaser.Math.Angle.Between(closestItem.x, closestItem.y, player.x, player.y);
      const pullSpeed = 150;
      const pullStep = pullSpeed * (delta / 1000);
      const pullVx = Math.cos(angle) * pullSpeed;
      const pullVy = Math.sin(angle) * pullSpeed;

      closestItem.x += Math.cos(angle) * pullStep;
      closestItem.y += Math.sin(angle) * pullStep;

      // Coordinate pull velocity with Arcade Body physics and scene item shadow if present
      const itemBody = closestItem.body as Phaser.Physics.Arcade.Body | undefined;
      if (itemBody) {
        if (typeof itemBody.setVelocity === 'function') {
          itemBody.setVelocity(pullVx, pullVy);
        } else if (itemBody.velocity) {
          itemBody.velocity.x = pullVx;
          itemBody.velocity.y = pullVy;
        }
        if (itemBody.position) {
          const hw = itemBody.halfWidth ?? (itemBody.width ? itemBody.width / 2 : 0);
          const hh = itemBody.halfHeight ?? (itemBody.height ? itemBody.height / 2 : 0);
          itemBody.position.x = closestItem.x - hw;
          itemBody.position.y = closestItem.y - hh;
        }
      }
      const itemShadow =
        closestItem.getData &&
        ((closestItem.getData('itemShadow') || closestItem.getData('shadow')) as Phaser.GameObjects.Sprite | undefined);
      const validItemShadow =
        itemShadow && itemShadow !== (closestItem as unknown) ? itemShadow : undefined;
      const sceneTweens = (
        this.scene as unknown as { tweens?: { killTweensOf?: (target: unknown) => void } } | undefined
      )?.tweens;
      if (sceneTweens && typeof sceneTweens.killTweensOf === 'function') {
        if (typeof closestItem.getData !== 'function' || closestItem.getData('bobTweenKilled') !== true) {
          sceneTweens.killTweensOf(closestItem);
          if (validItemShadow) {
            sceneTweens.killTweensOf(validItemShadow);
          }
          if (typeof closestItem.setData === 'function') {
            closestItem.setData('bobTweenKilled', true);
          }
        }
      }
      if (validItemShadow && validItemShadow.active) {
        validItemShadow.x = closestItem.x;
        validItemShadow.y = closestItem.y + 14;
      }

      const toItemAngle = Phaser.Math.Angle.Between(this.x, this.y, closestItem.x, closestItem.y);
      this.setVelocity(
        Math.cos(toItemAngle) * this.config.flightSpeed,
        Math.sin(toItemAngle) * this.config.flightSpeed
      );
      return;
    }

    // 2. Peashooter stun bolt at closest enemy every 3s
    this.shootTimer -= delta;
    if (this.shootTimer <= 0) {
      this.shootTimer = this.config.shootIntervalMs;
      let targetEnemy: BaseEntity | null = null;
      let closestEnemyDist = Infinity;

      for (let ei = 0; ei < enemies.length; ei++) {
        const e = enemies[ei];
        if (e && e.active && !e.isDead) {
          const dist = Phaser.Math.Distance.Between(this.x, this.y, e.x, e.y);
          if (dist <= 5 * TILE_SIZE && dist < closestEnemyDist) {
            closestEnemyDist = dist;
            targetEnemy = e;
          }
        }
      }

      if (targetEnemy) {
        this.shotIntentTimerMs = 400;
        this.overheadUI.setIntent('🎯', true);
        if (typeof targetEnemy.applyStun === 'function') {
          targetEnemy.applyStun(this.config.stunDurationMs, currentTime);
        } else {
          targetEnemy.isStunned = true;
          targetEnemy.stunUntil = Math.max(
            targetEnemy.stunUntil || 0,
            currentTime + this.config.stunDurationMs
          );
          if (typeof targetEnemy.setVelocity === 'function') {
            targetEnemy.setVelocity(0, 0);
          }
          targetEnemy.overheadUI.setIntent('💫', true);
        }

        // Visual plasma projectile (Zero-GC pooled via scene.circlePool)
        if (this.scene && this.scene.tweens) {
          const sceneWithPool = this.scene as unknown as {
            circlePool?: {
              acquire: () => Phaser.GameObjects.Arc | null;
              release: (arc: Phaser.GameObjects.Arc) => void;
            };
            registerTransientVfxCleanup?: (cleanup: () => void) => (() => void) | undefined;
          };
          const cPool = sceneWithPool.circlePool;
          if (cPool) {
            const bolt = cPool.acquire();
            if (bolt) {
              if (typeof bolt.setStrokeStyle === 'function') {
                bolt.setStrokeStyle(0, 0, 0);
              }
              bolt
                .setActive(true)
                .setVisible(true)
                .setPosition(this.x, this.y)
                .setRadius(4)
                .setFillStyle(0x38bdf8, 1)
                .setAlpha(1)
                .setScale(1)
                .setDepth(15);
              let boltReleased = false;
              let unregisterBolt: (() => void) | undefined;
              const releaseBolt = () => {
                if (boltReleased) return;
                boltReleased = true;
                unregisterBolt?.();
                unregisterBolt = undefined;
                (this.scene?.tweens as { killTweensOf?: (t: unknown) => void } | undefined)?.killTweensOf?.(bolt);
                if (sceneWithPool.circlePool === cPool) {
                  cPool.release(bolt);
                }
              };
              unregisterBolt = sceneWithPool.registerTransientVfxCleanup?.(releaseBolt);
              this.scene.tweens.add({
                targets: bolt,
                x: targetEnemy.x,
                y: targetEnemy.y,
                duration: 200,
                onComplete: releaseBolt,
                onStop: releaseBolt,
              });
            }
          } else if (this.scene.add?.circle) {
            const bolt = this.scene.add.circle(this.x, this.y, 4, 0x38bdf8, 1);
            bolt.setDepth(15);
            this.scene.tweens.add({
              targets: bolt,
              x: targetEnemy.x,
              y: targetEnemy.y,
              duration: 200,
              onComplete: () => bolt.destroy(),
              onStop: () => bolt.destroy(),
            });
          }
        }
      }
    }

    // 3. Orbit player at 32px radius
    this.orbitAngle += (delta / 1000) * 2.5;
    const targetX = player.x + Math.cos(this.orbitAngle) * 36;
    const targetY = player.y + Math.sin(this.orbitAngle) * 36;

    const dx = targetX - this.x;
    const dy = targetY - this.y;
    this.setVelocity(dx * 4, dy * 4);
    if (this.shotIntentTimerMs <= 0) {
      this.overheadUI.setIntent('🚁', true);
    }
  }
}

/**
 * 3. Shield Guard ("Aegis"):
 * 5 HP, walks 1 tile ahead of player, periodic taunt aura (forces enemies within 5 tiles to target Aegis),
 * dome shield absorbing explosions near player.
 */
const FACING_OFFSETS: Record<string, { readonly x: number; readonly y: number }> = Object.freeze({
  up: Object.freeze({ x: 0, y: -1 }),
  down: Object.freeze({ x: 0, y: 1 }),
  left: Object.freeze({ x: -1, y: 0 }),
  right: Object.freeze({ x: 1, y: 0 }),
});
const DEFAULT_FACING_OFFSET = Object.freeze({ x: 0, y: 1 });

export class ShieldGuardAlly extends BaseEntity {
  public config = ALLY_ARCHETYPES.SHIELD_GUARD;
  private tauntTimer: number = 4000;
  private actionIntentTimerMs: number = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string = 'player') {
    super(
      scene,
      x,
      y,
      texture,
      FACTIONS.ALLY,
      ALLY_ARCHETYPES.SHIELD_GUARD.maxHp,
      ALLY_ARCHETYPES.SHIELD_GUARD.name,
      'SHIELD_GUARD',
      26,
      ALLY_ARCHETYPES.SHIELD_GUARD.hpBarColor
    );
    this.moveSpeed = 90;
    this.mass = 4.0;
    this.collisionRadius = 16;
    this.setTint(0x3b82f6);
    this.setScale(1.1, 1.1);
    this.defaultIntentGlyph = '🛡️';
    this.overheadUI.setIntent('🛡️', true);
  }

  public override reset(): void {
    super.reset();
    this.moveSpeed = 90;
    this.tauntTimer = 4000;
    this.actionIntentTimerMs = 0;
    this.setTint(0x3b82f6);
    this.setScale(1.1, 1.1);
    this.defaultIntentGlyph = '🛡️';
    this.overheadUI.setIntent('🛡️', true);
  }

  public updateAI(
    delta: number,
    currentTime: number,
    player: Phaser.Physics.Arcade.Sprite | null,
    playerFacing: string,
    enemies: BaseEntity[]
  ) {
    if (this.isDead || !this.active) return;
    this.updateEntity(delta, currentTime);

    if (this.isStunned) {
      this.setVelocity(0, 0);
      return;
    }

    if (this.actionIntentTimerMs > 0) {
      this.actionIntentTimerMs -= delta;
      if (this.actionIntentTimerMs <= 0) {
        this.actionIntentTimerMs = 0;
        this.overheadUI.setIntent('🛡️', true);
      }
    } else if (!this.overheadUI.isIntentVisible) {
      this.overheadUI.setIntent('🛡️', true);
    }

    if (!player || !player.active) {
      this.setVelocity(0, 0);
      return;
    }

    // 1. Taunt aura every 4s
    this.tauntTimer -= delta;
    if (this.tauntTimer <= 0) {
      this.tauntTimer = this.config.tauntIntervalMs;
      this.actionIntentTimerMs = 900;
      this.overheadUI.setIntent('📢', true);

      // Visual taunt pulse ring (Zero-GC pooled via scene.circlePool)
      if (this.scene && this.scene.tweens) {
        const sceneWithPool = this.scene as unknown as {
          circlePool?: {
            acquire: () => Phaser.GameObjects.Arc | null;
            release: (arc: Phaser.GameObjects.Arc) => void;
          };
          registerTransientVfxCleanup?: (cleanup: () => void) => (() => void) | undefined;
        };
        const cPool = sceneWithPool.circlePool;
        if (cPool) {
          const ring = cPool.acquire();
          if (ring) {
            if (typeof ring.setStrokeStyle === 'function') {
              ring.setStrokeStyle(2, 0x93c5fd, 0.40);
            }
            ring
              .setActive(true)
              .setVisible(true)
              .setPosition(this.x, this.y)
              .setRadius(8)
              .setFillStyle(0x60a5fa, 0.34)
              .setAlpha(0.34)
              .setScale(1)
              .setDepth(12);
            let ringReleased = false;
            let unregisterRing: (() => void) | undefined;
            const releaseRing = () => {
              if (ringReleased) return;
              ringReleased = true;
              unregisterRing?.();
              unregisterRing = undefined;
              (this.scene?.tweens as { killTweensOf?: (t: unknown) => void } | undefined)?.killTweensOf?.(ring);
              if (typeof ring.setStrokeStyle === 'function') {
                ring.setStrokeStyle(0, 0, 0);
              }
              if (sceneWithPool.circlePool === cPool) {
                cPool.release(ring);
              }
            };
            unregisterRing = sceneWithPool.registerTransientVfxCleanup?.(releaseRing);
            this.scene.tweens.add({
              targets: ring,
              radius: this.config.tauntRadiusTiles * TILE_SIZE,
              alpha: 0,
              duration: 400,
              onComplete: releaseRing,
              onStop: releaseRing,
            });
          }
        } else if (this.scene.add?.circle) {
          const ring = this.scene.add.circle(this.x, this.y, 8, 0x60a5fa, 0.34);
          ring.setDepth(12);
          this.scene.tweens.add({
            targets: ring,
            radius: this.config.tauntRadiusTiles * TILE_SIZE,
            alpha: 0,
            duration: 400,
            onComplete: () => ring.destroy(),
            onStop: () => ring.destroy(),
          });
        }
      }

      // Force enemies within radius to target Aegis for 2.5s
      for (let ei = 0; ei < enemies.length; ei++) {
        const e = enemies[ei];
        if (e && e.active && !e.isDead) {
          const dist = Phaser.Math.Distance.Between(this.x, this.y, e.x, e.y);
          if (dist <= this.config.tauntRadiusTiles * TILE_SIZE && !e.isStunned) {
            e.tauntTarget = this;
            e.tauntedUntil = Math.max(e.tauntedUntil || 0, currentTime + 2500);
            e.overheadUI.setIntent('💢', true);
          }
        }
      }
    }

    // 2. Vanguard march 1 tile ahead of player
    const offsetDir = FACING_OFFSETS[playerFacing] || DEFAULT_FACING_OFFSET;

    const targetX = player.x + offsetDir.x * TILE_SIZE;
    const targetY = player.y + offsetDir.y * TILE_SIZE;
    const dx = targetX - this.x;
    const dy = targetY - this.y;

    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      this.setVelocity(Math.sign(dx) * 80, Math.sign(dy) * 80);
    } else {
      this.setVelocity(0, 0);
    }
  }

  /**
   * Intercepts and absorbs explosion hits targeting the player within dome radius.
   */
  public tryAbsorbExplosionForPlayer(
    playerPos: { x: number; y: number },
    explosionPos: { x: number; y: number },
    sourceBombOwner?: string
  ): boolean {
    if (this.isDead || !this.active) return false;

    const distToExplosion =
      (Math.abs(this.x - explosionPos.x) + Math.abs(this.y - explosionPos.y)) / TILE_SIZE;
    const distToPlayer =
      (Math.abs(this.x - playerPos.x) + Math.abs(this.y - playerPos.y)) / TILE_SIZE;

    if (distToExplosion <= this.config.domeAbsorbRadiusTiles || distToPlayer <= 2) {
      this.actionIntentTimerMs = 900;
      this.overheadUI.setIntent('✨', true);
      const nowMs = (this.scene as { time?: { now?: number } } | undefined)?.time?.now ?? 0;
      this.takeDamage(1, sourceBombOwner || 'enemy', nowMs);
      return true; // Successfully absorbed!
    }

    return false;
  }
}

