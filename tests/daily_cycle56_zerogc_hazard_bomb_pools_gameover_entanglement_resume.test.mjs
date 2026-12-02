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
} = await import('../src/game/pathfinding.ts');
const {
  FrostLifecycleState,
  GravityLifecycleState,
} = await import('../src/game/hazards/index.ts');
const {
  SituationLog,
} = await import('../src/game/crises/SituationLog.ts');
const {
  ULTIMATE_SKILLS,
} = await import('../src/game/ultimate_skills.ts');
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

  let restartCalls = 0;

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
    restart: () => {
      restartCalls++;
    },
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

  const advanceTimers = (totalDtMs) => {
    let rem = totalDtMs;
    while (rem > 0) {
      const step = Math.min(50, rem);
      stepTimersOnce(step);
      rem -= step;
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
      currentAnimKey: null,
      body,
      clearCount: 0,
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
    getRestartCalls: () => restartCalls,
  };
}

test('Cycle 56.1: Fixed-capacity DynamicHazard.ghostBombPool, FrostHazard.cryoBombPool & GravityHazard.coreArrivalRecords reclaim 100% across blocked spawns, THAW_COOLDOWN, EMP disarm & Resume', () => {
  const { scene, gameEmitter } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);
  scene.maxBombs = 8;

  // 1. DynamicHazard.ghostBombPool (16 slots):
  //    Place a blocking enemy bomb on paired spire B, then place & disarm 24 player bombs on spire A!
  //    Previously, blocked ghost spawns and EMP disarms leaked all 16 slots forever.
  scene.dynamicHazard.start('OUTBREAK');
  const spires = scene.dynamicHazard.getSpires();
  const spireA = spires.find((s) => s.pairId >= 0);
  assert.ok(spireA, 'Active paired Quantum Spire must exist');
  const spireB = spires[spireA.pairId];

  // Occupy paired spire B with an enemy bomb so spawnGhostBomb is blocked on every player attempt at spire A
  const dummyEnemy = scene.add.sprite(spireB.c * TILE_SIZE + 20, spireB.r * TILE_SIZE + 20, 'enemy_bomber');
  scene.placeEnemyBomb(dummyEnemy, spireB.r, spireB.c, 2, 20000);
  const blockerBomb = scene.bombs.getChildren().find((b) => b.active);
  assert.ok(blockerBomb);
  assert.equal(scene.dynamicHazard.getActiveGhostBombCount(), 0);

  for (let i = 0; i < 24; i++) {
    scene.player.setPosition(spireA.c * TILE_SIZE + 20, spireA.r * TILE_SIZE + 20);
    scene.placeBomb();
    const placed = scene.bombs
      .getChildren()
      .find((b) => b.active && b !== blockerBomb);
    assert.ok(placed, `Iteration ${i}: primary bomb placed at Spire A`);
    assert.equal(
      scene.dynamicHazard.getActiveGhostBombCount(),
      0,
      `Iteration ${i}: blocked ghost spawn must immediately reclaim its ghostBombPool slot`
    );
    scene.disarmActiveBomb(placed);
  }

  // Remove blocker on spire B -> 25th placement on spire A MUST still entangle and spawn a Ghost Bomb!
  scene.disarmActiveBomb(blockerBomb);
  scene.player.setPosition(spireA.c * TILE_SIZE + 20, spireA.r * TILE_SIZE + 20);
  scene.placeBomb();
  assert.equal(
    scene.dynamicHazard.getActiveGhostBombCount(),
    1,
    'After 24 blocked/disarmed cycles, ghostBombPool must still have capacity for entanglement'
  );
  const entangledBombs = scene.bombs.getChildren().filter((b) => b.active);
  assert.equal(entangledBombs.length, 2, 'Primary + Quantum Entangled ghost bomb both active');

  // EMP disarming primary bomb must also reclaim its active ghostBombPool slot
  const primaryEntangled = entangledBombs.find((b) => !b.getData('isGhostBomb'));
  const ghostEntangled = entangledBombs.find((b) => b.getData('isGhostBomb'));
  scene.disarmActiveBomb(primaryEntangled);
  scene.disarmActiveBomb(ghostEntangled);
  assert.equal(
    scene.dynamicHazard.getActiveGhostBombCount(),
    0,
    'EMP disarming entangled bombs must reclaim ghostBombPool to 0'
  );

  // 2. FrostHazard.cryoBombPool (16 slots):
  //    Place 20 pairs of bombs on glaciated tiles where Bomb 1 triggers THAW_COOLDOWN before Bomb 2 detonates.
  for (let cycle = 0; cycle < 20; cycle++) {
    scene.frostHazard.start('OUTBREAK');
    const frostIdx = scene.frostHazard.getActiveFrostIndices()[0];
    const fr = Math.floor(frostIdx / COLS);
    const fc = frostIdx % COLS;
    const frostIdx2 = scene.frostHazard.getActiveFrostIndices()[1];
    const fr2 = Math.floor(frostIdx2 / COLS);
    const fc2 = frostIdx2 % COLS;

    scene.player.setPosition(fc * TILE_SIZE + 20, fr * TILE_SIZE + 20);
    scene.placeBomb();
    scene.player.setPosition(fc2 * TILE_SIZE + 20, fr2 * TILE_SIZE + 20);
    scene.placeBomb();

    const activePair = scene.bombs.getChildren().filter((b) => b.active && !b.getData('isGhostBomb'));
    assert.equal(activePair.length, 2);

    // Bomb 1 detonates -> transitions FrostHazard into THAW_COOLDOWN!
    scene.explodeBomb(activePair[0], fr, fc);
    assert.equal(scene.frostHazard.state, FrostLifecycleState.THAW_COOLDOWN);

    // Bomb 2 detonates WHILE FrostHazard is in THAW_COOLDOWN -> must still release its cryoBombPool slot!
    if (activePair[1].active) {
      scene.explodeBomb(activePair[1], fr2, fc2);
    }
    for (const rem of scene.bombs.getChildren()) {
      if (rem.active) {
        scene.explodeBomb(rem, Math.floor(rem.y / TILE_SIZE), Math.floor(rem.x / TILE_SIZE));
      }
    }
  }

  // Verify 21st frost cycle still registers a Cryo-Stabilized bomb (pool was never exhausted!)
  scene.frostHazard.start('OUTBREAK');
  const fIdxFinal = scene.frostHazard.getActiveFrostIndices()[0];
  const fRowFinal = Math.floor(fIdxFinal / COLS);
  const fColFinal = fIdxFinal % COLS;
  // Place bomb on frost tile, then move hazard away and verify registered cryo-bomb still triggers Thermal Shock!
  const cryoRes = scene.frostHazard.onBombPlaced('cryo_verify_21', fRowFinal, fColFinal, 2, 2000);
  assert.equal(cryoRes.isCryoStabilized, true);
  const detVerify = scene.frostHazard.onBombDetonated('cryo_verify_21', 1, 1, 2);
  assert.equal(
    detVerify.isThermalShock,
    true,
    'cryoBombPool must still register and trigger Thermal Shock + Zero-GC Diamond Shockwave after 20 thaw cycles'
  );
  assert.ok(scene.frostHazard.getActiveDiamondShockwaveTiles().length > 0);

  // 3. GravityHazard.coreArrivalRecords cleanup on bomb reset / resume
  scene.gravityHazard.state = GravityLifecycleState.ACCRETION_SWIRL;
  scene.player.setPosition(3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.placeBomb();
  const gravBomb = scene.bombs.getChildren().find((b) => b.active);
  const gravBombId = gravBomb.getData('id');
  scene.gravityHazard.recordBombCoreArrival(gravBombId, 3, 3, scene.time.now);
  assert.notEqual(scene.gravityHazard.getBombCoreArrivalTimestamp(gravBombId), null);

  const snap = scene.captureRunState('manual');
  snap.activeBombs = [];
  gameEmitter.emit('resume-run-state', snap);
  assert.equal(
    scene.gravityHazard.getBombCoreArrivalTimestamp(gravBombId),
    null,
    'Releasing bombs on resume must clear GravityHazard coreArrivalRecords'
  );

  scene.shutdown();
});

test('Cycle 56.2: Pooled explosion sprites reset stale ICE_BOMB bombType on createExplosionSprite reuse & SituationLog.emitUpdate skips dispatch with zero listeners', () => {
  const { scene, advanceTimers, overlapHandlers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);

  // 1. Detonate an ICE_BOMB so pooled explosion sprite #0 gets bombType='ICE_BOMB'
  scene.activeBombType = 'ICE_BOMB';
  scene.player.setPosition(3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.placeBomb();
  const iceBomb = scene.bombs.getChildren().find((b) => b.active);
  assert.ok(iceBomb);
  scene.explodeBomb(iceBomb, 3, 3);

  // Advance 400ms so all ICE_BOMB explosion sprites finish their 320ms bloom tween and return to pool
  advanceTimers(400);
  assert.equal(
    scene.explosions.getChildren().filter((e) => e.active).length,
    0,
    'All ICE_BOMB explosion sprites returned to inactive pool'
  );

  // 2. Spawn a 4-HP TankEnemy and recycle explosion sprite #0 via createExplosionSprite (as NUCLEAR_BARRAGE does)
  scene.activeBombType = 'REGULAR';
  const tank = new TankEnemy(scene, 5 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.enemies.add(tank);

  const reusedExp = scene.createExplosionSprite(5 * TILE_SIZE + 20, 5 * TILE_SIZE + 20, 'player');
  assert.ok(reusedExp);
  assert.equal(
    reusedExp.getData('bombType'),
    'REGULAR',
    'createExplosionSprite must sanitize stale bombType back to REGULAR'
  );

  const enemyExpOverlap = overlapHandlers.find(
    (h) => h.objA === scene.enemies && h.objB === scene.explosions
  );
  assert.ok(enemyExpOverlap);
  enemyExpOverlap.cb(tank, reusedExp);

  assert.equal(tank.hp, 3, 'TankEnemy took 1 explosion damage');
  assert.equal(tank.isStunned, false, 'Reused explosion sprite must NOT inflict phantom ICE_BOMB stun');
  assert.equal(tank.speedMultiplier, 1.0, 'Reused explosion sprite must NOT inflict phantom ICE_BOMB 0.35x slow');

  // 3. SituationLog.emitUpdate() skips event emission when listenerCount === 0, and emits when subscribed
  let emitCalls = 0;
  const trackedEmitter = new EventEmitter();
  const origEmit = trackedEmitter.emit.bind(trackedEmitter);
  trackedEmitter.emit = (ev, ...args) => {
    emitCalls++;
    return origEmit(ev, ...args);
  };
  const sitLog = new SituationLog({ events: trackedEmitter });
  sitLog.emitUpdate();
  assert.equal(emitCalls, 0, 'SituationLog.emitUpdate must skip emit when 0 listeners are attached');

  let receivedPayload = null;
  trackedEmitter.on('situation-log-update', (payload) => {
    receivedPayload = payload;
  });
  sitLog.emitUpdate();
  assert.equal(emitCalls, 1, 'SituationLog.emitUpdate must emit only to subscribed channel');
  assert.ok(receivedPayload !== null);

  scene.shutdown();
});

test('Cycle 56.3: Game-Over (playerDie) window Resume & Mode-Switch cancel 1000ms scene.restart timer, unpause physics, and kill stale warpPlayer / blink tweens', () => {
  const { scene, gameEmitter, advanceTimers, getRestartCalls } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);

  // Save a healthy run with player at (5, 5) facing 'left'
  scene.hasShield = false;
  scene.shieldCharges = 0;
  scene.extraLives = 0;
  scene.player.setPosition(5 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.player.body.reset(5 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.playerFacing = 'left';
  const healthySnapshot = scene.captureRunState('manual');

  // 1. Trigger lethal playerDie() -> enters isGameOver=true, pauses physics, queues 1000ms scene.restart()
  scene.playerDie();
  assert.equal(scene.isGameOver, true);
  assert.equal(scene.physics.world.isPaused, true);

  // Advance 400ms into defeat animation, then resume saved run!
  advanceTimers(400);
  gameEmitter.emit('resume-run-state', healthySnapshot);

  assert.equal(scene.isGameOver, false, 'onResumeRunState must clear isGameOver=false');
  assert.equal(scene.physics.world.isPaused, false, 'onResumeRunState must unpause physics world after playerDie');
  assert.equal(scene.playerFacing, 'left');
  assert.equal(scene.player.flipX, true, 'Idle pose restored to left-facing flipX');
  assert.equal(scene.player.frame.name, 6, 'Idle pose restored to side frame 6');

  // Advance 800ms (past the 1000ms death restart timer) -> scene.restart() MUST NOT FIRE!
  advanceTimers(800);
  assert.equal(
    getRestartCalls(),
    0,
    'Cancelled playerDie 1000ms timer must NEVER call scene.restart() over a resumed run'
  );

  // 2. Trigger playerDie() again, then switch game mode ('boss_rush') at +300ms -> must also cancel restart & unpause!
  scene.isInvulnerable = false;
  scene.hasShield = false;
  scene.shieldCharges = 0;
  scene.extraLives = 0;
  scene.playerDie();
  assert.equal(scene.isGameOver, true);
  assert.equal(scene.physics.world.isPaused, true);

  advanceTimers(300);
  gameEmitter.emit('mode-changed', 'boss_rush');
  assert.equal(scene.isGameOver, false, 'onModeChanged must clear isGameOver=false');
  assert.equal(scene.physics.world.isPaused, false, 'onModeChanged must unpause physics world');
  advanceTimers(900);
  assert.equal(getRestartCalls(), 0, 'mode-changed during game-over must cancel pending scene.restart()');

  // 3. Stale player tween hijack defense: start warpPlayer(11, 1) + shield-shatter blink tween, then immediately Resume!
  gameEmitter.emit('mode-changed', 'standard');
  scene.hasShield = true;
  scene.shieldCharges = 1;
  scene.playerDie(); // Consumes shield and starts alpha=0.3 blink tween on scene.player
  scene.isInvulnerable = false;
  scene.warpPlayer(11, 1); // Starts 100ms scaleX/scaleY yoyo tween whose onYoyo teleports player to (11, 1)!

  // Resume healthySnapshot at (5, 5) mid-warp & mid-blink!
  gameEmitter.emit('resume-run-state', healthySnapshot);
  advanceTimers(2500);

  assert.equal(
    scene.player.x,
    5 * TILE_SIZE + 20,
    'Killed warpPlayer tween must NEVER teleport restored player to stale portal destination'
  );
  assert.equal(scene.player.y, 5 * TILE_SIZE + 20);
  assert.equal(scene.player.alpha, 1.0, 'Killed blink tween must leave restored player alpha at 1.0');
  assert.equal(scene.player.scaleX, 1.0);

  scene.shutdown();
});

test('Cycle 56.4: Checksummed save/resume preserves CLUSTER_BOMB sub-munitions, bidirectional Quantum Entanglement parentBombId, Time-Frozen sliding bombs & GhostEnemy mid-Ether-Dash', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);
  scene.maxBombs = 8;
  scene.hasKick = true;

  // 1. Spawn a Quantum Entangled bomb pair via DynamicHazard Spire
  scene.dynamicHazard.start('OUTBREAK');
  const spireA = scene.dynamicHazard.getSpires().find((s) => s.pairId >= 0);
  const spireB = scene.dynamicHazard.getSpires()[spireA.pairId];
  scene.player.setPosition(spireA.c * TILE_SIZE + 20, spireA.r * TILE_SIZE + 20);
  scene.placeBomb();
  const preEntangled = scene.bombs.getChildren().filter((b) => b.active);
  assert.equal(preEntangled.length, 2, 'Entangled parent + ghost bomb spawned');

  // 2. Spawn a CLUSTER_BOMB sub-bomb at (9, 3)
  scene.spawnClusterSubBomb(9, 3, 'player');
  const preClusterSub = scene.bombs.getChildren().find((b) => b.active && b.getData('isClusterSubBomb'));
  assert.ok(preClusterSub, 'Cluster sub-bomb spawned');

  // 3. Place & kick a RICOCHET_BOMB at (5, 3) sliding right, then trigger CHRONO_FREEZE so it freezes in stasis!
  scene.activeBombType = 'RICOCHET_BOMB';
  scene.player.setPosition(3 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.placeBomb();
  const slidingBomb = scene.bombs
    .getChildren()
    .find((b) => b.active && b.getData('type') === 'RICOCHET_BOMB');
  scene.player.setPosition(2 * TILE_SIZE + 4, 5 * TILE_SIZE + 20);
  scene.playerFacing = 'right';
  scene.tryKickBomb(scene.player, slidingBomb);
  assert.equal(slidingBomb.getData('isSliding'), true);
  assert.ok(slidingBomb.body.velocity.x > 0, 'Sliding bomb moving right before CHRONO_FREEZE');

  scene.executeChronoFreeze(ULTIMATE_SKILLS.CHRONO_FREEZE);
  assert.equal(scene.isTimeFrozen, true);
  assert.equal(
    slidingBomb.body.velocity.x,
    0,
    'setActiveBombsFrozen(true) must freeze sliding bomb velocity in stasis'
  );

  // 4. Spawn a GhostEnemy mid-Ether-Dash (dashRemainingMs = 320, dashDir = {x: 1, y: 0}, dashCooldownTimer = 4680)
  const ghost = new GhostEnemy(scene, 7 * TILE_SIZE + 20, 7 * TILE_SIZE + 20);
  scene.enemies.add(ghost);
  ghost.restoreMaterializedWindow(1200, scene.time.now);
  ghost.restoreDashState(4680, 320, 1, 0);
  assert.equal(ghost.isDashing, true);
  assert.equal(ghost.aiState, EnemyState.ATTACK);

  // 5. Save via GameStatePersistence & verify tamper rejection on new fields
  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());
  const rawState = scene.captureRunState('pause');
  const savedEnvelope = persistence.saveRunState(rawState);

  // Tamper check: mutating parentBombId must fail checksum verification
  const tamperedJson = JSON.parse(JSON.stringify(savedEnvelope));
  const ghostEntry = tamperedJson.activeBombs.find((b) => b.parentBombId !== undefined);
  assert.ok(ghostEntry, 'Serialized ghost bomb must include parentBombId');
  ghostEntry.parentBombId = 'forged_parent_999';
  const tamperAdapter = new MemoryStorageAdapter();
  tamperAdapter.setItem('bomberman_save_active', JSON.stringify(tamperedJson));
  const tamperPersistence = new GameStatePersistence(tamperAdapter, new MemoryStorageAdapter());
  assert.equal(tamperPersistence.loadRunState(), null, 'Tampered parentBombId must be rejected by checksum');

  // Load untampered snapshot & emit resume-run-state
  const loaded = persistence.loadRunState();
  assert.ok(loaded, 'Valid checksummed run state must load');
  scene.dynamicHazard.stop(); // Even with DynamicHazard stopped, persisted parentBombId must link entangled pair!
  gameEmitter.emit('resume-run-state', loaded);

  // Verify restored GhostEnemy mid-Ether-Dash
  const revGhost = scene.enemies.getChildren().find((e) => e.active && e instanceof GhostEnemy);
  assert.ok(revGhost);
  assert.equal(revGhost.isDashing, true, 'Revived GhostEnemy must remain mid-Ether-Dash');
  assert.equal(revGhost.aiState, EnemyState.ATTACK);
  assert.equal(revGhost.dashRemainingMs, 320);
  assert.equal(revGhost.getDashCooldownMs(), 4680);

  // Verify restored CLUSTER_BOMB sub-bomb retains scale 0.72, magenta tint 0xe879f9, and non-recursive flag
  const revClusterSub = scene.bombs
    .getChildren()
    .find((b) => b.active && Math.floor(b.y / TILE_SIZE) === 9 && Math.floor(b.x / TILE_SIZE) === 3);
  assert.ok(revClusterSub, 'Cluster sub-bomb restored at (9, 3)');
  assert.equal(revClusterSub.getData('isClusterSubBomb'), true);
  assert.equal(revClusterSub.scaleX, 0.72);
  assert.equal(revClusterSub.tint, 0xe879f9);

  // Verify sliding bomb stays frozen while CHRONO_FREEZE is active, then resumes velocity when CHRONO_FREEZE ends!
  const revSliding = scene.bombs
    .getChildren()
    .find((b) => b.active && b.getData('type') === 'RICOCHET_BOMB');
  assert.ok(revSliding);
  assert.equal(revSliding.getData('isSliding'), true);
  assert.equal(revSliding.body.velocity.x, 0, 'Sliding bomb remains frozen during restored CHRONO_FREEZE');
  scene.update(scene.time.now + 16, 16);
  assert.equal(revSliding.getData('isSliding'), true, 'Frozen sliding bomb must not prematurely stop during stasis');

  // Advance past 5000ms CHRONO_FREEZE duration so setActiveBombsFrozen(false) runs
  advanceTimers(5100);
  assert.equal(scene.isTimeFrozen, false);
  assert.ok(
    revSliding.body.velocity.x > 0,
    'Sliding bomb must automatically resume positive horizontal velocity when CHRONO_FREEZE expires'
  );

  // Verify restored Quantum Entangled pair still chain-detonates bidirectionally across the arena!
  const revPrimary = scene.bombs
    .getChildren()
    .find(
      (b) =>
        b.active &&
        !b.getData('isGhostBomb') &&
        Math.floor(b.y / TILE_SIZE) === spireA.r &&
        Math.floor(b.x / TILE_SIZE) === spireA.c
    );
  const revGhostBomb = scene.bombs
    .getChildren()
    .find(
      (b) =>
        b.active &&
        b.getData('isGhostBomb') &&
        !b.getData('isClusterSubBomb') &&
        Math.floor(b.y / TILE_SIZE) === spireB.r &&
        Math.floor(b.x / TILE_SIZE) === spireB.c
    );
  assert.ok(revPrimary && revGhostBomb, 'Both primary and entangled ghost bomb active before detonation');
  scene.explodeBomb(revPrimary, spireA.r, spireA.c);
  assert.equal(
    revGhostBomb.active,
    false,
    'Detonating restored primary bomb must synchronously chain-detonate its Quantum Entangled ghost bomb via parentBombId'
  );

  scene.shutdown();
});

test('Cycle 56.5: 10,000-frame Zero-GC chaos soak across Quantum Entanglement, Cryo-Bombs, Cluster Sub-Bombs, Time-Freeze Sliding Bombs, Ghost Ether Dashes & Checksummed Resume', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);
  scene.maxBombs = 8;
  scene.hasKick = true;

  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());

  const chaser = new ChaserEnemy(scene, 7 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  const ghost = new GhostEnemy(scene, 9 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.enemies.add(chaser);
  scene.enemies.add(ghost);

  const pomPom = new MiniBomberAlly(scene, 3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  const drone = new PetDroneAlly(scene, 3 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  const aegis = new ShieldGuardAlly(scene, 3 * TILE_SIZE + 20, 7 * TILE_SIZE + 20);
  scene.allies.add(pomPom);
  scene.allies.add(drone);
  scene.allies.add(aegis);

  scene.dynamicHazard.start('OUTBREAK');
  scene.frostHazard.start('NORMAL');

  let cleanSnapshot = persistence.saveRunState(scene.captureRunState('auto'));

  const dt = 16;
  for (let frame = 0; frame < 10000; frame++) {
    advanceTimers(dt);
    scene.update(scene.time.now, dt);

    if (frame % 300 === 0) {
      const spire = scene.dynamicHazard.getSpires()[0];
      if (spire) {
        scene.player.setPosition(spire.c * TILE_SIZE + 20, spire.r * TILE_SIZE + 20);
        scene.placeBomb();
      }
      scene.spawnClusterSubBomb(7, 3, 'player');
    }

    if (frame % 600 === 150) {
      scene.executeChronoFreeze(ULTIMATE_SKILLS.CHRONO_FREEZE);
    }

    if (frame > 0 && frame % 1000 === 0) {
      cleanSnapshot = persistence.saveRunState(scene.captureRunState('auto'));
      const loaded = persistence.loadRunState();
      assert.ok(loaded, `Frame ${frame}: checksummed run state must load cleanly`);
      gameEmitter.emit('resume-run-state', loaded);
    }
  }

  // Clear active bombs via clean empty-bomb resume and verify 0 leaked hazard slots or scene pools
  cleanSnapshot.activeBombs = [];
  cleanSnapshot.player.isUltimateChronoFrozen = false;
  cleanSnapshot.player.chronoFreezeRemainingMs = 0;
  advanceTimers(700);
  gameEmitter.emit('resume-run-state', cleanSnapshot);

  assert.equal(scene.dynamicHazard.getActiveGhostBombCount(), 0, 'Zero leaked DynamicHazard ghostBombPool slots');
  assert.equal(scene.circlePool.activeCount, 0, 'Zero leaked circlePool arcs');
  assert.equal(scene.floatingTextPool.activeCount, 0, 'Zero leaked floatingTextPool items');
  assert.equal(scene.spritePool.activeCount, 0, 'Zero leaked spritePool items');

  assert.equal(scene.circlePool.verifyInvariants(), true);
  assert.equal(scene.rectPool.verifyInvariants(), true);
  assert.equal(scene.graphicsPool.verifyInvariants(), true);
  assert.equal(scene.spritePool.verifyInvariants(), true);
  assert.equal(scene.shadowPool.verifyInvariants(), true);
  assert.equal(scene.floatingTextPool.verifyInvariants(), true);
  assert.equal(scene.nameTagTextPool.verifyInvariants(), true);
  assert.equal(scene.intentBadgeTextPool.verifyInvariants(), true);

  scene.shutdown();
});
