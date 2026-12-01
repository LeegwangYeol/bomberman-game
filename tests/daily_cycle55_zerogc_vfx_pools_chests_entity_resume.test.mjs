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
  BomberEnemy,
  ChaserEnemy,
  TankEnemy,
  GhostEnemy,
  MerchantNPC,
  EnemyState,
} = await import('../src/game/entities/index.ts');
const {
  MiniBomberAlly,
  PetDroneAlly,
  ShieldGuardAlly,
} = await import('../src/game/entities/AllyEntities.ts');
const {
  ROWS,
  COLS,
  TILE_SIZE,
  TILE_EMPTY,
  TILE_WALL,
  TILE_BLOCK,
} = await import('../src/game/pathfinding.ts');
const {
  BossState,
} = await import('../src/game/bosses/index.ts');
const {
  ULTIMATE_SKILLS,
} = await import('../src/game/ultimate_skills.ts');
const {
  ITEM_DEFINITIONS,
} = await import('../src/game/gameplay_mechanics.ts');
const {
  PerkTreeManager,
} = await import('../src/game/progression/index.ts');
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
  const colliders = [];
  const overlapHandlers = [];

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

  const advanceTimers = (dtMs) => {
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
    const repSnap = [...repeatingEvents];
    for (let i = 0; i < repSnap.length; i++) {
      const ev = repSnap[i];
      if (!ev || ev.removed || ev.paused || !ev.delay || ev.loop) continue;
      ev.elapsed += dtMs;
      while (!ev.removed && ev.elapsed >= ev.delay) {
        ev.elapsed -= ev.delay;
        if (typeof ev.callback === 'function') {
          ev.callback.call(ev.callbackScope ?? scene);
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
        if (tw._elapsedMs >= totalMs && typeof tw.complete === 'function') {
          tw.complete();
        }
      }
    }
  };

  const activeTweens = new Set();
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
      scrollFactorX: 1,
      scrollFactorY: 1,
      strokeWidth: 0,
      strokeColor: 0,
      strokeAlpha: 0,
      fillColor: 0xffffff,
      fillAlpha: 1,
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
      drawCalls: [],
      anims: { play: () => {}, stop: () => {} },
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
      setScrollFactor(fx, fy = fx) {
        this.scrollFactorX = fx;
        this.scrollFactorY = fy;
        return this;
      },
      setStrokeStyle(width, color = 0, alpha = 1) {
        this.strokeWidth = width;
        this.strokeColor = color;
        this.strokeAlpha = alpha;
        return this;
      },
      setFillStyle(color, alpha = 1) {
        if (typeof color === 'number') this.fillColor = color;
        this.fillAlpha = alpha;
        return this;
      },
      setRadius(r) {
        this.radius = r;
        return this;
      },
      setSize(w, h) {
        this.width = w;
        this.height = h;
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
      setRotation(r) {
        this.rotation = r;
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
        this.drawCalls.length = 0;
        return this;
      },
      lineStyle() {
        return this;
      },
      fillStyle(color, alpha = 1) {
        this.fillColor = color;
        this.fillAlpha = alpha;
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
        return this;
      },
      strokeCircle() {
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
      collider: (objA, objB, cb, processCb) => {
        colliders.push({ objA, objB, cb, processCb });
      },
      overlap: (objA, objB, cb) => {
        overlapHandlers.push({ objA, objB, cb });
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

  return {
    scene,
    gameEmitter,
    activeTimers,
    activeTweens,
    overlapHandlers,
    advanceTimers,
  };
}

test('Cycle 55.1: In-flight BaseEntity death sparks, PetDrone bolt, ShieldGuard taunt ring, item grace glow, floating text, and shieldVisual reclaim 100% on Resume, Mode Switch, and Item Pickup', () => {
  const { scene, gameEmitter, overlapHandlers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);
  scene.items.clear(true, true);

  assert.equal(scene.circlePool.activeCount, 0, 'Baseline circlePool must start at 0 active');
  assert.equal(scene.floatingTextPool.activeCount, 0, 'Baseline floatingTextPool must start at 0 active');
  const baselineGraphicsActive = scene.graphicsPool.activeCount;

  // Capture a clean shieldless snapshot before unleashing transient VFX
  scene.hasShield = false;
  scene.shieldCharges = 0;
  const cleanSave = scene.captureRunState('manual');

  // 1. Immediate item pickup within 600ms grace period must immediately reclaim both itemShadow AND itemGlow
  scene.spawnItem(3, 5, 'SPEED_UP', scene.time.now);
  const spawnedItem = scene.items.getChildren().find((i) => i.active);
  assert.ok(spawnedItem, 'Spawned item must be active');
  assert.equal(scene.circlePool.activeCount, 1, 'Item grace glow must acquire 1 circlePool arc');

  const playerItemOverlap = overlapHandlers.find(
    (h) => h.objA === scene.player && h.objB === scene.items
  );
  assert.ok(playerItemOverlap, 'Player-item overlap handler must be registered');
  playerItemOverlap.cb(scene.player, spawnedItem);

  // Player pickup spawned 6 pickup sparks + 1 floating text, while releasing the item grace glow immediately
  assert.equal(
    scene.circlePool.activeCount,
    6,
    'Picking up item during grace period must release grace glow immediately (leaving only 6 pickup sparks)'
  );
  assert.equal(scene.floatingTextPool.activeCount, 1, 'Pickup floating text must acquire 1 floatingTextPool item');

  // 2. Spawn another item, trigger BaseEntity death (6 sparks), PetDrone bolt (1 arc), ShieldGuard ring (1 arc),
  //    extra floating texts, and acquire shieldVisual in graphicsPool
  scene.spawnItem(5, 5, 'BOMB_UP', scene.time.now);
  const dyingEnemy = new ChaserEnemy(scene, 7 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.enemies.add(dyingEnemy);
  scene.attachEntityDropShadow(dyingEnemy, 1.0);

  const targetEnemy = new ChaserEnemy(scene, 6 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.enemies.add(targetEnemy);
  scene.attachEntityDropShadow(targetEnemy, 1.0);

  const drone = new PetDroneAlly(scene, 5 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.allies.add(drone);
  drone.shootTimer = 0;
  // Pass empty items array so PetDrone fires stun bolt at targetEnemy
  drone.updateAI(16, scene.time.now, scene.player, [], [targetEnemy]);

  const aegis = new ShieldGuardAlly(scene, 4 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.allies.add(aegis);
  aegis.tauntTimer = 0;
  aegis.updateAI(16, scene.time.now, scene.player, 'right', [targetEnemy]);

  dyingEnemy.die(scene.time.now);

  // Activate player shield for 1 frame so shieldVisual is acquired in graphicsPool
  scene.hasShield = true;
  scene.shieldCharges = 1;
  scene.update(scene.time.now + 16, 16);
  assert.ok(scene.shieldVisual !== null, 'shieldVisual must be allocated while player has shield');
  assert.ok(
    scene.circlePool.activeCount >= 15,
    'circlePool must hold pickup sparks + item glow + PetDrone bolt + ShieldGuard ring + 6 death sparks'
  );
  assert.ok(scene.floatingTextPool.activeCount >= 1, 'floatingTextPool must hold in-flight combat text');
  assert.ok(scene.floatingTextManager.getActiveCount() >= 1, 'floatingTextManager must track active cascade');

  // 3. Emit resume-run-state to shieldless snapshot BEFORE any VFX tweens complete!
  gameEmitter.emit('resume-run-state', cleanSave);

  assert.equal(scene.circlePool.activeCount, 0, 'All transient circlePool arcs must reclaim to 0 on resume');
  assert.equal(scene.floatingTextPool.activeCount, 0, 'All floatingTextPool items must reclaim to 0 on resume');
  assert.equal(scene.floatingTextManager.getActiveCount(), 0, 'floatingTextManager cascade buffer must reset on resume');
  assert.equal(scene.shieldVisual, null, 'shieldVisual must release immediately when resuming shieldless state');
  assert.equal(scene.graphicsPool.activeCount, baselineGraphicsActive, 'graphicsPool must have zero leaked items');

  // 4. Repeat transient spawns and verify mode-changed also reclaims 100% cleanly
  scene.spawnFloatingText(200, 200, '+500 COMBO!', '#fbbf24');
  const dyingEnemy2 = new BomberEnemy(scene, 7 * TILE_SIZE + 20, 7 * TILE_SIZE + 20);
  scene.enemies.add(dyingEnemy2);
  dyingEnemy2.die(scene.time.now);
  assert.equal(scene.circlePool.activeCount, 6, '6 death sparks active before mode switch');
  assert.equal(scene.floatingTextPool.activeCount, 1, '1 floating text active before mode switch');

  gameEmitter.emit('mode-changed', 'standard');
  assert.equal(scene.circlePool.activeCount, 0, 'mode-changed must reclaim all death sparks');
  assert.equal(scene.floatingTextPool.activeCount, 0, 'mode-changed must reclaim all floating texts');
  assert.equal(scene.floatingTextManager.getActiveCount(), 0, 'mode-changed must reset floatingTextManager');
  assert.equal(scene.circlePool.verifyInvariants(), true);
  assert.equal(scene.floatingTextPool.verifyInvariants(), true);
  assert.equal(scene.graphicsPool.verifyInvariants(), true);

  scene.shutdown();
});

test('Cycle 55.2: Generation-guarded triggerHitStop & recordBossHitBombId timers cancel cleanly on Resume without clobbering new run physics pause or boss bomb-hit deduping', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);

  scene.startBossEncounter('queen_bee_matriarch');
  const cleanBossSave = scene.captureRunState('manual');

  // Record 'bomb_1' hit on old boss fight & trigger a 50ms hit-stop
  scene.recordBossHitBombId('bomb_1');
  assert.equal(scene.bossHitBombIds.has('bomb_1'), true);
  scene.triggerHitStop(50);
  assert.equal(scene.physics.world.isPaused, true, 'Old hit-stop pauses physics world');

  // Advance 20ms (30ms remaining on old hit-stop, 980ms remaining on old bomb_1 purge)
  advanceTimers(20);

  // Resume clean boss snapshot
  gameEmitter.emit('resume-run-state', cleanBossSave);
  assert.equal(scene.physics.world.isPaused, false, 'Resume immediately unpauses stale hit-stop');
  assert.equal(scene.bossHitBombIds.has('bomb_1'), false, 'Resume clears old bossHitBombIds');

  // Immediately cast SUPER_NOVA (60ms implosion hit-stop) & record a fresh 'bomb_1' hit at t+500ms
  scene.executeSuperNova(ULTIMATE_SKILLS.SUPER_NOVA);
  assert.equal(scene.physics.world.isPaused, true, 'New run SUPER_NOVA pauses physics for 60ms implosion');

  // Advance 35ms (past the old 30ms hit-stop deadline, still inside new 60ms SUPER_NOVA hit-stop!)
  advanceTimers(35);
  assert.equal(
    scene.physics.world.isPaused,
    true,
    'Cancelled hit-stop timer from previous run must NOT prematurely unpause new SUPER_NOVA hit-stop'
  );

  // Advance remaining 30ms so SUPER_NOVA hit-stop finishes naturally
  advanceTimers(30);
  assert.equal(scene.physics.world.isPaused, false, 'SUPER_NOVA hit-stop resumes naturally at 60ms');

  // Record 'bomb_1' on the resumed boss encounter at +500ms; at +980ms old timer would have fired!
  advanceTimers(450);
  scene.recordBossHitBombId('bomb_1');
  assert.equal(scene.bossHitBombIds.has('bomb_1'), true);
  advanceTimers(550);
  assert.equal(
    scene.bossHitBombIds.has('bomb_1'),
    true,
    'Cancelled recordBossHitBombId timer from old run must NOT delete new run bomb_1 before 1000ms'
  );
  advanceTimers(500);
  assert.equal(scene.bossHitBombIds.has('bomb_1'), false, 'New run bomb_1 expires naturally after its own 1000ms');

  scene.shutdown();
});

test('Cycle 55.3: Checksummed Gilded Treasure Chests (board.gildedChests) persist across save/load/resume and preserve 100% Rare/Epic + Relic roll rewards', () => {
  const { scene, gameEmitter } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);
  scene.items.clear(true, true);

  // Grant treasure_hunter perk bonuses so gilded chests can also roll relics
  scene.appliedPerkBonuses = {
    ...PerkTreeManager.calculateAppliedBonuses({ treasure_hunter: 3 }),
    gildedChestChance: 0.25,
    relicDropChanceBonus: 1.0,
  };

  // Place 1 gilded chest at (3, 3) and 1 ordinary soft block at (3, 5)
  scene.map[3][3] = TILE_BLOCK;
  const chestBlock = scene.blocks.create(3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20, 'block');
  chestBlock.setData('row', 3);
  chestBlock.setData('col', 3);
  chestBlock.setData('isChest', true);
  chestBlock.setTint(0xfbbf24);

  scene.map[3][5] = TILE_BLOCK;
  const normalBlock = scene.blocks.create(5 * TILE_SIZE + 20, 3 * TILE_SIZE + 20, 'block');
  normalBlock.setData('row', 3);
  normalBlock.setData('col', 5);

  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());
  const rawCaptured = scene.captureRunState('manual');
  assert.deepEqual(rawCaptured.board.gildedChests, [{ row: 3, col: 3 }]);

  persistence.saveRunState(rawCaptured);
  const loaded = persistence.loadRunState();
  assert.ok(loaded, 'Checksummed run state with board.gildedChests must pass tamper check');
  assert.deepEqual(loaded.board.gildedChests, [{ row: 3, col: 3 }]);

  // Wipe arena completely, then resume from loaded snapshot
  clearInteriorArena(scene);
  gameEmitter.emit('resume-run-state', loaded);

  const restoredChest = scene.blocks
    .getChildren()
    .find((b) => b.active && b.getData('row') === 3 && b.getData('col') === 3);
  const restoredNormal = scene.blocks
    .getChildren()
    .find((b) => b.active && b.getData('row') === 3 && b.getData('col') === 5);

  assert.ok(restoredChest, 'Gilded chest block must be restored at (3, 3)');
  assert.equal(restoredChest.getData('isChest'), true, 'Restored chest block must retain isChest=true');
  assert.equal(restoredChest.tint, 0xfbbf24, 'Restored chest block must retain golden 0xfbbf24 tint');
  assert.ok(restoredNormal, 'Normal soft block must be restored at (3, 5)');
  assert.equal(Boolean(restoredNormal.getData('isChest')), false, 'Normal block must NOT be marked isChest');

  // Destroy the restored gilded chest and verify guaranteed Rare/Epic item drop + Relic roll
  const relicsBefore = scene.relicManager.getDiscoveredRelics().length;
  scene.destroyBlock(3, 3);
  const dropped = scene.items.getChildren().find((it) => it.active);
  assert.ok(dropped, 'Restored gilded chest must guarantee an item drop (100% drop rate)');
  const droppedDef = ITEM_DEFINITIONS[dropped.getData('itemType')];
  assert.ok(
    droppedDef && (droppedDef.rarity === 'rare' || droppedDef.rarity === 'epic'),
    `Gilded chest drop must be rare or epic, got ${droppedDef?.rarity}`
  );
  assert.ok(
    scene.relicManager.getDiscoveredRelics().length > relicsBefore,
    'Restored gilded chest must trigger chest relic roll upon destruction'
  );

  scene.shutdown();
});

test('Cycle 55.4: Lossless entity combat status (stun, slow, i-frames, materialize, trade/bomb cooldowns) across clock-origin jumps & revived MiniBomberAlly bomb evasion recovery', () => {
  const { scene, gameEmitter } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);

  scene.player.setPosition(11 * TILE_SIZE + 20, 9 * TILE_SIZE + 20);
  scene.player.body.reset(11 * TILE_SIZE + 20, 9 * TILE_SIZE + 20);

  // 1. Chaser stunned (2400ms) + ICE_BOMB slowed (0.35x for 3000ms) at clock = 1000ms
  const chaser = new ChaserEnemy(scene, 5 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.enemies.add(chaser);
  chaser.applyStun(2400, 1000);
  chaser.applySpeedMultiplier(0.35, 3000, 1000);

  // 2. Tank with 1050ms remaining i-frame armor
  const tank = new TankEnemy(scene, 7 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.enemies.add(tank);
  tank.hp = 3;
  tank.invulnerableTimer = 1050;

  // 3. Ghost materialized for 1300ms
  const ghost = new GhostEnemy(scene, 9 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.enemies.add(ghost);
  ghost.restoreMaterializedWindow(1300, 1000);
  ghost.updateEntity(0, 1000);

  // 4. Merchant on 2700ms trade cooldown
  const merchant = new MerchantNPC(scene, 11 * TILE_SIZE + 20, 9 * TILE_SIZE + 20);
  scene.neutrals.add(merchant);
  merchant.tradeCooldownMs = 2700;

  // 5. MiniBomberAlly at (3, 5) owning an active ally bomb at (3, 5)
  const pomPom = new MiniBomberAlly(scene, 5 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  pomPom.setPosition(3 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  pomPom.body.reset(3 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.allies.add(pomPom);
  assert.equal(scene.placeAllyBomb(pomPom, 5, 3, pomPom.bombPower), true, 'Ally bomb placed at (5, 3)');
  pomPom.activeBombs = 1;
  pomPom.bombCooldownTimer = 4100;

  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());
  const saved = persistence.saveRunState(scene.captureRunState('page_hide'));
  const loaded = persistence.loadRunState();
  assert.ok(loaded, 'Checksummed entity status snapshot must load cleanly');

  // Simulate fresh scene restart with a large RAF clock jump (_time = 250,000ms)
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  gameEmitter.emit('resume-run-state', loaded);

  const revChaser = scene.enemies.getChildren().find((e) => e.active && e instanceof ChaserEnemy);
  const revTank = scene.enemies.getChildren().find((e) => e.active && e instanceof TankEnemy);
  const revGhost = scene.enemies.getChildren().find((e) => e.active && e instanceof GhostEnemy);
  const revMerchant = scene.neutrals.getChildren().find((n) => n.active && n instanceof MerchantNPC);
  const revPomPom = scene.allies.getChildren().find((a) => a.active && a instanceof MiniBomberAlly);

  assert.ok(revChaser && revTank && revGhost && revMerchant && revPomPom, 'All 5 entities must be revived');
  assert.equal(revChaser.isStunned, true, 'Revived Chaser must remain stunned');
  assert.equal(revChaser.speedMultiplier, 0.35, 'Revived Chaser must retain 0.35x slow multiplier');
  assert.equal(revTank.invulnerableTimer, 1050, 'Revived Tank must retain 1050ms i-frame armor');
  assert.equal(revGhost.isMaterialized, true, 'Revived Ghost must remain materialized');
  assert.equal(revMerchant.tradeCooldownMs, 2700, 'Revived Merchant must retain 2700ms trade cooldown');
  assert.equal(revPomPom.activeBombs, 1, 'Revived MiniBomberAlly must know it owns 1 active bomb');
  assert.equal(revPomPom.aiState, 'EVADING', 'Revived MiniBomberAlly must reconstruct EVADING trajectory');

  // Trade attempt before cooldown expires must be rejected
  scene.starCandies = 100;
  assert.equal(
    scene.tryTradeWithNearbyMerchant(42),
    false,
    'Save/resume must not bypass MerchantNPC 3s trade cooldown'
  );

  // Tank damage attempt before i-frame expires must be blocked
  assert.equal(revTank.takeDamage(1, 'player', 250000), false, 'Restored Tank i-frames must block damage');

  // Step 1,000ms at jumped clock _time = 251,000ms:
  // - Chaser (2400ms stun) MUST STILL BE STUNNED (1400ms left)!
  // - Ghost (1300ms materialize) MUST STILL BE MATERIALIZED (300ms left)!
  // - MiniBomberAlly MUST actively steer away from bomb at (5, 3)!
  scene.update(251000, 1000);
  assert.equal(revChaser.isStunned, true, 'Chaser stun must survive 250,000ms clock-origin jump with 1400ms left');
  assert.equal(revGhost.isMaterialized, true, 'Ghost materialization must survive clock-origin jump with 300ms left');
  assert.ok(
    Math.hypot(revPomPom.body.velocity.x, revPomPom.body.velocity.y) > 0,
    'Revived MiniBomberAlly must steer along reconstructed escape path away from its live bomb'
  );

  // Step another 1,500ms (_time = 252,500ms, total 2,500ms elapsed):
  // - Chaser stun (2400ms) expires, while slow (3000ms) STILL has 500ms remaining!
  // - Ghost materialization (1300ms) expires!
  scene.update(252500, 1500);
  assert.equal(revChaser.isStunned, false, 'Chaser stun expires cleanly after 2500ms elapsed');
  assert.equal(revChaser.speedMultiplier, 0.35, 'Chaser 3000ms slow still active at 2500ms elapsed');
  assert.equal(revGhost.isMaterialized, false, 'Ghost materialization expires cleanly after 2500ms elapsed');

  scene.shutdown();
});

test('Cycle 55.5: 10,000-frame continuous Zero-GC chaos soak across death sparks, ally bolts/rings, gilded chests, floating text, hit-stop & periodic checksummed resume', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);

  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());

  // Populate active allies, enemies, neutral merchant, gilded chest, and boss
  scene.enemies.clear(true, true);
  scene.allies.clear(true, true);
  scene.neutrals.clear(true, true);

  const chaser = new ChaserEnemy(scene, 7 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  const bomber = new BomberEnemy(scene, 9 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  const ghost = new GhostEnemy(scene, 11 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.enemies.add(chaser);
  scene.enemies.add(bomber);
  scene.enemies.add(ghost);

  const pomPom = new MiniBomberAlly(scene, 3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  const drone = new PetDroneAlly(scene, 3 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  const aegis = new ShieldGuardAlly(scene, 3 * TILE_SIZE + 20, 7 * TILE_SIZE + 20);
  scene.allies.add(pomPom);
  scene.allies.add(drone);
  scene.allies.add(aegis);

  const merchant = new MerchantNPC(scene, 5 * TILE_SIZE + 20, 9 * TILE_SIZE + 20);
  scene.neutrals.add(merchant);

  scene.startBossEncounter('gummy_bear_behemoth');
  if (scene.activeBoss) {
    scene.activeBoss.bossState = BossState.PHASE_2;
    scene.activeBoss.phase = 2;
  }

  let savedSnapshot = persistence.saveRunState(scene.captureRunState('auto'));

  const dt = 16;
  for (let frame = 0; frame < 10000; frame++) {
    advanceTimers(dt);
    scene.update(scene.time.now, dt);

    // Periodically spawn items, floating texts, death sparks, and hit-stops
    if (frame % 250 === 0) {
      scene.spawnItem(5, 5, 'SPEED_UP', scene.time.now);
      scene.spawnFloatingText(240, 200, `+${frame}`, '#38bdf8');
      scene.triggerHitStop(30);
    }

    // Periodically save & resume mid-chaos while pooled VFX are actively in flight!
    if (frame > 0 && frame % 1000 === 0) {
      savedSnapshot = persistence.saveRunState(scene.captureRunState('auto'));
      const loaded = persistence.loadRunState();
      assert.ok(loaded, `Frame ${frame}: checksummed run state must load cleanly`);
      gameEmitter.emit('resume-run-state', loaded);
    }
  }

  // Capture a baseline snapshot, advance past grace window, then resume so no fresh item glows are active
  advanceTimers(700);
  gameEmitter.emit('resume-run-state', savedSnapshot);
  assert.equal(scene.circlePool.activeCount, 0, 'Zero leaked circlePool arcs after 10,000-frame chaos soak');
  assert.equal(scene.floatingTextPool.activeCount, 0, 'Zero leaked floatingTextPool texts after 10,000-frame chaos soak');
  assert.equal(scene.spritePool.activeCount, 0, 'Zero leaked spritePool sprites after 10,000-frame chaos soak');

  assert.equal(scene.circlePool.verifyInvariants(), true);
  assert.equal(scene.rectPool.verifyInvariants(), true);
  assert.equal(scene.graphicsPool.verifyInvariants(), true);
  assert.equal(scene.spritePool.verifyInvariants(), true);
  assert.equal(scene.shadowPool.verifyInvariants(), true);
  assert.equal(scene.floatingTextPool.verifyInvariants(), true);
  assert.equal(scene.nameTagTextPool.verifyInvariants(), true);
  assert.equal(scene.intentBadgeTextPool.verifyInvariants(), true);
  if (scene.bossAttackManager) {
    assert.equal(scene.bossAttackManager.projectilePool.verifyInvariants(), true);
    assert.equal(scene.bossAttackManager.shockwavePool.verifyInvariants(), true);
    assert.equal(scene.bossAttackManager.telegraphPool.verifyInvariants(), true);
  }

  scene.shutdown();
});
