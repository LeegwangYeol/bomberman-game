"use client";

import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import Phaser from 'phaser';
import GameScene from '../game/GameScene';
import {
  PlayerStats,
  createInitialPlayerStats,
  ITEM_DEFINITIONS,
  ItemType,
  ItemDefinition,
} from '../game/gameplay_mechanics';
import {
  GameModeType,
  GAME_MODE_DEFINITIONS,
  PerkState,
  PerkBranch,
  RelicId,
  RELIC_CATALOG,
  SYNERGY_DEFINITIONS,
  CONFECTIONERY_PERKS,
  PerkTreeManager,
  RelicManager,
} from '../game/progression';
import nipplejs from 'nipplejs';
import {
  Bomb, Flame, Gamepad2, Sparkles, Keyboard, Smartphone, Zap, Shield,
  Trophy, Package, X, Heart, RefreshCw, Save, Play, Download, Upload, Check
} from 'lucide-react';
import { GameStatePersistence } from '../game/persistence';
import type { SerializedRunState, SaveTriggerType } from '../game/persistence';
import type { BossHUDState } from '../game/bosses/BossTypes.ts';
import type { SituationLogState } from '../game/crises/index.ts';
import {
  type MobileInputState,
  createDefaultMobileInputState,
  resolveJoystickDirection,
  resetJoystickDirection,
  resetAllMobileInputs,
  resolveContradictoryDirections,
  MultiTouchPointerTracker,
} from '../game/input_state';

// Re-export interface for backward compatibility
export type { MobileInputState };

declare global {
  interface Window {
    mobileInput: MobileInputState;
  }
}

export default function BombermanGame() {
  const gameRef = useRef<HTMLDivElement>(null);
  const joystickRef = useRef<HTMLDivElement>(null);
  const phaserGameRef = useRef<Phaser.Game | null>(null);
  const pointerTrackerRef = useRef<MultiTouchPointerTracker>(new MultiTouchPointerTracker({ debounceMs: 30 }));
  const [isMobile, setIsMobile] = useState(false);
  const [joystickEpoch, setJoystickEpoch] = useState<number>(0);

  // Real-time Player Stats updated via Phaser game.events
  const [stats, setStats] = useState<PlayerStats>(createInitialPlayerStats());
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [selectedMobileItem, setSelectedMobileItem] = useState<(ItemDefinition & { count: number }) | null>(null);
  const [hoveredDesktopItem, setHoveredDesktopItem] = useState<(ItemDefinition & { count: number }) | null>(null);
  const [bossHudState, setBossHudState] = useState<BossHUDState | null>(null);
  const [situationLogState, setSituationLogState] = useState<SituationLogState | null>(null);


  // M4: Progression & Game Modes State
  const [selectedMode, setSelectedMode] = useState<GameModeType>(GameModeType.STANDARD);
  const [cosmicEssence, setCosmicEssence] = useState<number>(100);
  const [starCandies, setStarCandies] = useState<number>(50);
  const [perks, setPerks] = useState<PerkState>({});
  const [equippedRelics, setEquippedRelics] = useState<RelicId[]>([RelicId.POCKET_CHRONOMETER]);
  const [isPerkModalOpen, setIsPerkModalOpen] = useState(false);
  const [isRelicModalOpen, setIsRelicModalOpen] = useState(false);
  const [isPauseModalOpen, setIsPauseModalOpen] = useState(false);
  const [activeBranch, setActiveBranch] = useState<PerkBranch>(PerkBranch.BAKING);



  const appliedBonuses = useMemo(() => PerkTreeManager.calculateAppliedBonuses(perks), [perks]);
  const activeSynergies = useMemo(() => {
    const rm = new RelicManager(equippedRelics, appliedBonuses.maxRelicSlots);
    return rm.getActiveSynergies();
  }, [equippedRelics, appliedBonuses.maxRelicSlots]);

  const handleModeSelect = useCallback((mode: GameModeType) => {
    setSelectedMode(mode);
    if (phaserGameRef.current) {
      phaserGameRef.current.events.emit('mode-changed', mode);
    }
  }, []);

  // M5: State Persistence & 429 Quota Recovery Controls
  const persistenceRef = useRef<GameStatePersistence>(GameStatePersistence.getInstance());
  const [hasSavedRun, setHasSavedRun] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isExportImportModalOpen, setIsExportImportModalOpen] = useState(false);
  const [exportJsonString, setExportJsonString] = useState('');
  const [importInputString, setImportInputString] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedExport, setCopiedExport] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const isAnyModalOpen = isPerkModalOpen || isRelicModalOpen || isPauseModalOpen || isInventoryOpen || isExportImportModalOpen;
  const isAnyModalOpenRef = useRef(isAnyModalOpen);

  useEffect(() => {
    isAnyModalOpenRef.current = isAnyModalOpen;
    if (isAnyModalOpen) {
      if (typeof window !== 'undefined' && window.mobileInput) {
        pointerTrackerRef.current.cancelAllPointers(window.mobileInput);
        resetAllMobileInputs(window.mobileInput);
      }
      if (phaserGameRef.current) {
        try {
          phaserGameRef.current.scene?.scenes?.forEach((s) => {
            s.input?.keyboard?.resetKeys();
          });
        } catch {}
      }
    }
  }, [isAnyModalOpen]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage(null);
    }, 3500);
  }, []);

  // Sync updated meta-profile into LocalStorage
  const syncMetaProfile = useCallback((
    override?: {
      perks?: PerkState;
      cosmicEssence?: number;
      starCandies?: number;
      equippedRelics?: RelicId[];
    }
  ) => {
    const current = persistenceRef.current.loadMetaProfile();
    const updated = {
      ...current,
      perks: override?.perks ?? perks,
      cosmicEssence: override?.cosmicEssence ?? cosmicEssence,
      starCandies: override?.starCandies ?? starCandies,
      equippedRelics: override?.equippedRelics ?? equippedRelics,
    };
    persistenceRef.current.saveMetaProfile(updated);
  }, [perks, cosmicEssence, starCandies, equippedRelics]);

  const handleUpgradePerk = useCallback((perkId: string) => {
    setPerks((prevPerks) => {
      const res = PerkTreeManager.upgradePerk(perkId, prevPerks, cosmicEssence);
      if (res.success) {
        setCosmicEssence(res.remainingEssence);
        syncMetaProfile({ perks: res.newPerks, cosmicEssence: res.remainingEssence });
        if (phaserGameRef.current) {
          phaserGameRef.current.events.emit('perks-updated', res.newPerks);
        }
        return res.newPerks;
      }
      return prevPerks;
    });
  }, [cosmicEssence, syncMetaProfile]);

  const handleRespecPerks = useCallback(() => {
    setPerks((prevPerks) => {
      const res = PerkTreeManager.respecAllPerks(prevPerks, cosmicEssence);
      const truncatedRelics = equippedRelics.slice(0, 1);
      setCosmicEssence(res.totalEssence);
      if (truncatedRelics.length !== equippedRelics.length) {
        setEquippedRelics(truncatedRelics);
      }
      syncMetaProfile({
        perks: res.newPerks,
        cosmicEssence: res.totalEssence,
        equippedRelics: truncatedRelics,
      });
      if (phaserGameRef.current) {
        phaserGameRef.current.events.emit('perks-updated', res.newPerks);
        phaserGameRef.current.events.emit('relics-updated', {
          equipped: truncatedRelics,
          maxSlots: 1,
        });
      }
      return res.newPerks;
    });
  }, [cosmicEssence, equippedRelics, syncMetaProfile]);

  const handleToggleRelic = useCallback((relicId: RelicId) => {
    setEquippedRelics((prev) => {
      if (prev.includes(relicId)) {
        const updated = prev.filter((id) => id !== relicId);
        syncMetaProfile({ equippedRelics: updated });
        if (phaserGameRef.current) {
          phaserGameRef.current.events.emit('relics-updated', {
            equipped: updated,
            maxSlots: appliedBonuses.maxRelicSlots,
          });
        }
        return updated;
      } else {
        if (prev.length < appliedBonuses.maxRelicSlots) {
          const updated = [...prev, relicId];
          syncMetaProfile({ equippedRelics: updated });
          if (phaserGameRef.current) {
            phaserGameRef.current.events.emit('relics-updated', {
              equipped: updated,
              maxSlots: appliedBonuses.maxRelicSlots,
            });
          }
          return updated;
        }
        return prev;
      }
    });
  }, [appliedBonuses.maxRelicSlots, syncMetaProfile]);

  const handleSaveRun = useCallback((trigger: SaveTriggerType = 'manual') => {
    const activeScene = phaserGameRef.current?.scene?.getScene?.('GameScene') as GameScene | undefined;
    let state: Omit<SerializedRunState, 'checksum'>;
    if (activeScene && typeof activeScene.captureRunState === 'function') {
      const captured = activeScene.captureRunState(trigger);
      const { checksum: _unusedChecksum, ...rest } = captured;
      void _unusedChecksum;
      state = {
        ...rest,
        saveTrigger: trigger,
        meta: {
          ...rest.meta,
          gameMode: selectedMode,
        },
      };
    } else {
      state = {
        version: 1,
        timestamp: Date.now(),
        saveTrigger: trigger,
        meta: {
          runId: `run_${Date.now()}`,
          stageIndex: 1,
          gameMode: selectedMode,
          score: stats.score,
          elapsedTimeMs: 0,
        },
        player: {
          x: 60,
          y: 60,
          gridRow: 1,
          gridCol: 1,
          facing: 'down',
          stats,
          hp: 3,
        },
        board: {
          rows: 13,
          cols: 15,
          mapRLE: '',
        },
        activeBombs: [],
        activeEntities: [],
        activeItems: [],
      };
    }
    persistenceRef.current.saveRunState(state);
    setHasSavedRun(true);
    if (trigger === 'manual') {
      showToast('💾 Run state snapshot saved to SessionStorage!');
    }
  }, [selectedMode, stats, showToast]);

  const handleSaveRunRef = useRef(handleSaveRun);
  useEffect(() => {
    handleSaveRunRef.current = handleSaveRun;
  }, [handleSaveRun]);

  const handleResumeRun = useCallback(() => {
    const runState = persistenceRef.current.loadRunState();
    if (runState) {
      setStats(runState.player.stats);
      setSelectedMode(runState.meta.gameMode);
      if (phaserGameRef.current) {
        // Emit mode-changed FIRST so onResumeRunState restores crisis/boss state AFTER mode setup
        phaserGameRef.current.events.emit('mode-changed', runState.meta.gameMode);
        phaserGameRef.current.events.emit('resume-run-state', runState);
      }
      if (typeof runState.meta.starCandies === 'number' && Number.isFinite(runState.meta.starCandies)) {
        setStarCandies(Math.max(0, Math.floor(runState.meta.starCandies)));
      }
      if (typeof runState.meta.cosmicEssence === 'number' && Number.isFinite(runState.meta.cosmicEssence)) {
        setCosmicEssence(Math.max(0, Math.floor(runState.meta.cosmicEssence)));
      }
      if (Array.isArray(runState.relicState?.equippedRelics)) {
        setEquippedRelics(
          runState.relicState.equippedRelics.filter(
            (id): id is RelicId => typeof id === 'string' && id in RELIC_CATALOG
          )
        );
      }
      showToast(`▶ Run resumed! Score: ${runState.meta.score}`);
    } else {
      showToast('⚠️ No valid saved run found or state corrupted.');
      setHasSavedRun(false);
    }
  }, [showToast]);

  const handleOpenExportImportModal = useCallback(() => {
    const pkg = persistenceRef.current.exportSavePackage();
    setExportJsonString(pkg);
    setImportInputString('');
    setImportError(null);
    setCopiedExport(false);
    setIsExportImportModalOpen(true);
  }, []);

  const handleCopyExport = useCallback(() => {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(exportJsonString).then(() => {
        setCopiedExport(true);
        if (copyTimerRef.current !== null) {
          clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = setTimeout(() => {
          copyTimerRef.current = null;
          setCopiedExport(false);
        }, 2000);
      }).catch((err) => {
        console.warn('Clipboard write access rejected or unavailable:', err);
      });
    }
  }, [exportJsonString]);

  const handleDownloadExport = useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    try {
      const blob = new Blob([exportJsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bomberman_save_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.warn('Save file download fallback triggered:', err);
    }
  }, [exportJsonString]);

  const handleExecuteImport = useCallback(() => {
    const res = persistenceRef.current.importSavePackage(importInputString);
    if (res.success) {
      if (res.metaProfile) {
        const importedPerks = res.metaProfile.perks || {};
        const importedBonuses = PerkTreeManager.calculateAppliedBonuses(importedPerks);
        const importedEquipped = Array.isArray(res.metaProfile.equippedRelics)
          ? res.metaProfile.equippedRelics.slice(0, importedBonuses.maxRelicSlots)
          : undefined;
        setCosmicEssence(res.metaProfile.cosmicEssence);
        setStarCandies(res.metaProfile.starCandies);
        setPerks(importedPerks);
        if (importedEquipped) {
          setEquippedRelics(importedEquipped);
        }
        if (phaserGameRef.current) {
          phaserGameRef.current.events.emit('perks-updated', importedPerks);
          if (importedEquipped) {
            phaserGameRef.current.events.emit('relics-updated', {
              equipped: importedEquipped,
              maxSlots: importedBonuses.maxRelicSlots,
            });
          }
          phaserGameRef.current.events.emit('currencies-updated', {
            starCandies: res.metaProfile.starCandies,
            cosmicEssence: res.metaProfile.cosmicEssence,
          });
        }
      }
      if (res.runState) {
        setHasSavedRun(true);
        setStats(res.runState.player.stats);
        setSelectedMode(res.runState.meta.gameMode);
      }
      setIsExportImportModalOpen(false);
      showToast('✅ Save package imported successfully!');
    } else {
      setImportError(res.error || 'Failed to import save package');
    }
  }, [showToast, importInputString]);

  // Auto-save active run state when page is unloaded or backgrounded (ref-stabilized)
  useEffect(() => {
    const handlePageHide = () => {
      handleSaveRunRef.current('page_hide');
    };
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
    };
  }, []);

  // Load persistent profile & check active run state on client mount
  useEffect(() => {
    const persistence = persistenceRef.current;
    const profile = persistence.loadMetaProfile();
    setCosmicEssence(profile.cosmicEssence);
    setStarCandies(profile.starCandies);
    setPerks(profile.perks || {});
    if (profile.equippedRelics && profile.equippedRelics.length > 0) {
      setEquippedRelics(profile.equippedRelics);
    }
    setHasSavedRun(persistence.hasActiveRun());
  }, []);

  // Derive dynamic list of collected items
  const collectedItems = Object.entries(stats.inventory || {})
    .filter(([, count]) => (count as number) > 0)
    .map(([id, count]) => {
      const def = ITEM_DEFINITIONS[id as ItemType];
      return {
        ...(def || {
          id: id as ItemType,
          name: id,
          category: 'stat' as const,
          rarity: 'common' as const,
          iconKey: `item_${id.toLowerCase()}`,
          description: '',
          mechanics: '',
          badge: id,
          color: '#94a3b8',
          bgColor: 0x334155,
          ringColor: 0x94a3b8,
        }),
        count: count as number,
      };
    });

  const getRarityBadgeStyle = (rarity: string) => {
    switch (rarity) {
      case 'epic':
        return {
          badge: 'bg-purple-900/60 text-purple-300 border-purple-500/50',
          border: 'border-purple-500/60',
          bg: 'bg-purple-950/40',
          text: 'text-purple-300',
          glow: 'shadow-[0_0_12px_rgba(192,132,252,0.35)]',
        };
      case 'rare':
        return {
          badge: 'bg-cyan-900/60 text-cyan-300 border-cyan-500/50',
          border: 'border-cyan-500/60',
          bg: 'bg-cyan-950/40',
          text: 'text-cyan-300',
          glow: 'shadow-[0_0_12px_rgba(56,189,248,0.35)]',
        };
      case 'uncommon':
        return {
          badge: 'bg-emerald-900/60 text-emerald-300 border-emerald-500/50',
          border: 'border-emerald-500/60',
          bg: 'bg-emerald-950/40',
          text: 'text-emerald-300',
          glow: 'shadow-[0_0_12px_rgba(74,222,128,0.35)]',
        };
      case 'common':
      default:
        return {
          badge: 'bg-slate-800/80 text-slate-300 border-slate-600/50',
          border: 'border-slate-700',
          bg: 'bg-slate-900/60',
          text: 'text-slate-300',
          glow: '',
        };
    }
  };

  useEffect(() => {
    // Check if mobile based on touch support, screen size, or orientation
    const checkMobile = () => {
      if (typeof window === 'undefined') return;
      const hasTouch = ('ontouchstart' in window) ||
        (typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 0);
      setIsMobile(window.innerWidth < 768 || hasTouch);
    };

    const handleViewportChange = () => {
      checkMobile();
      if (phaserGameRef.current && phaserGameRef.current.scale) {
        try {
          phaserGameRef.current.scale.refresh();
        } catch {}
      }
      setJoystickEpoch((k) => k + 1);
    };

    checkMobile();
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);
    if (typeof window !== 'undefined' && window.screen && window.screen.orientation) {
      window.screen.orientation.addEventListener('change', handleViewportChange);
    }

    // Initialize global input state
    window.mobileInput = createDefaultMobileInputState();

    const resetInputState = () => {
      if (typeof window !== 'undefined' && window.mobileInput) {
        pointerTrackerRef.current.cancelAllPointers(window.mobileInput);
        resetAllMobileInputs(window.mobileInput);
      }
      if (phaserGameRef.current) {
        try {
          phaserGameRef.current.scene?.scenes?.forEach((s) => {
            s.input?.keyboard?.resetKeys();
          });
        } catch {}
      }
    };

    const handleVisibilityOrBlur = () => {
      resetInputState();
    };

    const handleTouchOrPointerCancel = (e: TouchEvent | PointerEvent) => {
      if (typeof window !== 'undefined' && window.mobileInput) {
        if ('pointerId' in e && typeof e.pointerId === 'number') {
          pointerTrackerRef.current.onPointerCancel(e.pointerId, window.mobileInput);
        } else {
          pointerTrackerRef.current.cancelAllPointers(window.mobileInput);
        }
      }
    };

    window.addEventListener('blur', handleVisibilityOrBlur);
    window.addEventListener('focus', handleVisibilityOrBlur);
    document.addEventListener('visibilitychange', handleVisibilityOrBlur);
    window.addEventListener('touchcancel', handleTouchOrPointerCancel, { passive: true });
    window.addEventListener('pointercancel', handleTouchOrPointerCancel, { passive: true });
    window.addEventListener('contextmenu', resetInputState);

    // Watchdog to auto-recover any orphaned pointers if OS drops events
    const watchdogTimer = setInterval(() => {
      if (typeof window !== 'undefined' && window.mobileInput) {
        pointerTrackerRef.current.recoverDroppedPointers(window.mobileInput, 3000);
      }
    }, 1000);

    // Keyboard controls (Arrow keys + WASD + Spacebar + Shift/E + R/Q)
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable)) {
        return;
      }

      // Escape key listener to dismiss open modal dialogs (SEC-UI-01/02)
      if (e.key === 'Escape' || e.code === 'Escape') {
        if (isAnyModalOpenRef.current) {
          setIsPerkModalOpen(false);
          setIsRelicModalOpen(false);
          setIsPauseModalOpen(false);
          setIsInventoryOpen(false);
          setIsExportImportModalOpen(false);
          resetInputState();
          e.preventDefault();
          return;
        } else {
          setIsPauseModalOpen(true);
          resetInputState();
          e.preventDefault();
          return;
        }
      }

      // Prevent background key processing while modal dialogs are open
      if (isAnyModalOpenRef.current) {
        return;
      }

      if (!window.mobileInput) return;
      if (e.repeat) return; // Prevent OS key-repeat spam for action triggers and redundant state re-writes
      const key = (e.key || '').toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'shift', 'e', 'r', 'q'].includes(key) || e.code === 'Space') {
        e.preventDefault();
      }

      if (key === 'w' || key === 'arrowup') window.mobileInput.up = true;
      if (key === 's' || key === 'arrowdown') window.mobileInput.down = true;
      if (key === 'a' || key === 'arrowleft') window.mobileInput.left = true;
      if (key === 'd' || key === 'arrowright') window.mobileInput.right = true;
      resolveContradictoryDirections(window.mobileInput);
      if (key === ' ' || e.code === 'Space') {
        if (pointerTrackerRef.current.getDebouncer().tryTrigger('bomb')) {
          window.mobileInput.bomb = true;
        }
      }
      if (key === 'shift' || key === 'e') {
        if (pointerTrackerRef.current.getDebouncer().tryTrigger('dash')) {
          window.mobileInput.dash = true;
        }
      }
      if (key === 'r' || key === 'q') {
        if (pointerTrackerRef.current.getDebouncer().tryTrigger('ultimate')) {
          window.mobileInput.ultimate = true;
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable)) {
        return;
      }
      if (isAnyModalOpenRef.current) {
        resetInputState();
        return;
      }
      if (!window.mobileInput) return;
      const key = (e.key || '').toLowerCase();
      if (key === 'w' || key === 'arrowup') window.mobileInput.up = false;
      if (key === 's' || key === 'arrowdown') window.mobileInput.down = false;
      if (key === 'a' || key === 'arrowleft') window.mobileInput.left = false;
      if (key === 'd' || key === 'arrowright') window.mobileInput.right = false;
      if (key === ' ' || e.code === 'Space') {
        window.mobileInput.bomb = false;
      }
      if (key === 'shift' || key === 'e') {
        window.mobileInput.dash = false;
      }
      if (key === 'r' || key === 'q') {
        window.mobileInput.ultimate = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let handleStatsUpdate: ((newStats: PlayerStats) => void) | null = null;
    let handleBossHudUpdate: ((hud: BossHUDState) => void) | null = null;
    let handleSituationLogUpdate: ((log: SituationLogState) => void) | null = null;

    if (typeof window !== 'undefined' && gameRef.current && !phaserGameRef.current) {
      const config: Phaser.Types.Core.GameConfig = {
        type: Phaser.AUTO,
        width: 800,
        height: 600,
        parent: gameRef.current,
        physics: {
          default: 'arcade',
          arcade: {
            gravity: { y: 0, x: 0 },
            debug: false,
            x: 0,
            y: 0,
            width: 600,
            height: 520,
          },
        },
        scene: [GameScene],
        scale: {
          mode: Phaser.Scale.FIT,
          autoCenter: Phaser.Scale.CENTER_BOTH,
        },
        backgroundColor: '#1e293b',
      };

      const phaserGame = new Phaser.Game(config);
      phaserGameRef.current = phaserGame;

      // Event listener bridge for real-time stats
      handleStatsUpdate = (newStats: PlayerStats) => {
        setStats(newStats);
      };
      phaserGame.events.on('stats-update', handleStatsUpdate);

      const handleCurrencyReward = (rewards: { starCandies?: number; cosmicEssence?: number }) => {
        if (rewards.starCandies) setStarCandies((c) => c + rewards.starCandies!);
        if (rewards.cosmicEssence) setCosmicEssence((e) => e + rewards.cosmicEssence!);
        const current = persistenceRef.current.loadMetaProfile();
        if (current) {
          persistenceRef.current.saveMetaProfile({
            ...current,
            starCandies: (rewards.starCandies ? (current.starCandies || 0) + rewards.starCandies : current.starCandies),
            cosmicEssence: (rewards.cosmicEssence ? (current.cosmicEssence || 0) + rewards.cosmicEssence : current.cosmicEssence),
          });
        }
      };
      phaserGame.events.on('currency-reward', handleCurrencyReward);

      const handleMerchantTraded = (payload: { remainingStarCandies?: number }) => {
        if (payload && typeof payload.remainingStarCandies === 'number' && Number.isFinite(payload.remainingStarCandies)) {
          const nextCandies = Math.max(0, Math.floor(payload.remainingStarCandies));
          setStarCandies(nextCandies);
          const current = persistenceRef.current.loadMetaProfile();
          if (current) {
            persistenceRef.current.saveMetaProfile({
              ...current,
              starCandies: nextCandies,
            });
          }
        }
      };
      phaserGame.events.on('merchant-traded', handleMerchantTraded);

      const handleRelicAwarded = (
        payload: { relicId?: RelicId; equippedRelics?: RelicId[] } | RelicId
      ) => {
        const awardedId =
          typeof payload === 'string'
            ? payload
            : payload && typeof payload === 'object'
              ? payload.relicId
              : undefined;
        const syncedEquipped =
          payload && typeof payload === 'object' && Array.isArray(payload.equippedRelics)
            ? payload.equippedRelics
            : undefined;
        if (syncedEquipped) {
          setEquippedRelics([...syncedEquipped]);
        }
        if (!awardedId) return;
        const current = persistenceRef.current.loadMetaProfile();
        if (current) {
          const existingDiscovered = Array.isArray(current.discoveredRelics) ? current.discoveredRelics : [];
          const nextDiscovered = existingDiscovered.includes(awardedId)
            ? existingDiscovered
            : [...existingDiscovered, awardedId];
          const nextEquipped = syncedEquipped ?? current.equippedRelics;
          if (nextDiscovered !== existingDiscovered || syncedEquipped) {
            persistenceRef.current.saveMetaProfile({
              ...current,
              discoveredRelics: nextDiscovered,
              equippedRelics: nextEquipped,
            });
          }
        }
      };
      phaserGame.events.on('relic-awarded', handleRelicAwarded);

      // Boss HUD Event Bridge Listener (clone mutable array references so React reconciles cleanly)
      handleBossHudUpdate = (hud: BossHUDState) => {
        setBossHudState({
          ...hud,
          phaseHpSegments: Array.isArray(hud.phaseHpSegments) ? [...hud.phaseHpSegments] : [],
        });
      };
      phaserGame.events.on('boss-hud-update', handleBossHudUpdate);

      // Situation Log Event Bridge Listener (clone singleton snapshot so React never skips updates)
      handleSituationLogUpdate = (log: SituationLogState) => {
        setSituationLogState({
          ...log,
          objectives: Array.isArray(log.objectives)
            ? log.objectives.map((obj) => ({ ...obj }))
            : [],
        });
      };
      phaserGame.events.on('situation-log-update', handleSituationLogUpdate);

      // Sync persisted meta-progression perks & equipped relics immediately once Phaser scene boots
      const syncInitialProgressionToScene = () => {
        const bootProfile = persistenceRef.current.loadMetaProfile();
        const bootPerks = bootProfile?.perks || {};
        const bootBonuses = PerkTreeManager.calculateAppliedBonuses(bootPerks);
        const bootEquipped =
          bootProfile?.equippedRelics && bootProfile.equippedRelics.length > 0
            ? bootProfile.equippedRelics.slice(0, bootBonuses.maxRelicSlots)
            : [RelicId.POCKET_CHRONOMETER];
        phaserGame.events.emit('perks-updated', bootPerks);
        phaserGame.events.emit('relics-updated', {
          equipped: bootEquipped,
          maxSlots: bootBonuses.maxRelicSlots,
        });
        phaserGame.events.emit('currencies-updated', {
          starCandies: bootProfile?.starCandies ?? 50,
          cosmicEssence: bootProfile?.cosmicEssence ?? 100,
        });
      };
      phaserGame.events.once('ready', syncInitialProgressionToScene);
    }

    return () => {
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleViewportChange);
      if (typeof window !== 'undefined' && window.screen && window.screen.orientation) {
        window.screen.orientation.removeEventListener('change', handleViewportChange);
      }
      window.removeEventListener('blur', handleVisibilityOrBlur);
      window.removeEventListener('focus', handleVisibilityOrBlur);
      document.removeEventListener('visibilitychange', handleVisibilityOrBlur);
      window.removeEventListener('touchcancel', handleTouchOrPointerCancel);
      window.removeEventListener('pointercancel', handleTouchOrPointerCancel);
      window.removeEventListener('contextmenu', resetInputState);
      clearInterval(watchdogTimer);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (phaserGameRef.current) {
        if (handleStatsUpdate) {
          phaserGameRef.current.events.off('stats-update', handleStatsUpdate);
        }
        if (handleBossHudUpdate) {
          phaserGameRef.current.events.off('boss-hud-update', handleBossHudUpdate);
        }
        if (handleSituationLogUpdate) {
          phaserGameRef.current.events.off('situation-log-update', handleSituationLogUpdate);
        }
        phaserGameRef.current.events.off('currency-reward');
        phaserGameRef.current.events.off('merchant-traded');
        phaserGameRef.current.events.off('relic-awarded');
        phaserGameRef.current.events.off('ready');
        phaserGameRef.current.destroy(true);
        phaserGameRef.current = null;
      }
    };
  }, []);

  // Initialize NippleJS for mobile touch joystick with orientation & resize repositioning
  useEffect(() => {
    void joystickEpoch;
    if (!isMobile || !joystickRef.current || typeof window === 'undefined') return;

    let manager: ReturnType<typeof nipplejs.create> | null = null;
    let rafId: number | null = null;

    rafId = requestAnimationFrame(() => {
      if (!joystickRef.current) return;
      try {
        manager = nipplejs.create({
          zone: joystickRef.current,
          mode: 'static',
          position: { left: '50%', top: '50%' },
          color: 'white',
          size: 100,
        });

        manager.on('move', (evt) => {
          if (!window.mobileInput || isAnyModalOpenRef.current) return;
          const angle = evt.data.angle?.degree ?? 0;
          const dir = resolveJoystickDirection(angle, evt.data.distance);
          window.mobileInput.up = dir.up;
          window.mobileInput.down = dir.down;
          window.mobileInput.left = dir.left;
          window.mobileInput.right = dir.right;
          resolveContradictoryDirections(window.mobileInput);
        });

        manager.on('end', () => {
          if (window.mobileInput) {
            resetJoystickDirection(window.mobileInput);
          }
        });
      } catch (err) {
        console.warn('Virtual joystick initialization deferred or fallback activated:', err);
      }
    });

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      if (manager) {
        try {
          manager.destroy();
        } catch {}
      }
      if (typeof window !== 'undefined' && window.mobileInput) {
        resetJoystickDirection(window.mobileInput);
      }
    };
  }, [isMobile, joystickEpoch]);

  const handleBombPress = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}
    if (typeof window !== 'undefined' && window.mobileInput) {
      pointerTrackerRef.current.onPointerDown(e.pointerId, 'bomb', window.mobileInput);
    }
  };

  const handleBombRelease = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }
    } catch {}
    if (typeof window !== 'undefined' && window.mobileInput) {
      pointerTrackerRef.current.onPointerUp(e.pointerId, window.mobileInput);
    }
  };

  const handleBombCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }
    } catch {}
    if (typeof window !== 'undefined' && window.mobileInput) {
      pointerTrackerRef.current.onPointerCancel(e.pointerId, window.mobileInput);
    }
  };

  const handleDashPress = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}
    if (typeof window !== 'undefined' && window.mobileInput) {
      pointerTrackerRef.current.onPointerDown(e.pointerId, 'dash', window.mobileInput);
    }
  };

  const handleDashRelease = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }
    } catch {}
    if (typeof window !== 'undefined' && window.mobileInput) {
      pointerTrackerRef.current.onPointerUp(e.pointerId, window.mobileInput);
    }
  };

  const handleDashCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }
    } catch {}
    if (typeof window !== 'undefined' && window.mobileInput) {
      pointerTrackerRef.current.onPointerCancel(e.pointerId, window.mobileInput);
    }
  };

  const handleUltimatePress = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (stats.ultimateGauge < 100 || stats.ultimateLockoutRemaining > 0) return;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}
    if (typeof window !== 'undefined' && window.mobileInput) {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([40, 20, 40]);
        } catch {}
      }
      pointerTrackerRef.current.onPointerDown(e.pointerId, 'ultimate', window.mobileInput);
    }
  };

  const handleUltimateRelease = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }
    } catch {}
    if (typeof window !== 'undefined' && window.mobileInput) {
      pointerTrackerRef.current.onPointerUp(e.pointerId, window.mobileInput);
    }
  };

  const handleUltimateCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }
    } catch {}
    if (typeof window !== 'undefined' && window.mobileInput) {
      pointerTrackerRef.current.onPointerCancel(e.pointerId, window.mobileInput);
    }
  };

  return (
    <div className="relative flex flex-col justify-between items-center w-full min-h-screen bg-gradient-to-b from-slate-950 via-gray-900 to-slate-950 text-white overflow-x-hidden overflow-y-auto select-none px-2 py-2 sm:px-4 sm:py-3">
      {/* Retro Arcade Cabinet Header / Marquee */}
      <header className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-xl bg-slate-900/90 backdrop-blur-md border border-slate-700/60 shadow-[0_0_20px_rgba(59,130,246,0.15)] z-20">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 via-orange-600 to-rose-600 shadow-[0_0_12px_rgba(245,158,11,0.5)] border border-amber-300/40">
            <Bomb className="w-6 h-6 text-white drop-shadow-md animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black tracking-wider uppercase bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                Bomberman Arcade
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 tracking-wider">
                <Sparkles className="w-3 h-3 text-rose-400" /> CLASSIC 1983
              </span>
            </div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Gamepad2 className="w-3 h-3 text-emerald-400" />
              <span>Dodge enemies, gather power-ups & blast blocks!</span>
            </p>
          </div>
        </div>

        {/* Controls Guide Badge */}
        <div className="flex items-center gap-2 ml-auto">
          {/* Desktop Controls Pills */}
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-300 bg-slate-950/80 border border-slate-800 px-3 py-1.5 rounded-lg shadow-inner">
            <Keyboard className="w-4 h-4 text-cyan-400" />
            <span className="flex items-center gap-1 font-mono">
              <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 rounded text-amber-300 text-[11px] shadow-sm">WASD</kbd>
              <span className="text-slate-400 text-[11px]">Move</span>
            </span>
            <span className="text-slate-600">•</span>
            <span className="flex items-center gap-1 font-mono">
              <kbd className="px-2 py-0.5 bg-slate-800 border border-slate-600 rounded text-rose-300 text-[11px] shadow-sm">Space</kbd>
              <span className="text-slate-400 text-[11px]">Bomb</span>
            </span>
            <span className="text-slate-600">•</span>
            <span className="flex items-center gap-1 font-mono">
              <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 rounded text-cyan-300 text-[11px] shadow-sm">Shift/E</kbd>
              <span className="text-slate-400 text-[11px]">Dash</span>
            </span>
            <span className="text-slate-600">•</span>
            <span className="flex items-center gap-1 font-mono">
              <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 rounded text-amber-300 text-[11px] shadow-sm">R/Q</kbd>
              <span className="text-slate-400 text-[11px]">Ult</span>
            </span>
          </div>

          {/* Mobile Badge */}
          <div className="flex md:hidden items-center gap-1.5 text-xs text-cyan-300 bg-cyan-950/40 border border-cyan-700/50 px-2.5 py-1 rounded-lg">
            <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
            <span>Touch Controls</span>
          </div>
        </div>
      </header>

      {/* Game Mode Selector & Meta-Progression Status Bar */}
      <section className="w-full max-w-4xl flex flex-col gap-2 px-3 py-2 my-1 rounded-xl bg-slate-900/90 backdrop-blur-md border border-slate-800 shadow-lg z-20">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Mode Selector Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mr-1">MODE:</span>
            {Object.values(GAME_MODE_DEFINITIONS).map((mode) => {
              const isSelected = selectedMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => handleModeSelect(mode.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950 shadow-[0_0_12px_rgba(245,158,11,0.5)] border border-amber-300'
                      : 'bg-slate-950/70 text-slate-300 hover:bg-slate-800 border border-slate-800'
                  }`}
                >
                  <span>{mode.icon}</span>
                  <span>{mode.name}</span>
                </button>
              );
            })}
          </div>

          {/* Meta-Progression Currencies & Modals */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Star Candies */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-pink-950/50 border border-pink-500/40 text-pink-300 text-xs font-mono font-bold shadow-inner">
              <span>🍬</span>
              <span>{starCandies}</span>
            </div>

            {/* Cosmic Sugar Essence */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-950/50 border border-purple-500/40 text-purple-300 text-xs font-mono font-bold shadow-inner">
              <span>✨</span>
              <span>{cosmicEssence}</span>
            </div>

            {/* Perks Button */}
            <button
              type="button"
              onClick={() => setIsPerkModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-600 to-orange-600 hover:brightness-110 text-white text-xs font-mono font-bold shadow-md transition-all cursor-pointer"
            >
              <span>🍬</span>
              <span>Perks (16)</span>
            </button>

            {/* Relics Button */}
            <button
              type="button"
              onClick={() => setIsRelicModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:brightness-110 text-white text-xs font-mono font-bold shadow-md transition-all cursor-pointer"
            >
              <span>🏺</span>
              <span>Relics ({equippedRelics.length}/{appliedBonuses.maxRelicSlots})</span>
            </button>

            {/* Quick Save Button */}
            <button
              type="button"
              onClick={() => handleSaveRun('manual')}
              title="Save current run snapshot to SessionStorage"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/50 hover:bg-emerald-900/60 text-emerald-300 text-xs font-mono font-bold shadow-md transition-all cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>

            {/* Resume Run Button */}
            {hasSavedRun && (
              <button
                type="button"
                onClick={handleResumeRun}
                title="Resume run from SessionStorage"
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-mono font-black shadow-[0_0_12px_rgba(245,158,11,0.6)] animate-pulse transition-all cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950" />
                <span>Resume</span>
              </button>
            )}

            {/* Backup/Sync Modal Button */}
            <button
              type="button"
              onClick={handleOpenExportImportModal}
              title="Export or Import JSON Save State"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-mono font-bold shadow-md transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>Backup/Sync</span>
            </button>
          </div>
        </div>

        {/* Selected Mode Summary & Synergies Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/60 text-[11px] font-mono text-slate-400">
          <div className="flex items-center gap-2">
            <span className="text-amber-400 font-bold">{GAME_MODE_DEFINITIONS[selectedMode].badge}:</span>
            <span>{GAME_MODE_DEFINITIONS[selectedMode].description}</span>
          </div>

          {activeSynergies.length > 0 && (
            <div className="flex items-center gap-1.5 text-amber-300 font-bold animate-pulse">
              <span>✨</span>
              <span>Synergy: {activeSynergies.map((s) => s.name).join(', ')}</span>
            </div>
          )}
        </div>
      </section>

      {/* Persistence Feedback Toast Banner */}
      {toastMessage && (
        <div className="w-full max-w-4xl px-4 py-2 my-1 rounded-lg bg-slate-900/95 border border-amber-400 text-amber-300 text-xs font-mono font-bold text-center animate-pulse shadow-[0_0_15px_rgba(245,158,11,0.3)] z-30">
          {toastMessage}
        </div>
      )}

      {/* Real-Time Retro Arcade HUD Bar */}
      <section className="w-full max-w-4xl flex flex-col gap-1.5 px-3 py-2 my-1 rounded-xl bg-slate-900/80 backdrop-blur-md border border-slate-800 shadow-md z-20">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Core Gauges: Bombs, Fire, Speed, Ultimate */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Bombs Gauge */}
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-950/90 border border-rose-900/60 shadow-inner">
              <Bomb className="w-4 h-4 text-rose-400 animate-pulse" />
              <div className="flex flex-col">
                <span className="text-[8px] font-mono uppercase tracking-wider text-slate-400">BOMBS</span>
                <span className="text-xs font-mono font-bold text-amber-300">
                  {stats.activeBombs} <span className="text-slate-500">/</span> {stats.maxBombs}
                </span>
              </div>
            </div>

            {/* Fire Power Gauge */}
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-950/90 border border-orange-900/60 shadow-inner">
              <Flame className="w-4 h-4 text-orange-400" />
              <div className="flex flex-col">
                <span className="text-[8px] font-mono uppercase tracking-wider text-slate-400">FIRE</span>
                <span className="text-xs font-mono font-bold text-orange-400">
                  Lv. {stats.bombPower}
                </span>
              </div>
            </div>

            {/* Speed Gauge */}
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-950/90 border border-cyan-900/60 shadow-inner">
              <Zap className="w-4 h-4 text-cyan-400" />
              <div className="flex flex-col">
                <span className="text-[8px] font-mono uppercase tracking-wider text-slate-400">SPEED</span>
                <span className="text-xs font-mono font-bold text-cyan-300">
                  {stats.speed} <span className="text-[10px] text-slate-500 font-normal">px/s (Lv. {stats.speedLevel})</span>
                </span>
              </div>
            </div>

            {/* Ultimate Energy Gauge Bar */}
            <div className={`flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-950/90 border shadow-inner relative overflow-hidden min-w-[170px] ${
              stats.ultimateGauge >= 100 && stats.ultimateLockoutRemaining <= 0
                ? 'border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.6)]'
                : 'border-slate-800'
            }`}>
              {/* Shimmer sweep line when ready */}
              {stats.ultimateGauge >= 100 && stats.ultimateLockoutRemaining <= 0 && (
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse pointer-events-none" />
              )}

              <div className="flex items-center justify-center w-5 h-5 rounded-md bg-amber-500/20 text-amber-300">
                <span className="text-xs">👑</span>
              </div>

              <div className="flex flex-col flex-1">
                <div className="flex justify-between items-center text-[8px] font-mono uppercase tracking-wider">
                  <span className={stats.ultimateGauge >= 100 && stats.ultimateLockoutRemaining <= 0 ? 'text-amber-300 font-bold animate-pulse' : 'text-slate-400'}>
                    ULT {stats.ultimateGauge >= 100 && stats.ultimateLockoutRemaining <= 0 ? '(R/Q)' : ''}
                  </span>
                  <span className="font-bold text-amber-400">
                    {Math.floor(stats.ultimateGauge)}%
                  </span>
                </div>

                {/* Golden Progress Bar Container */}
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden border border-slate-700/80 mt-0.5 relative">
                  <div 
                    className={`h-full transition-all duration-150 rounded-full ${
                      stats.ultimateGauge >= 100 && stats.ultimateLockoutRemaining <= 0
                        ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 shadow-[0_0_10px_rgba(245,158,11,0.8)] animate-pulse' 
                        : 'bg-gradient-to-r from-amber-600 to-amber-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, stats.ultimateGauge))}%` }}
                  />
                </div>
              </div>

              {/* Ready Indicator or Lockout Countdown */}
              {stats.ultimateLockoutRemaining > 0 ? (
                <span className="text-[9px] font-mono text-rose-400 font-bold">
                  {(stats.ultimateLockoutRemaining / 1000).toFixed(1)}s
                </span>
              ) : stats.ultimateGauge >= 100 ? (
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-black tracking-wider animate-bounce">
                  READY
                </span>
              ) : null}
            </div>
          </div>

          {/* Skills & Perks Badges: Dash, Kick, Shield, Extra Lives, Score */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Dash Skill */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/90 border border-slate-800 shadow-inner">
              <span className="text-xs">💨</span>
              <div className="flex flex-col">
                <span className="text-[8px] font-mono uppercase tracking-wider text-slate-400">DASH</span>
                <span className={`text-[11px] font-mono font-bold ${stats.dashCooldownRemaining === 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {stats.dashCooldownRemaining === 0 ? 'READY' : `${(stats.dashCooldownRemaining / 1000).toFixed(1)}s`}
                </span>
              </div>
            </div>

            {/* Kick Skill */}
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border shadow-inner ${stats.hasKick ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300' : 'bg-slate-950/50 border-slate-800/80 text-slate-500'}`}>
              <span className="text-xs">👟</span>
              <div className="flex flex-col">
                <span className="text-[8px] font-mono uppercase tracking-wider">KICK</span>
                <span className="text-[10px] font-mono font-bold">{stats.hasKick ? 'ACTIVE' : 'LOCKED'}</span>
              </div>
            </div>

            {/* Shield */}
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border shadow-inner ${stats.hasShield ? 'bg-amber-950/40 border-amber-500/50 text-amber-300' : 'bg-slate-950/50 border-slate-800/80 text-slate-500'}`}>
              <Shield className={`w-3.5 h-3.5 ${stats.hasShield ? 'text-amber-400 animate-pulse' : 'text-slate-600'}`} />
              <div className="flex flex-col">
                <span className="text-[8px] font-mono uppercase tracking-wider">SHIELD</span>
                <span className="text-[10px] font-mono font-bold">
                  {stats.hasShield ? `${stats.shieldCharges}/${stats.maxShields}` : 'OFF'}
                </span>
              </div>
            </div>

            {/* Extra Lives (1-UP) */}
            {stats.extraLives > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-950/40 border border-rose-500/50 text-rose-300 shadow-inner">
                <Heart className="w-3.5 h-3.5 text-rose-400 animate-pulse fill-rose-500" />
                <div className="flex flex-col">
                  <span className="text-[8px] font-mono uppercase tracking-wider">LIFE</span>
                  <span className="text-[10px] font-mono font-bold">+{stats.extraLives}</span>
                </div>
              </div>
            )}

            {/* Score Display */}
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-950/30 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold shadow-[0_0_8px_rgba(245,158,11,0.2)]">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>{stats.score.toString().padStart(6, '0')}</span>
            </div>
          </div>
        </div>

        {/* Row 2: Desktop Equipment Shelf & Active Buffs Bar */}
        <div className="hidden sm:flex items-center justify-between gap-3 pt-1 border-t border-slate-800/70 w-full">
          {/* Equipment Tray / Inventory */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
              <Package className="w-3.5 h-3.5 text-amber-400" />
              <span>ARSENAL ({collectedItems.length}):</span>
            </div>

            {collectedItems.length > 0 ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                {collectedItems.map((item) => {
                  const style = getRarityBadgeStyle(item.rarity);
                  return (
                    <div
                      key={item.id}
                      className="relative group cursor-pointer"
                      onMouseEnter={() => setHoveredDesktopItem(item)}
                      onMouseLeave={() => setHoveredDesktopItem(null)}
                    >
                      <div
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-mono transition-all hover:scale-105 ${style.bg} ${style.border} ${style.text} ${style.glow}`}
                      >
                        <span>{item.badge}</span>
                        {item.count > 1 && (
                          <span className="text-[10px] font-bold text-amber-400">x{item.count}</span>
                        )}
                      </div>

                      {/* Floating Glassmorphic Tooltip Card */}
                      {hoveredDesktopItem?.id === item.id && (
                        <div className="absolute z-50 bottom-full mb-2 left-1/2 -translate-x-1/2 w-64 p-3 rounded-xl bg-slate-900/95 backdrop-blur-md border border-slate-700/80 shadow-[0_4px_24px_rgba(0,0,0,0.85)] pointer-events-none animate-fadeIn flex flex-col gap-1.5">
                          <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                            <span className="font-bold text-xs text-white flex items-center gap-1">
                              <span>{item.badge.split(' ')[0]}</span>
                              <span>{item.name}</span>
                            </span>
                            <span className={`text-[9px] font-bold font-mono px-1.5 py-0.5 rounded uppercase border ${style.badge}`}>
                              {item.rarity}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-semibold">
                            {item.category.toUpperCase()} MODIFIER
                          </div>
                          <p className="text-[11px] text-emerald-300 font-medium leading-tight">
                            {item.mechanics}
                          </p>
                          <p className="text-[10px] text-slate-400 italic leading-snug">
                            {item.description}
                          </p>
                          <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[10px] font-mono text-slate-400">
                            <span>Quantity</span>
                            <span className="text-amber-400 font-bold">x{item.count}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <span className="text-[11px] font-mono text-slate-500 italic">
                Equipment tray empty — blast blocks to gather power-ups!
              </span>
            )}
          </div>

          {/* Active Buffs (Desktop) */}
          {stats.activeBuffs && stats.activeBuffs.length > 0 && (
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-bold">BUFFS:</span>
              <div className="flex items-center gap-1.5">
                {stats.activeBuffs.map((buff) => (
                  <div
                    key={buff.id}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-950/50 border border-amber-500/60 text-amber-300 text-xs font-mono animate-pulse"
                  >
                    <span>{buff.icon}</span>
                    <span className="text-[10px] font-bold">{buff.name}</span>
                    <span className="text-[9px] text-amber-400 font-bold">
                      {(buff.remainingMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Mobile Quick Bar: Inventory Drawer Toggle & Buffs */}
        <div className="flex sm:hidden items-center justify-between gap-2 pt-1 border-t border-slate-800/60 w-full">
          <button
            type="button"
            onClick={() => setIsInventoryOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/80 border border-amber-500/40 text-amber-300 font-mono text-xs active:scale-95 transition-all cursor-pointer"
          >
            <Package className="w-3.5 h-3.5 text-amber-400" />
            <span>🎒 ARSENAL ({collectedItems.length})</span>
          </button>

          {stats.activeBuffs && stats.activeBuffs.length > 0 && (
            <div className="flex items-center gap-1">
              {stats.activeBuffs.map((buff) => (
                <span
                  key={buff.id}
                  className="px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-500/50 text-[10px] font-mono text-amber-300"
                >
                  {buff.icon} {(buff.remainingMs / 1000).toFixed(0)}s
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Arcade Cabinet Screen Framing */}
      <main className="relative flex-1 flex items-center justify-center w-full max-w-4xl py-1 my-auto">
        <div className="relative w-full max-h-[70vh] sm:max-h-[74vh] flex items-center justify-center p-2 sm:p-3 rounded-2xl bg-gradient-to-b from-slate-800 via-slate-900 to-black border-4 border-slate-700/70 shadow-[0_0_35px_rgba(59,130,246,0.25),0_0_70px_rgba(168,85,247,0.15)] ring-1 ring-white/10">
          {/* Corner Rivet Screws */}
          <div className="absolute top-2 left-2 w-2.5 h-2.5 rounded-full bg-slate-600 border border-slate-400/40 shadow-inner" />
          <div className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-slate-600 border border-slate-400/40 shadow-inner" />
          <div className="absolute bottom-2 left-2 w-2.5 h-2.5 rounded-full bg-slate-600 border border-slate-400/40 shadow-inner" />
          <div className="absolute bottom-2 right-2 w-2.5 h-2.5 rounded-full bg-slate-600 border border-slate-400/40 shadow-inner" />
          {/* Dynamic Boss HUD Overlay */}
          {bossHudState && bossHudState.isActive && (
            <div className="absolute top-3 sm:top-4 left-1/2 -translate-x-1/2 w-[92%] max-w-md z-35 bg-slate-950/90 backdrop-blur-md rounded-xl border border-rose-500/50 p-2.5 shadow-2xl shadow-rose-950/50 pointer-events-none transition-all duration-300">
              {/* Nameplate & State Badges */}
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{bossHudState.avatarEmoji || '👑🐻'}</span>
                  <div>
                    <div className="text-xs font-bold text-white tracking-wide">{bossHudState.name}</div>
                    <div className="text-[10px] text-rose-300/80 font-mono">{bossHudState.title}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {bossHudState.isStunned && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/50 animate-pulse">
                      💫 STUNNED {((bossHudState.stunRemainingMs || 0) / 1000).toFixed(1)}s
                    </span>
                  )}
                  {bossHudState.isEnraged && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-red-600/30 text-red-400 border border-red-500 animate-pulse">
                      😡 ENRAGED
                    </span>
                  )}
                </div>
              </div>

              {/* Segmented Phase Health Bars */}
              <div className="flex gap-1.5 h-4 bg-slate-900 rounded-full p-0.5 border border-slate-700 overflow-hidden mb-1.5 shadow-inner">
                {bossHudState.phaseHpSegments.map((segMax, idx) => {
                  const safeMax = Math.max(1, segMax);
                  const isDepleted = idx > bossHudState.activeSegmentIndex;
                  const isCurrent = idx === bossHudState.activeSegmentIndex;
                  const pct = isDepleted ? 0 : isCurrent ? Math.max(0, Math.min(100, (bossHudState.activeSegmentHp / safeMax) * 100)) : 100;
                  return (
                    <div
                      key={idx}
                      className={`flex-1 bg-slate-800 rounded-full overflow-hidden relative ${
                        isCurrent ? 'ring-1 ring-white/50 shadow-[0_0_8px_rgba(239,68,68,0.5)]' : ''
                      }`}
                    >
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isCurrent ? (bossHudState.themeColor || '#ef4444') : isDepleted ? '#1e293b' : '#3b82f6',
                        }}
                      />
                      <span className="absolute inset-0 flex items-center justify-center text-[8px] font-mono font-bold text-white/70 select-none pointer-events-none">
                        P{idx + 1}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Berserk Rage Gauge */}
              <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono mb-0.5">
                <span>BERSERK RAGE</span>
                <span className="text-rose-400 font-bold">{Math.floor(bossHudState.enrageGauge)}%</span>
              </div>
              <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-rose-600 transition-all duration-300"
                  style={{ width: `${Math.min(100, bossHudState.enrageGauge)}%` }}
                />
              </div>
            </div>
          )}

          {/* Dynamic Stellaris Situation Log HUD Overlay (staggered below Boss HUD if both active for zero occlusion) */}
          {situationLogState && situationLogState.isActive && (
            <div
              className={`absolute left-1/2 -translate-x-1/2 w-[94%] max-w-lg z-30 bg-slate-950/95 backdrop-blur-md rounded-xl border border-purple-500/60 p-3 shadow-2xl shadow-purple-950/70 pointer-events-none ring-1 ring-purple-400/30 transition-all duration-300 ${
                bossHudState && bossHudState.isActive ? 'top-28 sm:top-32' : 'top-3 sm:top-4'
              }`}
            >
              {/* Header: Crisis Name, Stage Badge, Countdown & Threat Level */}
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-2xl filter drop-shadow">{situationLogState.crisisIcon || '🌌'}</span>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black tracking-wider text-purple-200 uppercase font-mono">
                        {situationLogState.crisisName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold font-mono tracking-wider bg-purple-500/30 text-purple-300 border border-purple-400/50">
                        {situationLogState.stageName}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono line-clamp-1">
                      {situationLogState.statusDescription}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-0.5">
                  <div className="flex items-center gap-1 text-[11px] font-mono font-bold text-amber-300 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-500/40">
                    <span>⏱️</span>
                    <span>{Math.max(0, Math.ceil(situationLogState.stageRemainingMs / 1000))}s</span>
                  </div>
                  <div className="text-[10px] font-mono font-bold text-rose-400">
                    THREAT {Math.round(situationLogState.threatLevel)}%
                  </div>
                </div>
              </div>

              {/* Threat Meter Bar */}
              <div className="mb-2">
                <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono mb-0.5">
                  <span className="tracking-wider">THREAT LEVEL ESCALATION</span>
                  <span className={`font-bold ${situationLogState.threatTrend === 'critical' ? 'text-rose-400 animate-pulse' : 'text-purple-300'}`}>
                    {situationLogState.threatTrend.toUpperCase()}
                  </span>
                </div>
                <div className="h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700/80 p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-purple-500 via-pink-500 to-rose-600 transition-all duration-300 shadow-[0_0_8px_rgba(236,72,153,0.5)]"
                    style={{ width: `${Math.min(100, Math.max(0, situationLogState.threatLevel))}%` }}
                  />
                </div>
              </div>

              {/* Active Directives / Objectives */}
              {situationLogState.objectives && situationLogState.objectives.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[9px] font-mono font-bold tracking-wider text-slate-400 uppercase">
                    DIRECTIVES / OBJECTIVES
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {situationLogState.objectives.map((obj) => (
                      <div
                        key={obj.id}
                        className={`flex items-center justify-between px-2 py-1 rounded text-[10px] font-mono border ${
                          obj.isCompleted
                            ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-900/80 border-slate-700/80 text-slate-200'
                        }`}
                      >
                        <span className="truncate pr-1">
                          {obj.isCompleted ? '✓ ' : '○ '}
                          {obj.title}
                        </span>
                        <span className="font-bold shrink-0">
                          {obj.currentCount}/{obj.targetCount}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Active Alert Banner */}
              {situationLogState.activeAlert && (
                <div className="mt-1.5 px-2 py-1 rounded bg-rose-950/60 border border-rose-500/50 text-[10px] font-mono text-rose-200 flex items-center gap-1.5 animate-pulse">
                  <span>{situationLogState.activeAlert.icon || '⚠️'}</span>
                  <span className="font-bold uppercase tracking-wider">{situationLogState.activeAlert.title}:</span>
                  <span className="truncate">{situationLogState.activeAlert.message}</span>
                </div>
              )}
            </div>
          )}

          {/* Canvas Viewport */}
          <div 
            ref={gameRef} 
            className="w-full h-full overflow-hidden rounded-xl border-2 border-slate-950 bg-black shadow-inner relative" 
            style={{ aspectRatio: '4/3' }}
          />
        </div>
      </main>

      {/* Footer / Status Marquee */}
      <footer className="w-full max-w-4xl flex items-center justify-between px-4 py-1 text-xs text-slate-400 z-10">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="font-mono text-emerald-400 font-semibold tracking-wider">CREDIT 01</span>
          <span className="hidden sm:inline text-slate-600">•</span>
          <span className="hidden sm:inline font-mono text-amber-300">1P READY</span>
        </div>
        <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-mono">
          <Flame className="w-3.5 h-3.5 text-amber-400" />
          <span>RETRO COIN-OP EDITION</span>
        </div>
      </footer>

      {/* Mobile Controls Overlay */}
      {isMobile && (
        <div className="fixed bottom-3 left-0 w-full px-5 pb-2 flex justify-between items-end z-50 pointer-events-none">
          {/* Virtual Joystick Plate */}
          <div className="pointer-events-auto flex flex-col items-center gap-1">
            <div 
              ref={joystickRef} 
              className="relative w-28 h-28 sm:w-32 sm:h-32 bg-slate-900/70 backdrop-blur-md rounded-full border-2 border-cyan-400/40 shadow-[0_0_20px_rgba(6,182,212,0.3)] touch-none"
            />
            <span className="text-[9px] font-mono uppercase tracking-widest text-cyan-400/80">Move Stick</span>
          </div>

          {/* Center Utility Button: Inventory Drawer Toggle */}
          <div className="pointer-events-auto flex flex-col items-center gap-1 mb-2">
            <button 
              type="button"
              onClick={() => setIsInventoryOpen(true)}
              aria-label="Open Inventory Drawer"
              className="w-14 h-14 bg-gradient-to-tr from-slate-900 via-slate-800 to-indigo-950 rounded-2xl border-2 border-amber-400/60 shadow-[0_0_15px_rgba(245,158,11,0.4)] flex flex-col items-center justify-center active:scale-95 transition-all select-none touch-none cursor-pointer"
            >
              <Package size={22} className="text-amber-400 drop-shadow-md" />
              <span className="text-[8px] font-black tracking-wider text-amber-300">
                INV {collectedItems.length > 0 ? `(${collectedItems.length})` : ''}
              </span>
            </button>
            <span className="text-[9px] font-mono uppercase tracking-widest text-amber-400/80">Arsenal</span>
          </div>
          
          {/* Action Buttons: ULT + DASH + BOMB */}
          <div className="pointer-events-auto flex items-end gap-3">
            {/* Ultimate Button (64px, Golden Crown) */}
            <div className="flex flex-col items-center gap-1 -translate-y-3">
              <button
                type="button"
                onPointerDown={handleUltimatePress}
                onPointerUp={handleUltimateRelease}
                onPointerCancel={handleUltimateCancel}
                onPointerLeave={handleUltimateRelease}
                aria-disabled={stats.ultimateGauge < 100 || stats.ultimateLockoutRemaining > 0}
                aria-label="Ultimate Skill"
                className={`w-16 h-16 rounded-full border-3 flex flex-col items-center justify-center transition-all select-none touch-none cursor-pointer ${
                  stats.ultimateGauge >= 100 && stats.ultimateLockoutRemaining <= 0
                    ? 'bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-600 border-amber-300 shadow-[0_0_25px_rgba(245,158,11,0.85),inset_0_2px_4px_rgba(255,255,255,0.5)] scale-105 animate-pulse'
                    : 'bg-slate-900/85 border-slate-700 text-slate-500 opacity-60 grayscale'
                }`}
              >
                <span className="text-xl drop-shadow">👑</span>
                <span className="text-[8px] font-black tracking-wider text-white drop-shadow">
                  {stats.ultimateGauge >= 100 && stats.ultimateLockoutRemaining <= 0 ? 'ULT' : `${Math.floor(stats.ultimateGauge)}%`}
                </span>
              </button>
              <span className="text-[9px] font-mono uppercase tracking-widest text-amber-400/80">
                {stats.ultimateLockoutRemaining > 0 ? `${(stats.ultimateLockoutRemaining / 1000).toFixed(1)}s` : 'Ult'}
              </span>
            </div>

            {/* Dash Button */}
            <div className="flex flex-col items-center gap-1">
              <button 
                type="button"
                onPointerDown={handleDashPress}
                onPointerUp={handleDashRelease}
                onPointerCancel={handleDashCancel}
                onPointerLeave={handleDashRelease}
                aria-label="Dash"
                className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-tr from-cyan-600 via-blue-500 to-indigo-600 rounded-full border-3 border-cyan-900 shadow-[0_0_20px_rgba(6,182,212,0.6),inset_0_3px_6px_rgba(255,255,255,0.4)] flex flex-col items-center justify-center active:scale-95 active:brightness-90 transition-all select-none touch-none cursor-pointer"
              >
                <Zap size={24} className="text-white drop-shadow-md" />
                <span className="text-[9px] font-black tracking-wider text-white drop-shadow">DASH</span>
              </button>
              <span className="text-[9px] font-mono uppercase tracking-widest text-cyan-400/80">Dash</span>
            </div>

            {/* Bomb Button */}
            <div className="flex flex-col items-center gap-1">
              <button 
                type="button"
                onPointerDown={handleBombPress}
                onPointerUp={handleBombRelease}
                onPointerCancel={handleBombCancel}
                onPointerLeave={handleBombRelease}
                aria-label="Plant Bomb"
                className="w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-tr from-rose-600 via-red-500 to-amber-500 rounded-full border-4 border-red-900 shadow-[0_0_25px_rgba(239,68,68,0.7),inset_0_3px_6px_rgba(255,255,255,0.4)] flex flex-col items-center justify-center active:scale-95 active:brightness-90 transition-all select-none touch-none cursor-pointer"
              >
                <Bomb size={30} className="text-white drop-shadow-md" />
                <span className="text-[10px] font-black tracking-wider text-white drop-shadow">BOMB</span>
              </button>
              <span className="text-[9px] font-mono uppercase tracking-widest text-rose-400/80">Plant</span>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Mobile / Screen Inventory Drawer */}
      {isInventoryOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-sm pointer-events-auto">
          {/* Backdrop dismiss click */}
          <div
            className="flex-1 w-full cursor-pointer"
            onClick={() => {
              setIsInventoryOpen(false);
              setSelectedMobileItem(null);
            }}
          />

          <div className="w-full max-h-[85vh] sm:max-h-[75vh] bg-slate-900/95 backdrop-blur-xl border-t border-slate-700/80 rounded-t-3xl p-4 pb-6 sm:pb-4 shadow-2xl flex flex-col gap-3 overflow-hidden">
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-amber-400" />
                <h2 className="text-base font-bold font-mono text-white tracking-wider">
                  ARSENAL & INVENTORY
                </h2>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-amber-300 font-mono font-bold">
                  {collectedItems.length} items
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsInventoryOpen(false);
                  setSelectedMobileItem(null);
                }}
                aria-label="Close inventory"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Selected Item Detail Inspector */}
            {selectedMobileItem ? (
              <div className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 flex flex-col gap-1.5 shadow-inner shrink-0 max-h-[25vh] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{selectedMobileItem.badge.split(' ')[0]}</span>
                    <div>
                      <h3 className="font-bold text-sm text-white">{selectedMobileItem.name}</h3>
                      <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                        {selectedMobileItem.category} modifier
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded uppercase border ${
                        getRarityBadgeStyle(selectedMobileItem.rarity).badge
                      }`}
                    >
                      {selectedMobileItem.rarity}
                    </span>
                    <span className="text-xs font-mono font-bold text-amber-400">
                      x{selectedMobileItem.count}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-emerald-300 font-medium leading-relaxed">
                  {selectedMobileItem.mechanics}
                </p>
                <p className="text-[11px] text-slate-400 italic">
                  {selectedMobileItem.description}
                </p>
              </div>
            ) : (
              <div className="py-2.5 px-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-center text-xs text-slate-400 font-mono shrink-0">
                Tap any item below to inspect detailed stats, lore & mechanics.
              </div>
            )}

            {/* Grid of collected items with 48px touch targets */}
            <div className="flex-1 min-h-0 overflow-y-auto max-h-[45vh] pr-1 grid grid-cols-4 sm:grid-cols-6 gap-2.5 pb-2">
              {collectedItems.map((item) => {
                const style = getRarityBadgeStyle(item.rarity);
                const isSelected = selectedMobileItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedMobileItem(item)}
                    className={`min-h-[48px] min-w-[48px] p-2 rounded-xl flex flex-col items-center justify-center gap-1 border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-amber-400 bg-amber-950/40 ring-2 ring-amber-400/40'
                        : `${style.border} ${style.bg} hover:brightness-125`
                    }`}
                  >
                    <span className="text-lg">{item.badge.split(' ')[0]}</span>
                    <span className="text-[10px] font-mono font-bold text-slate-200 truncate max-w-full">
                      x{item.count}
                    </span>
                  </button>
                );
              })}

              {collectedItems.length === 0 && (
                <div className="col-span-full py-8 text-center text-xs font-mono text-slate-500">
                  No items collected yet.
                  <br />
                  Blast destructible blocks or discover golden chests to collect power-ups!
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confectionery Perk Tree Modal */}
      {isPerkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 pointer-events-auto">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-4 sm:p-6 flex flex-col gap-4 max-h-[85vh] overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">🍬</span>
                <div>
                  <h2 className="text-lg font-bold font-mono text-white tracking-wide">
                    CONFECTIONERY PERK TREE
                  </h2>
                  <p className="text-xs text-slate-400">
                    Spend Cosmic Sugar Essence (✨) to unlock permanent meta-upgrades.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-950/70 border border-purple-500/50 text-purple-300 text-xs font-mono font-bold">
                  <span>✨</span>
                  <span>{cosmicEssence} Essence</span>
                </div>
                <button
                  type="button"
                  onClick={handleRespecPerks}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono transition-colors cursor-pointer"
                  title="Refund 100% of spent essence"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Respec</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPerkModalOpen(false)}
                  aria-label="Close perk modal"
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Branch Selector Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { branch: PerkBranch.BAKING, name: 'Baking', icon: '🍰' },
                { branch: PerkBranch.SUGAR_RUSH, name: 'Sugar Rush', icon: '⚡' },
                { branch: PerkBranch.RESILIENCE, name: 'Resilience', icon: '🛡️' },
                { branch: PerkBranch.ALCHEMY, name: 'Alchemy', icon: '🧪' },
              ].map((tab) => {
                const isSelected = activeBranch === tab.branch;
                return (
                  <button
                    key={tab.branch}
                    type="button"
                    onClick={() => setActiveBranch(tab.branch)}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500 text-slate-950 shadow-md border border-amber-300'
                        : 'bg-slate-950/80 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    <span>{tab.icon}</span>
                    <span>{tab.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Perks Grid */}
            <div className="overflow-y-auto max-h-[50vh] pr-1 flex flex-col gap-3">
              {Object.values(CONFECTIONERY_PERKS)
                .filter((perk) => perk.branch === activeBranch)
                .map((perk) => {
                  const currentLevel = perks[perk.id] || 0;
                  const isMax = currentLevel >= perk.maxLevel;
                  const check = PerkTreeManager.canUpgradePerk(perk.id, perks, cosmicEssence);

                  return (
                    <div
                      key={perk.id}
                      className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-inner hover:border-slate-700 transition-all"
                    >
                      <div className="flex items-start gap-3 flex-1">
                        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 text-xl shrink-0">
                          <span>{perk.icon}</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-white font-mono">{perk.name}</h3>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-amber-300 font-bold border border-slate-700">
                              Lv. {currentLevel} / {perk.maxLevel}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">{perk.description}</p>
                          <div className="text-[11px] font-mono text-emerald-400">
                            {currentLevel > 0
                              ? `Current: ${perk.effects[currentLevel - 1]}`
                              : 'Not yet unlocked'}
                          </div>
                          {!isMax && (
                            <div className="text-[10px] font-mono text-slate-500">
                              Next: {perk.effects[currentLevel]}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 border-t sm:border-t-0 border-slate-800 pt-2 sm:pt-0">
                        {!isMax && (
                          <div className="text-xs font-mono font-bold text-purple-300 flex items-center gap-1">
                            <span>✨</span>
                            <span>{perk.costs[currentLevel]} Essence</span>
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={!check.canUpgrade}
                          onClick={() => handleUpgradePerk(perk.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                            isMax
                              ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-700/50 cursor-default'
                              : check.canUpgrade
                              ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 hover:brightness-110 shadow-md'
                              : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                          }`}
                        >
                          {isMax ? 'MAX LEVEL' : 'UPGRADE'}
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Equippable Relic Showcase Modal */}
      {isRelicModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 pointer-events-auto">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-4 sm:p-6 flex flex-col gap-4 max-h-[85vh] overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">🏺</span>
                <div>
                  <h2 className="text-lg font-bold font-mono text-white tracking-wide">
                    EQUIPPABLE RELICS & ARTIFACTS
                  </h2>
                  <p className="text-xs text-slate-400">
                    Equip up to {appliedBonuses.maxRelicSlots} passive relics to alter gameplay and activate synergies.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsRelicModalOpen(false)}
                aria-label="Close relic modal"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Active Synergies Notification */}
            {activeSynergies.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/60 flex flex-col gap-1 shadow-inner">
                <div className="text-xs font-mono font-bold text-amber-300 flex items-center gap-1.5">
                  <span>✨</span>
                  <span>ACTIVE SYNERGIES:</span>
                </div>
                {activeSynergies.map((s) => (
                  <div key={s.name} className="text-xs text-amber-200">
                    <span className="font-bold font-mono">{s.icon} {s.name}:</span> {s.description}
                  </div>
                ))}
              </div>
            )}

            {/* Relics List */}
            <div className="overflow-y-auto max-h-[50vh] pr-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.values(RELIC_CATALOG).map((relic) => {
                const isEquipped = equippedRelics.includes(relic.id);
                const canEquip = !isEquipped && equippedRelics.length < appliedBonuses.maxRelicSlots;

                return (
                  <div
                    key={relic.id}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 transition-all ${
                      isEquipped
                        ? 'bg-amber-950/40 border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                        : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{relic.icon}</span>
                          <h3 className="text-xs font-bold text-white font-mono">{relic.name}</h3>
                        </div>
                        <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          {relic.rarity}
                        </span>
                      </div>
                      <p className="text-[11px] text-emerald-300 leading-snug">
                        {relic.mechanics}
                      </p>
                      {relic.synergyPartners.length > 0 && (
                        <p className="text-[10px] text-amber-400/90 italic">
                          Pair with{' '}
                          {relic.synergyPartners
                            .map((partnerId) => {
                              const partnerName = RELIC_CATALOG[partnerId]?.name ?? partnerId;
                              const pairDef = SYNERGY_DEFINITIONS.find(
                                (s) =>
                                  (s.relicA === relic.id && s.relicB === partnerId) ||
                                  (s.relicB === relic.id && s.relicA === partnerId)
                              );
                              const pairTitle = pairDef?.name ?? relic.synergyName;
                              return pairTitle ? `${partnerName} (${pairTitle})` : partnerName;
                            })
                            .join(' • ')}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleRelic(relic.id)}
                      disabled={!isEquipped && !canEquip}
                      className={`w-full py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                        isEquipped
                          ? 'bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 border border-rose-500/50'
                          : canEquip
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md'
                          : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      {isEquipped ? 'UNEQUIP' : canEquip ? 'EQUIP' : 'SLOTS FULL'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* M5: Save State Export & Import Modal */}
      {isExportImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-2xl max-h-[90vh] bg-slate-900 border border-slate-700/80 rounded-2xl p-5 shadow-2xl flex flex-col gap-4 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">💾</span>
                <div>
                  <h2 className="text-sm font-black font-mono tracking-wider text-white uppercase">
                    Game Save & Cloud Sync Manager
                  </h2>
                  <p className="text-[11px] text-slate-400 font-mono">
                    Dual-Tier SessionStorage & LocalStorage Backup / Cross-Device Transfer
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsExportImportModalOpen(false)}
                aria-label="Close export import modal"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto max-h-[60vh] flex flex-col gap-4 pr-1">
              {/* Section 1: Export */}
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Download className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-mono font-bold text-white">EXPORT SAVE PACKAGE</span>
                  </div>
                  <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950/60 border border-cyan-500/40 px-2 py-0.5 rounded">
                    Integrity Protected (24-Hex Checksum)
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-snug">
                  Export your active match state, high score, unlocked perks, and equipped relics as a verified JSON bundle.
                </p>

                <textarea
                  readOnly
                  value={exportJsonString}
                  rows={4}
                  className="w-full p-2.5 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[10px] text-slate-300 select-all focus:outline-none focus:border-cyan-500"
                />

                <div className="flex items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={handleCopyExport}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono font-bold transition-all cursor-pointer"
                  >
                    {copiedExport ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Package className="w-3.5 h-3.5 text-slate-400" />}
                    <span>{copiedExport ? 'Copied!' : 'Copy to Clipboard'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadExport}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-mono font-bold shadow-md transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .json</span>
                  </button>
                </div>
              </div>

              {/* Section 2: Import */}
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Upload className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-mono font-bold text-white">IMPORT SAVE PACKAGE</span>
                  </div>
                  <span className="text-[10px] font-mono text-amber-400 bg-amber-950/60 border border-amber-500/40 px-2 py-0.5 rounded">
                    Tamper Verified
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-snug">
                  Paste an exported JSON save bundle below to verify its checksum and restore your match progress.
                </p>

                <textarea
                  value={importInputString}
                  onChange={(e) => {
                    setImportInputString(e.target.value);
                    setImportError(null);
                  }}
                  placeholder="Paste verified save package JSON here..."
                  rows={4}
                  className="w-full p-2.5 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[10px] text-slate-200 placeholder-slate-600 focus:outline-none focus:border-amber-500"
                />

                {importError && (
                  <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-300 text-xs font-mono leading-tight">
                    ⚠️ {importError}
                  </div>
                )}

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={handleExecuteImport}
                    disabled={!importInputString.trim()}
                    className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                      importInputString.trim()
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Verify & Restore Save</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal (SEC-UI-01/02) */}
      {isPauseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-sm bg-slate-900 border border-slate-700/80 rounded-2xl p-6 shadow-2xl flex flex-col items-center gap-4 text-center">
            <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 text-2xl font-bold">
              ⏸️
            </div>
            <div>
              <h2 className="text-lg font-bold font-mono tracking-wider text-white uppercase">
                Game Paused
              </h2>
              <p className="text-xs text-slate-400 font-mono mt-1">
                Press ESC or click Resume to continue playing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsPauseModalOpen(false);
                if (typeof window !== 'undefined' && window.mobileInput) {
                  resetAllMobileInputs(window.mobileInput);
                }
                if (phaserGameRef.current) {
                  try {
                    phaserGameRef.current.scene?.scenes?.forEach((s) => {
                      s.input?.keyboard?.resetKeys();
                    });
                  } catch {}
                }
              }}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold font-mono text-sm transition-all shadow-lg cursor-pointer"
            >
              Resume Game
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
