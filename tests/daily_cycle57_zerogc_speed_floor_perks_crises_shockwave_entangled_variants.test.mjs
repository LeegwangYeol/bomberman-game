import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

EventEmitter.defaultMaxListeners = 500;

const loaderCode = `
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    if (err.code === 'ERR_MODULE_NOT_FOUND' || err.code === 'ERR_UNSUPPORTED_DIR_IMPORT') {
      for (const ext of ['.ts', '.js', '/index.ts', '/index.js']) {
        try {
          return await nextResolve(specifier + ext, context);
        } catch {}
      }
    }
    throw err;
  }
}
`;
register(`data:text/javascript,${encodeURIComponent(loaderCode)}`, pathToFileURL('./'));

const mockCanvasCtx = {
  fillRect: () => {},
  clearRect: () => {},
  getImageData: () => ({ data: new Uint8Array(16) }),
  putImageData: () => {},
  createImageData: () => ({ data: new Uint8Array(16) }),
  setTransform: () => {},
  drawImage: () => {},
  save: () => {},
  restore: () => {},
  beginPath: () => {},
  closePath: () => {},
  moveTo: () => {},
  lineTo: () => {},
  arc: () => {},
  stroke: () => {},
  fill: () => {},
  scale: () => {},
  translate: () => {},
  rotate: () => {},
  createRadialGradient: () => ({ addColorStop: () => {} }),
};

if (!globalThis.window) globalThis.window = globalThis;
if (!globalThis.HTMLCanvasElement) globalThis.HTMLCanvasElement = class {};
if (!globalThis.Image) globalThis.Image = class {};
if (!globalThis.document) {
  globalThis.document = {
    createElement: () => ({
      getContext: () => mockCanvasCtx,
      style: {},
      setAttribute: () => {},
      width: 800,
      height: 600,
    }),
    documentElement: { style: {} },
    body: {},
  };
}

const GameSceneModule = await import('../src/game/GameScene.ts');
const GameScene = GameSceneModule.default || GameSceneModule.GameScene;
const {
  TankEnemy,
  MiniSplitterEnemy,
} = await import('../src/game/entities/index.ts');
const {
  ROWS,
  COLS,
  TILE_SIZE,
  TILE_EMPTY,
  TILE_WALL,
} = await import('../src/game/pathfinding.ts');
const {
  rollItemDrop,
} = await import('../src/game/gameplay_mechanics.ts');
const {
  CrisisManager,
  CrisisType,
  CrisisStage,
  HazardType,
  ClockworkCrisis,
  OrbitalCrisis,
} = await import('../src/game/crises/index.ts');
const {
  BossAttackManager,
  BossProjectileType,
  BossState,
  GummyBearBoss,
  SteamToyTitanBoss,
} = await import('../src/game/bosses/index.ts');
const {
  GameStatePersistence,
  MemoryStorageAdapter,
} = await import('../src/game/persistence/GameStatePersistence.ts');

function clearInteriorArena(scene) {
  for (let r = 1; r < ROWS - 1; r++) {
    for (let c = 1; c < COLS - 1; c++) {
      if (scene.map[r][c] !== TILE_WALL) {
        scene.map[r][c] = TILE_EMPTY;
      }
    }
  }
  if (scene.blocks) {
    scene.releaseGroupAoShadows(scene.blocks);
    scene.blocks.clear(true, true);
  }
}

function createStatefulGameSceneHarness() {
  const scene = new GameScene();
  const gameEmitter = new EventEmitter();
  const sceneEmitter = new EventEmitter();
  gameEmitter.setMaxListeners(500);
  sceneEmitter.setMaxListeners(500);

  scene.game = { events: gameEmitter };
  scene.events = sceneEmitter;
  scene.sys = {
    queueDepthSort: () => {},
    displayList: { add: () => {}, remove: () => {}, exists: () => false, queueDepthSort: () => {} },
    updateList: { add: () => {}, remove: () => {}, exists: () => false },
    events: sceneEmitter,
    game: scene.game,
    settings: { data: {} },
    scale: { on: () => {}, removeListener: () => {} },
  };
  scene.scale = { width: 600, height: 520 };
  scene.scene = {
    restart: () => {},
    isActive: () => true,
  };

  const activeTimers = [];
  const repeatingEvents = [];
  const activeTweens = new Set();

  scene.time = {
    now: 1000,
    delayedCall: (delayMs, callback) => {
      const timer = {
        delayMs,
        remainingMs: delayMs,
        callback,
        paused: false,
        removed: false,
        getRemaining() {
          return this.remainingMs;
        },
        remove() {
          this.removed = true;
        },
      };
      activeTimers.push(timer);
      return timer;
    },
    addEvent: (cfg) => {
      const ev = {
        ...cfg,
        elapsed: 0,
        repeatsRemaining: typeof cfg.repeat === 'number' ? cfg.repeat : (cfg.loop ? Infinity : 0),
        removed: false,
        remove() {
          this.removed = true;
        },
      };
      repeatingEvents.push(ev);
      return ev;
    },
    removeEvent: (ev) => {
      if (ev) ev.removed = true;
    },
    removeAllEvents: () => {
      activeTimers.length = 0;
      repeatingEvents.length = 0;
    },
  };

  const stepTimersOnce = (dtMs) => {
    scene.time.now += dtMs;
    const snapshot = [...activeTimers];
    for (let i = 0; i < snapshot.length; i++) {
      const t = snapshot[i];
      if (!t || t.removed || t.paused) continue;
      t.remainingMs -= dtMs;
      if (t.remainingMs <= 0) {
        t.removed = true;
        t.callback();
      }
    }
    for (let i = activeTimers.length - 1; i >= 0; i--) {
      if (activeTimers[i].removed) {
        activeTimers.splice(i, 1);
      }
    }
    for (const tw of Array.from(activeTweens)) {
      if (!tw || tw.stopped || tw.paused) continue;
      if (typeof tw.duration === 'number' && tw.duration > 0 && tw.repeat !== -1) {
        const repeats = typeof tw.repeat === 'number' && tw.repeat > 0 ? tw.repeat : 0;
        const totalMs = tw.duration * (1 + repeats) * (tw.yoyo ? 2 : 1);
        tw._elapsedMs = (tw._elapsedMs || 0) + dtMs;
        if (tw._elapsedMs >= totalMs && typeof tw.complete === 'function') {
          tw.complete();
        }
      }
    }
  };

  const advanceTimers = (totalDtMs) => {
    let rem = totalDtMs;
    while (rem > 0) {
      const step = Math.min(50, rem);
      stepTimersOnce(step);
      rem -= step;
    }
  };

  scene.tweens = {
    add: (cfg = {}) => {
      const tw = {
        ...cfg,
        stopped: false,
        stop() {
          if (this.stopped) return;
          this.stopped = true;
          activeTweens.delete(this);
          if (typeof this.onStop === 'function') this.onStop(this);
        },
        complete() {
          if (this.stopped) return;
          this.stopped = true;
          activeTweens.delete(this);
          if (cfg.targets) {
            const list = Array.isArray(cfg.targets) ? cfg.targets : [cfg.targets];
            for (const t of list) {
              if (t && typeof cfg.x === 'number') t.x = cfg.x;
              if (t && typeof cfg.y === 'number') t.y = cfg.y;
              if (t && typeof cfg.alpha === 'number') t.alpha = cfg.alpha;
            }
          }
          if (typeof this.onUpdate === 'function') this.onUpdate(this);
          if (typeof this.onYoyo === 'function') this.onYoyo(this);
          if (typeof this.onComplete === 'function') this.onComplete(this);
        },
      };
      activeTweens.add(tw);
      return tw;
    },
    addCounter: (cfg = {}) => {
      let val = cfg.from ?? 0;
      const tw = {
        ...cfg,
        stopped: false,
        getValue: () => val,
        stop() {
          if (this.stopped) return;
          this.stopped = true;
          activeTweens.delete(this);
          if (typeof this.onStop === 'function') this.onStop(this);
        },
        complete() {
          if (this.stopped) return;
          val = cfg.to ?? 1;
          if (typeof this.onUpdate === 'function') this.onUpdate(this);
          this.stopped = true;
          activeTweens.delete(this);
          if (typeof this.onComplete === 'function') this.onComplete(this);
        },
      };
      activeTweens.add(tw);
      return tw;
    },
    chain: (cfg = {}) => {
      const ch = {
        ...cfg,
        paused: false,
        stopped: false,
        pause() {
          this.paused = true;
        },
        resume() {
          this.paused = false;
        },
        stop() {
          this.stopped = true;
          activeTweens.delete(this);
        },
      };
      activeTweens.add(ch);
      return ch;
    },
    killTweensOf: (target) => {
      for (const tw of Array.from(activeTweens)) {
        const hit = Array.isArray(tw.targets) ? tw.targets.includes(target) : tw.targets === target;
        if (hit) {
          if (typeof tw.stop === 'function') tw.stop();
          else activeTweens.delete(tw);
        }
      }
    },
    killAll: () => {
      for (const tw of Array.from(activeTweens)) {
        if (typeof tw.stop === 'function') tw.stop();
        else activeTweens.delete(tw);
      }
      activeTweens.clear();
    },
  };

  const makeStatefulObject = (kind = 'generic') => {
    const data = new Map();
    const listeners = new EventEmitter();
    const body = {
      x: 0,
      y: 0,
      width: 32,
      height: 32,
      halfWidth: 16,
      halfHeight: 16,
      right: 32,
      bottom: 32,
      enable: true,
      immovable: false,
      moves: true,
      velocity: { x: 0, y: 0 },
      position: { x: 0, y: 0 },
      center: { x: 16, y: 16 },
      stop() {
        this.velocity.x = 0;
        this.velocity.y = 0;
        return this;
      },
      updateCenter() {
        this.center.x = this.position.x + this.halfWidth;
        this.center.y = this.position.y + this.halfHeight;
      },
      setSize(w, h) {
        this.width = w;
        this.height = h;
        this.halfWidth = w / 2;
        this.halfHeight = h / 2;
        return this;
      },
      setOffset() {
        return this;
      },
      setVelocity(vx, vy) {
        this.velocity.x = vx;
        this.velocity.y = vy;
        return this;
      },
      setImmovable(v) {
        this.immovable = v;
        return this;
      },
      setAllowGravity() {
        return this;
      },
      setCollideWorldBounds() {
        return this;
      },
      updateFromGameObject() {
        return this;
      },
      reset(rx, ry) {
        this.x = rx;
        this.y = ry;
        this.position.x = rx - this.halfWidth;
        this.position.y = ry - this.halfHeight;
        this.velocity.x = 0;
        this.velocity.y = 0;
      },
      destroy() {},
    };

    return {
      kind,
      x: 0,
      y: 0,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      angle: 0,
      depth: 0,
      tint: null,
      flipX: false,
      flipY: false,
      text: '',
      color: '#ffffff',
      active: true,
      visible: true,
      destroyed: false,
      textureKey: '',
      frame: { name: 0 },
      body,
      clearCount: 0,
      circleCount: 0,
      drawCalls: [],
      anims: {
        play: (key) => {
          data.set('lastAnim', key);
        },
        stop: () => {},
      },
      setData(k, v) {
        data.set(k, v);
        return this;
      },
      getData(k) {
        return data.get(k);
      },
      setPosition(nx, ny) {
        this.x = nx;
        this.y = ny;
        return this;
      },
      setActive(v) {
        this.active = v;
        return this;
      },
      setVisible(v) {
        this.visible = v;
        return this;
      },
      setAlpha(a) {
        this.alpha = a;
        return this;
      },
      setScale(sx, sy = sx) {
        this.scaleX = sx;
        this.scaleY = sy;
        return this;
      },
      setAngle(deg) {
        this.angle = deg;
        return this;
      },
      setDepth(d) {
        this.depth = d;
        return this;
      },
      setOrigin() {
        return this;
      },
      setScrollFactor() {
        return this;
      },
      setStrokeStyle() {
        return this;
      },
      setFillStyle() {
        return this;
      },
      setRadius() {
        return this;
      },
      setSize() {
        return this;
      },
      setTint(c) {
        this.tint = c;
        return this;
      },
      clearTint() {
        this.tint = null;
        return this;
      },
      setFlipX(f) {
        this.flipX = f;
        return this;
      },
      setFlipY(f) {
        this.flipY = f;
        return this;
      },
      setTexture(key) {
        this.textureKey = key;
        return this;
      },
      setFrame(f) {
        this.frame.name = f;
        return this;
      },
      play() {
        return this;
      },
      stop() {
        return this;
      },
      setBlendMode() {
        return this;
      },
      setRotation() {
        return this;
      },
      setFontSize() {
        return this;
      },
      setStroke() {
        return this;
      },
      setText(t) {
        this.text = String(t);
        return this;
      },
      setColor(c) {
        this.color = c;
        return this;
      },
      setImmovable(v) {
        this.body.immovable = v;
        return this;
      },
      setCollideWorldBounds() {
        return this;
      },
      setPushable() {
        return this;
      },
      setVelocity(vx, vy) {
        this.body.setVelocity(vx, vy);
        return this;
      },
      refreshBody() {
        return this;
      },
      enableBody(_reset, gx, gy, enableGameObject, showGameObject) {
        this.x = gx;
        this.y = gy;
        this.body.reset(gx, gy);
        this.body.enable = true;
        if (enableGameObject) this.active = true;
        if (showGameObject) this.visible = true;
        return this;
      },
      disableBody(disableGameObject = false, hideGameObject = false) {
        this.body.enable = false;
        this.body.velocity.x = 0;
        this.body.velocity.y = 0;
        if (disableGameObject) this.active = false;
        if (hideGameObject) this.visible = false;
        return this;
      },
      clear() {
        this.clearCount++;
        this.circleCount = 0;
        this.drawCalls.length = 0;
        return this;
      },
      lineStyle() {
        return this;
      },
      fillStyle() {
        return this;
      },
      fillRect() {
        return this;
      },
      fillRoundedRect() {
        return this;
      },
      strokeRect() {
        return this;
      },
      strokeRoundedRect() {
        return this;
      },
      fillCircle() {
        this.circleCount++;
        return this;
      },
      strokeCircle() {
        this.circleCount++;
        return this;
      },
      lineBetween() {
        return this;
      },
      beginPath() {
        return this;
      },
      moveTo() {
        return this;
      },
      lineTo() {
        return this;
      },
      closePath() {
        return this;
      },
      fillPath() {
        return this;
      },
      strokePath() {
        return this;
      },
      generateTexture() {
        return this;
      },
      once(evt, cb) {
        listeners.once(evt, cb);
        return this;
      },
      on(evt, cb) {
        listeners.on(evt, cb);
        return this;
      },
      off(evt, cb) {
        listeners.off(evt, cb);
        return this;
      },
      destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        this.active = false;
        this.visible = false;
        listeners.emit('destroy', this);
        if (this._parentGroup) {
          const idx = this._parentGroup.indexOf(this);
          if (idx !== -1) this._parentGroup.splice(idx, 1);
        }
      },
    };
  };

  const createGroup = () => {
    const children = [];
    return {
      create(gx = 0, gy = 0, key = '') {
        const o = makeStatefulObject('sprite');
        o.setPosition(gx, gy);
        o.body.reset(gx, gy);
        o.setTexture(key);
        o._parentGroup = children;
        children.push(o);
        return o;
      },
      get(gx = 0, gy = 0, key = '') {
        for (let i = 0; i < children.length; i++) {
          if (!children[i].active && !children[i].destroyed) {
            const o = children[i];
            o.setPosition(gx, gy);
            o.body.reset(gx, gy);
            o.setTexture(key);
            return o;
          }
        }
        return this.create(gx, gy, key);
      },
      add(o) {
        o._parentGroup = children;
        if (!children.includes(o)) children.push(o);
        return o;
      },
      getChildren: () => children,
      clear(_removeFromScene = false, destroyChild = false) {
        const snapshot = [...children];
        children.length = 0;
        if (destroyChild) {
          for (const ch of snapshot) {
            if (ch && typeof ch.destroy === 'function') ch.destroy();
          }
        }
      },
      remove(o) {
        const idx = children.indexOf(o);
        if (idx !== -1) children.splice(idx, 1);
      },
      destroy() {
        this.clear(true, true);
      },
    };
  };

  scene.physics = {
    world: {
      isPaused: false,
      resume() {
        this.isPaused = false;
      },
      pause() {
        this.isPaused = true;
      },
      setBounds: () => {},
    },
    pause() {
      this.world.isPaused = true;
    },
    resume() {
      this.world.isPaused = false;
    },
    add: {
      group: createGroup,
      staticGroup: createGroup,
      sprite: (gx = 0, gy = 0, key = '') => {
        const s = makeStatefulObject('sprite');
        s.setPosition(gx, gy);
        s.body.reset(gx, gy);
        s.setTexture(key);
        return s;
      },
      existing: (o) => {
        if (o && !o.body) {
          o.body = makeStatefulObject('body').body;
          o.body.reset(o.x ?? 0, o.y ?? 0);
        }
        return o;
      },
      collider: () => {},
      overlap: () => {},
    },
  };

  scene.add = {
    image: (gx = 0, gy = 0, key = '') => {
      const img = makeStatefulObject('image');
      img.setPosition(gx, gy);
      img.setTexture(key);
      return img;
    },
    graphics: () => makeStatefulObject('graphics'),
    sprite: (gx = 0, gy = 0, key = '') => {
      const s = makeStatefulObject('sprite');
      s.setPosition(gx, gy);
      s.setTexture(key);
      return s;
    },
    particles: undefined,
    text: (gx = 0, gy = 0, txt = '') => {
      const t = makeStatefulObject('text');
      t.setPosition(gx, gy);
      t.setText(txt);
      return t;
    },
    rectangle: (gx = 0, gy = 0, w = 4, h = 4) => {
      const r = makeStatefulObject('rect');
      r.setPosition(gx, gy);
      r.setSize(w, h);
      return r;
    },
    circle: (gx = 0, gy = 0) => {
      const c = makeStatefulObject('circle');
      c.setPosition(gx, gy);
      return c;
    },
    ellipse: (gx = 0, gy = 0) => {
      const el = makeStatefulObject('ellipse');
      el.setPosition(gx, gy);
      return el;
    },
    container: () => makeStatefulObject('container'),
    existing: (o) => o,
  };

  const animsEmitter = new EventEmitter();
  scene.anims = {
    exists: () => true,
    create: () => {},
    generateFrameNumbers: () => [],
    on: (e, cb) => animsEmitter.on(e, cb),
    off: (e, cb) => animsEmitter.off(e, cb),
    once: (e, cb) => animsEmitter.once(e, cb),
    emit: (e, ...a) => animsEmitter.emit(e, ...a),
    removeListener: (e, cb) => animsEmitter.removeListener(e, cb),
  };
  scene.sys.anims = scene.anims;

  scene.input = {
    keyboard: {
      on: () => {},
      createCursorKeys: () => ({
        up: { isDown: false, timeDown: 0 },
        down: { isDown: false, timeDown: 0 },
        left: { isDown: false, timeDown: 0 },
        right: { isDown: false, timeDown: 0 },
      }),
      addKeys: () => ({}),
      addKey: () => ({ isDown: false, _justDown: false, reset: () => {} }),
      resetKeys: () => {},
      removeAllKeys: () => {},
    },
    on: () => {},
  };

  scene.sound = { play: () => {}, stop: () => {}, mute: true };
  scene.cameras = {
    main: {
      setBackgroundColor: () => {},
      setScroll: () => {},
      setRotation: () => {},
      shake: () => {},
      flash: () => {},
    },
  };

  const mockTexture = {
    get: () => ({ cutX: 0, cutY: 0, cutWidth: 32, cutHeight: 32, setAlpha: () => {} }),
    frames: { __BASE: { cutX: 0, cutY: 0, cutWidth: 32, cutHeight: 32 } },
  };
  scene.textures = {
    exists: () => true,
    get: () => mockTexture,
    remove: () => {},
  };
  scene.sys.textures = scene.textures;

  return {
    scene,
    gameEmitter,
    activeTweens,
    advanceTimers,
  };
}

test('Cycle 57.1: Player speed floor (70 px/s) ratchet immunity & Clockwork Crisis +3 temporary bomb slot isolation', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);

  // 1. Base speed = 150. Stack AEGIS (+40), CHRONO (+30), and Mastery Speed Burst (+90 => 310 px/s)
  assert.equal(scene.playerSpeed, 150);
  scene.isAegisOverdriveActive = true;
  scene.activeAegisSpeedBonus = 40;
  scene.isUltimateChronoFrozen = true;
  scene.activeChronoSpeedBoost = 30;
  scene.recomputeEffectivePlayerSpeed(150);
  scene.applyMasterySpeedBurst('volt_mastery_test', (base) => base + 90, 1500);
  assert.equal(scene.playerSpeed, 310);

  // Inflict heavy 80% stomp slow for 4000ms -> clamps at 70 px/s floor
  scene.applyStompSlow(0.80, 4000);
  assert.equal(scene.playerSpeed, 70);
  assert.equal(scene.getPermanentBaseSpeed(), 150);

  // Expire Mastery Speed Burst at t+1500ms while slow is STILL active
  advanceTimers(1500);
  assert.equal(scene.playerSpeed, 70);
  assert.equal(
    scene.getPermanentBaseSpeed(),
    150,
    'Expiring Mastery Speed Burst during floor-clamped slow must never inflate permanent base speed'
  );

  // Collect SPEED_UP (+25) while slowed & boosted, then teardown AEGIS + CHRONO before slow expires
  scene.collectItem('SPEED_UP', scene.player.x, scene.player.y);
  assert.equal(scene.getPermanentBaseSpeed(), 175);
  scene.teardownActiveUltimateStates();
  assert.equal(scene.playerSpeed, 70);
  assert.equal(
    scene.getPermanentBaseSpeed(),
    175,
    'Expiring AEGIS & CHRONO boosts during floor-clamped slow must preserve exact 175 permanent base speed'
  );

  // Expire stomp slow at t+4000ms -> playerSpeed must land on exact 175!
  advanceTimers(2600);
  assert.equal(scene.playerSpeed, 175);
  assert.equal(scene.getPermanentBaseSpeed(), 175);

  // 2. Clockwork Crisis Climax (+3 temporary bomb slots) must NOT block or steal BOMB_UP upgrades
  scene.maxBombs = 6;
  scene.startCrisisMode(CrisisType.CLOCKWORK_REBELLION);
  const clockwork = scene.crisisManager.getActiveCrisis();
  clockwork.setStage(CrisisStage.CLIMAX);
  scene.update(scene.time.now + 16, 16);
  assert.equal(scene.maxBombs, 9, '6 permanent + 3 temporary Clockwork Climax slots = 9');

  // Verify BOMB_UP can still roll from common pool when permanent maxBombs (6) < cap (8)
  const dropStats = scene.populateScratchDropStats();
  assert.equal(dropStats.maxBombs, 6, 'populateScratchDropStats must expose permanent maxBombs excluding temporary crisis slots');
  const rolledBombUp = rollItemDrop(() => 0.01, dropStats, 'BLOCK', 0);
  assert.equal(rolledBombUp, 'BOMB_UP');

  // Collect BOMB_UP during Clockwork Climax -> permanent upgrades 6 -> 7 (total 10), then resolves to 7!
  scene.collectItem('BOMB_UP', scene.player.x, scene.player.y);
  assert.equal(scene.maxBombs, 10);
  scene.stopCrisisMode();
  assert.equal(scene.maxBombs, 7, 'Exiting Clockwork Climax must preserve collected BOMB_UP (6 -> 7)');

  // 3. master_confectioner perk unlocks 9-bomb capacity per PerkTree spec
  gameEmitter.emit('perks-updated', { sugar_spark: 2, master_confectioner: 1 });
  assert.equal(scene.maxBombs, 9);

  scene.shutdown();
});

test('Cycle 57.2: Mid-run perks anti-exploit (Second Wind single-use, FIRE_UP preservation, Respec baseSpeedBonus cleanup, & mode-switch tween reset)', () => {
  const { scene, gameEmitter, activeTweens } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);

  // Equip Second Wind and consume it on lethal hit
  gameEmitter.emit('perks-updated', {
    sugar_coating: 1,
    sugar_barrier: 2,
    second_wind: 1,
  });
  scene.shieldCharges = 0;
  scene.hasShield = false;
  scene.extraLives = 0;
  scene.isInvulnerable = false;
  scene.playerDie();
  assert.equal(scene.isGameOver, false, 'First lethal hit must be saved by Second Wind');
  assert.equal(scene.secondWindConsumed, true);

  // Collect 3 FIRE_UP items mid-run -> bombPower = 5
  scene.collectItem('FIRE_UP', scene.player.x, scene.player.y);
  scene.collectItem('FIRE_UP', scene.player.x, scene.player.y);
  scene.collectItem('FIRE_UP', scene.player.x, scene.player.y);
  assert.equal(scene.bombPower, 5);

  // Upgrade bouncy_soles & sugar_spark mid-run:
  // 1) secondWindConsumed must stay true (no infinite revive exploit!)
  // 2) bombPower must NOT be wiped back to 3 (2 + 1 + 3 = 6)!
  gameEmitter.emit('perks-updated', {
    sugar_coating: 1,
    sugar_barrier: 2,
    second_wind: 1,
    bouncy_soles: 3,
    sugar_spark: 1,
  });
  assert.equal(scene.secondWindConsumed, true, 'Mid-run perks-updated must not reset secondWindConsumed');
  assert.equal(scene.bombPower, 6, 'Mid-run sugar_spark upgrade must stack with collected FIRE_UP instead of wiping it');
  assert.equal(scene.baseSpeedBonus, 30);

  // Respec all perks ({}) -> baseSpeedBonus must cleanly reset to 0
  gameEmitter.emit('perks-updated', {});
  assert.equal(scene.baseSpeedBonus, 0, 'Respeccing perks must reset baseSpeedBonus to 0');

  // Start an in-flight tween on scene.player (simulating warpPlayer portal tween) and switch game mode while alive
  const portalTween = scene.tweens.add({
    targets: scene.player,
    scaleX: 0,
    scaleY: 0,
    duration: 400,
  });
  assert.equal(activeTweens.has(portalTween), true);
  gameEmitter.emit('mode-changed', 'standard');
  assert.equal(portalTween.stopped, true, 'Switching modes must kill in-flight player tweens even when not game over');
  assert.equal(scene.secondWindConsumed, false, 'Starting a new mode run must reset secondWindConsumed');

  scene.shutdown();
});

test('Cycle 57.3: CrisisManager zero-listener Zero-GC guards, Clockwork EMP conduit/conveyor restoration, Orbital craterPool reclamation, & defeated Void Avatar render guard', () => {
  // 1. CrisisManager zero-listener guard skips payload allocation/emission when 0 listeners exist
  let externalEmitCalls = 0;
  let registeredCount = 0;
  const mockGameBridge = {
    events: {
      listenerCount: () => registeredCount,
      emit: () => {
        externalEmitCalls++;
      },
    },
  };
  const cm = new CrisisManager(mockGameBridge);
  cm.triggerCrisis(CrisisType.CLOCKWORK_REBELLION);
  externalEmitCalls = 0;
  cm.handleBombBlast(6, 6, 2);
  cm.resolveObjective('survive_emp');
  cm.setThreat(45);
  assert.equal(externalEmitCalls, 0, 'Zero listeners must bypass payload object creation & emission');

  registeredCount = 1;
  cm.handleBombBlast(6, 6, 2);
  assert.equal(externalEmitCalls, 1, 'Active listener must receive crisis-bomb-blast emission');

  // 2. ClockworkCrisis EMP pulse preserves Climax DYNAMO_CONDUIT tiles & restores CONVEYOR_BELT tiles after 400ms
  const clockwork = new ClockworkCrisis();
  clockwork.init();
  clockwork.setStage(CrisisStage.OUTBREAK);
  clockwork.setStage(CrisisStage.CLIMAX);

  // Charge North conduit (5, 7) before EMP pulse fires
  clockwork.handleBombBlast(5, 7, 1);
  assert.equal(clockwork.getHazardAt(5, 7)?.type, HazardType.DYNAMO_CONDUIT);
  assert.equal(clockwork.getHazardAt(5, 7)?.data, 1);

  clockwork.fireEmpPulse();
  // All 4 conduits must remain DYNAMO_CONDUIT immediately during EMP pulse
  for (const pos of ClockworkCrisis.DYNAMO_CONDUITS) {
    assert.equal(
      clockwork.getHazardAt(pos.r, pos.c)?.type,
      HazardType.DYNAMO_CONDUIT,
      `Conduit (${pos.r},${pos.c}) must not be overwritten by EMP_PULSE`
    );
  }
  assert.equal(clockwork.getHazardAt(5, 7)?.data, 1, 'Charged conduit state must survive EMP_PULSE');
  assert.equal(clockwork.getHazardAt(6, 1)?.type, HazardType.EMP_PULSE, 'Non-conduit conveyor tile pulses EMP for 400ms');

  // Advance 400ms -> EMP_PULSE expires and CONVEYOR_BELT tiles are restored on the exact same tick
  clockwork.update(400);
  assert.equal(clockwork.getHazardAt(6, 1)?.type, HazardType.CONVEYOR_BELT);
  assert.equal(clockwork.getHazardAt(1, 7)?.type, HazardType.CONVEYOR_BELT);
  assert.equal(clockwork.getHazardAt(5, 7)?.type, HazardType.DYNAMO_CONDUIT);

  clockwork.setStage(CrisisStage.RESOLVED);
  assert.equal(clockwork.bonusBombSlotsGranted, false);
  assert.equal(clockwork.empPulseRestoreRemainingMs, 0);

  // 3. OrbitalCrisis reclaims pendingCraters back to craterPool on RESOLVED / FAILED
  const orbital = new OrbitalCrisis();
  orbital.init();
  orbital.setStage(CrisisStage.OUTBREAK);
  assert.equal(orbital.pendingCraters.length, 4);
  orbital.setStage(CrisisStage.RESOLVED);
  assert.equal(orbital.pendingCraters.length, 0);
  assert.equal(orbital.craterPool.length, 16, 'All 16 pooled crater slots must be reclaimed on RESOLVED');

  // 4. Defeated VoidCrisis Avatar (RESOLVED, avatarHp = 0) must not render corpse circles while keeping avatarSpawned === true
  const { scene } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  scene.startCrisisMode(CrisisType.PASTEL_VOID);
  const voidCrisis = scene.crisisManager.getActiveCrisis();
  voidCrisis.setStage(CrisisStage.CLIMAX);
  assert.equal(voidCrisis.avatarSpawned, true);
  scene.renderCrisisHazards(2000);
  assert.ok(scene.crisisGraphics.circleCount > 0, 'Live Climax Void Avatar must render circles');

  voidCrisis.avatarHp = 0;
  voidCrisis.setStage(CrisisStage.RESOLVED);
  assert.equal(voidCrisis.avatarSpawned, true, 'Locked contract: avatarSpawned stays true after resolution');
  scene.renderCrisisHazards(2500);
  assert.equal(scene.crisisGraphics.circleCount, 0, 'Defeated/Resolved Void Avatar must draw 0 circles');

  scene.shutdown();
});

test('Cycle 57.4: BossAttackManager swept single-hit shockwaves, persistence round-trip, BossHUD stun sync on resume, & dismissBoss bossOwnerRef cleanup', () => {
  // 1. Multi-frame sweep hits player AT MOST ONCE with custom damage = 2
  const mgr = new BossAttackManager();
  const sw = mgr.spawnShockwave(100, 100, 200, 100, 2);
  assert.ok(sw);
  let totalHits = 0;
  let totalDamage = 0;
  // Player stands 50px east of shockwave origin (150, 100). Step 20 frames of 50ms (+5px radius/frame)
  for (let i = 0; i < 20; i++) {
    mgr.update(50, 150, 100, (dmg) => {
      totalHits++;
      totalDamage += dmg;
    });
  }
  assert.equal(totalHits, 1, 'Single shockwave ring must hit player at most once across multi-frame sweep');
  assert.equal(totalDamage, 2, 'Shockwave must apply custom damage parameter (2)');

  // 2. High-delta lag spike anti-tunneling: radius jumps from 0 -> 90 in one 150ms frame across player at dist = 45
  mgr.resetAll();
  mgr.spawnShockwave(100, 100, 200, 600, 3);
  let spikeHits = 0;
  let spikeDmg = 0;
  mgr.update(150, 145, 100, (dmg) => {
    spikeHits++;
    spikeDmg += dmg;
  });
  assert.equal(spikeHits, 1, 'Swept interval crossing must prevent shockwave tunneling on lag spikes');
  assert.equal(spikeDmg, 3);

  // 3. Persistence round-trip preserves sw.playerHit === true AND syncs BossHUD stun state on resume
  const { scene, gameEmitter } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);

  scene.startBossEncounter('steam_toy_titan');
  assert.ok(scene.activeBoss instanceof SteamToyTitanBoss);
  scene.activeBoss.bossState = BossState.STUNNED;
  scene.activeBoss.stunTimerMs = 1800;
  const liveSw = scene.bossAttackManager.spawnShockwave(scene.player.x - 40, scene.player.y, 180, 120, 1);
  liveSw.currentRadius = 38;
  liveSw.playerHit = true;

  const sessionAdapter = new MemoryStorageAdapter();
  const localAdapter = new MemoryStorageAdapter();
  const persistence = new GameStatePersistence(sessionAdapter, localAdapter);
  const captured = scene.captureRunState('manual');
  assert.ok(persistence.saveRunState(captured)?.checksum);
  const loaded = persistence.loadRunState();
  assert.ok(loaded);

  // Dismiss current bossHUD stun state and resume from serialized snapshot
  scene.bossHUD.dismissBoss();
  gameEmitter.emit('resume-run-state', loaded);

  assert.equal(scene.activeBoss.bossState, BossState.STUNNED);
  assert.equal(scene.bossHUD.getState().isStunned, true, 'Resuming a STUNNED boss must activate BossHUD stun banner');
  const resumedSw = scene.bossAttackManager.shockwavePool.getActive(0);
  assert.ok(resumedSw);
  assert.equal(resumedSw.playerHit, true, 'Resumed shockwave must retain playerHit=true so it cannot double-hit player');
  let postResumeHits = 0;
  scene.bossAttackManager.update(50, scene.player.x, scene.player.y, () => {
    postResumeHits++;
  });
  assert.equal(postResumeHits, 0);

  // 4. dismissBoss clears bossOwnerRef on surviving GummyBearBoss MiniSplitterEnemy cubs
  scene.startBossEncounter('gummy_bear');
  assert.ok(scene.activeBoss instanceof GummyBearBoss);
  const cub = new MiniSplitterEnemy(scene, 220, 220);
  cub.bossOwnerRef = scene.activeBoss;
  scene.enemies.add(cub);
  scene.dismissBoss();
  assert.equal(cub.bossOwnerRef, null, 'dismissBoss must detach bossOwnerRef from surviving minion cubs');

  scene.shutdown();
});

test('Cycle 57.5: Quantum Entangled Ghost Bomb special variant cloning, surviving enemy ICE_BOMB tint thaw recovery, & 10,000-frame Zero-GC Chaos Soak', () => {
  const { scene, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);

  // 1. Place ICE_BOMB on DynamicHazard Spire A -> paired Ghost Bomb at Spire B must clone ICE_BOMB variant & fuse
  scene.maxBombs = 6;
  scene.activeBombType = 'ICE_BOMB';
  scene.dynamicHazard.start('OUTBREAK');
  const spireA = scene.dynamicHazard.spires[0];
  const spireB = scene.dynamicHazard.spires[1];
  scene.player.setPosition(spireA.c * TILE_SIZE + TILE_SIZE / 2, spireA.r * TILE_SIZE + TILE_SIZE / 2);
  scene.placeBomb();

  const activeBombs = scene.bombs.getChildren().filter((b) => b.active);
  assert.equal(activeBombs.length, 2, 'Primary ICE_BOMB + Quantum Entangled Ghost Bomb must both spawn');
  const parentBomb = activeBombs.find((b) => !b.getData('isGhostBomb'));
  const ghostBomb = activeBombs.find((b) => b.getData('isGhostBomb'));
  assert.ok(parentBomb && ghostBomb);
  assert.equal(parentBomb.getData('type'), 'ICE_BOMB');
  assert.equal(ghostBomb.getData('type'), 'ICE_BOMB', 'Entangled Ghost Bomb must clone special bomb variant type');

  // Verify special bomb pulse tween Phases 2 & 3 preserve ICE_BOMB tint (0x38bdf8) instead of overwriting with orange/red
  const chainCfg = parentBomb.getData('tweenChain');
  assert.ok(chainCfg && Array.isArray(chainCfg.tweens));
  chainCfg.tweens[1].onStart?.();
  assert.equal(parentBomb.tint, 0x38bdf8, 'Phase 2 pulse must preserve ICE_BOMB tint');
  chainCfg.tweens[2].onStart?.();
  assert.equal(parentBomb.tint, 0x38bdf8, 'Phase 3 pulse must preserve ICE_BOMB tint');

  // 2. Place multi-HP TankEnemy (archetype tint 0x64748b) at Paired Spire B; detonate entangled ICE_BOMB and verify freeze + thaw tint restoration!
  const tank = new TankEnemy(scene, spireB.c * TILE_SIZE + TILE_SIZE / 2, spireB.r * TILE_SIZE + TILE_SIZE / 2);
  tank.hp = 5;
  tank.maxHp = 5;
  scene.enemies.add(tank);
  const tankArchetypeTint = tank.tint;
  assert.equal(tankArchetypeTint, 0x64748b);

  // Move player safely out of blast corridors and advance fuse to detonate both bombs
  scene.player.setPosition(1 * TILE_SIZE + TILE_SIZE / 2, 11 * TILE_SIZE + TILE_SIZE / 2);
  advanceTimers(1600);

  assert.equal(tank.isDead, false, '5-HP TankEnemy survives entangled ICE_BOMB blast');
  assert.equal(tank.isStunned, true, 'Entangled Ghost ICE_BOMB must freeze enemy at paired spire');
  assert.equal(tank.speedMultiplier, 0.35);
  assert.equal(tank.tint, 0x38bdf8, 'Frozen surviving TankEnemy displays glacial cyan debuff tint');

  // Advance clock past 3500ms slow duration and update TankEnemy -> archetype tint 0x64748b must be restored!
  scene.time.now += 3600;
  tank.updateEntity(16, scene.time.now);
  assert.equal(tank.speedMultiplier, 1.0);
  assert.equal(tank.tint, tankArchetypeTint, 'Surviving TankEnemy must restore its 0x64748b archetype tint after ICE_BOMB thaw');

  // 3. 10,000-Frame Zero-GC Chaos Soak across pools, crises, shockwaves, and entangled variants
  advanceTimers(2000);
  scene.releaseAllActiveExplosions();
  scene.clearPoisonMist();

  const initialCaps = {
    rect: scene.rectPool.capacity,
    circle: scene.circlePool.capacity,
    sprite: scene.spritePool.capacity,
    shadow: scene.shadowPool.capacity,
    proj: scene.bossAttackManager.projectilePool.capacity,
    shock: scene.bossAttackManager.shockwavePool.capacity,
    tele: scene.bossAttackManager.telegraphPool.capacity,
    ft: scene.floatingTextManager.capacity,
  };

  scene.startCrisisMode(CrisisType.CLOCKWORK_REBELLION);
  const soakCrisis = scene.crisisManager.getActiveCrisis();
  soakCrisis.setStage(CrisisStage.CLIMAX);

  const bombVariants = ['REGULAR', 'ICE_BOMB', 'POISON_MIST', 'PIERCING_BOMB'];
  for (let frame = 0; frame < 10000; frame++) {
    const dt = 16.67;
    stepSoakFrame: {
      if (frame % 250 === 0) {
        scene.activeBombType = bombVariants[(frame / 250) % bombVariants.length];
        scene.player.setPosition(spireA.c * TILE_SIZE + TILE_SIZE / 2, spireA.r * TILE_SIZE + TILE_SIZE / 2);
        scene.placeBomb();
        scene.player.setPosition(1 * TILE_SIZE + TILE_SIZE / 2, 11 * TILE_SIZE + TILE_SIZE / 2);
      }
      if (frame % 180 === 0) {
        scene.bossAttackManager.spawnShockwave(300, 260, 160, 240, 1);
        scene.bossAttackManager.spawnProjectile(BossProjectileType.NECTAR_ORB, 300, 260, 90, -60, 8, 900, 1);
        scene.bossAttackManager.addTelegraphTile(5, 5, 600);
      }
      scene.bossAttackManager.update(dt, scene.player.x, scene.player.y, () => {});
      advanceTimers(dt);
      scene.update(scene.time.now, dt);
      break stepSoakFrame;
    }
  }

  // Drain remaining timers/explosions cleanly and verify 100% pool invariants & zero unbounded expansion
  scene.stopCrisisMode();
  advanceTimers(5000);
  scene.releaseAllActiveExplosions();
  scene.bossAttackManager.resetAll();
  scene.floatingTextManager.reset();

  assert.equal(scene.rectPool.verifyInvariants(), true);
  assert.equal(scene.circlePool.verifyInvariants(), true);
  assert.equal(scene.spritePool.verifyInvariants(), true);
  assert.equal(scene.shadowPool.verifyInvariants(), true);
  assert.equal(scene.bossAttackManager.projectilePool.verifyInvariants(), true);
  assert.equal(scene.bossAttackManager.shockwavePool.verifyInvariants(), true);
  assert.equal(scene.bossAttackManager.telegraphPool.verifyInvariants(), true);
  assert.equal(scene.dynamicHazard.getActiveGhostBombCount(), 0);

  assert.equal(scene.rectPool.capacity, initialCaps.rect);
  assert.equal(scene.circlePool.capacity, initialCaps.circle);
  assert.equal(scene.spritePool.capacity, initialCaps.sprite);
  assert.equal(scene.shadowPool.capacity, initialCaps.shadow);
  assert.equal(scene.bossAttackManager.projectilePool.capacity, initialCaps.proj);
  assert.equal(scene.bossAttackManager.shockwavePool.capacity, initialCaps.shock);
  assert.equal(scene.bossAttackManager.telegraphPool.capacity, initialCaps.tele);
  assert.equal(scene.floatingTextManager.capacity, initialCaps.ft);

  scene.shutdown();
});
