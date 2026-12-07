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
  ShieldGuardAlly,
  CritterNPC,
  EnemyState,
  OverheadUI,
} = await import('../src/game/entities/index.ts');
const {
  ROWS,
  COLS,
  TILE_SIZE,
  TILE_EMPTY,
  TILE_WALL,
} = await import('../src/game/pathfinding.ts');
const {
  GameModeType,
  BOSS_RUSH_SEQUENCE,
} = await import('../src/game/progression/index.ts');
const {
  GummyBearBoss,
  QueenBeeBoss,
  HamsterBoss,
  BossState,
} = await import('../src/game/bosses/index.ts');
const {
  CrisisStage,
} = await import('../src/game/crises/index.ts');
const {
  HazardLifecycleState,
} = await import('../src/game/hazards/index.ts');
const {
  renderChronoStasisVFX,
  createAegisDomeVisual,
} = await import('../src/game/ultimate_skills.ts');
const {
  GameStatePersistence,
  MemoryStorageAdapter,
} = await import('../src/game/persistence/GameStatePersistence.ts');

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
    makeStatefulObject,
  };
}

function plantPlayerBombAtTile(scene, row, col) {
  scene.player.setPosition(col * TILE_SIZE + 20, row * TILE_SIZE + 20);
  scene.placeBomb();
  return scene.bombs
    .getChildren()
    .find((b) => b.active && Math.floor(b.y / TILE_SIZE) === row && Math.floor(b.x / TILE_SIZE) === col);
}

test('Cycle 61.1: OverheadUI & OverheadUIManager dirty-checking skip redundant 60-FPS setPosition/setDepth/shieldVisual.clear & transient Ultimate VFX reclaim cleanly', () => {
  const { scene } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  createOpenCorridorMap(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);

  // 1. Standalone OverheadUI position & depth dirty-checking
  const ui = new OverheadUI(scene, 'Titan Drone', '#ef4444', 3, 24);
  ui.update(120, 160, 3);

  let namePosCalls = 0;
  let indPosCalls = 0;
  let nameDepthCalls = 0;
  let hpDepthCalls = 0;
  let indDepthCalls = 0;

  const origNamePos = ui.nameTag.setPosition.bind(ui.nameTag);
  const origIndPos = ui.indicator.setPosition.bind(ui.indicator);
  const origNameDepth = ui.nameTag.setDepth.bind(ui.nameTag);
  const origHpDepth = ui.hpGraphics.setDepth.bind(ui.hpGraphics);
  const origIndDepth = ui.indicator.setDepth.bind(ui.indicator);

  ui.nameTag.setPosition = (...args) => {
    namePosCalls++;
    return origNamePos(...args);
  };
  ui.indicator.setPosition = (...args) => {
    indPosCalls++;
    return origIndPos(...args);
  };
  ui.nameTag.setDepth = (...args) => {
    nameDepthCalls++;
    return origNameDepth(...args);
  };
  ui.hpGraphics.setDepth = (...args) => {
    hpDepthCalls++;
    return origHpDepth(...args);
  };
  ui.indicator.setDepth = (...args) => {
    indDepthCalls++;
    return origIndDepth(...args);
  };

  for (let i = 0; i < 30; i++) {
    ui.update(120, 160, 3);
  }
  assert.equal(namePosCalls, 0, 'Stationary OverheadUI must skip redundant nameTag.setPosition calls');
  assert.equal(indPosCalls, 0, 'Stationary OverheadUI must skip redundant indicator.setPosition calls');
  assert.equal(nameDepthCalls, 0, 'Unchanged OverheadUI depth must skip nameTag.setDepth calls');
  assert.equal(hpDepthCalls, 0, 'Unchanged OverheadUI depth must skip hpGraphics.setDepth calls');
  assert.equal(indDepthCalls, 0, 'Unchanged OverheadUI depth must skip indicator.setDepth calls');

  ui.update(128, 168, 3);
  assert.equal(namePosCalls, 1, 'Moved OverheadUI must update nameTag.setPosition once');
  assert.equal(indPosCalls, 1, 'Moved OverheadUI must update indicator.setPosition once');
  assert.equal(nameDepthCalls, 1, 'Changed OverheadUI Y-depth must update nameTag.setDepth once');
  assert.equal(hpDepthCalls, 1, 'Changed OverheadUI Y-depth must update hpGraphics.setDepth once');
  assert.equal(indDepthCalls, 1, 'Changed OverheadUI Y-depth must update indicator.setDepth once');

  // Repeated explicit setDepth with same depth must also skip redundant Phaser setDepth calls
  ui.setDepth(560);
  nameDepthCalls = 0;
  hpDepthCalls = 0;
  indDepthCalls = 0;
  for (let i = 0; i < 10; i++) {
    ui.setDepth(560);
  }
  assert.equal(nameDepthCalls, 0);
  assert.equal(hpDepthCalls, 0);
  assert.equal(indDepthCalls, 0);
  ui.destroy();

  // 2. OverheadUIManager sprite depth dirty guard + shieldVisual steady-state clear() dirty guard
  const stationaryEnemy = new ChaserEnemy(scene, 6 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  stationaryEnemy.isStunned = true;
  stationaryEnemy.stunUntil = scene.time.now + 60_000;
  scene.enemies.add(stationaryEnemy);

  scene.player.setPosition(2 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);
  scene.hasShield = true;
  scene.update(scene.time.now, 16);
  assert.ok(scene.shieldVisual, 'shieldVisual must acquire pooled Graphics when hasShield is true');

  let playerDepthCalls = 0;
  let enemyDepthCalls = 0;
  let shieldClearCalls = 0;
  const origPlayerSetDepth = scene.player.setDepth.bind(scene.player);
  const origEnemySetDepth = stationaryEnemy.setDepth.bind(stationaryEnemy);
  const origShieldClear = scene.shieldVisual.clear.bind(scene.shieldVisual);

  scene.player.setDepth = (...args) => {
    playerDepthCalls++;
    return origPlayerSetDepth(...args);
  };
  stationaryEnemy.setDepth = (...args) => {
    enemyDepthCalls++;
    return origEnemySetDepth(...args);
  };
  scene.shieldVisual.clear = (...args) => {
    shieldClearCalls++;
    return origShieldClear(...args);
  };

  for (let i = 0; i < 15; i++) {
    scene.update(scene.time.now, 16);
  }
  assert.equal(playerDepthCalls, 0, 'Stationary player must skip redundant per-frame setDepth calls');
  assert.equal(enemyDepthCalls, 0, 'Stationary enemy must skip redundant per-frame setDepth calls');
  assert.equal(shieldClearCalls, 0, 'Stationary shieldVisual must skip redundant per-frame Graphics.clear() redraws');

  scene.player.setPosition(3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.update(scene.time.now, 16);
  assert.ok(playerDepthCalls >= 1, 'Vertical player movement must update player depth');
  assert.equal(shieldClearCalls, 1, 'Moved player must redraw shieldVisual exactly once');

  scene.player.setDepth = origPlayerSetDepth;
  stationaryEnemy.setDepth = origEnemySetDepth;
  scene.shieldVisual.clear = origShieldClear;
  scene.hasShield = false;
  scene.update(scene.time.now, 16);

  // 3. Chrono Stasis & Aegis Dome transient VFX pool reclamation on abortPendingTransientEffects & playerDie
  const baseRectActive = scene.rectPool.activeCount;
  const baseGraphicsActive = scene.graphicsPool.activeCount;

  const chronoVfx = renderChronoStasisVFX(scene, 600, 520, 5000);
  const domeVfx = createAegisDomeVisual(scene, scene.player);
  assert.equal(scene.rectPool.activeCount, baseRectActive + 1, 'Chrono Stasis overlay must acquire from rectPool');
  assert.equal(
    scene.graphicsPool.activeCount,
    baseGraphicsActive + 2,
    'Chrono Stasis border + Aegis Dome must acquire from graphicsPool'
  );

  scene.abortPendingTransientEffects();
  assert.equal(scene.rectPool.activeCount, baseRectActive, 'abortPendingTransientEffects must reclaim Chrono overlay');
  assert.equal(
    scene.graphicsPool.activeCount,
    baseGraphicsActive,
    'abortPendingTransientEffects must reclaim Chrono border and Aegis Dome graphics'
  );
  // Idempotent explicit destroy calls after abort must not double-release
  chronoVfx.destroy();
  domeVfx.destroy();
  assert.equal(scene.rectPool.verifyInvariants(), true);
  assert.equal(scene.graphicsPool.verifyInvariants(), true);

  // Also verify lethal playerDie() cleans up active scene.chronoStasisVisual & scene.aegisDomeVisual
  scene.chronoStasisVisual = renderChronoStasisVFX(scene, 600, 520, 5000);
  scene.aegisDomeVisual = createAegisDomeVisual(scene, scene.player);
  scene.hasShield = false;
  scene.isInvulnerable = false;
  scene.shieldInvulnerableUntil = 0;
  scene.extraLives = 0;
  scene.playerDie();
  assert.equal(scene.chronoStasisVisual, null, 'Lethal playerDie must tear down chronoStasisVisual');
  assert.equal(scene.aegisDomeVisual, null, 'Lethal playerDie must tear down aegisDomeVisual');
  assert.equal(scene.rectPool.activeCount, baseRectActive);

  scene.shutdown();
});

test('Cycle 61.2: BomberEnemy non-lethal damage during active EVADING preserves escapePath at enragedSpeed without self-suicide & transitions to ENRAGED after bomb detonation', () => {
  const { scene } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  createOpenCorridorMap(scene);
  scene.enemies.clear(true, true);
  scene.bombs.clear(true, true);

  const bomber = new BomberEnemy(scene, 4 * TILE_SIZE + 20, 4 * TILE_SIZE + 20);
  scene.enemies.add(bomber);
  assert.equal(bomber.hp, 2);

  assert.equal(scene.placeEnemyBomb(bomber, 4, 4, 2, 4000), true);
  const ownBomb = scene.bombs.getChildren().find((b) => b.active && b.getData('owner') === 'enemy');
  assert.ok(ownBomb);

  bomber.activeBombs = 1;
  bomber.changeState(EnemyState.EVADING);
  bomber.escapePath = [
    { r: 4, c: 5 },
    { r: 4, c: 6 },
    { r: 5, c: 6 },
  ];

  // Player hits BomberEnemy for 1 damage while BomberEnemy is fleeing its own live bomb!
  const died = bomber.takeDamage(1, 'player', scene.time.now);
  assert.equal(died, false);
  assert.equal(bomber.hp, 1);
  assert.equal(
    bomber.aiState,
    EnemyState.EVADING,
    'Damaged 1-HP BomberEnemy must remain in EVADING while fleeing its own active bomb'
  );
  assert.equal(
    bomber.escapePath.length,
    3,
    'escapePath must NOT be wiped by premature ENRAGED transition while bomb is still live'
  );
  assert.equal(bomber.moveSpeed, bomber.config.enragedSpeed, 'Fleeing 1-HP BomberEnemy must accelerate to enragedSpeed');
  assert.equal(bomber.tint, 0xec4899, '1-HP BomberEnemy must display enraged crimson-magenta tint');

  // Once its bomb detonates cleanly, BomberEnemy immediately enters ENRAGED state!
  scene.explodeBomb(ownBomb, 4, 4);
  assert.equal(bomber.activeBombs, 0);
  assert.equal(bomber.aiState, EnemyState.ENRAGED, 'BomberEnemy must transition to ENRAGED once own bomb detonates');
  assert.equal(bomber.overheadUI.intentGlyph, '😈');

  scene.shutdown();
});

test('Cycle 61.3: Deferred boss trap bomb detonation preserves 1-HP single-bomb traps while unlocking 2-HP chain-combo damage across GummyBearBoss, QueenBeeBoss & HamsterBoss', () => {
  const { scene } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  createOpenCorridorMap(scene);
  scene.enemies.clear(true, true);
  scene.bombs.clear(true, true);
  scene.maxBombs = 6;
  scene.bombPower = 3;

  // 1. Single-bomb Masterplay Lure on GummyBearBoss deals strictly 1 HP (no double-charge)
  scene.startBossEncounter('king_gummy_bear');
  assert.ok(scene.activeBoss instanceof GummyBearBoss);
  const gummySingle = scene.activeBoss;
  gummySingle.bossState = BossState.PHASE_1;
  const gummyStartHp = gummySingle.currentHp;

  const singleTrapBomb = plantPlayerBombAtTile(scene, 5, 6);
  assert.ok(singleTrapBomb);
  scene.player.setPosition(2 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);

  gummySingle.initiateRoyalLeap(6 * TILE_SIZE + 20, 5 * TILE_SIZE + 20, 100);
  gummySingle.leapTimerMs = 10;
  scene.update(scene.time.now, 16);

  assert.equal(gummySingle.bossState, BossState.STUNNED);
  assert.equal(gummySingle.currentHp, gummyStartHp - 1, 'Single-bomb lure must deal strictly 1 HP');
  assert.equal(singleTrapBomb.active, false, 'Single trap bomb must detonate cleanly');

  // 2. Two-bomb chain trap on GummyBearBoss deals 2 HP (1 primary lure + 1 chained 150ms combo hit)
  scene.startBossEncounter('king_gummy_bear');
  assert.ok(scene.activeBoss instanceof GummyBearBoss);
  const gummyChain = scene.activeBoss;
  gummyChain.bossState = BossState.PHASE_1;
  const gummyChainStartHp = gummyChain.currentHp;

  const gummyBomb1 = plantPlayerBombAtTile(scene, 5, 6);
  const gummyBomb2 = plantPlayerBombAtTile(scene, 5, 7);
  assert.ok(gummyBomb1 && gummyBomb2);
  scene.player.setPosition(2 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);

  gummyChain.initiateRoyalLeap(6 * TILE_SIZE + 20, 5 * TILE_SIZE + 20, 100);
  gummyChain.leapTimerMs = 10;
  scene.update(scene.time.now, 16);

  assert.equal(gummyChain.bossState, BossState.STUNNED);
  assert.equal(
    gummyChain.currentHp,
    gummyChainStartHp - 2,
    'Chained 2nd bomb must hit grounded/stunned GummyBearBoss inside 150ms combo window for 2 total HP'
  );
  assert.equal(gummyChain.comboHits, 2);

  // 3. Two-bomb chain trap on QueenBeeBoss Royal Dive deals 2 HP instead of wasting Bomb #2 on aerial shield pop
  scene.startBossEncounter('queen_bee_cupcake');
  assert.ok(scene.activeBoss instanceof QueenBeeBoss);
  const queen = scene.activeBoss;
  queen.bossState = BossState.PHASE_1;
  const queenStartHp = queen.currentHp;

  const queenBomb1 = plantPlayerBombAtTile(scene, 5, 6);
  const queenBomb2 = plantPlayerBombAtTile(scene, 5, 7);
  assert.ok(queenBomb1 && queenBomb2);
  scene.player.setPosition(2 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);

  queen.initiateRoyalDive(6 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  queen.diveTimerMs = 10;
  scene.update(scene.time.now, 16);

  assert.equal(queen.isGrounded, true);
  assert.equal(queen.bossState, BossState.STUNNED);
  assert.equal(
    queen.currentHp,
    queenStartHp - 2,
    'Chained 2nd bomb must register real HP combo damage on grounded QueenBeeBoss instead of 0-HP aerial shield pop'
  );
  assert.equal(queen.comboHits, 2);

  // 4. Two-bomb chain trap on HamsterBoss Head-On Dash deals 2 HP (hitting recoiled stunned Hamster)
  scene.startBossEncounter('captain_nibbles');
  assert.ok(scene.activeBoss instanceof HamsterBoss);
  const hamster = scene.activeBoss;
  hamster.bossState = BossState.PHASE_1;
  const hamsterStartHp = hamster.currentHp;

  const hamsterBomb1 = plantPlayerBombAtTile(scene, 5, 6);
  const hamsterBomb2 = plantPlayerBombAtTile(scene, 5, 7);
  assert.ok(hamsterBomb1 && hamsterBomb2);
  scene.player.setPosition(2 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);

  hamster.x = 6 * TILE_SIZE + 10;
  hamster.y = 5 * TILE_SIZE + 20;
  hamster.startDash({ x: 1, y: 0 });
  scene.update(scene.time.now, 16);

  assert.equal(hamster.isDashing, false);
  assert.equal(hamster.bossState, BossState.STUNNED);
  assert.equal(
    hamster.currentHp,
    hamsterStartHp - 2,
    'Chained 2nd bomb must hit stunned recoiled HamsterBoss for 2 total HP instead of deflecting off pre-stun Gyro Shield'
  );
  assert.equal(hamster.comboHits, 2);

  // 5. Lethal 1-HP primary trap impact triggers GameScene.handleActiveBossDefeated() cleanly
  hamster.bossState = BossState.PHASE_1;
  hamster.isInvulnerable = false;
  hamster.comboBufferTimerMs = 0;
  hamster.iFrameTimerMs = 0;
  hamster.stunRecoveryImmunityTimerMs = 0;
  hamster.currentHp = 1;

  const lethalTrapBomb = plantPlayerBombAtTile(scene, 5, 6);
  assert.ok(lethalTrapBomb);
  scene.player.setPosition(2 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);
  hamster.x = 6 * TILE_SIZE + 10;
  hamster.y = 5 * TILE_SIZE + 20;
  hamster.startDash({ x: 1, y: 0 });

  const scoreBeforeKill = scene.score;
  scene.update(scene.time.now, 16);
  assert.equal(scene.activeBoss, null, 'Lethal 1-HP boss trap must invoke handleActiveBossDefeated and dismiss boss');
  assert.ok(scene.score > scoreBeforeKill, 'Boss trap kill must award boss defeat score bonus');

  scene.shutdown();
});

test('Cycle 61.4: Unified vaporizeMinionByHazard safely deactivates lightweight non-BaseEntity sprites without TypeError & prevents duplicate 60-FPS score/ult farming', () => {
  const { scene, makeStatefulObject } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  createOpenCorridorMap(scene);
  scene.enemies.clear(true, true);

  // Lightweight mock enemy sprite WITHOUT .takeDamage() or .die()
  const rawSpriteEnemy = makeStatefulObject('sprite');
  rawSpriteEnemy.setPosition(5 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  rawSpriteEnemy.body.reset(rawSpriteEnemy.x, rawSpriteEnemy.y);
  scene.enemies.add(rawSpriteEnemy);

  // Force DynamicHazard to be ACTIVE and report vaporization on (5, 5)
  const origGetState = scene.dynamicHazard.getState.bind(scene.dynamicHazard);
  const origUpdate = scene.dynamicHazard.update.bind(scene.dynamicHazard);
  const origCheck = scene.dynamicHazard.checkEnemyCollision.bind(scene.dynamicHazard);
  scene.dynamicHazard.getState = () => HazardLifecycleState.ACTIVE;
  scene.dynamicHazard.update = () => {};
  scene.dynamicHazard.checkEnemyCollision = (r, c) => {
    if (r === 5 && c === 5) {
      return {
        hit: true,
        isVaporized: true,
        isStunned: false,
        damage: 999,
        scoreBonus: 250,
        ultimateChargeBonus: 8,
        stunDurationMs: 0,
        floatingText: '⚡ VAPORIZED!',
      };
    }
    return origCheck(r, c, false);
  };

  const baseScore = scene.score;
  scene.ultimateGauge = 0;

  // Must NOT throw TypeError: enemy.die is not a function
  scene.update(scene.time.now, 16);
  assert.equal(rawSpriteEnemy.active, false, 'Lightweight sprite without .die() must be safely disabled');
  assert.equal(scene.score, baseScore + 250, 'Vaporization must award scoreBonus once');
  assert.equal(scene.ultimateGauge, 8, 'Vaporization must award ultimateChargeBonus once');

  // Subsequent frames must NOT farm score or ultimate charge on the deactivated sprite
  scene.update(scene.time.now, 16);
  scene.update(scene.time.now, 16);
  assert.equal(scene.score, baseScore + 250);
  assert.equal(scene.ultimateGauge, 8);

  scene.dynamicHazard.getState = origGetState;
  scene.dynamicHazard.update = origUpdate;
  scene.dynamicHazard.checkEnemyCollision = origCheck;
  scene.shutdown();
});

test('Cycle 61.5: BOSS_RUSH & CRISIS_SURVIVAL interlude save/resume prevent inter-round soft-locks; ShieldGuardAlly resets action intents & CritterNPC emits HUD stats', () => {
  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());

  // 1. BOSS_RUSH inter-boss 1200ms interlude save/resume
  const hBoss1 = createStatefulGameSceneHarness();
  hBoss1.scene.init();
  hBoss1.scene.create();
  createOpenCorridorMap(hBoss1.scene);
  hBoss1.scene.onModeChanged('boss_rush');

  assert.equal(hBoss1.scene.activeGameMode, GameModeType.BOSS_RUSH);
  assert.ok(hBoss1.scene.activeBoss, 'BOSS_RUSH must spawn Boss #0 initially');
  assert.equal(hBoss1.scene.currentBossIndex, 0);

  // Defeat Boss #0 -> enters 1200ms interlude (activeBoss === null, nextBossTimer scheduled, currentBossIndex === 1)
  hBoss1.scene.handleActiveBossDefeated();
  assert.equal(hBoss1.scene.activeBoss, null);
  assert.equal(hBoss1.scene.currentBossIndex, 1);
  assert.ok(hBoss1.scene.nextBossTimer, 'BOSS_RUSH must arm nextBossTimer during inter-boss interlude');

  hBoss1.advanceTimers(300);
  const bossInterludeSnap = hBoss1.scene.captureRunState('quota_429');
  assert.equal(bossInterludeSnap.meta.bossRushIndex, 1);
  assert.ok(
    typeof bossInterludeSnap.meta.nextBossDelayMs === 'number' &&
      bossInterludeSnap.meta.nextBossDelayMs > 0 &&
      bossInterludeSnap.meta.nextBossDelayMs <= 1200
  );

  const { checksum: _drop1, ...bossPayload } = bossInterludeSnap;
  void _drop1;
  persistence.saveRunState(bossPayload);
  const loadedBossSnap = persistence.loadRunState();
  assert.ok(loadedBossSnap);

  const hBoss2 = createStatefulGameSceneHarness();
  hBoss2.scene.init();
  hBoss2.scene.create();
  hBoss2.scene.onResumeRunState(loadedBossSnap);

  assert.equal(hBoss2.scene.activeBoss, null, 'Immediately on interlude resume, next boss has not spawned yet');
  assert.equal(hBoss2.scene.currentBossIndex, 1);
  assert.ok(hBoss2.scene.nextBossTimer, 'Resumed BOSS_RUSH interlude must re-arm nextBossTimer');

  hBoss2.advanceTimers(1200);
  assert.ok(hBoss2.scene.activeBoss, 'Advancing past resumed nextBossDelayMs must spawn Boss #1 without soft-locking');
  const expectedBoss1Instance =
    BOSS_RUSH_SEQUENCE[1].id === 'captain_nibbles' ? HamsterBoss : QueenBeeBoss;
  assert.ok(hBoss2.scene.activeBoss instanceof expectedBoss1Instance);

  hBoss1.scene.shutdown();
  hBoss2.scene.shutdown();

  // 2. CRISIS_SURVIVAL post-resolution 1800ms interlude save/resume
  const hCrisis1 = createStatefulGameSceneHarness();
  hCrisis1.scene.init();
  hCrisis1.scene.create();
  createOpenCorridorMap(hCrisis1.scene);
  hCrisis1.scene.onModeChanged('crisis_survival');

  const activeCrisis = hCrisis1.scene.crisisManager.getActiveCrisis();
  assert.ok(activeCrisis, 'CRISIS_SURVIVAL must start with an active crisis');
  activeCrisis.stage = CrisisStage.RESOLVED;
  hCrisis1.scene.update(hCrisis1.scene.time.now, 16);
  assert.ok(hCrisis1.scene.nextCrisisTimer, 'Resolved crisis in CRISIS_SURVIVAL must arm nextCrisisTimer');

  hCrisis1.advanceTimers(400);
  const crisisInterludeSnap = hCrisis1.scene.captureRunState('quota_429');
  assert.ok(
    typeof crisisInterludeSnap.meta.nextCrisisDelayMs === 'number' &&
      crisisInterludeSnap.meta.nextCrisisDelayMs > 0
  );

  const { checksum: _drop2, ...crisisPayload } = crisisInterludeSnap;
  void _drop2;
  persistence.saveRunState(crisisPayload);
  const loadedCrisisSnap = persistence.loadRunState();
  assert.ok(loadedCrisisSnap);

  const hCrisis2 = createStatefulGameSceneHarness();
  hCrisis2.scene.init();
  hCrisis2.scene.create();
  // Resume RESOLVED interlude snapshot on fresh scene
  hCrisis2.scene.onResumeRunState(loadedCrisisSnap);
  assert.ok(hCrisis2.scene.nextCrisisTimer, 'Resumed CRISIS_SURVIVAL interlude must re-arm nextCrisisTimer');

  hCrisis2.advanceTimers(1850);
  const nextCrisis = hCrisis2.scene.crisisManager.getActiveCrisis();
  assert.ok(nextCrisis, 'Advancing past resumed nextCrisisDelayMs must trigger next crisis round');
  assert.notEqual(nextCrisis.stage, CrisisStage.RESOLVED);

  // 3. ShieldGuardAlly temporary action intents ('📢' / '✨') revert to '🛡️' after 900ms & CritterNPC emits statsUpdate
  const aegis = new ShieldGuardAlly(hCrisis2.scene, 4 * TILE_SIZE + 20, 4 * TILE_SIZE + 20);
  hCrisis2.scene.allies.add(aegis);
  assert.equal(aegis.overheadUI.intentGlyph, '🛡️');

  aegis.tauntTimer = 10;
  aegis.updateAI(16, hCrisis2.scene.time.now, hCrisis2.scene.player, 'down', []);
  assert.equal(aegis.overheadUI.intentGlyph, '📢', 'Taunt aura must display 📢 intent badge');

  aegis.updateAI(950, hCrisis2.scene.time.now + 950, hCrisis2.scene.player, 'down', []);
  assert.equal(aegis.overheadUI.intentGlyph, '🛡️', 'Taunt badge must revert to 🛡️ after 900ms actionIntentTimerMs');

  const absorbed = aegis.tryAbsorbExplosionForPlayer(
    { x: aegis.x, y: aegis.y },
    { x: aegis.x, y: aegis.y },
    'enemy'
  );
  assert.equal(absorbed, true);
  assert.equal(aegis.overheadUI.intentGlyph, '✨', 'Dome blast absorption must display ✨ intent badge');
  aegis.updateAI(950, hCrisis2.scene.time.now + 1900, hCrisis2.scene.player, 'down', []);
  assert.equal(aegis.overheadUI.intentGlyph, '🛡️', 'Absorption badge must revert to 🛡️ after 900ms');

  const critter = new CritterNPC(hCrisis2.scene, 6 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  hCrisis2.scene.neutrals.add(critter);
  let statsEmittedCount = 0;
  const onStats = () => {
    statsEmittedCount++;
  };
  hCrisis2.gameEmitter.on('stats-update', onStats);
  const scoreBeforeCritter = hCrisis2.scene.score;
  critter.takeDamage(10, 'player', hCrisis2.scene.time.now + 2000);
  hCrisis2.gameEmitter.off('stats-update', onStats);
  assert.equal(hCrisis2.scene.score, scoreBeforeCritter + critter.config.scoreReward);
  assert.ok(statsEmittedCount >= 1, 'CritterNPC defeat must emit statsUpdate immediately for HUD score sync');

  hCrisis1.scene.shutdown();
  hCrisis2.scene.shutdown();
});

test('Cycle 61.6: 10,000-frame Zero-GC Chaos Soak across boss bomb traps, BomberEnemy evasion-under-fire, ShieldGuardAlly & pooled Ultimate VFX holds 0 pool growth', () => {
  const { scene, activeTweens, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  createOpenCorridorMap(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.bombs.clear(true, true);
  scene.maxBombs = 6;
  scene.bombPower = 3;

  const bomber = new BomberEnemy(scene, 4 * TILE_SIZE + 20, 4 * TILE_SIZE + 20);
  scene.enemies.add(bomber);

  const aegis = new ShieldGuardAlly(scene, 3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.allies.add(aegis);

  scene.startBossEncounter('king_gummy_bear');
  assert.ok(scene.activeBoss instanceof GummyBearBoss);
  scene.activeBoss.bossState = BossState.PHASE_1;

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
    // Alternate stationary stretches (exercising dirty-check skips) and movement bursts
    if ((frame & 31) === 0) {
      scene.player.setPosition(
        (2 + ((frame >>> 5) % 8)) * TILE_SIZE + 20,
        (2 + ((frame >>> 6) % 7)) * TILE_SIZE + 20
      );
    }
    scene.hasShield = (frame % 400) < 200;
    scene.isInvulnerable = true;
    scene.shieldInvulnerableUntil = scene.time.now + 1000;

    // Periodic BomberEnemy evade + mid-evade non-lethal hit + revival
    if (frame % 300 === 0) {
      if (!bomber.active || bomber.isDead) {
        bomber.reviveAt(4 * TILE_SIZE + 20, 4 * TILE_SIZE + 20);
      }
      if (scene.placeEnemyBomb(bomber, 4, 4, 2, 350)) {
        bomber.activeBombs = 1;
        bomber.changeState(EnemyState.EVADING);
        bomber.escapePath = [{ r: 4, c: 5 }, { r: 4, c: 6 }];
      }
    } else if (frame % 300 === 10 && bomber.active && !bomber.isDead && bomber.hp === 2) {
      bomber.invulnerableTimer = 0;
      bomber.takeDamage(1, 'player', scene.time.now);
    }

    // Keep ShieldGuardAlly healthy during 10k soak
    if (frame % 500 === 0) {
      if (!aegis.active || aegis.isDead) {
        aegis.reviveAt(3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
      } else {
        aegis.hp = aegis.maxHp;
      }
    }

    // Rotate across GummyBearBoss, QueenBeeBoss, and HamsterBoss with chained bomb traps
    if (frame === 2000) {
      scene.startBossEncounter('queen_bee_cupcake');
      if (scene.activeBoss instanceof QueenBeeBoss) {
        scene.activeBoss.bossState = BossState.PHASE_1;
      }
    } else if (frame === 5000) {
      scene.startBossEncounter('captain_nibbles');
      if (scene.activeBoss instanceof HamsterBoss) {
        scene.activeBoss.bossState = BossState.PHASE_1;
      }
    } else if (frame === 8000) {
      scene.startBossEncounter('king_gummy_bear');
      if (scene.activeBoss instanceof GummyBearBoss) {
        scene.activeBoss.bossState = BossState.PHASE_2;
        scene.activeBoss.phase = 2;
      }
    }

    if (frame % 600 === 150 && scene.activeBoss && scene.activeBoss.currentHp > 3) {
      const savedX = scene.player.x;
      const savedY = scene.player.y;
      const b1 = plantPlayerBombAtTile(scene, 6, 6);
      const b2 = plantPlayerBombAtTile(scene, 6, 7);
      scene.player.setPosition(savedX, savedY);
      if (b1 && b2) {
        if (scene.activeBoss instanceof GummyBearBoss) {
          scene.activeBoss.initiateRoyalLeap(6 * TILE_SIZE + 20, 6 * TILE_SIZE + 20, 100);
          scene.activeBoss.leapTimerMs = 10;
        } else if (scene.activeBoss instanceof QueenBeeBoss) {
          scene.activeBoss.isGrounded = false;
          scene.activeBoss.bossState = BossState.PHASE_1;
          scene.activeBoss.initiateRoyalDive(6 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
          scene.activeBoss.diveTimerMs = 10;
        } else if (scene.activeBoss instanceof HamsterBoss) {
          scene.activeBoss.bossState = BossState.PHASE_1;
          scene.activeBoss.x = 6 * TILE_SIZE + 10;
          scene.activeBoss.y = 6 * TILE_SIZE + 20;
          scene.activeBoss.startDash({ x: 1, y: 0 });
        }
      }
    }

    // Exercise pooled ChronoStasis & AegisDome transient cleanup registration
    if (frame % 1000 === 500) {
      const vfx = renderChronoStasisVFX(scene, 600, 520, 200);
      const dome = createAegisDomeVisual(scene, scene.player);
      dome.update(100);
      vfx.destroy();
      dome.destroy();
    }

    advanceTimers(dt);
    scene.update(scene.time.now, dt);
  }

  // Drain transient animations & active bomb fuse timers cleanly
  scene.hasShield = false;
  scene.dismissBoss();
  scene.update(scene.time.now, dt);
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
