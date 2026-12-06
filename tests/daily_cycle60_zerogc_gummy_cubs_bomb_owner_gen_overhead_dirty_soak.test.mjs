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
  BomberEnemy,
  MiniSplitterEnemy,
  MiniBomberAlly,
  EnemyState,
  OverheadUI,
} = await import('../src/game/entities/index.ts');
const { OverheadUIManager } = await import('../src/game/ui/OverheadUIManager.ts');
const {
  ROWS,
  COLS,
  TILE_SIZE,
  TILE_EMPTY,
  TILE_WALL,
} = await import('../src/game/pathfinding.ts');
const {
  PerkTreeManager,
} = await import('../src/game/progression/index.ts');
const {
  GummyBearBoss,
  SteamToyTitanBoss,
  BossState,
} = await import('../src/game/bosses/index.ts');
const {
  simulateBombKickSlide,
  rollItemDrop,
  createInitialPlayerStats,
} = await import('../src/game/gameplay_mechanics.ts');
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

function createOpenCorridorMap(scene) {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      scene.map[r][c] = r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1 ? TILE_WALL : TILE_EMPTY;
    }
  }
  if (scene.walls) {
    scene.releaseGroupAoShadows(scene.walls);
    scene.walls.clear(true, true);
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
        if (tw.yoyo && !tw._yoyoFired && tw._elapsedMs >= tw.duration) {
          tw._yoyoFired = true;
          if (typeof tw.onYoyo === 'function') tw.onYoyo(tw);
        }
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
          if (typeof this.onComplete === 'function') this.onComplete(this);
        },
      };
      activeTweens.add(tw);
      return tw;
    },
    chain: (cfg = {}) => scene.tweens.add(cfg),
    addCounter: (cfg = {}) => scene.tweens.add(cfg),
    killTweensOf: (target) => {
      for (const tw of Array.from(activeTweens)) {
        const targets = Array.isArray(tw.targets) ? tw.targets : [tw.targets];
        if (targets.includes(target)) {
          tw.stop();
        }
      }
    },
    killAll: () => {
      for (const tw of Array.from(activeTweens)) {
        tw.stop();
      }
      activeTweens.clear();
    },
  };

  const makeStatefulObject = (kind = 'sprite') => {
    const dataStore = new Map();
    const eventBus = new EventEmitter();
    const obj = {
      kind,
      x: 0,
      y: 0,
      width: 32,
      height: 32,
      displayWidth: 32,
      displayHeight: 32,
      scaleX: 1,
      scaleY: 1,
      alpha: 1,
      angle: 0,
      rotation: 0,
      depth: 0,
      tint: null,
      visible: true,
      active: true,
      texture: { key: '' },
      frame: { name: 0 },
      scene,
      setData(k, v) {
        dataStore.set(k, v);
        return this;
      },
      getData(k) {
        return dataStore.get(k);
      },
      setActive(v) {
        this.active = Boolean(v);
        return this;
      },
      setVisible(v) {
        this.visible = Boolean(v);
        return this;
      },
      setPosition(nx = 0, ny = 0) {
        this.x = nx;
        this.y = ny;
        if (this.body) {
          this.body.x = nx - (this.body.halfWidth || 16);
          this.body.y = ny - (this.body.halfHeight || 16);
          this.body.center.x = nx;
          this.body.center.y = ny;
        }
        return this;
      },
      setScale(sx = 1, sy = sx) {
        this.scaleX = sx;
        this.scaleY = sy;
        return this;
      },
      setDisplaySize(w, h) {
        this.displayWidth = w;
        this.displayHeight = h;
        return this;
      },
      setSize(w, h) {
        this.width = w;
        this.height = h;
        return this;
      },
      setOrigin() {
        return this;
      },
      setDepth(d) {
        this.depth = d;
        return this;
      },
      setAlpha(a = 1) {
        this.alpha = a;
        return this;
      },
      setAngle(deg = 0) {
        this.angle = deg;
        return this;
      },
      setRotation(r = 0) {
        this.rotation = r;
        return this;
      },
      setBlendMode() {
        return this;
      },
      setScrollFactor() {
        return this;
      },
      setTint(t) {
        this.tint = t;
        return this;
      },
      clearTint() {
        this.tint = null;
        return this;
      },
      setTexture(key, frame) {
        this.texture = { key };
        if (frame !== undefined) this.frame = { name: frame };
        return this;
      },
      setFrame(frame) {
        this.frame = { name: frame };
        return this;
      },
      setCrop() {
        return this;
      },
      setInteractive() {
        return this;
      },
      disableInteractive() {
        return this;
      },
      setImmovable(v = true) {
        if (this.body) this.body.immovable = v;
        return this;
      },
      setPushable() {
        return this;
      },
      setCollideWorldBounds() {
        return this;
      },
      setVelocity(vx = 0, vy = 0) {
        if (this.body) this.body.setVelocity(vx, vy);
        return this;
      },
      setVelocityX(vx = 0) {
        if (this.body) this.body.velocity.x = vx;
        return this;
      },
      setVelocityY(vy = 0) {
        if (this.body) this.body.velocity.y = vy;
        return this;
      },
      enableBody(_reset, x, y, enableGameObject, showGameObject) {
        if (typeof x === 'number' && typeof y === 'number') this.setPosition(x, y);
        if (enableGameObject !== undefined) this.active = enableGameObject;
        if (showGameObject !== undefined) this.visible = showGameObject;
        if (this.body) {
          this.body.enable = true;
          this.body.checkCollision.none = false;
        }
        return this;
      },
      disableBody(disableGameObject = false, hideGameObject = false) {
        if (disableGameObject) this.active = false;
        if (hideGameObject) this.visible = false;
        if (this.body) {
          this.body.enable = false;
          this.body.setVelocity(0, 0);
        }
        return this;
      },
      refreshBody() {
        return this;
      },
      setRadius(r) {
        this.radius = r;
        return this;
      },
      setFillStyle(color, alpha = 1) {
        this.fillColor = color;
        this.fillAlpha = alpha;
        return this;
      },
      setStrokeStyle(lineWidth, color, alpha = 1) {
        this.lineWidth = lineWidth;
        this.strokeColor = color;
        this.strokeAlpha = alpha;
        return this;
      },
      setText(t) {
        this.text = String(t);
        return this;
      },
      setStyle() {
        return this;
      },
      setColor(c) {
        this.color = c;
        return this;
      },
      setFontSize() {
        return this;
      },
      clear() {
        return this;
      },
      fillStyle() {
        return this;
      },
      lineStyle() {
        return this;
      },
      fillRect() {
        return this;
      },
      strokeRect() {
        return this;
      },
      fillCircle() {
        return this;
      },
      strokeCircle() {
        return this;
      },
      fillEllipse() {
        return this;
      },
      strokeEllipse() {
        return this;
      },
      fillTriangle() {
        return this;
      },
      strokeTriangle() {
        return this;
      },
      fillRoundedRect() {
        return this;
      },
      strokeRoundedRect() {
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
      lineBetween() {
        return this;
      },
      closePath() {
        return this;
      },
      strokePath() {
        return this;
      },
      fillPath() {
        return this;
      },
      arc() {
        return this;
      },
      slice() {
        return this;
      },
      save() {
        return this;
      },
      restore() {
        return this;
      },
      translateCanvas() {
        return this;
      },
      scaleCanvas() {
        return this;
      },
      rotateCanvas() {
        return this;
      },
      anims: {
        currentAnim: null,
        isPlaying: false,
        play(key) {
          this.currentAnim = { key };
          this.isPlaying = true;
          return obj;
        },
        stop() {
          this.isPlaying = false;
          return obj;
        },
      },
      on(ev, fn) {
        eventBus.on(ev, fn);
        return this;
      },
      once(ev, fn) {
        eventBus.once(ev, fn);
        return this;
      },
      off(ev, fn) {
        eventBus.off(ev, fn);
        return this;
      },
      emit(ev, ...args) {
        return eventBus.emit(ev, ...args);
      },
      removeAllListeners() {
        eventBus.removeAllListeners();
        return this;
      },
      destroy() {
        this.active = false;
        this.visible = false;
        eventBus.emit('destroy', this);
        eventBus.removeAllListeners();
      },
    };
    obj.body = {
      x: 0,
      y: 0,
      width: 32,
      height: 32,
      halfWidth: 16,
      halfHeight: 16,
      offset: { x: 0, y: 0 },
      center: { x: 0, y: 0 },
      position: { x: 0, y: 0 },
      velocity: { x: 0, y: 0 },
      enable: true,
      immovable: false,
      moves: true,
      blocked: { none: true, up: false, down: false, left: false, right: false },
      touching: { none: true, up: false, down: false, left: false, right: false },
      checkCollision: { none: false, up: true, down: true, left: true, right: true },
      setSize(w, h) {
        this.width = w;
        this.height = h;
        this.halfWidth = w / 2;
        this.halfHeight = h / 2;
        return this;
      },
      setOffset(ox, oy) {
        this.offset.x = ox;
        this.offset.y = oy;
        return this;
      },
      setCircle(r, ox = 0, oy = 0) {
        this.width = r * 2;
        this.height = r * 2;
        this.halfWidth = r;
        this.halfHeight = r;
        this.offset.x = ox;
        this.offset.y = oy;
        return this;
      },
      setImmovable(v = true) {
        this.immovable = v;
        return this;
      },
      setAllowGravity() {
        return this;
      },
      setCollideWorldBounds() {
        return this;
      },
      setVelocity(vx = 0, vy = 0) {
        this.velocity.x = vx;
        this.velocity.y = vy;
        return this;
      },
      setVelocityX(vx = 0) {
        this.velocity.x = vx;
        return this;
      },
      setVelocityY(vy = 0) {
        this.velocity.y = vy;
        return this;
      },
      reset(rx, ry) {
        obj.x = rx;
        obj.y = ry;
        this.x = rx - this.halfWidth;
        this.y = ry - this.halfHeight;
        this.position.x = this.x;
        this.position.y = this.y;
        this.center.x = rx;
        this.center.y = ry;
        this.velocity.x = 0;
        this.velocity.y = 0;
      },
      updateFromGameObject() {
        this.x = obj.x - this.halfWidth;
        this.y = obj.y - this.halfHeight;
        this.center.x = obj.x;
        this.center.y = obj.y;
      },
      stop() {
        this.velocity.x = 0;
        this.velocity.y = 0;
      },
      destroy() {},
    };
    return obj;
  };

  const createGroup = () => {
    const children = [];
    return {
      children: {
        entries: children,
        iterate: (fn) => {
          for (let i = 0; i < children.length; i++) fn(children[i]);
        },
        size: 0,
      },
      getChildren: () => children,
      getLength: () => children.length,
      countActive: (val = true) => children.filter((c) => Boolean(c?.active) === val).length,
      add(item) {
        if (!children.includes(item)) {
          if (!item.body) {
            item.body = makeStatefulObject('body').body;
            item.body.reset(item.x ?? 0, item.y ?? 0);
          }
          children.push(item);
        }
        return item;
      },
      remove(item, removeFromScene = false, destroyChild = false) {
        const idx = children.indexOf(item);
        if (idx !== -1) children.splice(idx, 1);
        if (destroyChild && typeof item?.destroy === 'function') item.destroy();
        void removeFromScene;
        return this;
      },
      create(gx = 0, gy = 0, key = '') {
        const sp = makeStatefulObject('sprite');
        sp.setPosition(gx, gy);
        sp.body.reset(gx, gy);
        sp.setTexture(key);
        children.push(sp);
        return sp;
      },
      get(gx = 0, gy = 0, key = '') {
        for (let i = 0; i < children.length; i++) {
          const c = children[i];
          if (c && !c.active) {
            c.setActive(true).setVisible(true);
            c.setPosition(gx, gy);
            c.body?.reset?.(gx, gy);
            if (key) c.setTexture(key);
            return c;
          }
        }
        return this.create(gx, gy, key);
      },
      clear(_removeFromScene = false, destroyChildren = false) {
        if (destroyChildren) {
          for (const c of [...children]) {
            if (typeof c?.destroy === 'function') c.destroy();
          }
        }
        children.length = 0;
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

test('Cycle 60.1: GummyBearBoss save/resume isolates crimson boss cubs from wild Splitter mini-slimes & reconciles empty activeEntities without cub soft-lock', () => {
  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());

  const h1 = createStatefulGameSceneHarness();
  h1.scene.init();
  h1.scene.create();
  createOpenCorridorMap(h1.scene);
  h1.scene.enemies.clear(true, true);
  h1.scene.allies.clear(true, true);
  h1.scene.neutrals.clear(true, true);

  // Spawn 2 regular green Splitter mini-slimes FIRST in the enemies group
  const wildMiniA = new MiniSplitterEnemy(h1.scene, 2 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);
  const wildMiniB = new MiniSplitterEnemy(h1.scene, 3 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);
  wildMiniA.archetype = 'SPLITTER_MINI';
  wildMiniB.archetype = 'SPLITTER_MINI';
  h1.scene.enemies.add(wildMiniA);
  h1.scene.enemies.add(wildMiniB);

  // Start GummyBearBoss and spawn 2 genuine crimson cubs AFTER the wild minis
  h1.scene.startBossEncounter('king_gummy_bear');
  assert.ok(h1.scene.activeBoss instanceof GummyBearBoss);
  const gummy1 = h1.scene.activeBoss;
  gummy1.x = 7 * TILE_SIZE + 20;
  gummy1.y = 6 * TILE_SIZE + 20;
  gummy1.activeCubCount = 2;
  h1.scene.spawnGummyBossCubs(gummy1, 2);
  assert.equal(gummy1.activeCubCount, 2);

  const snapMixed = h1.scene.captureRunState('quota_429');
  const flaggedMinions = snapMixed.activeEntities.filter((e) => e.isBossMinion === true);
  const unflaggedMinis = snapMixed.activeEntities.filter((e) => !e.isBossMinion);
  assert.equal(flaggedMinions.length, 2, 'Only genuine Gummy cubs must serialize isBossMinion: true');
  assert.equal(unflaggedMinis.length, 2, 'Wild Splitter mini-slimes must omit isBossMinion');

  const { checksum: _unused, ...snapPayload } = snapMixed;
  void _unused;
  persistence.saveRunState(snapPayload);
  const loadedMixed = persistence.loadRunState();
  assert.ok(loadedMixed, 'Mixed Gummy + wild mini-slime snapshot must pass FNV-1a checksum validation');

  const h2 = createStatefulGameSceneHarness();
  h2.scene.init();
  h2.scene.create();
  h2.scene.onResumeRunState(loadedMixed);
  assert.ok(h2.scene.activeBoss instanceof GummyBearBoss);
  const gummy2 = h2.scene.activeBoss;
  assert.equal(gummy2.activeCubCount, 2);

  const restoredMinis = h2.scene.enemies
    .getChildren()
    .filter((e) => e.active && e instanceof MiniSplitterEnemy);
  assert.equal(restoredMinis.length, 4);

  const restoredWild = restoredMinis.filter((e) => e.bossOwnerRef === null);
  const restoredCubs = restoredMinis.filter((e) => e.bossOwnerRef === gummy2);
  assert.equal(restoredWild.length, 2, 'Wild Splitter mini-slimes must never be hijacked into boss cubs');
  assert.equal(restoredCubs.length, 2, 'Genuine Gummy cubs must re-link bossOwnerRef to GummyBearBoss');
  for (const wm of restoredWild) {
    assert.equal(wm.tint, 0x84cc16, 'Wild Splitter mini-slime must preserve 0x84cc16 lime tint');
  }
  for (const cub of restoredCubs) {
    assert.equal(cub.tint, 0xf43f5e, 'Genuine Gummy cub must restore 0xf43f5e crimson tint');
  }

  // Killing a wild mini must NOT decrement GummyBearBoss.activeCubCount; killing a boss cub MUST decrement it!
  restoredWild[0].takeDamage(10, 'player', 2000);
  assert.equal(gummy2.activeCubCount, 2, 'Defeating a wild Splitter mini must leave activeCubCount untouched');
  restoredCubs[0].takeDamage(10, 'player', 2100);
  assert.equal(gummy2.activeCubCount, 1, 'Defeating a restored Gummy cub must decrement activeCubCount');

  // Empty activeEntities snapshot with stale activeCubCount=4 must reconcile to 0 (preventing permanent spawn soft-lock)
  const staleEmptySnap = {
    ...loadedMixed,
    activeEntities: [],
    activeBoss: {
      ...loadedMixed.activeBoss,
      activeCubCount: 4,
    },
  };
  h2.scene.onResumeRunState(staleEmptySnap);
  assert.ok(h2.scene.activeBoss instanceof GummyBearBoss);
  assert.equal(
    h2.scene.activeBoss.activeCubCount,
    0,
    'Empty activeEntities must reconcile activeCubCount to 0 so GummyBearBoss is never soft-locked from spawning cubs'
  );

  // Legacy snapshot compatibility (no isBossMinion field present on SPLITTER_MINI entries)
  const legacySnap = {
    ...loadedMixed,
    activeEntities: flaggedMinions.map(({ isBossMinion: _drop, ...rest }) => {
      void _drop;
      return rest;
    }),
    activeBoss: {
      ...loadedMixed.activeBoss,
      activeCubCount: 2,
    },
  };
  h2.scene.onResumeRunState(legacySnap);
  assert.equal(h2.scene.activeBoss.activeCubCount, 2, 'Legacy snapshots without isBossMinion must still link cubs');

  h1.scene.shutdown();
  h2.scene.shutdown();
});

test('Cycle 60.2: Pooled BaseEntity spawnGeneration isolates revived BomberEnemy, ChaserEnemy & MiniBomberAlly from prior-life bombs & skips wasted lethal hit tweens', () => {
  const { scene, activeTweens } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  createOpenCorridorMap(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.bombs.clear(true, true);

  // 1. BomberEnemy: plant bomb in generation 1 -> die -> revive in generation 2 -> plant new bomb -> detonate gen-1 bomb
  const bomber = new BomberEnemy(scene, 4 * TILE_SIZE + 20, 4 * TILE_SIZE + 20);
  scene.enemies.add(bomber);
  const gen1 = bomber.spawnGeneration;

  assert.equal(scene.placeEnemyBomb(bomber, 4, 4, 2, 5000), true);
  bomber.activeBombs = 1;
  bomber.changeState(EnemyState.EVADING);
  const gen1Bomb = scene.bombs.getChildren().find((b) => b.active && b.getData('owner') === 'enemy');
  assert.ok(gen1Bomb);
  assert.equal(gen1Bomb.getData('ownerSpawnGen'), gen1);

  // Lethal hit must NOT allocate a wasted i-frame flash tween on `bomber` before `die()` kills it
  let entityFlashTweenCount = 0;
  const origTweenAdd = scene.tweens.add.bind(scene.tweens);
  scene.tweens.add = (cfg = {}) => {
    if (cfg.targets === bomber) entityFlashTweenCount++;
    return origTweenAdd(cfg);
  };
  const died = bomber.takeDamage(999, 'player', scene.time.now);
  scene.tweens.add = origTweenAdd;
  assert.equal(died, true);
  assert.equal(entityFlashTweenCount, 0, 'Lethal BaseEntity.takeDamage must skip wasted i-frame alpha flash tween');

  // Revive same pooled BomberEnemy instance BEFORE gen1Bomb explodes
  bomber.reviveAt(8 * TILE_SIZE + 20, 8 * TILE_SIZE + 20);
  const gen2 = bomber.spawnGeneration;
  assert.ok(gen2 > gen1, 'reviveAt() -> reset() must increment spawnGeneration');
  assert.equal(bomber.activeBombs, 0);

  // Revived bomber plants a new bomb in generation 2 and enters EVADING
  assert.equal(scene.placeEnemyBomb(bomber, 8, 8, 2, 5000), true);
  bomber.activeBombs = 1;
  bomber.changeState(EnemyState.EVADING);
  bomber.escapePath = [{ r: 8, c: 9 }, { r: 8, c: 10 }];
  const gen2Bomb = scene.bombs
    .getChildren()
    .find((b) => b.active && b !== gen1Bomb && b.getData('owner') === 'enemy');
  assert.ok(gen2Bomb);
  assert.equal(gen2Bomb.getData('ownerSpawnGen'), gen2);

  // Detonate old generation-1 bomb: must NOT corrupt revived generation-2 bomber!
  scene.explodeBomb(gen1Bomb, 4, 4);
  assert.equal(bomber.activeBombs, 1, 'Detonating prior-life bomb must NOT decrement revived BomberEnemy.activeBombs');
  assert.equal(bomber.aiState, EnemyState.EVADING, 'Detonating prior-life bomb must NOT cancel revived EVADING state');
  assert.equal(bomber.escapePath.length, 2, 'Detonating prior-life bomb must NOT wipe revived escapePath');

  // Detonate current generation-2 bomb: MUST release capacity and exit EVADING cleanly!
  scene.explodeBomb(gen2Bomb, 8, 8);
  assert.equal(bomber.activeBombs, 0, 'Detonating current-life bomb must decrement activeBombs to 0');
  assert.equal(bomber.aiState, EnemyState.HUNTING);

  // 2. MiniBomberAlly: plant ally bomb in gen 1 -> die -> revive in gen 2 -> plant ally bomb -> disarm gen-1 bomb
  const ally = new MiniBomberAlly(scene, 2 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  scene.allies.add(ally);
  const allyGen1 = ally.spawnGeneration;
  assert.equal(scene.placeAllyBomb(ally, 6, 2, 2), true);
  ally.activeBombs = 1;
  const allyBombGen1 = scene.bombs.getChildren().find((b) => b.active && b.getData('owner') === 'ally');
  assert.ok(allyBombGen1);
  assert.equal(allyBombGen1.getData('ownerSpawnGen'), allyGen1);

  ally.takeDamage(999, 'enemy', scene.time.now + 100);
  ally.reviveAt(10 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  assert.ok(ally.spawnGeneration > allyGen1);

  assert.equal(scene.placeAllyBomb(ally, 6, 10, 2), true);
  ally.activeBombs = 1;
  ally.escapePath = [{ r: 6, c: 11 }];
  const allyBombGen2 = scene.bombs
    .getChildren()
    .find((b) => b.active && b !== allyBombGen1 && b.getData('owner') === 'ally');
  assert.ok(allyBombGen2);

  // EMP disarming old allyBombGen1 must NOT decrement revived ally's activeBombs
  scene.disarmActiveBomb(allyBombGen1);
  assert.equal(ally.activeBombs, 1, 'Disarming prior-life ally bomb must NOT decrement revived MiniBomberAlly.activeBombs');
  assert.equal(ally.escapePath.length, 1);

  // Disarming current allyBombGen2 MUST release capacity
  scene.disarmActiveBomb(allyBombGen2);
  assert.equal(ally.activeBombs, 0);
  assert.equal(ally.escapePath.length, 0);

  // 3. Surviving damage on ChaserEnemy (hp=2) creates flash tween with onStop alpha restoration
  const chaser = new ChaserEnemy(scene, 5 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  chaser.maxHp = 2;
  chaser.hp = 2;
  scene.enemies.add(chaser);
  assert.equal(chaser.takeDamage(1, 'player', scene.time.now + 500), false);
  chaser.setAlpha(0.3);
  scene.tweens.killTweensOf(chaser);
  assert.equal(chaser.alpha, 1.0, 'Killing entity hit-flash tween mid-blink must restore alpha to 1.0 via onStop');

  void activeTweens;
  scene.shutdown();
});

test('Cycle 60.3: OverheadUI setIntent & setAlpha dirty-checking + OverheadUIManager convergence snap eliminate redundant 60 FPS Text/Graphics calls', () => {
  const { scene } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();

  const ui = new OverheadUI(scene, 'Bomber: Fuse', 'enemy', 3);
  assert.ok(ui.indicator);
  assert.ok(ui.nameTag);
  assert.ok(ui.hpGraphics);

  let indicatorSetTextCalls = 0;
  let indicatorSetVisibleCalls = 0;
  let totalSetAlphaCalls = 0;

  const origSetText = ui.indicator.setText.bind(ui.indicator);
  const origSetVis = ui.indicator.setVisible.bind(ui.indicator);
  ui.indicator.setText = (t) => {
    indicatorSetTextCalls++;
    return origSetText(t);
  };
  ui.indicator.setVisible = (v) => {
    indicatorSetVisibleCalls++;
    return origSetVis(v);
  };
  for (const disp of [ui.hpGraphics, ui.nameTag, ui.indicator]) {
    const origAlpha = disp.setAlpha.bind(disp);
    disp.setAlpha = (a) => {
      totalSetAlphaCalls++;
      return origAlpha(a);
    };
  }

  // 600 consecutive frames with identical ('😈', true) intent -> 1 setText & 1 setVisible total!
  for (let f = 0; f < 600; f++) {
    ui.setIntent('😈', true);
  }
  assert.equal(indicatorSetTextCalls, 1, 'Repeated identical setIntent glyph must call Text.setText exactly once');
  assert.equal(indicatorSetVisibleCalls, 1, 'Repeated identical setIntent visibility must call setVisible exactly once');

  // Changing glyph updates text once without touching visibility
  ui.setIntent('💨', true);
  assert.equal(indicatorSetTextCalls, 2);
  assert.equal(indicatorSetVisibleCalls, 1);

  // Toggling setVisible(false) -> setVisible(true) invalidates visibility cache safely
  ui.setVisible(false);
  ui.setIntent('💨', true);
  assert.equal(indicatorSetVisibleCalls, 3);

  // OverheadUIManager convergence snap: once alpha converges to 1.0, subsequent frames issue 0 setAlpha calls
  const manager = new OverheadUIManager(true);
  const entity = { x: 300, y: 300, active: true, isDead: false, overheadUI: ui };
  const player = { x: 300, y: 300 }; // Inside protection bubble -> fades to 0
  manager.update([entity], player, 16.67, true);
  assert.equal(ui.currentAlpha, 0);

  // Move player far away -> alpha lerps back and snaps cleanly to 1.0
  player.x = 40;
  player.y = 40;
  for (let f = 0; f < 120; f++) {
    manager.update([entity], player, 16.67, false);
  }
  assert.equal(ui.currentAlpha, 1.0, 'OverheadUIManager alpha lerp must snap cleanly to targetAlpha');

  const alphaCallsBeforeSteady = totalSetAlphaCalls;
  for (let f = 0; f < 300; f++) {
    manager.update([entity], player, 16.67, false);
  }
  assert.equal(
    totalSetAlphaCalls,
    alphaCallsBeforeSteady,
    'Steady-state converged OverheadUI must issue 0 redundant setAlpha calls across 300 frames'
  );

  ui.destroy();
  manager.destroy();
  scene.shutdown();
});

test('Cycle 60.4: Zero-closure hazard debuff/mastery paths, legacy callback compatibility & zero-Set simulateBombKickSlide / rollItemDrop', () => {
  const { scene, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);

  // Exercise all 9 debuff paths across repeated 60 FPS frames + expiry tint clear
  const debuffFns = [
    ['FROST_CHILL', () => scene.applyFrostChill()],
    ['STATIC_SHOCK', () => scene.applyStaticShock()],
    ['THERMAL_SINGE', () => scene.applyThermalSinge()],
    ['NEUROTOXIN', () => scene.applyNeurotoxin()],
    ['TEMPORAL_DILATION', () => scene.applyTemporalDilation()],
    ['SUNSTROKE', () => scene.applySunstroke()],
    ['COSMIC_DAZE', () => scene.applyCosmicDaze()],
    ['ABYSSAL_UNDERTOW', () => scene.applyHydrostaticDrag()],
    ['PHASE_JITTER', () => scene.applyPhaseJitter(1200)],
  ];

  for (const [buffKey, applyFn] of debuffFns) {
    scene.clearActiveBuffsInPlace();
    scene.isInvulnerable = false;
    scene.shieldInvulnerableUntil = 0;
    scene.player.clearTint();
    for (let frame = 0; frame < 15; frame++) {
      applyFn();
    }
    assert.equal(scene.hasBuff(buffKey), true, `${buffKey} must be active`);
    assert.notEqual(scene.player.tint, null, `${buffKey} must tint player`);
    assert.ok(scene.activeDebuffTintTimers.size <= 1, 'Debuff tint timer map must stay debounced');
    scene.clearActiveBuffsInPlace();
    advanceTimers(5000);
    assert.equal(scene.player.tint, null, `Expiring ${buffKey} timer must clear player tint cleanly`);
  }

  // Exercise all mastery speed burst & barrier paths + legacy function signature
  const baseSpeed = scene.getPermanentBaseSpeed();
  const masteryFns = [
    () => scene.grantQuantumPhaseShift(),
    () => scene.grantGravitationalEscape(),
    () => scene.grantThermalBreak(),
    () => scene.grantSuperconductorDash(),
    () => scene.grantMagmaSurf(),
    () => scene.grantSporeSurge(),
    () => scene.grantChronoSurge(),
    () => scene.grantSolarSurf(),
    () => scene.grantAstralGlide(),
    () => scene.grantAbyssalGlide(),
    () => scene.grantDistortionBarrier(1500),
  ];
  for (const grantFn of masteryFns) {
    grantFn();
    assert.equal(scene.isInvulnerable, true);
    advanceTimers(4000);
    scene.clearActiveBuffsInPlace();
  }
  assert.equal(scene.activeMasterySpeedBonuses.size, 0);
  assert.equal(scene.masteryBonusPool.activeCount, 0);
  assert.equal(scene.playerSpeed, baseSpeed);

  // Legacy callback contract check
  let customExpired = false;
  scene.applyMasterySpeedBurst('CUSTOM_LEGACY', (s) => s + 60, 1000, () => {
    customExpired = true;
  });
  assert.equal(scene.playerSpeed, baseSpeed + 60);
  advanceTimers(1100);
  assert.equal(customExpired, true);
  assert.equal(scene.playerSpeed, baseSpeed);

  // Zero-Set simulateBombKickSlide & numeric rollItemDrop checks
  createOpenCorridorMap(scene);
  const slideA = simulateBombKickSlide(2, 2, 1, 0, scene.map);
  const slideB = simulateBombKickSlide(2, 2, 1, 0, scene.map, { maxRebounds: 1 });
  assert.ok(slideA.endCol > 2);
  assert.ok(slideB.rebounds >= 1);

  const stats = createInitialPlayerStats();
  const droppedBlock = rollItemDrop(0.05, stats, 'BLOCK');
  const droppedChestEpic = rollItemDrop(0.90, stats, 'CHEST');
  assert.ok(droppedBlock !== null);
  assert.ok(droppedChestEpic !== null);

  scene.shutdown();
});

test('Cycle 60.5: Non-lethal playerDie blink tween interruption restores player alpha across Shield, Extra Life & Second Wind', () => {
  const { scene } = createStatefulGameSceneHarness();
  scene.appliedPerkBonuses = PerkTreeManager.calculateAppliedBonuses({ second_wind: 1 });
  scene.init();
  scene.create();
  clearInteriorArena(scene);

  // 1. Shield pop -> mid-blink alpha 0.3 -> killTweensOf(player) -> restores alpha 1.0 (or 0.35 when cloaked)
  scene.hasShield = true;
  scene.shieldCharges = 1;
  scene.isInvulnerable = false;
  scene.playerDie();
  assert.equal(scene.isGameOver, false);
  scene.player.alpha = 0.3;
  scene.tweens.killTweensOf(scene.player);
  assert.equal(scene.player.alpha, 1.0, 'Interrupted Shield blink tween must restore player.alpha to 1.0');

  // 2. Extra Life revival while cloaked -> mid-blink alpha 0.3 -> killTweensOf(player) -> restores 0.35
  scene.hasShield = false;
  scene.shieldCharges = 0;
  scene.extraLives = 1;
  scene.isInvulnerable = false;
  scene.shieldInvulnerableUntil = 0;
  scene.isCloaked = true;
  scene.playerDie();
  assert.equal(scene.isGameOver, false);
  scene.player.alpha = 0.3;
  scene.tweens.killTweensOf(scene.player);
  assert.equal(scene.player.alpha, 0.35, 'Interrupted Extra Life blink tween while cloaked must restore 0.35');

  // 3. Second Wind revival -> mid-blink alpha 0.3 -> killTweensOf(player) -> restores 1.0
  scene.isCloaked = false;
  scene.hasShield = false;
  scene.shieldCharges = 0;
  scene.extraLives = 0;
  scene.secondWindConsumed = false;
  scene.isInvulnerable = false;
  scene.shieldInvulnerableUntil = 0;
  scene.playerDie();
  assert.equal(scene.isGameOver, false);
  assert.equal(scene.secondWindConsumed, true);
  scene.player.alpha = 0.3;
  scene.tweens.killTweensOf(scene.player);
  assert.equal(scene.player.alpha, 1.0, 'Interrupted Second Wind blink tween must restore player.alpha to 1.0');

  scene.shutdown();
});

test('Cycle 60.6: 10,000-Frame Zero-GC Chaos Soak across GummyBearBoss cubs, SteamToyTitan knockback, pooled Bomber/Ally revivals, & OverheadUI', () => {
  const { scene, activeTweens, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  createOpenCorridorMap(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);

  const bomber = new BomberEnemy(scene, 4 * TILE_SIZE + 20, 4 * TILE_SIZE + 20);
  const wildMini = new MiniSplitterEnemy(scene, 10 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);
  wildMini.archetype = 'SPLITTER_MINI';
  scene.enemies.add(bomber);
  scene.enemies.add(wildMini);

  const ally = new MiniBomberAlly(scene, 2 * TILE_SIZE + 20, 8 * TILE_SIZE + 20);
  scene.allies.add(ally);

  scene.startBossEncounter('steam_toy_titan');
  assert.ok(scene.activeBoss instanceof SteamToyTitanBoss);
  scene.activeBoss.bossState = BossState.PHASE_2;
  scene.activeBoss.phase = 2;

  const initialCaps = {
    rect: scene.rectPool.capacity,
    circle: scene.circlePool.capacity,
    sprite: scene.spritePool.capacity,
    graphics: scene.graphicsPool.capacity,
    shadow: scene.shadowPool.capacity,
    nameTag: scene.nameTagTextPool.capacity,
    intentBadge: scene.intentBadgeTextPool.capacity,
    activeBuff: scene.activeBuffPool.capacity,
    masteryBonus: scene.masteryBonusPool.capacity,
    floatingText: scene.floatingTextPool.capacity,
    proj: scene.bossAttackManager.projectilePool.capacity,
    shockwave: scene.bossAttackManager.shockwavePool.capacity,
  };

  const dt = 16.6667;
  for (let frame = 0; frame < 10_000; frame++) {
    scene.player.x = (2 + ((frame >>> 5) % 9)) * TILE_SIZE + 20;
    scene.player.y = (2 + ((frame >>> 6) % 7)) * TILE_SIZE + 20;
    scene.isInvulnerable = true;
    scene.shieldInvulnerableUntil = scene.time.now + 1000;

    // Periodic pooled BomberEnemy & MiniBomberAlly bomb placement -> death -> revival stress
    if (frame % 250 === 0) {
      if (!bomber.active || bomber.isDead) {
        bomber.reviveAt(4 * TILE_SIZE + 20, 4 * TILE_SIZE + 20);
      }
      scene.placeEnemyBomb(bomber, 4, 4, 2, 400);
      bomber.activeBombs = 1;
    } else if (frame % 250 === 60 && bomber.active && !bomber.isDead) {
      bomber.invulnerableTimer = 0;
      bomber.takeDamage(999, 'player', scene.time.now);
      bomber.reviveAt(6 * TILE_SIZE + 20, 4 * TILE_SIZE + 20);
    }

    if (frame % 300 === 0) {
      if (!ally.active || ally.isDead) {
        ally.reviveAt(2 * TILE_SIZE + 20, 8 * TILE_SIZE + 20);
      }
      scene.placeAllyBomb(ally, 8, 2, 2);
      ally.activeBombs = 1;
    }

    // Alternate between SteamToyTitanBoss and GummyBearBoss every 2,500 frames
    if (frame === 2500 || frame === 7500) {
      scene.startBossEncounter('king_gummy_bear');
      if (scene.activeBoss instanceof GummyBearBoss) {
        scene.activeBoss.activeCubCount = 2;
        scene.spawnGummyBossCubs(scene.activeBoss, 2);
      }
    } else if (frame === 5000) {
      scene.startBossEncounter('steam_toy_titan');
      if (scene.activeBoss instanceof SteamToyTitanBoss) {
        scene.activeBoss.bossState = BossState.PHASE_2;
        scene.activeBoss.phase = 2;
      }
    }

    // Periodic hazard debuff/mastery exercise
    if (frame % 400 === 100) {
      scene.isInvulnerable = false;
      scene.shieldInvulnerableUntil = 0;
      scene.applyFrostChill();
      scene.isInvulnerable = true;
      scene.shieldInvulnerableUntil = scene.time.now + 1000;
    } else if (frame % 400 === 200) {
      scene.grantThermalBreak();
    }

    advanceTimers(dt);
    scene.update(scene.time.now, dt);
  }

  // Drain transient animations & fuse timers cleanly
  scene.dismissBoss();
  advanceTimers(5000);

  const poolsToVerify = [
    ['rectPool', scene.rectPool, initialCaps.rect],
    ['circlePool', scene.circlePool, initialCaps.circle],
    ['spritePool', scene.spritePool, initialCaps.sprite],
    ['graphicsPool', scene.graphicsPool, initialCaps.graphics],
    ['shadowPool', scene.shadowPool, initialCaps.shadow],
    ['nameTagTextPool', scene.nameTagTextPool, initialCaps.nameTag],
    ['intentBadgeTextPool', scene.intentBadgeTextPool, initialCaps.intentBadge],
    ['activeBuffPool', scene.activeBuffPool, initialCaps.activeBuff],
    ['masteryBonusPool', scene.masteryBonusPool, initialCaps.masteryBonus],
    ['floatingTextPool', scene.floatingTextPool, initialCaps.floatingText],
    ['projectilePool', scene.bossAttackManager.projectilePool, initialCaps.proj],
    ['shockwavePool', scene.bossAttackManager.shockwavePool, initialCaps.shockwave],
  ];

  for (const [name, pool, initCap] of poolsToVerify) {
    assert.equal(pool.verifyInvariants(), true, `${name} invariants must hold after 10,000 frames`);
    assert.equal(pool.capacity, initCap, `${name} must experience ZERO dynamic capacity growth`);
  }

  assert.equal(scene.floatingTextPool.activeCount, 0, 'All floating texts must recycle cleanly');
  assert.ok(activeTweens.size < 32, `Active tweens must stay bounded (got ${activeTweens.size})`);

  scene.shutdown();
  assert.equal(activeTweens.size, 0, 'shutdown() must leave 0 active tweens');
});
