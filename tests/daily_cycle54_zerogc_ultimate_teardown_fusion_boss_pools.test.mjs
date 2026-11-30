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
  EnemyState,
} = await import('../src/game/entities/index.ts');
const {
  MiniBomberAlly,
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
  BossProjectileType,
} = await import('../src/game/bosses/index.ts');
const {
  ULTIMATE_SKILLS,
} = await import('../src/game/ultimate_skills.ts');
const {
  RelicId,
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
    advanceTimers,
  };
}

test('Cycle 54.1: In-flight offensive ultimates (NUCLEAR_BARRAGE, METEOR_STRIKE, SUPER_NOVA), Orbital Targeting Core, and performDash cascades abort cleanly on Resume & Mode Switch with zero pool leaks', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);

  const baselineCircleActive = scene.circlePool.activeCount;
  const baselineGraphicsActive = scene.graphicsPool.activeCount;
  const baselineSpriteActive = scene.spritePool.activeCount;

  // Capture clean baseline run snapshot before unleashing cascades
  scene.player.setPosition(3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.player.body.reset(3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  const cleanSave = scene.captureRunState('manual');

  // Enable Orbital Targeting Core & Dash Decoy perk so every transient pathway is active
  scene.relicManager.equipRelic(RelicId.ORBITAL_TARGETING_CORE);
  scene.appliedPerkBonuses = {
    ...PerkTreeManager.calculateAppliedBonuses({}),
    hasDashDecoy: true,
  };

  // Place & immediately detonate a bomb so Orbital Targeting Core queues a delayed orbital strike
  scene.placeBomb();
  const bomb = scene.bombs.getChildren().find((b) => b.active);
  assert.ok(bomb, 'Player bomb must be active before detonation');
  scene.explodeBomb(bomb, 3, 3);

  // Trigger offensive ultimates & dash in flight
  scene.executeNuclearBarrage(ULTIMATE_SKILLS.NUCLEAR_BARRAGE);
  scene.executeMeteorStrike(ULTIMATE_SKILLS.METEOR_STRIKE);
  // Advance 250ms so meteor streaks & embers are mid-flight in circlePool/graphicsPool
  advanceTimers(250);
  scene.executeSuperNova(ULTIMATE_SKILLS.SUPER_NOVA);
  assert.equal(scene.physics.world.isPaused, true, 'SUPER_NOVA 60ms hit-stop pauses physics world');

  scene.lastMoveDir = { x: 1, y: 0 };
  scene.dashCooldownRemaining = 0;
  scene.performDash();
  assert.equal(scene.isDashing, true, 'performDash activates dash state');
  assert.equal(scene.dashDecoyTarget.active, true, 'Dash decoy activates while dashing with perk');

  assert.ok(scene.circlePool.activeCount > baselineCircleActive, 'Warheads/streaks/embers must occupy circlePool mid-cascade');
  assert.ok(scene.graphicsPool.activeCount > baselineGraphicsActive, 'Meteor reticles / SuperNova wave must occupy graphicsPool mid-cascade');
  assert.ok(scene.spritePool.activeCount > baselineSpriteActive, 'Dash afterimages must occupy spritePool mid-dash');

  // Resume clean save while all cascades, hit-stop, warheads, reticles, and dash are in flight
  gameEmitter.emit('resume-run-state', cleanSave);

  assert.equal(scene.physics.world.isPaused, false, 'SUPER_NOVA hit-stop must be immediately unpaused on resume');
  assert.equal(scene.isDashing, false, 'isDashing must be cleared on resume');
  assert.equal(scene.dashDecoyTarget.active, false, 'dashDecoyTarget must be deactivated on resume');
  assert.equal(scene.dashDecoyTimer, null, 'dashDecoyTimer must be cleared on resume');
  assert.equal(scene.player.scaleX, 1, 'Player scaleX must be restored from SUPER_NOVA compression');
  assert.equal(scene.player.scaleY, 1, 'Player scaleY must be restored from SUPER_NOVA compression');
  assert.equal(scene.player.tint, null, 'Player tint must be cleared on resume');

  assert.equal(scene.circlePool.activeCount, baselineCircleActive, 'All circlePool warheads/streaks/embers must be released immediately on resume');
  assert.equal(scene.graphicsPool.activeCount, baselineGraphicsActive, 'All graphicsPool reticles/waves/decals must be released immediately on resume');
  assert.equal(scene.spritePool.activeCount, baselineSpriteActive, 'All spritePool dash afterimages must be released immediately on resume');

  const activeExplosionsAfterResume = scene.explosions.getChildren().filter((e) => e.active);
  assert.equal(activeExplosionsAfterResume.length, 0, 'All active explosions must be cleared on resume');

  // Place a soft block and enemy across arena center to verify zero phantom strikes fire over the next 6,000ms
  scene.map[5][5] = TILE_BLOCK;
  const blk = scene.blocks.create(5 * TILE_SIZE + 20, 5 * TILE_SIZE + 20, 'soft_block');
  blk.setData('row', 5);
  blk.setData('col', 5);
  const sentinelEnemy = new ChaserEnemy(scene, 7 * TILE_SIZE + 20, 7 * TILE_SIZE + 20);
  scene.enemies.add(sentinelEnemy);
  const initialHp = sentinelEnemy.hp;

  advanceTimers(6000);

  assert.equal(scene.map[5][5], TILE_BLOCK, 'Aborted ultimate/orbital cascades must not destroy blocks on restored run');
  assert.equal(sentinelEnemy.hp, initialHp, 'Aborted ultimate/orbital cascades must not damage enemies on restored run');
  assert.equal(scene.explosions.getChildren().filter((e) => e.active).length, 0, 'Zero delayed explosions may spawn after resume');

  // Repeat teardown verification on Mode Switch (onModeChanged)
  const preSwitchGraphics = scene.graphicsPool.activeCount;
  const preSwitchCircle = scene.circlePool.activeCount;
  scene.executeNuclearBarrage(ULTIMATE_SKILLS.NUCLEAR_BARRAGE);
  scene.executeMeteorStrike(ULTIMATE_SKILLS.METEOR_STRIKE);
  advanceTimers(30);
  scene.executeSuperNova(ULTIMATE_SKILLS.SUPER_NOVA);
  assert.equal(scene.physics.world.isPaused, true);
  assert.ok(scene.circlePool.activeCount > preSwitchCircle);
  assert.ok(scene.graphicsPool.activeCount > preSwitchGraphics);

  gameEmitter.emit('mode-changed', 'boss_rush');

  assert.equal(scene.physics.world.isPaused, false, 'Mode switch must unpause physics world from aborted SUPER_NOVA');
  assert.equal(scene.circlePool.activeCount, preSwitchCircle, 'Mode switch must release all circlePool objects');
  assert.equal(scene.graphicsPool.activeCount, preSwitchGraphics, 'Mode switch must release all graphicsPool objects');

  scene.shutdown();
});

test('Cycle 54.2: Active explosions are immediately deactivated on Resume without harming restored player/items, and PHASE_JITTER state stays synchronized', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);

  // Build a save state with player standing at (3, 3), no shield, PHASE_JITTER buff active, and an item at (3, 3)
  scene.player.setPosition(3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.player.body.reset(3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.hasShield = false;
  scene.shieldCharges = 0;
  scene.isInvulnerable = false;
  scene.activeBuffs = [
    {
      id: 'PHASE_JITTER',
      name: 'Phase Jitter',
      icon: '🌀',
      color: '#38bdf8',
      remainingMs: 1650,
      durationMs: 2500,
    },
  ];
  scene.phaseJitterRemaining = 1650;
  scene.spawnItem(3, 3, 'FIRE_UP');
  const savedItem = scene.items.getChildren().find((it) => it.active);
  assert.ok(savedItem, 'FIRE_UP item spawned before capture');
  savedItem.setData('spawnTime', scene.time.now - 5000); // expired grace period

  const runSaveWithJitter = scene.captureRunState('manual');

  // Now spawn a lethal hostile explosion directly on (3, 3) before resuming
  scene.spawnExplosion(3, 3, true, 'enemy', 'lethal_old_blast', false);
  assert.ok(
    scene.explosions.getChildren().some((e) => e.active),
    'Hostile explosion must be active right before resume-run-state'
  );

  gameEmitter.emit('resume-run-state', runSaveWithJitter);

  assert.equal(
    scene.explosions.getChildren().filter((e) => e.active).length,
    0,
    'onResumeRunState must immediately deactivate all lingering explosions'
  );
  assert.equal(scene.phaseJitterRemaining, 1650, 'phaseJitterRemaining must synchronize with restored PHASE_JITTER buff');

  scene.update(scene.time.now, 16.666);
  advanceTimers(500);

  assert.equal(scene.isGameOver, false, 'Restored player must not die to pre-resume explosion');
  assert.equal(
    scene.items.getChildren().filter((it) => it.active).length,
    1,
    'Restored item at (3, 3) must remain intact'
  );

  // Resume a save without PHASE_JITTER -> phaseJitterRemaining must reset to 0
  const saveWithoutJitter = structuredClone(runSaveWithJitter);
  saveWithoutJitter.player.stats.activeBuffs = [];
  gameEmitter.emit('resume-run-state', saveWithoutJitter);
  assert.equal(scene.phaseJitterRemaining, 0, 'phaseJitterRemaining must clear to 0 when save has no PHASE_JITTER buff');

  scene.shutdown();
});

test('Cycle 54.3: GravityHazard Cosmic Fusion & partial resume release BomberEnemy, ChaserEnemy, and MiniBomberAlly activeBombs capacity', () => {
  const { scene, gameEmitter } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.enemies.clear(true, true);
  scene.neutrals.clear(true, true);
  scene.allies.clear(true, true);

  const coreR = 6;
  const coreC = 7;
  scene.gravityHazard.setCenter(coreR, coreC);
  scene.gravityHazard.start('OUTBREAK');
  const coreX = scene.gravityHazard.getCenterWorldX();
  const coreY = scene.gravityHazard.getCenterWorldY();

  const bomber = new BomberEnemy(scene, 2 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);
  const chaser = new ChaserEnemy(scene, 2 * TILE_SIZE + 20, 10 * TILE_SIZE + 20);
  const ally = new MiniBomberAlly(scene, 10 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);
  scene.enemies.add(bomber);
  scene.enemies.add(chaser);
  scene.allies.add(ally);

  // Place 1 surviving player bomb + 2 enemy bombs + 1 ally bomb on distinct tiles, then pull all 4 into the 34px fusion core
  scene.player.setPosition(coreX, coreY);
  scene.player.body.reset(coreX, coreY);
  scene.placeBomb();
  assert.equal(scene.bombs.getChildren().filter((b) => b.active).length, 1, 'Player places primary bomb');

  assert.equal(scene.placeEnemyBomb(bomber, coreR, coreC - 1, 2, 2400), true, 'BomberEnemy places bomb');
  bomber.activeBombs = 1;

  assert.equal(scene.placeEnemyBomb(chaser, coreR, coreC + 1, 2, 2400), true, 'ChaserEnemy places bomb');
  chaser.activeBombs = 1;

  assert.equal(scene.placeAllyBomb(ally, coreR - 1, coreC, 2), true, 'MiniBomberAlly places bomb');
  ally.activeBombs = 1;

  // Move player away from core and slide all 4 bombs within <= 20px of singularity center
  scene.player.setPosition(1 * TILE_SIZE + 20, 1 * TILE_SIZE + 20);
  scene.player.body.reset(1 * TILE_SIZE + 20, 1 * TILE_SIZE + 20);

  const activeBombsBeforeFusion = scene.bombs.getChildren().filter((b) => b.active);
  assert.equal(activeBombsBeforeFusion.length, 4);
  const offsets = [
    [0, 0],
    [-12, 0],
    [12, 0],
    [0, -12],
  ];
  for (let i = 0; i < activeBombsBeforeFusion.length; i++) {
    const b = activeBombsBeforeFusion[i];
    b.setPosition(coreX + offsets[i][0], coreY + offsets[i][1]);
    b.body.reset(coreX + offsets[i][0], coreY + offsets[i][1]);
  }

  // Tick scene update -> GravityHazard.evaluateBombFusion merges 4 bombs into 1 Cosmic Super-Bomb (absorbing the 3 NPC bombs)
  scene.update(scene.time.now, 16.666);

  const activeBombsAfterFusion = scene.bombs.getChildren().filter((b) => b.active);
  assert.equal(activeBombsAfterFusion.length, 1, 'Cosmic Fusion merges the 4 bombs into 1 surviving super-bomb');
  assert.equal(bomber.activeBombs, 0, 'Absorbed BomberEnemy bomb must decrement bomber.activeBombs to 0');
  assert.equal(chaser.activeBombs, 0, 'Absorbed ChaserEnemy bomb must decrement chaser.activeBombs to 0');
  assert.equal(ally.activeBombs, 0, 'Absorbed MiniBomberAlly bomb must decrement ally.activeBombs to 0');

  // Verify each NPC owner can immediately place a fresh bomb again (not permanently locked out)
  assert.equal(scene.placeEnemyBomb(bomber, 3, 3, 2, 2400), true);
  bomber.activeBombs = 1;
  assert.equal(scene.placeAllyBomb(ally, 4, 4, 2), true);
  ally.activeBombs = 1;

  // Also verify partial resume payload (activeBombs: [] without entities replacement) releases owner capacity
  const partialSave = scene.captureRunState('manual');
  delete partialSave.entities;
  delete partialSave.allies;
  partialSave.activeBombs = [];
  gameEmitter.emit('resume-run-state', partialSave);

  assert.equal(bomber.activeBombs, 0, 'Partial resume clearing activeBombs must release surviving BomberEnemy slot');
  assert.equal(ally.activeBombs, 0, 'Partial resume clearing activeBombs must release surviving MiniBomberAlly slot');

  scene.shutdown();
});

test('Cycle 54.4: Cloaked player + resumed BomberEnemy / ChaserEnemy owning active bomb immediately resumes safe EVADING path instead of freezing', () => {
  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());
  const h1 = createStatefulGameSceneHarness();
  const scene1 = h1.scene;
  scene1.init();
  scene1.create();
  clearInteriorArena(scene1);
  scene1.enemies.clear(true, true);
  scene1.neutrals.clear(true, true);
  scene1.allies.clear(true, true);

  // Place player at (1, 1) with active CLOAK so enemies receive player = null during update()
  scene1.player.setPosition(1 * TILE_SIZE + 20, 1 * TILE_SIZE + 20);
  scene1.player.body.reset(1 * TILE_SIZE + 20, 1 * TILE_SIZE + 20);
  scene1.isCloaked = true;
  scene1.activeBuffs = [
    {
      id: 'CLOAK',
      name: 'Shadow Cloak',
      icon: '👻',
      color: '#94a3b8',
      remainingMs: 6000,
      durationMs: 8000,
    },
  ];

  // Spawn BomberEnemy at (5, 5) and ChaserEnemy at (9, 9), each standing directly on its own freshly planted bomb
  const bomber1 = new BomberEnemy(scene1, 5 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  bomber1.archetype = 'BOMBER';
  scene1.enemies.add(bomber1);
  assert.equal(scene1.placeEnemyBomb(bomber1, 5, 5, 2, 2400), true);
  bomber1.activeBombs = 1;
  bomber1.changeState(EnemyState.EVADING);

  const chaser1 = new ChaserEnemy(scene1, 9 * TILE_SIZE + 20, 9 * TILE_SIZE + 20);
  chaser1.archetype = 'CHASER';
  scene1.enemies.add(chaser1);
  assert.equal(scene1.placeEnemyBomb(chaser1, 9, 9, 2, 2400), true);
  chaser1.activeBombs = 1;
  chaser1.changeState(EnemyState.EVADING);

  const savedSnapshot = persistence.saveRunState(scene1.captureRunState('pause'));
  assert.ok(savedSnapshot, 'Run state with cloaked player and evading enemies must save cleanly');
  const loadedState = persistence.loadRunState();
  assert.ok(loadedState, 'Checksummed run state must load cleanly');

  // Resume into a brand-new scene instance
  const h2 = createStatefulGameSceneHarness();
  const scene2 = h2.scene;
  scene2.init();
  scene2.create();
  h2.gameEmitter.emit('resume-run-state', loadedState);

  assert.equal(scene2.isCloaked, true, 'Restored player must remain cloaked');
  const restoredEnemies = scene2.enemies.getChildren().filter((e) => e.active);
  const restoredBomber = restoredEnemies.find((e) => e instanceof BomberEnemy);
  const restoredChaser = restoredEnemies.find((e) => e instanceof ChaserEnemy);
  assert.ok(restoredBomber, 'BomberEnemy must be restored');
  assert.ok(restoredChaser, 'ChaserEnemy must be restored');

  assert.equal(restoredBomber.aiState, EnemyState.EVADING, 'Restored BomberEnemy must resume in EVADING state');
  assert.equal(restoredChaser.aiState, EnemyState.EVADING, 'Restored ChaserEnemy must resume in EVADING state');

  // Step 1 frame while player is cloaked -> both enemies must actively flee their bombs with non-zero velocity
  scene2.update(scene2.time.now, 16.666);

  const bomberSpeed = Math.hypot(restoredBomber.body.velocity.x, restoredBomber.body.velocity.y);
  const chaserSpeed = Math.hypot(restoredChaser.body.velocity.x, restoredChaser.body.velocity.y);
  assert.ok(
    bomberSpeed > 0,
    `Restored BomberEnemy must actively evade its bomb while player is cloaked (got speed=${bomberSpeed})`
  );
  assert.ok(
    chaserSpeed > 0,
    `Restored ChaserEnemy must actively evade its bomb while player is cloaked (got speed=${chaserSpeed})`
  );

  scene1.shutdown();
  scene2.shutdown();
});

test('Cycle 54.5: Mid-encounter Boss kinematics/timers + BossAttackManager & SteamToyTitanBoss pools round-trip through GameStatePersistence + 10,000-frame Zero-GC chaos soak', () => {
  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());

  // --- Part A: QueenBeeBoss + BossAttackManager (projectiles, shockwaves, telegraphs) ---
  const h1 = createStatefulGameSceneHarness();
  const scene1 = h1.scene;
  scene1.init();
  scene1.create();
  clearInteriorArena(scene1);
  scene1.enemies.clear(true, true);

  scene1.startBossEncounter('boss_queen_bee');
  assert.ok(scene1.activeBoss, 'QueenBeeBoss encounter started');
  scene1.activeBoss.currentHp = 7;
  scene1.activeBoss.phase = 2;
  scene1.activeBoss.bossState = BossState.INTERMISSION;
  scene1.activeBoss.stateTimerMs = 420;
  scene1.activeBoss.iFrameTimerMs = 310;
  scene1.activeBoss.stunRecoveryImmunityTimerMs = 950;
  scene1.activeBoss.currentSpeed = 168;

  // Populate BossAttackManager pools: homing stinger, pollen pod, gatling seed, shockwave, telegraph
  const stinger = scene1.bossAttackManager.spawnProjectile(
    BossProjectileType.CANDY_STINGER,
    280,
    220,
    120,
    90,
    7,
    2400
  );
  assert.ok(stinger);
  stinger.homing = true;
  stinger.targetX = 200;
  stinger.targetY = 180;

  const pollen = scene1.bossAttackManager.spawnProjectile(
    BossProjectileType.POLLEN_POD,
    320,
    250,
    -60,
    80,
    10,
    2600
  );
  assert.ok(pollen);

  const seed = scene1.bossAttackManager.spawnProjectile(
    BossProjectileType.GATLING_SEED,
    240,
    200,
    180,
    0,
    6,
    2000
  );
  assert.ok(seed);

  const sw = scene1.bossAttackManager.spawnShockwave(300, 260, 180, 210);
  assert.ok(sw);
  sw.currentRadius = 42;

  const tg = scene1.bossAttackManager.addTelegraphTile(6, 7, 1100);
  assert.ok(tg);
  tg.tier = 2;
  tg.timerMs = 680;

  assert.ok(
    persistence.saveRunState(scene1.captureRunState('pause')),
    'Mid-encounter QueenBeeBoss + BossAttackManager pools must serialize cleanly'
  );
  const loadA = persistence.loadRunState();
  assert.ok(loadA);

  const h2 = createStatefulGameSceneHarness();
  const scene2 = h2.scene;
  scene2.init();
  scene2.create();
  h2.gameEmitter.emit('resume-run-state', loadA);

  assert.ok(scene2.activeBoss, 'QueenBeeBoss restored');
  assert.equal(scene2.activeBoss.bossState, BossState.INTERMISSION);
  assert.equal(scene2.activeBoss.stateTimerMs, 420, 'Boss INTERMISSION stateTimerMs must not reset to 1500ms');
  assert.equal(scene2.activeBoss.iFrameTimerMs, 310, 'Boss iFrameTimerMs must be preserved');
  assert.equal(scene2.activeBoss.stunRecoveryImmunityTimerMs, 950, 'Boss stunRecoveryImmunityTimerMs must be preserved');
  assert.equal(scene2.activeBoss.currentSpeed, 168, 'Boss Phase 2/Enraged currentSpeed must be preserved');
  assert.equal(scene2.bossAttackManager.projectilePool.activeCount, 3, 'All 3 active boss projectiles restored');
  assert.equal(scene2.bossAttackManager.shockwavePool.activeCount, 1, 'Active boss shockwave restored');
  assert.equal(scene2.bossAttackManager.telegraphPool.activeCount, 1, 'Active boss telegraph restored');

  let restoredHomingStinger = false;
  let restoredPollenPod = false;
  scene2.bossAttackManager.projectilePool.forEachActive((p) => {
    if (p.type === BossProjectileType.CANDY_STINGER && p.homing && p.targetX === 200 && p.targetY === 180) {
      restoredHomingStinger = true;
    }
    if (p.type === BossProjectileType.POLLEN_POD) {
      restoredPollenPod = true;
    }
  });
  assert.equal(restoredHomingStinger, true, 'Homing Candy Stinger target & flag must survive save/resume');
  assert.equal(restoredPollenPod, true, 'Pollen Pod projectile type must survive save/resume');

  // --- Part B: SteamToyTitanBoss deflected gearProjectilePool ---
  scene2.startBossEncounter('steam_toy_titan');
  const titan = scene2.activeBoss;
  assert.ok(titan && titan.gearProjectilePool, 'SteamToyTitanBoss initialized with gearProjectilePool');
  const gear = titan.spawnDeflectedGearShard(220, 260);
  assert.ok(gear, 'spawnDeflectedGearShard acquires GEAR_SHARD from gearProjectilePool');
  const expectedGearVx = gear.vx;
  const expectedGearVy = gear.vy;
  gear.timerMs = 1450;

  assert.ok(persistence.saveRunState(scene2.captureRunState('pause')));
  const loadB = persistence.loadRunState();
  assert.ok(loadB);

  const h3 = createStatefulGameSceneHarness();
  const scene3 = h3.scene;
  scene3.init();
  scene3.create();
  clearInteriorArena(scene3);
  h3.gameEmitter.emit('resume-run-state', loadB);

  const restoredTitan = scene3.activeBoss;
  assert.ok(restoredTitan && restoredTitan.gearProjectilePool);
  assert.equal(restoredTitan.gearProjectilePool.activeCount, 1, 'Titan gear projectile restored');
  let sawDeflectedGear = false;
  restoredTitan.gearProjectilePool.forEachActive((gp) => {
    if (
      gp.type === BossProjectileType.GEAR_SHARD &&
      gp.vx === expectedGearVx &&
      gp.vy === expectedGearVy &&
      gp.timerMs === 1450
    ) {
      sawDeflectedGear = true;
    }
  });
  assert.equal(sawDeflectedGear, true, 'Deflected Titan GEAR_SHARD type, timer, and velocity must survive save/resume');

  // --- Part C: 10,000-Frame Zero-GC Chaos Soak ---
  const initialCapacities = {
    circle: scene3.circlePool.capacity,
    rect: scene3.rectPool.capacity,
    graphics: scene3.graphicsPool.capacity,
    sprite: scene3.spritePool.capacity,
    shadow: scene3.shadowPool.capacity,
    bossProj: scene3.bossAttackManager.projectilePool.capacity,
    bossSw: scene3.bossAttackManager.shockwavePool.capacity,
    bossTg: scene3.bossAttackManager.telegraphPool.capacity,
    titanGear: restoredTitan.gearProjectilePool.capacity,
  };

  scene3.hasShield = true;
  scene3.shieldCharges = 99;
  scene3.isInvulnerable = true;
  scene3.shieldInvulnerableUntil = Number.MAX_SAFE_INTEGER;

  for (let frame = 0; frame < 10_000; frame++) {
    const dt = 16.666;
    h3.advanceTimers(dt);

    if (frame % 250 === 0 && scene3.activeBoss) {
      scene3.bossAttackManager.spawnProjectile(
        BossProjectileType.GATLING_SEED,
        280,
        240,
        150,
        (frame % 3 - 1) * 60,
        6,
        1800
      );
      scene3.bossAttackManager.spawnShockwave(300, 260, 140, 240);
    }
    if (frame % 600 === 0) {
      scene3.dashCooldownRemaining = 0;
      scene3.lastMoveDir = { x: frame % 1200 === 0 ? 1 : -1, y: 0 };
      scene3.performDash();
    }
    if (frame % 900 === 0) {
      scene3.executeMeteorStrike(ULTIMATE_SKILLS.METEOR_STRIKE);
    }
    if (frame % 2000 === 1500 && scene3.activeBoss) {
      // Mid-soak save & resume while meteor strikes, dash ghosts, and boss projectiles are active
      const snap = scene3.captureRunState('periodic');
      h3.gameEmitter.emit('resume-run-state', snap);
      scene3.isInvulnerable = true;
      scene3.shieldInvulnerableUntil = Number.MAX_SAFE_INTEGER;
    }

    scene3.update(scene3.time.now, dt);

    assert.ok(
      Number.isFinite(scene3.player.x) && Number.isFinite(scene3.player.y),
      `Player coordinates must remain finite at frame ${frame}`
    );
  }

  // Drain remaining transient VFX timers after 10,000 frames
  h3.advanceTimers(5000);
  for (const tw of Array.from(h3.activeTweens)) {
    if (typeof tw.complete === 'function') tw.complete();
  }

  assert.equal(scene3.circlePool.verifyInvariants(), true, 'circlePool invariants intact after 10k-frame soak');
  assert.equal(scene3.rectPool.verifyInvariants(), true, 'rectPool invariants intact after 10k-frame soak');
  assert.equal(scene3.graphicsPool.verifyInvariants(), true, 'graphicsPool invariants intact after 10k-frame soak');
  assert.equal(scene3.spritePool.verifyInvariants(), true, 'spritePool invariants intact after 10k-frame soak');
  assert.equal(scene3.shadowPool.verifyInvariants(), true, 'shadowPool invariants intact after 10k-frame soak');
  assert.equal(scene3.bossAttackManager.projectilePool.verifyInvariants(), true, 'bossAttackManager.projectilePool invariants intact');
  assert.equal(scene3.bossAttackManager.shockwavePool.verifyInvariants(), true, 'bossAttackManager.shockwavePool invariants intact');
  assert.equal(scene3.bossAttackManager.telegraphPool.verifyInvariants(), true, 'bossAttackManager.telegraphPool invariants intact');
  assert.equal(scene3.activeBoss.gearProjectilePool.verifyInvariants(), true, 'titan gearProjectilePool invariants intact');

  assert.equal(scene3.circlePool.capacity, initialCapacities.circle, 'circlePool fixed capacity preserved');
  assert.equal(scene3.rectPool.capacity, initialCapacities.rect, 'rectPool fixed capacity preserved');
  assert.equal(scene3.graphicsPool.capacity, initialCapacities.graphics, 'graphicsPool fixed capacity preserved');
  assert.equal(scene3.spritePool.capacity, initialCapacities.sprite, 'spritePool fixed capacity preserved');
  assert.equal(scene3.shadowPool.capacity, initialCapacities.shadow, 'shadowPool fixed capacity preserved');
  assert.equal(scene3.bossAttackManager.projectilePool.capacity, initialCapacities.bossProj, 'boss projectilePool fixed capacity preserved');
  assert.equal(scene3.bossAttackManager.shockwavePool.capacity, initialCapacities.bossSw, 'boss shockwavePool fixed capacity preserved');
  assert.equal(scene3.bossAttackManager.telegraphPool.capacity, initialCapacities.bossTg, 'boss telegraphPool fixed capacity preserved');

  scene1.shutdown();
  scene2.shutdown();
  scene3.shutdown();
});
