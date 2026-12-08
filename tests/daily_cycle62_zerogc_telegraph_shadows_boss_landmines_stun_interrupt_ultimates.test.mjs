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
  TankEnemy,
  GhostEnemy,
  ShieldGuardAlly,
  EnemyState,
} = await import('../src/game/entities/index.ts');
const {
  ROWS,
  COLS,
  TILE_SIZE,
  TILE_EMPTY,
  TILE_WALL,
} = await import('../src/game/pathfinding.ts');
const {
  GummyBearBoss,
  QueenBeeBoss,
  HamsterBoss,
  BossState,
  TelegraphEngine,
} = await import('../src/game/bosses/index.ts');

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
  const overlapHandlers = [];
  const floatingTexts = [];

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
    const repSnapshot = [...repeatingEvents];
    for (let i = 0; i < repSnapshot.length; i++) {
      const ev = repSnapshot[i];
      if (!ev || ev.removed || ev.paused) continue;
      const delay = typeof ev.delay === 'number' && ev.delay > 0 ? ev.delay : 16;
      ev.elapsed = (ev.elapsed || 0) + dtMs;
      while (!ev.removed && ev.elapsed >= delay) {
        ev.elapsed -= delay;
        if (typeof ev.callback === 'function') {
          ev.callback();
        }
        if (ev.repeatsRemaining <= 0) {
          ev.removed = true;
          break;
        }
        ev.repeatsRemaining--;
      }
    }
    for (let i = repeatingEvents.length - 1; i >= 0; i--) {
      if (repeatingEvents[i].removed) {
        repeatingEvents.splice(i, 1);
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
      overlap: (objA, objB, callback) => {
        overlapHandlers.push({ objA, objB, callback });
      },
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

  const origSpawnFloatingText = scene.spawnFloatingText.bind(scene);
  scene.spawnFloatingText = (x, y, text, color) => {
    floatingTexts.push(String(text));
    return origSpawnFloatingText(x, y, text, color);
  };

  return {
    scene,
    gameEmitter,
    activeTweens,
    overlapHandlers,
    floatingTexts,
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

test('Cycle 62.1: TelegraphEngine idle dirty-check short-circuit & player/entity dropShadow setDepth/transform dirty guards eliminate redundant 60-FPS calls', () => {
  const { scene, makeStatefulObject } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  createOpenCorridorMap(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);

  // 1. TelegraphEngine idle short-circuit: 0 clear() calls & 0 typed-array fills while idle
  const mockRenderer = makeStatefulObject('graphics');
  let clearCalls = 0;
  mockRenderer.clear = () => {
    clearCalls++;
    return mockRenderer;
  };
  const tg = new TelegraphEngine(mockRenderer);

  for (let i = 0; i < 60; i++) {
    tg.update(16);
    tg.render(i * 16);
  }
  assert.equal(clearCalls, 0, 'Idle TelegraphEngine with 0 active telegraphs must issue 0 Graphics.clear() calls');

  const reg = tg.registerAttack(0, [3 * COLS + 3, 3 * COLS + 4], 100);
  assert.equal(reg.success, true);
  tg.update(40);
  tg.render(1000);
  assert.equal(clearCalls, 1, 'Active TelegraphEngine must clear and render active tiles');

  // Impact transition back to activeCount === 0 clears canvas once, then short-circuits
  tg.update(80);
  assert.equal(tg.activeCount, 0);
  tg.render(1080);
  assert.equal(clearCalls, 2, 'Transition frame back to activeCount === 0 must clear stale canvas once');

  for (let i = 0; i < 60; i++) {
    tg.update(16);
    tg.render(1100 + i * 16);
  }
  assert.equal(clearCalls, 2, 'Subsequent idle frames after impact must issue 0 Graphics.clear() calls');

  // Also verify cancelAttack -> render clears canvas once and then goes quiet
  const reg2 = tg.registerAttack(0, [4 * COLS + 4], 1500);
  tg.render(2000);
  assert.equal(clearCalls, 3);
  tg.cancelAttack(reg2.attackId);
  assert.equal(tg.activeCount, 0);
  tg.render(2016);
  assert.equal(clearCalls, 4, 'cancelAttack -> render must clear cancelled telegraph once');
  tg.render(2032);
  assert.equal(clearCalls, 4, 'Post-cancel idle render must skip Graphics.clear()');

  // 2. Player & Entity dropShadow depth=6 and transform dirty-checking
  assert.ok(scene.playerDropShadow, 'Player dropShadow must be attached from shadowPool');
  assert.equal(scene.playerDropShadow.depth, 6);

  const chaser = new ChaserEnemy(scene, 5 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.attachEntityDropShadow(chaser, 1.0);
  chaser.applyStun(60_000, scene.time.now);
  scene.enemies.add(chaser);
  assert.ok(chaser.dropShadow, 'Entity dropShadow must be attached from shadowPool');

  // Prime first frame
  scene.update(scene.time.now, 16);

  let playerShadowDepthCalls = 0;
  let entityShadowDepthCalls = 0;
  let entityShadowScaleCalls = 0;
  let entityShadowAlphaCalls = 0;

  const origPlayerShadowDepth = scene.playerDropShadow.setDepth.bind(scene.playerDropShadow);
  const origEntityShadowDepth = chaser.dropShadow.setDepth.bind(chaser.dropShadow);
  const origEntityShadowScale = chaser.dropShadow.setScale.bind(chaser.dropShadow);
  const origEntityShadowAlpha = chaser.dropShadow.setAlpha.bind(chaser.dropShadow);

  scene.playerDropShadow.setDepth = (...args) => {
    playerShadowDepthCalls++;
    return origPlayerShadowDepth(...args);
  };
  chaser.dropShadow.setDepth = (...args) => {
    entityShadowDepthCalls++;
    return origEntityShadowDepth(...args);
  };
  chaser.dropShadow.setScale = (...args) => {
    entityShadowScaleCalls++;
    return origEntityShadowScale(...args);
  };
  chaser.dropShadow.setAlpha = (...args) => {
    entityShadowAlphaCalls++;
    return origEntityShadowAlpha(...args);
  };

  for (let i = 0; i < 30; i++) {
    scene.time.now += 16;
    scene.update(scene.time.now, 16);
  }
  assert.equal(playerShadowDepthCalls, 0, 'playerDropShadow at depth 6 must skip redundant setDepth(6) calls');
  assert.equal(entityShadowDepthCalls, 0, 'entity dropShadow at depth 6 must skip redundant setDepth(6) calls');
  assert.equal(entityShadowScaleCalls, 0, 'Stationary stunned entity shadow must skip redundant setScale calls');
  assert.equal(entityShadowAlphaCalls, 0, 'Stationary stunned entity shadow must skip redundant setAlpha calls');

  // Moving entity updates shadow coordinates cleanly
  chaser.setPosition(6 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  chaser.body.reset(6 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  scene.time.now += 16;
  scene.update(scene.time.now, 16);
  assert.equal(chaser.dropShadow.x, 6 * TILE_SIZE + 20);
  assert.equal(chaser.dropShadow.y, 6 * TILE_SIZE + 20 + 14);
  assert.equal(entityShadowDepthCalls, 0, 'Moving entity shadow still stays at depth 6 without re-queuing depth sort');

  scene.shutdown();
});

test('Cycle 62.2: executeNuclearBarrage explosion sprite transient cleanup on mid-barrage abort & 100-damage Ultimate Skills penetrating minion i-frames', () => {
  const { scene, overlapHandlers, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  createOpenCorridorMap(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);

  // 1. Cast NUCLEAR_BARRAGE, detonate warheads so pooled explosion sprites spawn, then abort BEFORE 280ms cleanup timer
  scene.player.setPosition(7 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  scene.ultimateGauge = scene.ultimateMax;
  scene.ultimateLockoutRemaining = 0;
  assert.equal(scene.triggerUltimate('NUCLEAR_BARRAGE'), true);

  // Advance 1500ms so all 4x4 warheads (fuse 1270..1480ms) detonate and spawn 280ms explosion sprites,
  // stopping BEFORE the final wave's 1480+280=1760ms timer expires!
  advanceTimers(1500);
  assert.ok(
    scene.explosions.countActive(true) > 0,
    'Mid-barrage detonation must have active pooled explosion sprites prior to 280ms expiry'
  );

  scene.abortPendingTransientEffects();
  assert.equal(
    scene.explosions.countActive(true),
    0,
    'abortPendingTransientEffects must reclaim all in-flight Nuclear Barrage explosion sprites immediately'
  );
  assert.equal(scene.circlePool.activeCount, 0, 'All Nuclear Barrage warhead circles must be reclaimed');
  assert.equal(scene.circlePool.verifyInvariants(), true);

  // 2. Verify all four 100-damage Ultimate Skills penetrate active minion invulnerableTimer i-frame armor
  // 2a. NUCLEAR_BARRAGE vs i-framed TankEnemy (4 HP, 1200ms i-frame)
  const tankBarrage = new TankEnemy(scene, 8 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  tankBarrage.invulnerableTimer = 1200;
  scene.enemies.add(tankBarrage);
  scene.ultimateGauge = scene.ultimateMax;
  scene.ultimateLockoutRemaining = 0;
  assert.equal(scene.triggerUltimate('NUCLEAR_BARRAGE'), true);
  advanceTimers(1900);
  assert.equal(tankBarrage.isDead, true, 'NUCLEAR_BARRAGE (100 dmg) must kill i-framed TankEnemy');

  // 2b. SUPER_NOVA vs i-framed TankEnemy
  const tankNova = new TankEnemy(scene, 8 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  tankNova.invulnerableTimer = 1200;
  scene.enemies.add(tankNova);
  scene.ultimateGauge = scene.ultimateMax;
  scene.ultimateLockoutRemaining = 0;
  assert.equal(scene.triggerUltimate('SUPER_NOVA'), true);
  advanceTimers(900);
  assert.equal(tankNova.isDead, true, 'SUPER_NOVA (100 dmg) must kill i-framed TankEnemy');

  // 2c. METEOR_STRIKE vs i-framed BomberEnemy (place enemy at player tile with no soft blocks so meteor targets enemy)
  scene.enemies.clear(true, true);
  const bomberMeteor = new BomberEnemy(scene, 7 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  bomberMeteor.invulnerableTimer = 800;
  scene.enemies.add(bomberMeteor);
  scene.ultimateGauge = scene.ultimateMax;
  scene.ultimateLockoutRemaining = 0;
  assert.equal(scene.triggerUltimate('METEOR_STRIKE'), true);
  advanceTimers(2600);
  assert.equal(bomberMeteor.isDead, true, 'METEOR_STRIKE (100 dmg) must kill i-framed BomberEnemy');

  // 2d. AEGIS_OVERDRIVE contact reflection vs i-framed TankEnemy
  const tankAegis = new TankEnemy(scene, 7 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  tankAegis.invulnerableTimer = 1200;
  scene.enemies.add(tankAegis);
  scene.ultimateGauge = scene.ultimateMax;
  scene.ultimateLockoutRemaining = 0;
  assert.equal(scene.triggerUltimate('AEGIS_OVERDRIVE'), true);
  const playerEnemyOverlap = overlapHandlers.find(
    (h) => h.objA === scene.player && h.objB === scene.enemies
  );
  assert.ok(playerEnemyOverlap, 'Player-vs-enemies overlap handler must be registered');
  playerEnemyOverlap.callback(scene.player, tankAegis);
  assert.equal(tankAegis.isDead, true, 'AEGIS_OVERDRIVE contact reflection (100 dmg) must kill i-framed TankEnemy');

  scene.shutdown();
});

test('Cycle 62.3: Armed LANDMINE boss immunity in cutscenes, grounded GummyBear & dashing Hamster traps, and 60-FPS continuous leap/dive crater lures', () => {
  const { scene, floatingTexts, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  createOpenCorridorMap(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.maxBombs = 8;
  scene.bombPower = 2;

  const plantArmedMine = (row, col) => {
    const savedType = scene.activeBombType;
    const savedX = scene.player.x;
    const savedY = scene.player.y;
    scene.activeBombType = 'LANDMINE';
    const mine = plantPlayerBombAtTile(scene, row, col);
    scene.activeBombType = savedType;
    scene.player.setPosition(savedX, savedY);
    assert.ok(mine, `Landmine must be planted at (${row}, ${col})`);
    advanceTimers(500);
    return mine;
  };

  scene.player.setPosition(1 * TILE_SIZE + 20, 1 * TILE_SIZE + 20);

  // 1. Cutscene protection (INTRO & INTERMISSION) + Grounded GummyBearBoss stepping onto armed LANDMINE
  scene.startBossEncounter('king_gummy_bear');
  const gummy = scene.activeBoss;
  assert.ok(gummy instanceof GummyBearBoss);
  gummy.x = 6 * TILE_SIZE + 20;
  gummy.y = 6 * TILE_SIZE + 20;
  gummy.bossState = BossState.INTRO;
  const mineGummy = plantArmedMine(6, 6);

  scene.update(scene.time.now, 16);
  assert.equal(mineGummy.active, true, 'Boss in INTRO cutscene must NOT prematurely waste armed LANDMINE');

  gummy.bossState = BossState.INTERMISSION;
  scene.update(scene.time.now + 16, 16);
  assert.equal(mineGummy.active, true, 'Boss in INTERMISSION cutscene must NOT prematurely waste armed LANDMINE');

  // Transition to grounded PHASE_1: stepping onto armed LANDMINE must stun 2.5s & deal 1 HP (not Gelatin Skin 0-dmg deflect!)
  const gummyHpBefore = gummy.currentHp;
  floatingTexts.length = 0;
  gummy.bossState = BossState.PHASE_1;
  gummy.isAirborne = false;
  scene.update(scene.time.now + 32, 16);
  assert.equal(mineGummy.active, false, 'Grounded PHASE_1 GummyBearBoss must detonate armed LANDMINE');
  assert.equal(gummy.bossState, BossState.STUNNED, 'Grounded GummyBearBoss stepping on LANDMINE must enter STUNNED');
  assert.equal(gummy.currentHp, gummyHpBefore - 1, 'Grounded GummyBearBoss must take 1 HP damage from LANDMINE');
  assert.equal(
    floatingTexts.some((t) => t.includes('GELATIN SKIN DEFLECTED')),
    false,
    'Armed LANDMINE collision must stun before detonation rather than deflecting off Gelatin Skin'
  );

  // 2. Continuous 60-FPS (16ms/frame) GummyBearBoss Royal Leap onto armed LANDMINE -> full 4.0s Masterplay Landing Lure!
  gummy.bossState = BossState.PHASE_1;
  gummy.stunTimerMs = 0;
  gummy.x = 3 * TILE_SIZE + 20;
  gummy.y = 3 * TILE_SIZE + 20;
  const mineLeap = plantArmedMine(7, 7);
  const gummyHpBeforeLeap = gummy.currentHp;
  floatingTexts.length = 0;
  gummy.initiateRoyalLeap(7 * TILE_SIZE + 20, 7 * TILE_SIZE + 20, 640);

  // Step 45 continuous 16ms frames (720ms > 640ms) so leapElevation smoothly passes through <= 20 before touchdown!
  let stunnedAtTouchdownMs = 0;
  for (let f = 0; f < 45; f++) {
    scene.time.now += 16;
    scene.update(scene.time.now, 16);
    if (gummy.bossState === BossState.STUNNED && stunnedAtTouchdownMs === 0) {
      stunnedAtTouchdownMs = gummy.stunTimerMs;
    }
  }
  assert.equal(mineLeap.active, false, 'Touchdown onto armed LANDMINE must detonate it');
  assert.equal(stunnedAtTouchdownMs, 4000, 'Continuous 60-FPS leap onto armed LANDMINE must trigger full 4.0s Masterplay Lure');
  assert.equal(gummy.currentHp, gummyHpBeforeLeap - 1);
  assert.ok(floatingTexts.some((t) => t.includes('MASTERPLAY LURE')));

  // 3. Dashing HamsterBoss charging into armed LANDMINE (+ adjacent REGULAR bomb chain combo!)
  scene.startBossEncounter('captain_nibbles');
  const hamster = scene.activeBoss;
  assert.ok(hamster instanceof HamsterBoss);
  hamster.bossState = BossState.PHASE_1;
  hamster.x = 5 * TILE_SIZE + 20;
  hamster.y = 5 * TILE_SIZE + 20;
  const mineHamster = plantArmedMine(5, 6);
  const chainBomb = plantPlayerBombAtTile(scene, 5, 7);
  scene.player.setPosition(1 * TILE_SIZE + 20, 1 * TILE_SIZE + 20);

  const hamsterHpBefore = hamster.currentHp;
  floatingTexts.length = 0;
  hamster.startDash({ x: 1, y: 0 });
  for (let f = 0; f < 10 && mineHamster.active; f++) {
    scene.time.now += 16;
    scene.update(scene.time.now, 16);
  }
  assert.equal(mineHamster.active, false, 'Dashing HamsterBoss must trigger armed LANDMINE');
  assert.equal(chainBomb.active, false, 'Armed LANDMINE trap must chain-detonate adjacent bomb');
  assert.equal(hamster.bossState, BossState.STUNNED);
  assert.ok(hamster.stunTimerMs >= 2900, `Dashing HamsterBoss must receive 3.0s Head-On Bomb Trap stun (got ${hamster.stunTimerMs})`);
  assert.equal(
    hamster.currentHp,
    hamsterHpBefore - 2,
    'Dashing HamsterBoss must take 1 HP from LANDMINE Head-On Trap + 1 HP from chained bomb blast'
  );
  assert.ok(floatingTexts.some((t) => t.includes('HEAD-ON BOMB TRAP')));
  assert.equal(floatingTexts.some((t) => t.includes('GYRO SHIELD DEFLECTED')), false);

  // 4. Continuous 60-FPS (16ms/frame) QueenBeeBoss Royal Dive onto armed LANDMINE -> full 3.5s Royal Dive Crater Trap!
  scene.startBossEncounter('queen_bee_cupcake');
  const queen = scene.activeBoss;
  assert.ok(queen instanceof QueenBeeBoss);
  queen.bossState = BossState.PHASE_1;
  queen.isGrounded = false;
  queen.x = 3 * TILE_SIZE + 20;
  queen.y = 3 * TILE_SIZE + 20;
  const mineDive = plantArmedMine(8, 6);
  const queenHpBefore = queen.currentHp;
  floatingTexts.length = 0;
  queen.initiateRoyalDive(6 * TILE_SIZE + 20, 8 * TILE_SIZE + 20);
  assert.equal(mineDive.x, queen.targetDiveX);
  assert.equal(mineDive.y, queen.targetDiveY);

  let queenStunAtImpactMs = 0;
  for (let f = 0; f < 85; f++) {
    scene.time.now += 16;
    scene.update(scene.time.now, 16);
    if (queen.bossState === BossState.STUNNED && queenStunAtImpactMs === 0) {
      queenStunAtImpactMs = queen.stunTimerMs;
    }
  }
  assert.equal(mineDive.active, false, 'Royal Dive impact onto armed LANDMINE must detonate it');
  assert.equal(
    queenStunAtImpactMs,
    3500,
    'Continuous 60-FPS Royal Dive onto armed LANDMINE must trigger full 3.5s Royal Dive Crater Trap (not premature 2.5s mid-air collision)'
  );
  assert.equal(queen.currentHp, queenHpBefore - 1);
  assert.ok(floatingTexts.some((t) => t.includes('ROYAL DIVE CRATER TRAP')));

  scene.shutdown();
});

test('Cycle 62.4: ChaserEnemy mid-WINDUP/ATTACK stun cancellation & post-stun intent sync, BomberEnemy intent recovery, and GhostEnemy mid-dash stun + materialized opacity', () => {
  const { scene } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  createOpenCorridorMap(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);

  // Place player off-axis so post-stun Chaser stays in TRACKING without immediately re-entering corridor LoS WINDUP
  scene.player.setPosition(2 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);

  // 1. ChaserEnemy stunned mid-WINDUP and mid-ATTACK cancels committed corridor dash cleanly
  const chaser = new ChaserEnemy(scene, 6 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  chaser.attackDir.x = 1;
  chaser.attackDir.y = 0;
  chaser.changeState(EnemyState.WINDUP);
  assert.equal(chaser.overheadUI.intentGlyph, '⚠️');

  chaser.applyStun(500, 1000);
  assert.equal(chaser.isStunned, true);
  assert.equal(chaser.aiState, EnemyState.TRACKING, 'Stunning Chaser mid-WINDUP must cancel windup back to TRACKING');
  assert.equal(chaser.stateTimer, 0);
  assert.equal(chaser.attackDir.x, 0);
  assert.equal(chaser.overheadUI.intentGlyph, '💫');

  // Expire stun via standalone updateEntity (preserves Cycle 58.5 hidden passive glyph contract)
  chaser.updateEntity(16, 1600);
  assert.equal(chaser.isStunned, false);
  assert.equal(chaser.overheadUI.isIntentVisible, false);

  // Next active updateAI tick restores '!' tracking intent without unwarned 240 px/s dash!
  chaser.updateAI(16, 1616, scene.player, scene.map, scene.bombHazardMask);
  assert.equal(chaser.aiState, EnemyState.TRACKING);
  assert.equal(chaser.overheadUI.isIntentVisible, true);
  assert.equal(chaser.overheadUI.intentGlyph, '!');
  const postStunSpeed = Math.hypot(chaser.body.velocity.x, chaser.body.velocity.y);
  assert.ok(postStunSpeed <= chaser.config.trackSpeed + 1, `Cancelled dash must not resume 240 px/s speed (got ${postStunSpeed})`);

  // Also test stun mid-ATTACK (240 px/s dash)
  chaser.attackDir.x = -1;
  chaser.attackDir.y = 0;
  chaser.changeState(EnemyState.ATTACK);
  assert.equal(chaser.overheadUI.intentGlyph, '⚡');
  chaser.applyStun(400, 2000);
  assert.equal(chaser.aiState, EnemyState.TRACKING, 'Stunning Chaser mid-ATTACK must cancel active dash');
  assert.equal(chaser.body.velocity.x, 0);
  assert.equal(chaser.overheadUI.intentGlyph, '💫');
  chaser.destroy();

  // 2. BomberEnemy post-stun active AI intent recovery ('💣' at 2 HP, '😈' at 1 HP)
  const bomber = new BomberEnemy(scene, 7 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  bomber.applyStun(400, 3000);
  assert.equal(bomber.overheadUI.intentGlyph, '💫');
  bomber.updateAI(16, 3500, scene.player, scene.map, scene.bombHazardMask);
  assert.equal(bomber.isStunned, false);
  assert.equal(bomber.overheadUI.isIntentVisible, true);
  assert.equal(bomber.overheadUI.intentGlyph, '💣', '2-HP BomberEnemy must re-assert 💣 intent after stun expires');

  bomber.invulnerableTimer = 0;
  bomber.takeDamage(1, 'player', 3600);
  assert.equal(bomber.hp, 1);
  assert.equal(bomber.overheadUI.intentGlyph, '😈');
  bomber.applyStun(400, 3700);
  assert.equal(bomber.overheadUI.intentGlyph, '💫');
  bomber.updateAI(16, 4200, scene.player, scene.map, scene.bombHazardMask);
  assert.equal(bomber.overheadUI.intentGlyph, '😈', '1-HP Enraged BomberEnemy must re-assert 😈 intent after stun expires');
  bomber.destroy();

  // 3. GhostEnemy mid-dash stun cancellation & materialized 1.0 alpha preservation
  const ghost = new GhostEnemy(scene, 6 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  ghost.isMaterialized = true;
  ghost.materializeUntil = 6000;
  ghost.setAlpha(1.0);
  ghost.isDashing = true;
  ghost.dashRemainingMs = 450;
  ghost.dashDir.x = 1;
  ghost.dashDir.y = 0;

  ghost.applyStun(500, 5000);
  assert.equal(ghost.isDashing, false, 'Stunning GhostEnemy mid-dash must cancel isDashing');
  assert.equal(ghost.dashRemainingMs, 0, 'Stunning GhostEnemy mid-dash must zero dashRemainingMs');
  assert.equal(ghost.body.velocity.x, 0);

  // While stunned and still materialized (t=5200 < 6000), updateAI/updateEntity must preserve solid 1.0 alpha!
  ghost.updateAI(16, 5200, scene.player, scene.map, scene.bombHazardMask);
  assert.equal(ghost.alpha, 1.0, 'Materialized GhostEnemy must keep solid 1.0 alpha while stunned');

  // After stun ends (t=5600 < 6000), Ghost does NOT burst forward with a stale frozen dash!
  ghost.updateAI(16, 5600, scene.player, scene.map, scene.bombHazardMask);
  assert.equal(ghost.isStunned, false);
  assert.equal(ghost.isDashing, false);
  const ghostSpeed = Math.hypot(ghost.body.velocity.x, ghost.body.velocity.y);
  assert.ok(ghostSpeed <= ghost.config.phaseSpeed + 1, `Cancelled Ghost dash must not resume dashSpeed (got ${ghostSpeed})`);

  // Once materializeUntil (6000) expires, Ghost returns to ethereal pulsing alpha (< 1.0)
  ghost.updateAI(16, 6100, scene.player, scene.map, scene.bombHazardMask);
  assert.equal(ghost.isMaterialized, false);
  assert.ok(ghost.alpha < 1.0, 'Expired materialization must restore ethereal translucent alpha');
  ghost.destroy();

  scene.shutdown();
});

test('Cycle 62.5: 10,000-Frame Continuous Zero-GC Chaos Soak across TelegraphEngine, dropShadows, armed LANDMINE boss traps, stun interruptions, and Nuclear Barrage aborts', () => {
  const { scene, activeTweens, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  createOpenCorridorMap(scene);
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.maxBombs = 8;

  const chaser = new ChaserEnemy(scene, 5 * TILE_SIZE + 20, 4 * TILE_SIZE + 20);
  scene.attachEntityDropShadow(chaser, 1.0);
  scene.enemies.add(chaser);

  const bomber = new BomberEnemy(scene, 8 * TILE_SIZE + 20, 4 * TILE_SIZE + 20);
  scene.attachEntityDropShadow(bomber, 1.0);
  scene.enemies.add(bomber);

  const ghost = new GhostEnemy(scene, 5 * TILE_SIZE + 20, 8 * TILE_SIZE + 20);
  scene.attachEntityDropShadow(ghost, 1.0);
  scene.enemies.add(ghost);

  const aegis = new ShieldGuardAlly(scene, 3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.attachEntityDropShadow(aegis, 1.0);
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
    // Alternate stationary stretches (exercising dropShadow & OverheadUI dirty-check skips) and movement
    if ((frame & 63) === 0) {
      scene.player.setPosition(
        (2 + ((frame >>> 6) % 4)) * TILE_SIZE + 20,
        (2 + ((frame >>> 7) % 3)) * TILE_SIZE + 20
      );
    }
    scene.isInvulnerable = true;
    scene.shieldInvulnerableUntil = scene.time.now + 1000;

    // Exercise TelegraphEngine active & idle phases
    if (frame % 400 === 20 && scene.telegraphEngine) {
      scene.telegraphEngine.registerAttack(0, [7 * COLS + 7, 7 * COLS + 8], 180);
    }

    // Revive and stun-interrupt enemies mid-charge / mid-dash
    if (frame % 350 === 0) {
      if (!chaser.active || chaser.isDead) {
        chaser.reviveAt(5 * TILE_SIZE + 20, 4 * TILE_SIZE + 20);
        scene.attachEntityDropShadow(chaser, 1.0);
      }
      chaser.attackDir.x = 1;
      chaser.attackDir.y = 0;
      chaser.changeState(EnemyState.ATTACK);
    } else if (frame % 350 === 5 && chaser.active && !chaser.isDead) {
      chaser.applyStun(180, scene.time.now);
    }

    if (frame % 450 === 0) {
      if (!ghost.active || ghost.isDead) {
        ghost.reviveAt(5 * TILE_SIZE + 20, 8 * TILE_SIZE + 20);
        scene.attachEntityDropShadow(ghost, 1.0);
      }
      ghost.isMaterialized = true;
      ghost.materializeUntil = scene.time.now + 240;
      ghost.setAlpha(1.0);
      ghost.isDashing = true;
      ghost.dashRemainingMs = 200;
      ghost.dashDir.x = 0;
      ghost.dashDir.y = -1;
    } else if (frame % 450 === 4 && ghost.active && !ghost.isDead) {
      ghost.applyStun(160, scene.time.now);
    }

    if (frame % 500 === 0) {
      if (!bomber.active || bomber.isDead) {
        bomber.reviveAt(8 * TILE_SIZE + 20, 4 * TILE_SIZE + 20);
        scene.attachEntityDropShadow(bomber, 1.0);
      }
      if (!aegis.active || aegis.isDead) {
        aegis.reviveAt(3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
        scene.attachEntityDropShadow(aegis, 1.0);
      } else {
        aegis.hp = aegis.maxHp;
      }
    }

    // Rotate across GummyBearBoss, QueenBeeBoss, and HamsterBoss with armed LANDMINE traps
    if (frame === 2500) {
      scene.startBossEncounter('queen_bee_cupcake');
      if (scene.activeBoss instanceof QueenBeeBoss) {
        scene.activeBoss.bossState = BossState.PHASE_1;
      }
    } else if (frame === 5500) {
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

    if (frame % 700 === 100 && scene.activeBoss && scene.activeBoss.currentHp > 3) {
      const savedX = scene.player.x;
      const savedY = scene.player.y;
      scene.activeBombType = 'LANDMINE';
      const mine = plantPlayerBombAtTile(scene, 9, 9);
      scene.activeBombType = 'REGULAR';
      scene.player.setPosition(savedX, savedY);
      if (mine) {
        mine.setData('armedAtMs', scene.time.now);
        if (scene.activeBoss instanceof GummyBearBoss) {
          scene.activeBoss.initiateRoyalLeap(9 * TILE_SIZE + 20, 9 * TILE_SIZE + 20, 160);
        } else if (scene.activeBoss instanceof QueenBeeBoss) {
          scene.activeBoss.isGrounded = false;
          scene.activeBoss.bossState = BossState.PHASE_1;
          scene.activeBoss.initiateRoyalDive(9 * TILE_SIZE + 20, 9 * TILE_SIZE + 20);
          scene.activeBoss.diveTimerMs = 160;
        } else if (scene.activeBoss instanceof HamsterBoss) {
          scene.activeBoss.bossState = BossState.PHASE_1;
          scene.activeBoss.x = 8 * TILE_SIZE + 20;
          scene.activeBoss.y = 9 * TILE_SIZE + 20;
          scene.activeBoss.startDash({ x: 1, y: 0 });
        }
      }
    }

    // Periodically cast NUCLEAR_BARRAGE and abort mid-explosion to stress transient explosion pool cleanup
    if (frame % 2000 === 1000) {
      scene.ultimateGauge = scene.ultimateMax;
      scene.ultimateLockoutRemaining = 0;
      scene.triggerUltimate('NUCLEAR_BARRAGE');
    } else if (frame % 2000 === 1090) {
      scene.abortPendingTransientEffects();
    }

    advanceTimers(dt);
    scene.update(scene.time.now, dt);
  }

  // Drain all remaining timers & transient animations cleanly
  scene.dismissBoss();
  scene.abortPendingTransientEffects();
  scene.releaseAllActiveBombResources();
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

  assert.equal(scene.explosions.countActive(true), 0, 'All pooled explosion sprites must recycle cleanly');
  assert.equal(scene.floatingTextPool.activeCount, 0, 'All floating texts must recycle cleanly');
  assert.ok(activeTweens.size < 32, `Active tweens must stay bounded (got ${activeTweens.size})`);

  scene.shutdown();
  assert.equal(activeTweens.size, 0, 'shutdown() must leave 0 active tweens');
});
