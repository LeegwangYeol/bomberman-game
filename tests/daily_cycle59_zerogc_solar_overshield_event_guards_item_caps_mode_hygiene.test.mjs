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
  MerchantNPC,
} = await import('../src/game/entities/index.ts');
const {
  ROWS,
  COLS,
  TILE_SIZE,
  TILE_EMPTY,
  TILE_WALL,
} = await import('../src/game/pathfinding.ts');
const {
  PerkTreeManager,
  RelicManager,
  RelicId,
} = await import('../src/game/progression/index.ts');
const {
  CrisisManager,
  CrisisType,
  CrisisStage,
} = await import('../src/game/crises/index.ts');
const {
  BossProjectileType,
  BossState,
  BossHUD,
} = await import('../src/game/bosses/index.ts');
const {
  applyItemEffect,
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

test('Cycle 59.1: SOLAR_CAPACITOR outer overshield isolation, anti-farming unequip, stateful relics-updated diffing, & lossless save/resume parity', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.appliedPerkBonuses = PerkTreeManager.calculateAppliedBonuses({ sugar_coating: 1, relic_attunement: 1 });
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.conveyors = [];

  assert.equal(scene.shieldCharges, 1, 'sugar_coating Lv1 grants 1 permanent Bubble Shield');
  assert.equal(scene.maxShields, 1);

  // Place player in open corridor (r=3, c=3) and equip SOLAR_CAPACITOR
  scene.player.setPosition(3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  gameEmitter.emit('relics-updated', { maxSlots: 2, equipped: [RelicId.SOLAR_CAPACITOR] });

  // Charge Solar Capacitor over 8.2s in open corridor
  for (let i = 0; i < 17; i++) {
    advanceTimers(500);
    scene.update(scene.time.now, 500);
  }
  assert.equal(scene.relicManager.hasSolarShield, true, 'Solar Capacitor must charge overshield in open corridor');
  assert.equal(scene.shieldCharges, 1, 'Solar Overshield must NOT inflate permanent Bubble Shield charges');
  assert.equal(scene.getStats().shieldCharges, 2, 'HUD getStats() must reflect 1 Bubble Shield + 1 Solar Overshield');
  assert.ok(scene.shieldVisual !== null, 'shieldVisual must be active from graphicsPool');

  const graphicsActiveWithBoth = scene.graphicsPool.activeCount;

  // Unequipping SOLAR_CAPACITOR must clear temporary Solar Overshield without leaving free permanent shieldCharges
  gameEmitter.emit('relics-updated', { maxSlots: 2, equipped: [] });
  assert.equal(scene.relicManager.hasSolarShield, false, 'Unequipping SOLAR_CAPACITOR must clear hasSolarShield');
  assert.equal(scene.shieldCharges, 1, 'Permanent Bubble Shield stays intact without farming extra charges');
  assert.equal(scene.getStats().shieldCharges, 1);

  // Re-equip SOLAR_CAPACITOR, recharge, then add VAMPIRIC_CONFECTION into Slot 2 -> active overshield MUST survive!
  gameEmitter.emit('relics-updated', { maxSlots: 2, equipped: [RelicId.SOLAR_CAPACITOR] });
  for (let i = 0; i < 17; i++) {
    advanceTimers(500);
    scene.update(scene.time.now, 500);
  }
  assert.equal(scene.relicManager.hasSolarShield, true);

  gameEmitter.emit('relics-updated', {
    maxSlots: 2,
    equipped: [RelicId.SOLAR_CAPACITOR, RelicId.VAMPIRIC_CONFECTION],
  });
  assert.equal(
    scene.relicManager.hasSolarShield,
    true,
    'Equipping a 2nd relic must NOT wipe already-charged SOLAR_CAPACITOR overshield'
  );
  assert.equal(scene.graphicsPool.activeCount, graphicsActiveWithBoth, 'Single pooled shieldVisual reused with 0 extra Graphics allocations');

  // Save & resume twice via GameStatePersistence -> zero shield duplication or loss!
  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());
  for (let cycle = 0; cycle < 2; cycle++) {
    const snap = scene.captureRunState('manual');
    assert.equal(snap.player.stats.shieldCharges, 1, 'Serialized permanent shieldCharges must stay 1');
    assert.equal(snap.relicState?.hasSolarShield, true, 'Serialized relicState must preserve hasSolarShield=true');
    assert.ok(persistence.saveRunState(snap)?.checksum);
    const loaded = persistence.loadRunState();
    assert.ok(loaded);
    gameEmitter.emit('resume-run-state', loaded);
    assert.equal(scene.shieldCharges, 1);
    assert.equal(scene.relicManager.hasSolarShield, true);
    assert.equal(scene.getStats().shieldCharges, 2);
  }

  // Hit #1: Solar Overshield absorbs the hit FIRST without consuming Bubble Shield or incrementing shieldsLostThisRun!
  scene.isInvulnerable = false;
  scene.shieldInvulnerableUntil = 0;
  scene.playerDie();
  assert.equal(scene.relicManager.hasSolarShield, false, 'Hit #1 consumes Solar Overshield');
  assert.equal(scene.shieldCharges, 1, 'Bubble Shield charge must survive Hit #1');
  assert.equal(scene.hasShield, true);
  assert.equal(scene.shieldsLostThisRun, 0, 'Losing Solar Overshield must not mark starting perk shield as lost');

  // Hit #2: Bubble Shield absorbs Hit #2 and increments shieldsLostThisRun -> shieldVisual returns to graphicsPool!
  scene.isInvulnerable = false;
  scene.shieldInvulnerableUntil = 0;
  scene.playerDie();
  assert.equal(scene.shieldCharges, 0);
  assert.equal(scene.hasShield, false);
  assert.equal(scene.shieldsLostThisRun, 1);
  scene.update(scene.time.now + 16, 16);
  assert.equal(scene.shieldVisual, null, 'Depleted shields must release shieldVisual back to graphicsPool');
  assert.equal(scene.graphicsPool.verifyInvariants(), true);

  scene.shutdown();
});

test('Cycle 59.2: Overcapped Vampiric shield & extra-life preservation on SHIELD / ARMOR_UP / EXTRA_LIFE pickups & Zero-GC scratchItemEffectResult', () => {
  const { scene } = createStatefulGameSceneHarness();
  scene.appliedPerkBonuses = PerkTreeManager.calculateAppliedBonuses({ sugar_coating: 1 });
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.conveyors = [];

  // Stack Bubble Shields up to 3 via VAMPIRIC_CONFECTION while maxShields = 1
  scene.relicManager = new RelicManager([RelicId.VAMPIRIC_CONFECTION, RelicId.SOLAR_CAPACITOR], 2);
  for (let k = 0; k < 6; k++) {
    scene.time.now += 700;
    const enemy = new ChaserEnemy(scene, 200, 200);
    scene.handlePlayerEnemyKillRewards(enemy, true);
    enemy.destroy();
  }
  assert.equal(scene.shieldCharges, 3, 'Radiant Leech Vampiric Confection stacks shieldCharges to 3');
  assert.equal(scene.maxShields, 1);

  // Collecting SHIELD or ARMOR_UP (e.g. Pet Drone vacuum) MUST NEVER downgrade stacked shieldCharges (3 -> 1 or 3 -> 2)!
  scene.collectItem('SHIELD', scene.player.x, scene.player.y);
  assert.equal(scene.shieldCharges, 3, 'SHIELD pickup must never wipe stacked Vampiric shields down to maxShields=1');

  scene.collectItem('ARMOR_UP', scene.player.x, scene.player.y);
  assert.equal(scene.maxShields, 2, 'ARMOR_UP must still upgrade maxShields to 2');
  assert.equal(scene.shieldCharges, 3, 'ARMOR_UP must preserve overcapped shieldCharges=3');

  scene.extraLives = 4;
  scene.collectItem('EXTRA_LIFE', scene.player.x, scene.player.y);
  assert.equal(scene.extraLives, 4, 'EXTRA_LIFE must never downgrade overcapped extraLives');

  // Losing bonus Vampiric shields (3 -> 2 -> 1) above appliedStartingShields=1 must keep shieldsLostThisRun=0
  scene.relicManager.hasSolarShield = false;
  scene.isInvulnerable = false;
  scene.playerDie();
  assert.equal(scene.shieldCharges, 2);
  assert.equal(scene.shieldsLostThisRun, 0, 'Losing bonus shield 3->2 must keep shieldsLostThisRun=0');

  scene.isInvulnerable = false;
  scene.playerDie();
  assert.equal(scene.shieldCharges, 1);
  assert.equal(scene.shieldsLostThisRun, 0, 'Losing bonus shield 2->1 must keep shieldsLostThisRun=0');

  scene.isInvulnerable = false;
  scene.playerDie();
  assert.equal(scene.shieldCharges, 0);
  assert.equal(scene.shieldsLostThisRun, 1, 'Losing starting perk shield 1->0 increments shieldsLostThisRun=1');

  // Verify applyItemEffect Zero-GC out-parameter reuse vs standalone fresh object behavior
  const scratchOut = { upgraded: false, label: '', color: '' };
  const stats = createInitialPlayerStats();
  const res1 = applyItemEffect('SPEED_UP', stats, undefined, scratchOut);
  const res2 = applyItemEffect('FIRE_UP', stats, undefined, scratchOut);
  assert.strictEqual(res1, scratchOut, 'applyItemEffect with out buffer must return exact scratch reference');
  assert.strictEqual(res2, scratchOut, 'Repeated calls with out buffer must reuse exact scratch reference');
  assert.equal(res2.label, '+FIRE!');

  const standaloneA = applyItemEffect('SPEED_UP', stats);
  const standaloneB = applyItemEffect('BOMB_UP', stats);
  assert.notStrictEqual(standaloneA, standaloneB, 'Standalone applyItemEffect without out must return distinct objects');
  assert.equal(standaloneA.label, '+SPEED!');
  assert.equal(standaloneB.label, '+BOMB!');

  scene.shutdown();
});

test('Cycle 59.3: Zero-GC zero-listener event guards across GameScene, CrisisManager lifecycle events + frozen CRISIS_REWARDS, & BossHUD non-dirty Date.now() bypass', () => {
  const { scene, gameEmitter } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.conveyors = [];

  // 1. GameScene skips payload creation/emission when 0 listeners are attached
  const emittedEvents = [];
  const origEmit = gameEmitter.emit.bind(gameEmitter);
  gameEmitter.emit = (ev, ...args) => {
    emittedEvents.push(ev);
    return origEmit(ev, ...args);
  };

  scene.collectItem('SPEED_UP', scene.player.x, scene.player.y);
  scene.tryAwardRolledRelic(true, false, scene.player.x, scene.player.y, 42);
  scene.starCandies = 100;
  const merchant = new MerchantNPC(scene, scene.player.x, scene.player.y);
  scene.neutrals.add(merchant);
  assert.equal(scene.tryTradeWithNearbyMerchant(123), true);
  scene.startBossEncounter('gummy_bear');
  scene.handleActiveBossDefeated();

  const guardedEvents = ['item-collected', 'relic-awarded', 'merchant-traded', 'currency-reward', 'stats-update'];
  for (const evName of guardedEvents) {
    assert.equal(
      emittedEvents.includes(evName),
      false,
      `GameScene must skip '${evName}' emission when 0 listeners are registered`
    );
  }

  // Attach listeners -> all guarded events now emit their payloads cleanly
  const received = {};
  for (const evName of guardedEvents) {
    gameEmitter.on(evName, (payload) => {
      received[evName] = payload;
    });
  }
  merchant.tradeCooldownMs = 0;
  assert.equal(scene.tryTradeWithNearbyMerchant(456), true);
  scene.startBossEncounter('gummy_bear');
  scene.handleActiveBossDefeated();
  assert.ok(received['item-collected']?.item);
  assert.ok(received['merchant-traded']?.cost > 0);
  assert.equal(received['currency-reward']?.starCandies, 50);
  assert.ok(received['relic-awarded']?.relicId);
  assert.ok(received['stats-update']);

  // 2. CrisisManager skips ALL lifecycle emissions when 0 listeners exist & reuses frozen CRISIS_REWARDS
  let cmExternalEmits = 0;
  let cmListenerCount = 0;
  const cm = new CrisisManager({
    events: {
      listenerCount: () => cmListenerCount,
      emit: () => {
        cmExternalEmits++;
      },
    },
  });
  assert.strictEqual(
    cm.getCrisisReward(CrisisType.SOLAR_FLARES),
    cm.getCrisisReward(CrisisType.SOLAR_FLARES),
    'getCrisisReward must return pre-frozen singleton reward descriptor'
  );
  cm.triggerCrisis(CrisisType.SOLAR_FLARES);
  cm.getActiveCrisis()?.setStage(CrisisStage.OUTBREAK);
  cm.update(16, { r: 3, c: 3 });
  cm.resolveCrisis();
  cm.triggerCrisis(CrisisType.PASTEL_VOID);
  cm.stopCrisis('failed');
  cm.triggerCrisis(CrisisType.CLOCKWORK_REBELLION);
  cm.stopCrisis('reset');
  assert.equal(cmExternalEmits, 0, 'CrisisManager must emit 0 external payloads across full lifecycle when listenerCount=0');
  assert.equal(cm.getTotalCrisesResolved(), 1, 'Internal resolution counter must still increment accurately');

  cmListenerCount = 1;
  cm.triggerCrisis(CrisisType.SOLAR_FLARES);
  cm.resolveCrisis();
  assert.equal(cmExternalEmits, 2, 'CrisisManager must emit crisis-triggered & crisis-resolved when listenerCount>0');

  // 3. BossHUD.update() bypasses Date.now() syscall on non-dirty frames
  const hud = new BossHUD(null);
  hud.initBoss('gummy_bear', 6); // Starts in INTRO (not dirty after init emit)
  let dateNowCalls = 0;
  const realDateNow = Date.now;
  Date.now = () => {
    dateNowCalls++;
    return realDateNow();
  };
  try {
    for (let i = 0; i < 120; i++) {
      hud.update(16);
    }
  } finally {
    Date.now = realDateNow;
  }
  assert.equal(dateNowCalls, 0, 'BossHUD.update() must invoke Date.now() 0 times across 120 non-dirty frames');

  scene.shutdown();
});

test('Cycle 59.4: In-flight portal warp & debuff/decoy/mist hygiene across lethal playerDie() and mid-combat mode-changed transitions', () => {
  const { scene, gameEmitter, activeTweens } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.conveyors = [];

  // 1. Mid-warp + mid-blink lethal playerDie() restores player transform (scale=1, alpha=1) & releases shieldVisual
  scene.hasShield = true;
  scene.shieldCharges = 1;
  scene.update(scene.time.now, 16);
  assert.ok(scene.shieldVisual !== null);

  scene.warpPlayer(11, 1);
  scene.player.setScale(0.1, 0.1);
  scene.player.setAlpha(0.3);
  scene.player.setAngle(25);
  assert.ok(activeTweens.size >= 1, 'Portal warp tween must be in-flight');

  // Force direct lethal defeat (0 shields, 0 extra lives)
  scene.hasShield = false;
  scene.shieldCharges = 0;
  scene.extraLives = 0;
  scene.isInvulnerable = false;
  scene.playerDie();

  assert.equal(scene.isGameOver, true);
  assert.equal(scene.player.scaleX, 1, 'Lethal defeat must reset mid-warp player scaleX to 1');
  assert.equal(scene.player.scaleY, 1, 'Lethal defeat must reset mid-warp player scaleY to 1');
  assert.equal(scene.player.alpha, 1, 'Lethal defeat must reset mid-blink player alpha to 1');
  assert.equal(scene.player.angle, 0, 'Lethal defeat must reset player angle to 0');
  assert.equal(scene.player.anims.currentAnim?.key, 'player_defeat');
  assert.equal(scene.shieldVisual, null, 'Lethal defeat must release shieldVisual back to graphicsPool');

  // 2. Switching modes mid-combat reclaims debuffs, masteries, poison mist, decoy, phaseJitter, & shrunk portal scale
  gameEmitter.emit('mode-changed', 'standard');
  scene.isInvulnerable = false;
  scene.shieldInvulnerableUntil = 0;
  scene.applyFrostChill();
  scene.applyNeurotoxin();
  scene.collectItem('SPEED_SURGE', scene.player.x, scene.player.y);
  scene.grantMagmaSurf();
  scene.phaseJitterRemaining = 950;
  scene.portalCooldown = 1400;
  scene.dashDecoyTarget.active = true;
  scene.setPoisonMistTile(4, 5, 3000);
  scene.warpPlayer(9, 9);
  scene.player.setScale(0.1, 0.1);

  assert.equal(scene.activeBuffPool.activeCount, 3, '2 debuffs + 1 SPEED_SURGE active before mode switch');
  assert.equal(scene.masteryBonusPool.activeCount, 1);
  assert.equal(scene.activePoisonMistCount, 1);

  gameEmitter.emit('mode-changed', 'crisis_survival');

  assert.equal(scene.hasBuff('FROST_CHILL'), false, 'mode-changed must purge FROST_CHILL debuff');
  assert.equal(scene.hasBuff('NEUROTOXIN'), false, 'mode-changed must purge NEUROTOXIN debuff');
  assert.equal(scene.hasBuff('SPEED_SURGE'), true, 'Beneficial SPEED_SURGE buff remains intact');
  assert.equal(scene.activeBuffPool.activeCount, 1, 'Purged debuffs must return cleanly to activeBuffPool');
  assert.equal(scene.masteryBonusPool.activeCount, 0, 'Mastery bonus slots must return to masteryBonusPool');
  assert.equal(scene.phaseJitterRemaining, 0);
  assert.equal(scene.portalCooldown, 0);
  assert.equal(scene.dashDecoyTarget.active, false);
  assert.equal(scene.activePoisonMistCount, 0, 'mode-changed must clear lingering poison mist tiles');
  assert.equal(scene.player.scaleX, 1, 'mode-changed must restore shrunk portal player scaleX to 1');
  assert.equal(scene.player.scaleY, 1, 'mode-changed must restore shrunk portal player scaleY to 1');
  assert.equal(scene.player.tint, null);

  scene.shutdown();
});

test('Cycle 59.5: 10,000-Frame Zero-GC Chaos Soak across Solar Overshield cycles, item pickups, Crisis stages, Boss telegraphs, & all ObjectPools', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.appliedPerkBonuses = PerkTreeManager.calculateAppliedBonuses({ sugar_coating: 1, relic_attunement: 1 });
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.conveyors = [];
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);

  const initialCaps = {
    buff: scene.activeBuffPool.capacity,
    mastery: scene.masteryBonusPool.capacity,
    circle: scene.circlePool.capacity,
    rect: scene.rectPool.capacity,
    graphics: scene.graphicsPool.capacity,
    sprite: scene.spritePool.capacity,
    shadow: scene.shadowPool.capacity,
    floatingText: scene.floatingTextPool.capacity,
    nameTag: scene.nameTagTextPool.capacity,
    intentBadge: scene.intentBadgeTextPool.capacity,
    proj: scene.bossAttackManager.projectilePool.capacity,
    shock: scene.bossAttackManager.shockwavePool.capacity,
    tele: scene.bossAttackManager.telegraphPool.capacity,
  };

  scene.conveyors = [];
  scene.player.setPosition(5 * TILE_SIZE + 20, 1 * TILE_SIZE + 20);
  gameEmitter.emit('relics-updated', {
    maxSlots: 2,
    equipped: [RelicId.SOLAR_CAPACITOR, RelicId.VAMPIRIC_CONFECTION],
  });
  scene.startBossEncounter('steam_toy_titan');
  scene.activeBoss.bossState = BossState.PHASE_2;
  scene.startCrisisMode(CrisisType.SOLAR_FLARES);
  scene.crisisManager.getActiveCrisis()?.setStage(CrisisStage.OUTBREAK);

  let solarOvershieldsBroken = 0;

  for (let frame = 0; frame < 10000; frame++) {
    const dt = 16.67;
    scene.player.setPosition(5 * TILE_SIZE + 20, 1 * TILE_SIZE + 20);
    if (frame % 300 === 0) {
      scene.collectItem('SPEED_SURGE', scene.player.x, scene.player.y);
      scene.collectItem('SHIELD', scene.player.x, scene.player.y);
    }
    if (frame % 350 === 0) {
      scene.bossAttackManager.spawnProjectile(BossProjectileType.GEAR_SHARD, 300, 260, 85, -65, 10, 750, 1);
      scene.bossAttackManager.spawnShockwave(300, 260, 130, 250, 1);
    }
    if (!scene.relicManager.hasSolarShield) {
      scene.isInvulnerable = true;
      scene.shieldInvulnerableUntil = scene.time.now + 1000;
    }
    advanceTimers(dt);
    scene.update(scene.time.now, dt);
    if (scene.relicManager.hasSolarShield) {
      scene.isInvulnerable = false;
      scene.shieldInvulnerableUntil = 0;
      scene.playerDie();
      solarOvershieldsBroken++;
    }
  }

  assert.ok(solarOvershieldsBroken >= 15, `Expected repeated Solar Overshield charge/break cycles, got ${solarOvershieldsBroken}`);
  assert.equal(scene.isGameOver, false, 'Player must survive entire 10,000-frame soak without false defeat');

  scene.stopCrisisMode();
  scene.dismissBoss();
  gameEmitter.emit('relics-updated', { maxSlots: 2, equipped: [] });
  scene.shieldCharges = 0;
  scene.hasShield = false;
  advanceTimers(12000);
  scene.update(scene.time.now, 12000);
  scene.releaseAllActiveExplosions();
  scene.bossAttackManager.resetAll();
  scene.floatingTextManager.reset();

  const poolsToVerify = [
    ['activeBuffPool', scene.activeBuffPool, initialCaps.buff],
    ['masteryBonusPool', scene.masteryBonusPool, initialCaps.mastery],
    ['circlePool', scene.circlePool, initialCaps.circle],
    ['rectPool', scene.rectPool, initialCaps.rect],
    ['graphicsPool', scene.graphicsPool, initialCaps.graphics],
    ['spritePool', scene.spritePool, initialCaps.sprite],
    ['shadowPool', scene.shadowPool, initialCaps.shadow],
    ['floatingTextPool', scene.floatingTextPool, initialCaps.floatingText],
    ['nameTagTextPool', scene.nameTagTextPool, initialCaps.nameTag],
    ['intentBadgeTextPool', scene.intentBadgeTextPool, initialCaps.intentBadge],
    ['bossProjectilePool', scene.bossAttackManager.projectilePool, initialCaps.proj],
    ['bossShockwavePool', scene.bossAttackManager.shockwavePool, initialCaps.shock],
    ['bossTelegraphPool', scene.bossAttackManager.telegraphPool, initialCaps.tele],
  ];

  for (const [name, pool, expectedCap] of poolsToVerify) {
    assert.equal(pool.verifyInvariants(), true, `${name} must preserve structural invariants after 10k-frame soak`);
    assert.equal(pool.capacity, expectedCap, `${name} must maintain fixed capacity with zero dynamic expansion`);
  }
  assert.equal(scene.activeBuffPool.activeCount, 0);
  assert.equal(scene.masteryBonusPool.activeCount, 0);
  assert.equal(scene.circlePool.activeCount, 0);
  assert.equal(scene.shieldVisual, null);

  scene.shutdown();
});
