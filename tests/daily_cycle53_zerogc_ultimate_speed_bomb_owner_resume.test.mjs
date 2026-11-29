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
} = await import('../src/game/entities/EnemyEntities.ts');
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
  BossHUD,
  SteamToyTitanBoss,
} = await import('../src/game/bosses/index.ts');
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

function createStatefulGameSceneHarness({ recordDrawCalls = false } = {}) {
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
  const graphicsFillAlphas = [];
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
        if (recordDrawCalls) {
          graphicsFillAlphas.push({ color, alpha });
        }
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
        if (recordDrawCalls && this.text.length > 0) {
          floatingTexts.push(this.text);
        }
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
        if (recordDrawCalls) {
          graphicsFillAlphas.push({ color, alpha });
        }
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
    graphicsFillAlphas,
    floatingTexts,
  };
}

test('Cycle 53.1: Permanent playerSpeed never drifts under overlapping AEGIS_OVERDRIVE, CHRONO_FREEZE, hazard mastery burst, stomp slow, SPEED_UP, and captureRunState', () => {
  const { scene, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);

  const initialBaseSpeed = scene.playerSpeed;
  assert.equal(initialBaseSpeed, 150);
  assert.equal(scene.getPermanentBaseSpeed(), 150);

  // 1. Trigger AEGIS_OVERDRIVE twice consecutively -> must NOT stack +80
  scene.executeAegisOverdrive(ULTIMATE_SKILLS.AEGIS_OVERDRIVE);
  assert.equal(scene.playerSpeed, 190);
  scene.executeAegisOverdrive(ULTIMATE_SKILLS.AEGIS_OVERDRIVE);
  assert.equal(scene.playerSpeed, 190, 'Re-triggering AEGIS_OVERDRIVE must not double-stack speedBonus');
  assert.equal(scene.getPermanentBaseSpeed(), 150);

  // 2. Overlap CHRONO_FREEZE (+20% of permanent base 150 = +30)
  scene.executeChronoFreeze(ULTIMATE_SKILLS.CHRONO_FREEZE);
  assert.equal(scene.getPermanentBaseSpeed(), 150);
  assert.equal(scene.playerSpeed, 220, 'AEGIS (+40) + CHRONO (+30) on 150 base must equal 220');

  // 3. Overlap hazard mastery speed burst (Thermal Break +35% of permanent base 150 = +52.5)
  scene.grantThermalBreak();
  const expectedMasteryDelta = Math.max(0, Math.min(300, 150 * 1.35) - 150);
  assert.equal(
    scene.getPermanentBaseSpeed(),
    150,
    'Mastery speed burst during AEGIS + CHRONO must not treat temporary ultimate boosts as permanent base speed'
  );
  assert.equal(scene.playerSpeed, 220 + expectedMasteryDelta);

  // 4. Overlap boss stomp slow (30% slow) AND pick up permanent SPEED_UP (+25 -> 175)
  scene.applyStompSlow(0.30, 1200);
  assert.ok(scene.playerSpeed < 220 + expectedMasteryDelta, 'Stomp slow reduces current effective speed');
  assert.equal(scene.getPermanentBaseSpeed(), 150);

  scene.collectItem('SPEED_UP', scene.player.x, scene.player.y);
  assert.equal(
    scene.getPermanentBaseSpeed(),
    175,
    'Collecting SPEED_UP while slowed & boosted must add +25 strictly to permanent base speed (150 -> 175)'
  );

  // 5. captureRunState while all modifiers are active must serialize permanent base speed (175), not transient speed
  const midSnap = scene.captureRunState('manual');
  assert.equal(
    midSnap.player.stats.speed,
    175,
    'captureRunState must persist uncorrupted permanent base speed (175)'
  );

  // 6. Expire stomp slow (1200ms), mastery burst (2000ms), Chrono Freeze (5000ms), and Aegis Overdrive (6000ms)
  for (let step = 0; step < 55; step++) {
    advanceTimers(100);
  }
  scene.update(scene.time.now, 6100); // Aegis Overdrive ticks down to 0

  assert.equal(scene.isAegisOverdriveActive, false);
  assert.equal(scene.isUltimateChronoFrozen, false);
  assert.equal(
    scene.playerSpeed,
    175,
    'After all overlapping ultimate/mastery/stomp modifiers expire, playerSpeed must converge to exact 175'
  );
  assert.equal(scene.getPermanentBaseSpeed(), 175);

  scene.shutdown();
});

test('Cycle 53.2: Mid-ultimate save/resume preserves AEGIS_OVERDRIVE & CHRONO_FREEZE losslessly and prevents pooled VFX leaks', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);

  const baselineGraphicsActive = scene.graphicsPool.activeCount;
  const baselineRectActive = scene.rectPool.activeCount;

  // Place a bomb and activate both AEGIS_OVERDRIVE and CHRONO_FREEZE
  scene.player.setPosition(3 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.placeBomb();
  scene.executeAegisOverdrive(ULTIMATE_SKILLS.AEGIS_OVERDRIVE);
  scene.aegisDurationMs = 4200;
  scene.executeChronoFreeze(ULTIMATE_SKILLS.CHRONO_FREEZE);
  advanceTimers(1900); // 3100ms remaining on 5000ms Chrono Freeze

  assert.equal(scene.isAegisOverdriveActive, true);
  assert.equal(scene.isUltimateChronoFrozen, true);
  assert.equal(scene.isTimeFrozen, true);

  // Persist through GameStatePersistence (checksum verified)
  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());
  persistence.saveRunState(scene.captureRunState('pause'));
  const loaded = persistence.loadRunState();
  assert.ok(loaded, 'Saved mid-ultimate run state must pass checksum verification');
  assert.equal(loaded.player.isAegisOverdriveActive, true);
  assert.equal(loaded.player.aegisDurationMs, 4200);
  assert.equal(loaded.player.isUltimateChronoFrozen, true);
  assert.equal(loaded.player.chronoFreezeRemainingMs, 3100);

  // Resume WHILE scene already has active Aegis & Chrono visuals -> must tear down old visuals before restoring
  gameEmitter.emit('resume-run-state', loaded);

  assert.equal(scene.isAegisOverdriveActive, true);
  assert.equal(scene.aegisDurationMs, 4200);
  assert.equal(scene.isUltimateChronoFrozen, true);
  assert.equal(scene.isTimeFrozen, true);
  assert.equal(scene.playerSpeed, 220, 'Restored AEGIS (+40) + CHRONO (+30) speed on 150 base must equal 220');
  assert.equal(scene.graphicsPool.verifyInvariants(), true);
  assert.equal(scene.rectPool.verifyInvariants(), true);
  assert.equal(
    scene.graphicsPool.activeCount,
    baselineGraphicsActive + 2,
    'Exactly 1 Aegis dome graphics + 1 Chrono border graphics must be active (0 leaked)'
  );
  assert.equal(
    scene.rectPool.activeCount,
    baselineRectActive + 1,
    'Exactly 1 Chrono stasis overlay rect must be active (0 leaked)'
  );

  const restoredBomb = scene.bombs.getChildren().find((b) => b.active);
  assert.ok(restoredBomb, 'Active bomb restored during Chrono Freeze');
  assert.equal(restoredBomb.getData('fuseTimer').paused, true, 'Restored bomb fuse must stay paused during Chrono Freeze');

  // Now resume a clean save without ultimates -> must release all ultimate pooled visuals & unfreeze time
  const cleanState = {
    ...loaded,
    player: {
      ...loaded.player,
      isAegisOverdriveActive: false,
      aegisDurationMs: 0,
      isUltimateChronoFrozen: false,
      chronoFreezeRemainingMs: 0,
    },
  };
  gameEmitter.emit('resume-run-state', cleanState);
  assert.equal(scene.isAegisOverdriveActive, false);
  assert.equal(scene.isUltimateChronoFrozen, false);
  assert.equal(scene.isTimeFrozen, false);
  assert.equal(scene.playerSpeed, 150);
  assert.equal(scene.graphicsPool.activeCount, baselineGraphicsActive, 'All ultimate graphics returned to pool');
  assert.equal(scene.rectPool.activeCount, baselineRectActive, 'All ultimate rects returned to pool');

  scene.shutdown();
});

test('Cycle 53.3: Bomb save/resume preserves armed stealth LANDMINE, sliding/ricochet/pierce kinematics, and Enemy/Ally bomb ownership', () => {
  const { scene, gameEmitter } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);

  scene.maxBombs = 4;
  scene.hasKick = true;

  // 1. Place LANDMINE at (1,1) and arm it into stealth mode
  scene.activeBombType = 'LANDMINE';
  scene.player.setPosition(1 * TILE_SIZE + 20, 1 * TILE_SIZE + 20);
  scene.placeBomb();
  scene.time.now += 500;
  scene.update(scene.time.now, 16);
  const landmineBefore = scene.bombs.getChildren().find((b) => b.active && b.getData('isLandmine'));
  assert.ok(landmineBefore);
  assert.equal(landmineBefore.getData('landmineArmed'), true);
  assert.equal(landmineBefore.alpha, 0.28);

  // 2. Place RICOCHET_BOMB at (3,2) and kick it right with clockwork pierce + kinetic pinball
  scene.activeBombType = 'RICOCHET_BOMB';
  scene.player.setPosition(2 * TILE_SIZE + 20, 3 * TILE_SIZE + 20);
  scene.placeBomb();
  const ricoBefore = scene.bombs.getChildren().find((b) => b.active && b.getData('type') === 'RICOCHET_BOMB');
  assert.ok(ricoBefore);
  assert.equal(ricoBefore.tint, 0xec4899, 'RICOCHET_BOMB receives distinct non-occluding visual tint');
  scene.player.setPosition(2 * TILE_SIZE + 4, 3 * TILE_SIZE + 20);
  scene.playerFacing = 'right';
  scene.tryKickBomb(scene.player, ricoBefore);
  ricoBefore.setData('softBlockPiercesRemaining', 1);
  ricoBefore.setData('kineticPinballEnemyBonus', true);

  // 3. Spawn BomberEnemy at (5,5) with active enemy bomb, and MiniBomberAlly at (7,3) with active ally bomb
  const bomber = new BomberEnemy(scene, 5 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.enemies.add(bomber);
  assert.equal(scene.placeEnemyBomb(bomber, 5, 5, 2, 2000), true);
  bomber.activeBombs = 1;

  const miniAlly = new MiniBomberAlly(scene, 3 * TILE_SIZE + 20, 7 * TILE_SIZE + 20);
  scene.allies.add(miniAlly);
  assert.equal(scene.placeAllyBomb(miniAlly, 7, 3, 2), true);
  miniAlly.activeBombs = 1;

  // Round-trip through GameStatePersistence
  const persistence = new GameStatePersistence(new MemoryStorageAdapter(), new MemoryStorageAdapter());
  persistence.saveRunState(scene.captureRunState('pause'));
  const loaded = persistence.loadRunState();
  assert.ok(loaded);

  gameEmitter.emit('resume-run-state', loaded);

  const activeBombsAfter = scene.bombs.getChildren().filter((b) => b.active);
  assert.equal(activeBombsAfter.length, 4);
  assert.equal(scene.activeBombs, 2, 'Only the 2 player bombs count toward player activeBombs');

  // Armed LANDMINE stays stealth-armed immediately
  const landmineAfter = activeBombsAfter.find((b) => b.getData('isLandmine'));
  assert.ok(landmineAfter);
  assert.equal(landmineAfter.getData('landmineArmed'), true, 'Armed LANDMINE must remain armed after resume');
  assert.equal(landmineAfter.alpha, 0.28, 'Armed LANDMINE must retain stealth 0.28 alpha after resume');
  assert.equal(landmineAfter.scaleX, 0.92);

  // Sliding RICOCHET_BOMB retains motion, rebounds, pierces, and pinball bonus
  const ricoAfter = activeBombsAfter.find((b) => b.getData('type') === 'RICOCHET_BOMB');
  assert.ok(ricoAfter);
  assert.equal(ricoAfter.getData('isSliding'), true);
  assert.deepEqual(ricoAfter.getData('slideDir'), { x: 1, y: 0 });
  assert.equal(ricoAfter.getData('reboundsLeft'), 3);
  assert.equal(ricoAfter.getData('softBlockPiercesRemaining'), 1);
  assert.equal(ricoAfter.getData('kineticPinballEnemyBonus'), true);
  assert.equal(ricoAfter.body.immovable, false);
  assert.ok(ricoAfter.body.velocity.x > 0);

  // Enemy & Ally bombs are rebound to the exact revived owner entities (even with multiple enemies/allies active)
  const enemyBombAfter = activeBombsAfter.find((b) => b.getData('owner') === 'enemy');
  const allyBombAfter = activeBombsAfter.find((b) => b.getData('owner') === 'ally');
  const revivedBomber = scene.enemies
    .getChildren()
    .find((e) => e.active && e instanceof BomberEnemy && Math.round(e.x) === 5 * TILE_SIZE + 20);
  const revivedAlly = scene.allies
    .getChildren()
    .find((a) => a.active && a instanceof MiniBomberAlly && Math.round(a.y) === 7 * TILE_SIZE + 20);
  const bystanderAlly = scene.allies
    .getChildren()
    .find((a) => a.active && a instanceof MiniBomberAlly && a !== revivedAlly);
  assert.ok(enemyBombAfter && revivedBomber);
  assert.ok(allyBombAfter && revivedAlly);
  assert.equal(enemyBombAfter.getData('enemy') === revivedBomber, true);
  assert.equal(allyBombAfter.getData('ally') === revivedAlly, true);
  if (bystanderAlly) {
    assert.equal(bystanderAlly.activeBombs, 0, 'Other MiniBomberAlly must remain at 0 activeBombs');
  }
  assert.equal(revivedBomber.activeBombs, 1, 'Revived BomberEnemy must know it owns 1 active bomb');
  assert.equal(revivedAlly.activeBombs, 1, 'Revived MiniBomberAlly must know it owns 1 active bomb');
  assert.equal(enemyBombAfter.getData('ignoringColliders').has(revivedBomber), true);
  assert.equal(allyBombAfter.getData('ignoringColliders').has(revivedAlly), true);

  // Detonating restored enemy/ally bombs decrements their activeBombs cleanly back to 0
  scene.explodeBomb(enemyBombAfter, 5, 5);
  scene.explodeBomb(allyBombAfter, 7, 3);
  assert.equal(revivedBomber.activeBombs, 0);
  assert.equal(revivedAlly.activeBombs, 0);

  scene.shutdown();
});

test('Cycle 53.4: METEOR_STRIKE, SUPER_NOVA, and NUCLEAR_BARRAGE chain-detonate bombs via Zero-GC scratchChainStack with chain_reaction perk parity', () => {
  const { scene, gameEmitter, activeTweens, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);
  scene.deactivateGroupEntities(scene.enemies);

  // Activate chain_reaction level 2 (+50 bonus score per chain-detonated bomb)
  gameEmitter.emit('perks-updated', { chain_reaction: 2 });

  // 1. NUCLEAR_BARRAGE chain-detonates a bomb placed 2 tiles right of player
  scene.maxBombs = 4;
  scene.player.setPosition(5 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.placeBomb(); // at (5,5), move player to (5,3) so arm k=2 hits (5,5)
  const barrageTargetBomb = scene.bombs.getChildren().find((b) => b.active);
  assert.ok(barrageTargetBomb);
  scene.player.setPosition(3 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  const scoreBeforeBarrage = scene.score;

  scene.executeNuclearBarrage(ULTIMATE_SKILLS.NUCLEAR_BARRAGE);
  for (let step = 0; step < 16; step++) {
    advanceTimers(100);
  }

  assert.equal(barrageTargetBomb.active, false, 'NUCLEAR_BARRAGE must chain-detonate active bomb on struck tile');
  assert.ok(
    scene.score >= scoreBeforeBarrage + 50,
    'NUCLEAR_BARRAGE chain detonation must trigger chain_reaction perk bonus score'
  );
  assert.equal(scene.scratchChainStackTop, 0, 'scratchChainStackTop must remain 0 after detonation');

  // 2. SUPER_NOVA chain-detonates adjacent bomb with chain_reaction bonus
  scene.player.setPosition(6 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  scene.placeBomb();
  const novaTargetBomb = scene.bombs.getChildren().find((b) => b.active);
  assert.ok(novaTargetBomb);
  scene.player.setPosition(5 * TILE_SIZE + 20, 6 * TILE_SIZE + 20);
  const scoreBeforeNova = scene.score;

  scene.executeSuperNova(ULTIMATE_SKILLS.SUPER_NOVA);
  for (let step = 0; step < 10; step++) {
    advanceTimers(100);
  }

  assert.equal(novaTargetBomb.active, false, 'SUPER_NOVA must chain-detonate active bomb within wavefront');
  assert.ok(
    scene.score >= scoreBeforeNova + 50,
    'SUPER_NOVA chain detonation must trigger chain_reaction perk bonus score'
  );
  assert.equal(scene.scratchChainStackTop, 0);

  // 3. METEOR_STRIKE targets active enemy tile & chain-detonates co-located bomb with chain_reaction bonus
  const dummyEnemy = new ChaserEnemy(scene, 9 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.enemies.add(dummyEnemy);
  scene.player.setPosition(9 * TILE_SIZE + 20, 5 * TILE_SIZE + 20);
  scene.placeBomb();
  const meteorTargetBomb = scene.bombs.getChildren().find((b) => b.active);
  assert.ok(meteorTargetBomb);
  scene.player.setPosition(1 * TILE_SIZE + 20, 1 * TILE_SIZE + 20);
  const scoreBeforeMeteor = scene.score;

  scene.executeMeteorStrike(ULTIMATE_SKILLS.METEOR_STRIKE);
  for (let step = 0; step < 16; step++) {
    advanceTimers(100);
    for (const tw of Array.from(activeTweens)) {
      if (typeof tw.complete === 'function' && typeof tw.onComplete === 'function') {
        tw.complete();
      }
    }
  }

  assert.equal(meteorTargetBomb.active, false, 'METEOR_STRIKE must chain-detonate bomb in 3x3 impact zone');
  assert.ok(
    scene.score >= scoreBeforeMeteor + 50,
    'METEOR_STRIKE chain detonation must trigger chain_reaction perk bonus score'
  );
  assert.equal(scene.scratchChainStackTop, 0);

  scene.shutdown();
});

test('Cycle 53.5: Zero-GC listenerless HUD bridge guard & 10,000-frame chaos soak maintain 100% ObjectPool invariants', () => {
  const { scene, gameEmitter, advanceTimers } = createStatefulGameSceneHarness();
  scene.init();
  scene.create();
  clearInteriorArena(scene);

  // 1. Verify listenerless emitStatsUpdate skips getStats() snapshot allocations
  let getStatsCount = 0;
  const origGetStats = scene.getStats.bind(scene);
  scene.getStats = () => {
    getStatsCount++;
    return origGetStats();
  };

  assert.equal(gameEmitter.listenerCount('stats-update'), 0);
  scene.emitStatsUpdate();
  scene.addUltimateCharge(15);
  assert.equal(getStatsCount, 0, 'emitStatsUpdate must allocate 0 getStats() snapshots when no listener is attached');

  let receivedSnapshots = 0;
  const statsListener = () => {
    receivedSnapshots++;
  };
  gameEmitter.on('stats-update', statsListener);
  scene.emitStatsUpdate();
  assert.equal(getStatsCount, 1);
  assert.equal(receivedSnapshots, 1);
  gameEmitter.off('stats-update', statsListener);
  scene.getStats = origGetStats;

  // Verify BossHUD listenerless guard with EventEmitter
  const bossEmitter = new EventEmitter();
  let bossEmitCalls = 0;
  const origBossEmit = bossEmitter.emit.bind(bossEmitter);
  bossEmitter.emit = (evt, ...args) => {
    bossEmitCalls++;
    return origBossEmit(evt, ...args);
  };
  const standaloneHud = new BossHUD({ events: bossEmitter });
  standaloneHud.initBoss('steam_toy_titan');
  assert.equal(bossEmitCalls, 0, 'BossHUD must skip emitting cloned state when listenerCount is 0');
  bossEmitter.on('boss-hud-update', () => {});
  standaloneHud.setHp(12);
  assert.equal(bossEmitCalls, 1, 'BossHUD emits normally as soon as a listener subscribes');
  standaloneHud.destroy();

  // 2. 10,000-frame Zero-GC Chaos Soak across pools, ultimates, speed modifiers, bombs, boss, & save/resume
  scene.startBossEncounter('steam_toy_titan');
  scene.activeBoss.bossState = BossState.PHASE_2;
  scene.activeBoss.phase = 2;
  scene.maxBombs = 4;
  scene.hasKick = true;
  scene.extraLives = 99;

  for (let frame = 0; frame < 10000; frame++) {
    const dt = 16.67;
    if (scene.extraLives < 50) scene.extraLives = 99;
    if (!scene.activeBoss || scene.activeBoss.bossState === BossState.DEFEATED) {
      scene.startBossEncounter('steam_toy_titan');
      scene.activeBoss.bossState = BossState.PHASE_2;
      scene.activeBoss.phase = 2;
    }
    advanceTimers(dt);
    scene.update(scene.time.now, dt);

    if (frame % 250 === 0) {
      scene.player.setPosition(2 * TILE_SIZE + 20, 2 * TILE_SIZE + 20);
      scene.placeBomb();
    }
    if (frame % 600 === 100) {
      scene.executeAegisOverdrive(ULTIMATE_SKILLS.AEGIS_OVERDRIVE);
    }
    if (frame % 750 === 200) {
      scene.grantThermalBreak();
      scene.applyStompSlow(0.25, 400);
    }
    if (frame % 900 === 300) {
      scene.executeChronoFreeze(ULTIMATE_SKILLS.CHRONO_FREEZE);
    }
    if (frame % 2500 === 1250) {
      const snap = scene.captureRunState('auto');
      gameEmitter.emit('resume-run-state', snap);
    }

    if (frame % 1000 === 999) {
      assert.equal(scene.circlePool.verifyInvariants(), true);
      assert.equal(scene.rectPool.verifyInvariants(), true);
      assert.equal(scene.graphicsPool.verifyInvariants(), true);
      assert.equal(scene.spritePool.verifyInvariants(), true);
      assert.equal(scene.shadowPool.verifyInvariants(), true);
      const liveTitan = scene.activeBoss;
      assert.ok(liveTitan instanceof SteamToyTitanBoss);
      assert.equal(liveTitan.shockwavePool.verifyInvariants(), true);
      assert.equal(liveTitan.gearProjectilePool.verifyInvariants(), true);
      assert.ok(Number.isFinite(scene.playerSpeed) && scene.playerSpeed >= 70);
      assert.equal(scene.getPermanentBaseSpeed(), 150, 'Permanent base speed must never drift over 10,000 frames');
    }
  }

  const poolsBeforeShutdown = [
    scene.circlePool,
    scene.rectPool,
    scene.graphicsPool,
    scene.spritePool,
    scene.shadowPool,
  ];
  for (const p of poolsBeforeShutdown) {
    assert.equal(p.verifyInvariants(), true);
  }

  scene.shutdown();
  for (const p of poolsBeforeShutdown) {
    assert.equal(p.activeCount, 0);
    assert.equal(p.freeCount, 0);
  }
});
