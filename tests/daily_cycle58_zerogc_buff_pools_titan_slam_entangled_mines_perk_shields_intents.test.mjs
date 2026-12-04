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
  ChaserEnemy,
  TankEnemy,
  GhostEnemy,
  SplitterEnemy,
  MiniSplitterEnemy,
  MiniBomberAlly,
  PetDroneAlly,
  ShieldGuardAlly,
  MerchantNPC,
  CritterNPC,
} = await import('../src/game/entities/index.ts');
const {
  ROWS,
  COLS,
  TILE_SIZE,
  TILE_EMPTY,
  TILE_WALL,
  TILE_BLOCK,
} = await import('../src/game/pathfinding.ts');
const {
  WaveDirector,
  PerkTreeManager,
} = await import('../src/game/progression/index.ts');
const {
  CrisisType,
  CrisisStage,
} = await import('../src/game/crises/index.ts');
const {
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

test('Cycle 58.1: Zero-GC activeBuffPool & masteryBonusPool recycling, overlapping mastery aura preservation, & WaveDirector zero-listener guard', () => {
  const { scene, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);

  assert.equal(scene.activeBuffPool.activeCount, 0);
  assert.equal(scene.masteryBonusPool.activeCount, 0);

  // 1. Collect item buffs (TIME_FREEZE, CLOAK, SPEED_SURGE) -> pooled via activeBuffPool!
  scene.collectItem('TIME_FREEZE', scene.player.x, scene.player.y);
  scene.collectItem('CLOAK', scene.player.x, scene.player.y);
  scene.collectItem('SPEED_SURGE', scene.player.x, scene.player.y);
  assert.equal(scene.activeBuffs.length, 3);
  assert.equal(scene.activeBuffPool.activeCount, 3, 'Item buffs must acquire pre-allocated slots from activeBuffPool');
  assert.equal(scene.activeBuffPool.verifyInvariants(), true);

  // 2. Overlapping Hazard Mastery bursts: grant THERMAL_BREAK at t=1000, then MAGMA_SURF 700ms later
  scene.grantThermalBreak();
  assert.equal(scene.activeMasterySpeedBonuses.size, 1);
  assert.equal(scene.masteryBonusPool.activeCount, 1);
  assert.equal(scene.player.tint, 0x38bdf8);

  advanceTimers(700);
  scene.update(scene.time.now, 700);
  scene.grantMagmaSurf();
  assert.equal(scene.activeMasterySpeedBonuses.size, 2);
  assert.equal(scene.masteryBonusPool.activeCount, 2);
  assert.equal(scene.player.tint, 0xf97316);
  assert.equal(scene.player.alpha, 0.85);

  // Advance 900ms -> THERMAL_BREAK expires while MAGMA_SURF still has ~600ms left!
  advanceTimers(900);
  scene.update(scene.time.now, 900);
  assert.equal(scene.activeMasterySpeedBonuses.size, 1, 'THERMAL_BREAK must expire while MAGMA_SURF stays active');
  assert.equal(scene.masteryBonusPool.activeCount, 1, 'Expired mastery slot must return to masteryBonusPool');
  assert.equal(scene.player.tint, 0xf97316, 'Expiring earlier mastery must not wipe active MAGMA_SURF tint');
  assert.equal(scene.player.alpha, 0.85, 'Expiring earlier mastery must not wipe active MAGMA_SURF alpha');

  // Advance remaining 9000ms -> all buffs & masteries expire and return 100% to pools
  advanceTimers(9000);
  scene.update(scene.time.now, 9000);
  assert.equal(scene.activeBuffs.length, 0);
  assert.equal(scene.activeBuffPool.activeCount, 0, 'All expired buffs must return to activeBuffPool');
  assert.equal(scene.masteryBonusPool.activeCount, 0, 'All expired mastery bonuses must return to masteryBonusPool');
  assert.equal(scene.player.tint, null);
  assert.equal(scene.player.alpha, 1.0);
  assert.equal(scene.activeBuffPool.verifyInvariants(), true);
  assert.equal(scene.masteryBonusPool.verifyInvariants(), true);

  // 3. WaveDirector zero-listener guard skips payload allocation/emission when 0 listeners are attached
  const wd = new WaveDirector();
  assert.equal(wd.hasAnyListener('wave-started'), false);
  assert.equal(wd.hasAnyListener('crisis-resolved'), false);
  let emitCalls = 0;
  const origEmit = wd.emit.bind(wd);
  wd.emit = (ev, payload) => {
    emitCalls++;
    return origEmit(ev, payload);
  };
  wd.startWave(4); // Crisis wave
  wd.completeWave();
  wd.failWave('test');
  assert.equal(emitCalls, 0, 'WaveDirector must skip emit calls and payload object allocations when 0 listeners exist');

  const unsub = wd.on('wave-started', () => {});
  assert.equal(wd.hasAnyListener('wave-started'), true);
  wd.startWave(5);
  assert.equal(emitCalls, 1, 'WaveDirector must emit normally once a listener is registered');
  unsub();
  assert.equal(wd.hasAnyListener('wave-started'), false);
  wd.destroy();

  scene.shutdown();
});

test('Cycle 58.2: Mid-run perks-updated sugar_coating anti-refill exploit isolation & genuine tier-upgrade delta grant', () => {
  const { scene, gameEmitter } = createStatefulGameSceneHarness();
  scene.appliedPerkBonuses = PerkTreeManager.calculateAppliedBonuses({ sugar_coating: 2 });
  scene.init();
  scene.create();
  clearInteriorArena(scene);

  assert.equal(scene.shieldCharges, 2);
  assert.equal(scene.maxShields, 2);

  // Spend both starting Bubble Shields in combat via playerDie()
  scene.isInvulnerable = false;
  scene.playerDie();
  assert.equal(scene.shieldCharges, 1);
  scene.isInvulnerable = false;
  scene.playerDie();
  assert.equal(scene.shieldCharges, 0);
  assert.equal(scene.hasShield, false);

  // Buy an unrelated perk mid-run (sweet_tooth: 1) while sugar_coating remains 2:
  // Spent starting shields MUST NOT magically refill!
  gameEmitter.emit('perks-updated', { sugar_coating: 2, sweet_tooth: 1 });
  assert.equal(scene.shieldCharges, 0, 'Buying an unrelated perk mid-run must NOT refill spent sugar_coating shields');
  assert.equal(scene.hasShield, false);
  assert.equal(scene.maxShields, 2);

  // Now simulate starting a new run with sugar_coating: 1, spending that 1 shield, then genuinely upgrading sugar_coating 1 -> 2 mid-run
  scene.appliedPerkBonuses = PerkTreeManager.calculateAppliedBonuses({ sugar_coating: 1 });
  scene.shutdown();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  assert.equal(scene.shieldCharges, 1);
  assert.equal(scene.maxShields, 1);

  scene.isInvulnerable = false;
  scene.playerDie();
  assert.equal(scene.shieldCharges, 0);

  // Upgrade sugar_coating from Level 1 -> Level 2 mid-run: grants ONLY the +1 newly unlocked shield tier!
  gameEmitter.emit('perks-updated', { sugar_coating: 2 });
  assert.equal(scene.maxShields, 2);
  assert.equal(scene.shieldCharges, 1, 'Upgrading sugar_coating 1 -> 2 after spending tier-1 shield must grant only +1 delta');
  assert.equal(scene.hasShield, true);

  scene.shutdown();
});

test('Cycle 58.3: SteamToyTitanBoss Mallet Slam single-hit checksum persistence & cardinal wall-safe single-knockback bomb slide', () => {
  const { scene, gameEmitter } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);

  scene.startBossEncounter('steam_toy_titan');
  assert.ok(scene.activeBoss instanceof SteamToyTitanBoss);
  const titan = scene.activeBoss;
  titan.bossState = BossState.PHASE_2;

  // 1. Place player inside Mallet Slam outer shockwave ring (dist=90px, outside 56px boss body contact, inside 120px slam)
  scene.hasShield = true;
  scene.shieldCharges = 2;
  scene.maxShields = 2;
  scene.isInvulnerable = false;
  scene.player.setPosition(390, 260);
  titan.executeMalletSlam(300, 260);
  assert.equal(titan.malletImpactActive, true);
  assert.equal(titan.malletPlayerHit, false);

  scene.update(scene.time.now, 16);
  assert.equal(scene.shieldCharges, 1, 'First frame of mallet slam consumes 1 shield');
  assert.equal(titan.malletPlayerHit, true, 'malletPlayerHit must latch true after hitting player');

  // Even if invulnerability cleared early before 400ms shockwave ends, same slam cannot hit a second time!
  scene.isInvulnerable = false;
  scene.shieldInvulnerableUntil = 0;
  scene.update(scene.time.now + 20, 16);
  assert.equal(scene.shieldCharges, 1, 'Same mallet slam must never double-hit player');

  // 2. Save & resume mid-slam with GameStatePersistence checksum verification -> malletPlayerHit stays true!
  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());
  const snapshot = scene.captureRunState('manual');
  assert.equal(snapshot.activeBoss?.malletPlayerHit, true);
  assert.ok(persistence.saveRunState(snapshot)?.checksum);
  const loaded = persistence.loadRunState();
  assert.ok(loaded);

  gameEmitter.emit('resume-run-state', loaded);
  assert.ok(scene.activeBoss instanceof SteamToyTitanBoss);
  assert.equal(scene.activeBoss.malletImpactActive, true);
  assert.equal(scene.activeBoss.malletPlayerHit, true, 'Restored Titan slam must preserve malletPlayerHit=true');
  scene.isInvulnerable = false;
  scene.shieldInvulnerableUntil = 0;
  scene.player.setPosition(390, 260);
  scene.update(scene.time.now + 40, 16);
  assert.equal(scene.shieldCharges, 1, 'Resumed Titan slam must not hit player again');

  // 3. Cardinal wall-safe fallback & single-knockback-per-slam on bombs:
  // Place bomb at (r=3, c=4): note (r=2, c=4) is an indestructible even-even PILLAR wall!
  // Slam at (r=4, c=5) -> dx = -40, dy = -60 (primary axis is UP into (2,4) pillar, secondary axis is LEFT into open (3,3)!)
  scene.player.setPosition(1 * TILE_SIZE + 20, 11 * TILE_SIZE + 20);
  assert.equal(scene.map[2][4], TILE_WALL, '(2,4) is an interior pillar wall');
  assert.equal(scene.map[3][3], TILE_EMPTY, '(3,3) is an open corridor');
  scene.maxBombs = 4;
  scene.player.setPosition(4 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.placeBomb();
  scene.player.setPosition(1 * TILE_SIZE + 20, 11 * TILE_SIZE + 20);
  const placedBomb = scene.bombs.getChildren().find((b) => b.active);
  assert.ok(placedBomb);

  scene.activeBoss.executeMalletSlam(5 * TILE_SIZE + 20, 4 * TILE_SIZE + 30); // dx=-40, dy=-50 => |vy| > |vx|
  scene.update(scene.time.now + 60, 16);

  assert.equal(placedBomb.getData('isSliding'), true, 'Bomb must slide along open secondary cardinal axis');
  const slideDir = placedBomb.getData('slideDir');
  assert.equal(slideDir.x, -1, 'Blocked upward pillar (2,4) must fall back to open westward corridor (-1, 0)');
  assert.equal(slideDir.y, 0);

  // Stop the bomb mid-slam (simulating hitting a soft block at (3,2)) while malletImpactActive is still true:
  // Same slam ID must NOT re-launch the bomb on the next frame!
  placedBomb.setData('isSliding', false);
  placedBomb.setVelocity(0, 0);
  scene.update(scene.time.now + 80, 16);
  assert.equal(placedBomb.getData('isSliding'), false, 'Same mallet slam must not repeatedly re-knock a stopped bomb');

  scene.shutdown();
});

test('Cycle 58.4: Quantum Entangled Ghost LANDMINE & REMOTE_BOMB save/resume parity + Cluster Sub-Bomb slot integrity', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);

  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());

  // 1. Quantum Entangled Ghost REMOTE_BOMB survives save/resume and detonates via detonateRemoteBombs()
  scene.maxBombs = 6;
  scene.activeBombType = 'REMOTE_BOMB';
  scene.dynamicHazard.start('OUTBREAK');
  const spireA = scene.dynamicHazard.spires[0];
  const spireB = scene.dynamicHazard.spires[1];
  scene.player.setPosition(spireA.c * TILE_SIZE + 20, spireA.r * TILE_SIZE + 20);
  scene.placeBomb();
  scene.player.setPosition(1 * TILE_SIZE + 20, 11 * TILE_SIZE + 20);

  const snapRemote = scene.captureRunState('manual');
  assert.ok(persistence.saveRunState(snapRemote)?.checksum);
  gameEmitter.emit('resume-run-state', persistence.loadRunState());

  const restoredRemoteBombs = scene.bombs.getChildren().filter((b) => b.active);
  assert.equal(restoredRemoteBombs.length, 2);
  const restoredGhostRemote = restoredRemoteBombs.find((b) => b.getData('isGhostBomb'));
  assert.ok(restoredGhostRemote);
  assert.equal(restoredGhostRemote.getData('isRemoteBomb'), true, 'Restored Ghost REMOTE_BOMB must retain isRemoteBomb=true');

  const detonatedCount = scene.detonateRemoteBombs();
  assert.ok(detonatedCount >= 1);
  assert.equal(scene.bombs.getChildren().filter((b) => b.active).length, 0, 'Both primary & ghost REMOTE_BOMB must detonate');
  assert.equal(scene.activeBombs, 0);

  // 2. Quantum Entangled Ghost LANDMINE arms after 400ms, survives save/resume, and proximity-detonates on enemy contact
  advanceTimers(1000);
  scene.releaseAllActiveExplosions();
  scene.activeBombType = 'LANDMINE';
  scene.player.setPosition(spireA.c * TILE_SIZE + 20, spireA.r * TILE_SIZE + 20);
  scene.placeBomb();
  scene.player.setPosition(1 * TILE_SIZE + 20, 11 * TILE_SIZE + 20);

  const liveMines = scene.bombs.getChildren().filter((b) => b.active);
  assert.equal(liveMines.length, 2);
  const ghostMine = liveMines.find((b) => b.getData('isGhostBomb'));
  assert.ok(ghostMine);
  assert.equal(ghostMine.getData('isLandmine'), true, 'Entangled Ghost LANDMINE must set isLandmine=true');

  // Advance 450ms to arm both mines, save & restore, then place an enemy on Paired Spire B!
  advanceTimers(450);
  scene.update(scene.time.now, 16);
  const snapMine = scene.captureRunState('manual');
  assert.ok(persistence.saveRunState(snapMine)?.checksum);
  gameEmitter.emit('resume-run-state', persistence.loadRunState());

  const restoredGhostMine = scene.bombs.getChildren().find((b) => b.active && b.getData('isGhostBomb'));
  assert.ok(restoredGhostMine);
  assert.equal(restoredGhostMine.getData('isLandmine'), true);
  assert.equal(restoredGhostMine.getData('landmineArmed'), true);
  assert.equal(restoredGhostMine.alpha, 0.28, 'Armed Ghost LANDMINE must restore stealth 0.28 alpha');

  const victim = new ChaserEnemy(scene, spireB.c * TILE_SIZE + 20, spireB.r * TILE_SIZE + 20);
  scene.enemies.add(victim);
  scene.update(scene.time.now + 16, 16);
  assert.equal(restoredGhostMine.active, false, 'Enemy stepping on restored Ghost LANDMINE must trigger proximity detonation');

  // 3. Partial save with isClusterSubBomb=true (and omitted isGhostBomb) must NOT increment scene.activeBombs
  const baseSnap = scene.captureRunState('manual');
  baseSnap.activeBombs = [
    {
      id: 'cluster_99',
      x: 5 * TILE_SIZE + 20,
      y: 5 * TILE_SIZE + 20,
      row: 5,
      col: 5,
      fuseRemainingMs: 350,
      power: 1,
      owner: 'player',
      bombType: 'REGULAR',
      isClusterSubBomb: true,
    },
  ];
  gameEmitter.emit('resume-run-state', baseSnap);
  assert.equal(scene.activeBombs, 0, 'Restored cluster sub-bomb must never consume player activeBombs capacity');
  advanceTimers(400);
  assert.equal(scene.activeBombs, 0);

  scene.shutdown();
});

test('Cycle 58.5: Entity defaultIntentGlyph stun/taunt recovery, GummyBearBoss cub link isolation, & 10,000-Frame Zero-GC Chaos Soak', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);

  // 1. Verify stun & taunt recovery restores defaultIntentGlyph across all archetypes (and clears on Chaser)
  const entitiesWithDefaults = [
    [new TankEnemy(scene, 100, 100), '🛡️'],
    [new GhostEnemy(scene, 140, 100), '👻'],
    [new SplitterEnemy(scene, 180, 100), '🟢'],
    [new MiniSplitterEnemy(scene, 220, 100), '🟢'],
    [new MiniBomberAlly(scene, 100, 140), '🛡️'],
    [new PetDroneAlly(scene, 140, 140), '🚁'],
    [new ShieldGuardAlly(scene, 180, 140), '🛡️'],
    [new MerchantNPC(scene, 220, 140), '🛒'],
    [new CritterNPC(scene, 260, 140), '🐾'],
  ];
  const chaser = new ChaserEnemy(scene, 300, 100);
  const dummyTaunter = new ShieldGuardAlly(scene, 300, 140);

  for (const [ent, expectedGlyph] of entitiesWithDefaults) {
    ent.applyStun(500, 1000);
    assert.equal(ent.overheadUI.intentGlyph, '💫');
    ent.updateEntity(16, 1600);
    assert.equal(ent.isStunned, false);
    assert.equal(
      ent.overheadUI.intentGlyph,
      expectedGlyph,
      `${ent.entityName} must restore ${expectedGlyph} after stun expires`
    );

    // Also test Aegis taunt ('💢') expiry restoration
    ent.tauntTarget = dummyTaunter;
    ent.tauntedUntil = 2000;
    ent.overheadUI.setIntent('💢', true);
    ent.updateEntity(16, 2100);
    assert.equal(ent.tauntTarget, null);
    assert.equal(
      ent.overheadUI.intentGlyph,
      expectedGlyph,
      `${ent.entityName} must restore ${expectedGlyph} after taunt expires`
    );
  }

  chaser.applyStun(500, 1000);
  assert.equal(chaser.overheadUI.intentGlyph, '💫');
  chaser.updateEntity(16, 1600);
  assert.equal(chaser.overheadUI.isIntentVisible, false, 'Chaser without passive glyph must hide intent after stun');

  for (const [ent] of entitiesWithDefaults) ent.destroy();
  chaser.destroy();
  dummyTaunter.destroy();

  // 2. GummyBearBoss save/resume cub link isolation (activeCubCount=0 must not hijack green Splitter minis) & dismissBoss tint restore
  scene.startBossEncounter('gummy_bear');
  assert.ok(scene.activeBoss instanceof GummyBearBoss);
  scene.activeBoss.activeCubCount = 0;
  const wildMini = new MiniSplitterEnemy(scene, 220, 220);
  scene.enemies.add(wildMini);
  assert.equal(wildMini.tint, 0x84cc16);

  const gummySnap = scene.captureRunState('manual');
  assert.equal(gummySnap.activeBoss?.activeCubCount, 0);
  gameEmitter.emit('resume-run-state', gummySnap);

  const restoredWildMini = scene.enemies.getChildren().find((e) => e.active && e instanceof MiniSplitterEnemy);
  assert.ok(restoredWildMini);
  assert.equal(restoredWildMini.bossOwnerRef, null, 'activeCubCount=0 must not hijack unrelated Splitter mini-slimes');
  assert.equal(restoredWildMini.tint, 0x84cc16, 'Unrelated Splitter mini-slime must keep 0x84cc16 lime tint');

  // Link a genuine Gummy Cub (0xf43f5e) and dismissBoss -> cub detaches AND restores 0x84cc16 lime tint!
  restoredWildMini.bossOwnerRef = scene.activeBoss;
  restoredWildMini.setTint(0xf43f5e);
  scene.dismissBoss();
  assert.equal(restoredWildMini.bossOwnerRef, null);
  assert.equal(restoredWildMini.tint, 0x84cc16, 'dismissBoss must restore standard 0x84cc16 tint on detached cubs');

  // 3. 10,000-Frame Zero-GC Chaos Soak across activeBuffPool, masteryBonusPool, Titan slams, & entangled mines
  scene.enemies.clear(true, true);
  scene.releaseAllActiveExplosions();
  scene.clearPoisonMist();

  const initialCaps = {
    buff: scene.activeBuffPool.capacity,
    mastery: scene.masteryBonusPool.capacity,
    rect: scene.rectPool.capacity,
    circle: scene.circlePool.capacity,
    sprite: scene.spritePool.capacity,
    shadow: scene.shadowPool.capacity,
    proj: scene.bossAttackManager.projectilePool.capacity,
    shock: scene.bossAttackManager.shockwavePool.capacity,
    tele: scene.bossAttackManager.telegraphPool.capacity,
  };

  scene.startBossEncounter('steam_toy_titan');
  scene.activeBoss.bossState = BossState.PHASE_2;
  scene.startCrisisMode(CrisisType.SOLAR_FLARES);
  scene.crisisManager.getActiveCrisis()?.setStage(CrisisStage.OUTBREAK);

  for (let frame = 0; frame < 10000; frame++) {
    const dt = 16.67;
    if (frame % 200 === 0) {
      scene.grantThermalBreak();
      scene.collectItem('SPEED_SURGE', scene.player.x, scene.player.y);
    } else if (frame % 200 === 100) {
      scene.isInvulnerable = false;
      scene.shieldInvulnerableUntil = 0;
      scene.applyStaticShock();
      scene.applyNeurotoxin();
    }
    if (frame % 300 === 0) {
      scene.bossAttackManager.spawnProjectile(BossProjectileType.GEAR_SHARD, 300, 260, 80, -70, 10, 800, 1);
      scene.bossAttackManager.spawnShockwave(300, 260, 140, 260, 1);
    }
    advanceTimers(dt);
    scene.update(scene.time.now, dt);
  }

  scene.stopCrisisMode();
  scene.dismissBoss();
  advanceTimers(10000);
  scene.update(scene.time.now, 10000);
  scene.releaseAllActiveExplosions();
  scene.bossAttackManager.resetAll();
  scene.floatingTextManager.reset();

  assert.equal(scene.activeBuffPool.activeCount, 0);
  assert.equal(scene.masteryBonusPool.activeCount, 0);
  assert.equal(scene.activeBuffPool.verifyInvariants(), true);
  assert.equal(scene.masteryBonusPool.verifyInvariants(), true);
  assert.equal(scene.rectPool.verifyInvariants(), true);
  assert.equal(scene.circlePool.verifyInvariants(), true);
  assert.equal(scene.spritePool.verifyInvariants(), true);
  assert.equal(scene.shadowPool.verifyInvariants(), true);
  assert.equal(scene.bossAttackManager.projectilePool.verifyInvariants(), true);
  assert.equal(scene.bossAttackManager.shockwavePool.verifyInvariants(), true);
  assert.equal(scene.bossAttackManager.telegraphPool.verifyInvariants(), true);

  assert.equal(scene.activeBuffPool.capacity, initialCaps.buff);
  assert.equal(scene.masteryBonusPool.capacity, initialCaps.mastery);
  assert.equal(scene.rectPool.capacity, initialCaps.rect);
  assert.equal(scene.circlePool.capacity, initialCaps.circle);
  assert.equal(scene.spritePool.capacity, initialCaps.sprite);
  assert.equal(scene.shadowPool.capacity, initialCaps.shadow);
  assert.equal(scene.bossAttackManager.projectilePool.capacity, initialCaps.proj);
  assert.equal(scene.bossAttackManager.shockwavePool.capacity, initialCaps.shock);
  assert.equal(scene.bossAttackManager.telegraphPool.capacity, initialCaps.tele);

  scene.shutdown();
});
