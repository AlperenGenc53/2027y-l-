import { Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FinalMessageOverlay } from './components/FinalMessageOverlay';
import { RewardModal } from './components/RewardModal';
import {
  GARDEN_CONFIG,
  type CareTaskId,
  type DayNumber,
  type OrnamentId,
} from './config/gardenConfig';
import {
  applyAdvanceDay,
  applyBloomPlayed,
  applyCareTask,
  applyOrnamentPlacement,
  createInitialOrnaments,
  flushPendingLocalWrites,
  GARDEN_STORAGE_KEY,
  getNowMs,
  getTimeRemainingMs,
  hydrateAndHealGardenState,
  loadInitialGardenSync,
  persistGardenState,
  readGardenFromLocalStorage,
  syncServerClock,
} from './lib/gardenService';
import { soundEngine } from './lib/soundEngine';
import { LilySceneEngine } from './three/LilySceneEngine';
import type { GardenState } from './types/garden';

const TASK_LABELS: Record<CareTaskId, string> = {
  water: 'Sulama',
  soil: 'Toprak bakımı',
  leaf: 'Yaprak bakımı',
  bud: 'Tomurcuk bakımı',
};

function formatRemaining(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  if (totalSec < 60) return `${Math.max(1, totalSec)}sn kaldı`;
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  if (h > 0) return `${h}s ${m}dk kaldı`;
  return `${Math.max(1, m)}dk kaldı`;
}

function GardenExperience() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LilySceneEngine | null>(null);
  const initialGardenRef = useRef<GardenState | null>(null);
  if (!initialGardenRef.current) {
    initialGardenRef.current = loadInitialGardenSync();
  }
  const gardenRef = useRef<GardenState>(initialGardenRef.current);
  const toastTimerRef = useRef<number>(0);

  const [garden, setGarden] = useState<GardenState>(() => initialGardenRef.current!);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [hoveredOrnament, setHoveredOrnament] = useState<OrnamentId | null>(null);
  const [draggingOrnamentId, setDraggingOrnamentId] = useState<OrnamentId | null>(null);
  const [dragOverPot, setDragOverPot] = useState(false);
  const [finaleActive, setFinaleActive] = useState(false);
  const [finaleProgress, setFinaleProgress] = useState(0);
  const [contextLost, setContextLost] = useState(false);
  const [remainingMs, setRemainingMs] = useState(() =>
    getTimeRemainingMs(initialGardenRef.current!),
  );
  const [rewardModal, setRewardModal] = useState<{ day: 1 | 2 | 3; ids: OrnamentId[] } | null>(null);
  const [activeCareTask, setActiveCareTask] = useState<CareTaskId | null>(null);
  const [toolHintText, setToolHintText] = useState<string | null>(null);
  const [toolHintProgress, setToolHintProgress] = useState(0);
  const [justCompletedFinale, setJustCompletedFinale] = useState(false);

  const showNotice = useCallback((text: string, ms = 3400) => {
    setNotice(text);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setNotice(null), ms);
  }, []);

  const commitGarden = useCallback(
    (next: GardenState, instant = false, persist = true): boolean => {
      let effective = next;
      let ok = true;

      if (persist) {
        const result = persistGardenState(next);
        effective = result.savedState;
        ok = result.localStorageOk;
        void result.indexedDbPromise.then((idbOk) => {
          if (!ok && !idbOk) {
            showNotice(
              'Tarayıcı depolama alanı yazılamadı. Gizli sekme veya depolama kısıtlamasını kontrol et.',
              6000,
            );
          }
        });
      }

      gardenRef.current = effective;
      setGarden(effective);
      setRemainingMs(getTimeRemainingMs(effective));
      engineRef.current?.syncGardenState(effective, instant);
      return ok;
    },
    [showNotice],
  );

  // Heal/sync localStorage & IndexedDB on startup, keep clock anchored, sync across tabs
  useEffect(() => {
    let cancelled = false;
    void syncServerClock().then(() => {
      if (!cancelled) {
        setRemainingMs(getTimeRemainingMs(gardenRef.current));
      }
    });

    void hydrateAndHealGardenState().then((healed) => {
      if (cancelled) return;
      if (healed.updatedAt > gardenRef.current.updatedAt) {
        gardenRef.current = healed;
        setGarden(healed);
        setRemainingMs(getTimeRemainingMs(healed));
        engineRef.current?.syncGardenState(healed, true);
      }
    });

    const onStorage = (e: StorageEvent) => {
      if (e.key !== GARDEN_STORAGE_KEY) return;
      const latest = readGardenFromLocalStorage();
      if (latest && latest.updatedAt > gardenRef.current.updatedAt) {
        gardenRef.current = latest;
        setGarden(latest);
        setRemainingMs(getTimeRemainingMs(latest));
        engineRef.current?.syncGardenState(latest, false);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncServerClock().then(() => {
          setRemainingMs(getTimeRemainingMs(gardenRef.current));
        });
      } else {
        void flushPendingLocalWrites();
      }
    };

    const onPageHide = () => {
      persistGardenState(gardenRef.current);
      void flushPendingLocalWrites();
    };

    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      cancelled = true;
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, []);

  const isFinalMinute = remainingMs > 0 && remainingMs <= 60_000;
  useEffect(() => {
    if (GARDEN_CONFIG.TEST_MODE) {
      setRemainingMs(0);
      return;
    }
    const update = () => setRemainingMs(getTimeRemainingMs(gardenRef.current));
    update();
    const id = window.setInterval(update, isFinalMinute ? 1000 : 15_000);
    return () => window.clearInterval(id);
  }, [garden.currentDay, garden.dayCompletedAt, garden.dayCompleted, isFinalMinute]);

  const handleStartCareTool = useCallback(
    (taskId: CareTaskId) => {
      if (finaleActive) return;

      if (activeCareTask === taskId) {
        engineRef.current?.cancelCareTool();
        setActiveCareTask(null);
        setToolHintText(null);
        setToolHintProgress(0);
        return;
      }

      const current = gardenRef.current;
      if (!GARDEN_CONFIG.TEST_MODE && current.dayTasks[taskId]) {
        showNotice('Bu görev bugün tamamlandı.');
        return;
      }

      setTrayOpen(false);
      setActiveCareTask(taskId);
      engineRef.current?.startCareTool(taskId);
    },
    [activeCareTask, finaleActive, showNotice],
  );

  const handleCancelCareTool = useCallback(() => {
    engineRef.current?.cancelCareTool();
    setActiveCareTask(null);
    setToolHintText(null);
    setToolHintProgress(0);
  }, []);

  const handleCareTaskComplete = useCallback(
    (taskId: CareTaskId) => {
      setActiveCareTask(null);
      setToolHintText(null);
      setToolHintProgress(0);

      const current = gardenRef.current;
      if (!GARDEN_CONFIG.TEST_MODE && current.dayTasks[taskId]) {
        return;
      }

      const { next, unlockedOrnamentIds, dayJustCompleted } = applyCareTask(current, taskId);
      commitGarden(next, false, true);

      if (taskId === 'water') soundEngine.playWater();
      else if (taskId === 'soil') soundEngine.playSoil();
      else if (taskId === 'leaf') soundEngine.playLeafMist();
      else soundEngine.playBudCare();

      if (
        dayJustCompleted &&
        unlockedOrnamentIds.length > 0 &&
        (next.currentDay === 1 || next.currentDay === 2 || next.currentDay === 3)
      ) {
        soundEngine.playRewardChime();
        showNotice(`${TASK_LABELS[taskId]} kaydedildi · Yeni süsleme kazandın.`);
        setRewardModal({ day: next.currentDay, ids: unlockedOrnamentIds });
      } else if (dayJustCompleted && next.currentDay === 4 && !next.bloomPlayed) {
        showNotice('4. günün bakımları tamamlandı — büyük çiçeklenme başlıyor.');
        soundEngine.playBloomFinale();
        engineRef.current?.startBloomFinale();
      } else {
        showNotice(`${TASK_LABELS[taskId]} kaydedildi.`);
      }
    },
    [commitGarden, showNotice],
  );

  const handleToolSoundPulse = useCallback(
    (kind: 'faucet' | 'pour' | 'soil' | 'mist' | 'brush') => {
      if (kind === 'faucet' || kind === 'pour') soundEngine.playWater();
      else if (kind === 'soil') soundEngine.playSoil();
      else if (kind === 'mist') soundEngine.playLeafMist();
      else soundEngine.playBudCare();
    },
    [],
  );

  const handleOrnamentDrop = useCallback(
    (id: OrnamentId, theta: number, y: number, placed: boolean) => {
      if (!placed) return;
      const current = gardenRef.current;
      if (!current.ornaments[id]?.earned) return;

      const next = applyOrnamentPlacement(current, id, theta, y);
      commitGarden(next, false, true);
      soundEngine.playOrnamentSnap();
      showNotice('Süsleme konumu kaydedildi.');
    },
    [commitGarden, showNotice],
  );

  const handleFinaleComplete = useCallback(() => {
    setFinaleActive(false);
    setFinaleProgress(1);
    const current = gardenRef.current;
    if (!GARDEN_CONFIG.TEST_MODE && current.bloomPlayed) {
      return;
    }
    const next = applyBloomPlayed(current);
    commitGarden(next, false, true);
    setNotice(null);
    setJustCompletedFinale(true);
  }, [commitGarden]);

  const callbacksRef = useRef({
    onCareClick: handleStartCareTool,
    onCareTaskComplete: handleCareTaskComplete,
    onToolSoundPulse: handleToolSoundPulse,
    onOrnamentDrop: handleOrnamentDrop,
    onFinaleComplete: handleFinaleComplete,
  });
  callbacksRef.current = {
    onCareClick: handleStartCareTool,
    onCareTaskComplete: handleCareTaskComplete,
    onToolSoundPulse: handleToolSoundPulse,
    onOrnamentDrop: handleOrnamentDrop,
    onFinaleComplete: handleFinaleComplete,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new LilySceneEngine(container, {
      onCareClick: (taskId) => callbacksRef.current.onCareClick(taskId),
      onCareTaskComplete: (taskId) => callbacksRef.current.onCareTaskComplete(taskId),
      onToolHint: (hint) => {
        setActiveCareTask(hint.taskId);
        setToolHintText(hint.text);
        setToolHintProgress(hint.progress);
      },
      onToolSoundPulse: (kind) => callbacksRef.current.onToolSoundPulse(kind),
      onOrnamentDrop: (id, theta, y, placed) =>
        callbacksRef.current.onOrnamentDrop(id, theta, y, placed),
      onFinaleProgress: (progress, active) => {
        setFinaleProgress(progress);
        setFinaleActive(active);
      },
      onFinaleComplete: () => callbacksRef.current.onFinaleComplete(),
      onHoverOrnamentChange: (id) => setHoveredOrnament(id),
      onDragStateChange: (id, over) => {
        setDraggingOrnamentId(id);
        setDragOverPot(over);
      },
      onContextLost: (lost) => setContextLost(lost),
    });

    engineRef.current = engine;
    engine.syncGardenState(gardenRef.current, true);

    return () => {
      engine.dispose();
      engineRef.current = null;
      window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleStartFinale = () => {
    const current = gardenRef.current;
    const allDone =
      current.dayTasks.water &&
      current.dayTasks.soil &&
      current.dayTasks.leaf &&
      current.dayTasks.bud;

    if (!GARDEN_CONFIG.TEST_MODE) {
      if (current.currentDay !== 4) return;
      if (current.bloomPlayed) {
        showNotice('Büyük çiçeklenme zaten tamamlandı.');
        return;
      }
      if (!allDone) {
        showNotice('Açılış için önce 4. günün tüm bakımlarını tamamla.');
        return;
      }
    }

    engineRef.current?.cancelCareTool();
    setActiveCareTask(null);
    setToolHintText(null);
    setNotice(null);
    setJustCompletedFinale(false);

    if (GARDEN_CONFIG.TEST_MODE && (current.currentDay !== 4 || current.bloomPlayed)) {
      const nextOrnaments = createInitialOrnaments();
      for (const meta of GARDEN_CONFIG.ORNAMENTS) {
        const existing = current.ornaments[meta.id];
        nextOrnaments[meta.id] = {
          earned: true,
          placed: Boolean(existing?.placed),
          theta: existing?.theta ?? meta.defaultTheta,
          y: existing?.y ?? meta.defaultY,
        };
      }
      const next: GardenState = {
        ...current,
        currentDay: 4,
        growthStage: 4,
        dayCompletedAt: null,
        dayCompleted: { '1': true, '2': true, '3': true, '4': false },
        ornaments: nextOrnaments,
        bloomPlayed: false,
      };
      commitGarden(next, false, true);
    }

    soundEngine.playBloomFinale();
    engineRef.current?.startBloomFinale();
  };

  const handleNextDay = () => {
    const current = gardenRef.current;
    if (current.currentDay >= 4) return;

    const allDone =
      current.dayTasks.water &&
      current.dayTasks.soil &&
      current.dayTasks.leaf &&
      current.dayTasks.bud;

    if (!GARDEN_CONFIG.TEST_MODE) {
      if (!allDone) {
        showNotice('Sonraki güne geçmeden önce bugünün tüm bakımlarını tamamla.');
        return;
      }
      const rem = getTimeRemainingMs(current);
      if (rem > 0) {
        setRemainingMs(rem);
        showNotice(`Sonraki gün için ${formatRemaining(rem)}.`);
        return;
      }
    }

    const { next, previousDay, newlyUnlockedIds } = applyAdvanceDay(current);
    commitGarden(next, false, true);

    if (GARDEN_CONFIG.TEST_MODE && next.currentDay === 4) {
      soundEngine.playBloomFinale();
      engineRef.current?.startBloomFinale();
    } else if (newlyUnlockedIds.length > 0 && previousDay <= 3) {
      soundEngine.playRewardChime();
      setRewardModal({ day: previousDay as 1 | 2 | 3, ids: newlyUnlockedIds });
    } else {
      showNotice(`${GARDEN_CONFIG.DAY_TITLES[next.currentDay]} başladı.`);
    }
  };

  const handleTestSelectDay = (day: DayNumber) => {
    engineRef.current?.cancelCareTool();
    setActiveCareTask(null);
    setToolHintText(null);
    const current = gardenRef.current;
    const nextOrnaments = createInitialOrnaments();
    const nextCompleted = { '1': false, '2': false, '3': false, '4': false };

    for (const meta of GARDEN_CONFIG.ORNAMENTS) {
      const existing = current.ornaments[meta.id];
      const earned = meta.unlockDay < day;
      nextOrnaments[meta.id] = {
        earned,
        placed: earned ? Boolean(existing?.placed) : false,
        theta: existing?.theta ?? meta.defaultTheta,
        y: existing?.y ?? meta.defaultY,
      };
    }
    for (let d = 1; d < day; d++) {
      nextCompleted[String(d) as '1' | '2' | '3' | '4'] = true;
    }

    const next: GardenState = {
      ...current,
      currentDay: day,
      growthStage: day,
      dayStartedAt: getNowMs(),
      dayCompletedAt: null,
      dayTasks: { water: false, soil: false, leaf: false, bud: false },
      dayCompleted: nextCompleted,
      ornaments: nextOrnaments,
      bloomPlayed: false,
    };

    commitGarden(next, false, true);
    setJustCompletedFinale(false);

    if (day === 4) {
      soundEngine.playBloomFinale();
      engineRef.current?.startBloomFinale();
    } else {
      showNotice(`${GARDEN_CONFIG.DAY_TITLES[day]} yüklendi.`);
    }
  };

  const handleTestResetDayTasks = () => {
    const current = gardenRef.current;
    const next: GardenState = {
      ...current,
      dayTasks: { water: false, soil: false, leaf: false, bud: false },
      dayCompletedAt: null,
      lastWateredDayKey: '',
    };
    commitGarden(next, false, true);
    showNotice('Günlük bakım görevleri sıfırlandı.');
  };

  const allTasksDone =
    garden.dayTasks.water &&
    garden.dayTasks.soil &&
    garden.dayTasks.leaf &&
    garden.dayTasks.bud;
  const canAdvanceDay =
    GARDEN_CONFIG.TEST_MODE || (allTasksDone && remainingMs <= 0 && garden.currentDay < 4);
  const timeRemainingLabel =
    !GARDEN_CONFIG.TEST_MODE && allTasksDone && remainingMs > 0
      ? formatRemaining(remainingMs)
      : null;

  const hoveredOrnamentName = hoveredOrnament
    ? GARDEN_CONFIG.ORNAMENTS.find((o) => o.id === hoveredOrnament)?.name
    : null;

  return (
    <div className="relative w-full h-full bg-[#0e1015] overflow-hidden">
      <div ref={mountRef} className="w-full h-full touch-none" />

      {/* Minimal Top-Left Editorial Title */}
      <div className="fixed top-5 left-5 sm:top-6 sm:left-7 z-10 pointer-events-none select-none">
        <h1 className="font-display text-[26px] sm:text-[30px] leading-none tracking-[0.01em] font-medium text-[#f5eef3]">
          Lilyum Bahçem
        </h1>
        <p className="mt-1.5 text-xs text-[#aba3b0] tracking-[0.02em]">
          <span>{GARDEN_CONFIG.DAY_TITLES[garden.currentDay]}</span>
        </p>
      </div>

      {/* Minimal Top-Right Sound Control */}
      <div className="fixed top-5 right-5 sm:top-6 sm:right-7 z-10 flex items-center">
        <button
          type="button"
          onClick={handleToggleMute}
          title={muted ? 'Sesi aç' : 'Sesi kapat'}
          className="p-2 text-[#b8b0bd] hover:text-white transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Day 4 Grand Finale Special Message Scene (persisted via bloomPlayed) */}
      {garden.currentDay === 4 && garden.bloomPlayed && !finaleActive && (
        <FinalMessageOverlay animate={justCompletedFinale} />
      )}

      {/* Dragging guidance indicator */}
      {draggingOrnamentId && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none text-xs text-[#fce7f1] bg-[#1a1622]/90 border border-[#f2b4d2]/35 px-4 py-1.5 rounded-lg">
          {dragOverPot
            ? 'İstediğin yere bırak — saksıya tam oturacak'
            : 'Süslemeyi saksının yüzeyine doğru sürükle'}
        </div>
      )}

      {/* Hover hint on placed ornaments */}
      {!draggingOrnamentId && hoveredOrnamentName && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-10 pointer-events-none text-xs text-[#f6d9e7] tracking-[0.02em]">
          {hoveredOrnamentName} · Sürükleyerek yerini değiştir
        </div>
      )}

      {/* Quiet contextual notification */}
      {notice && !hoveredOrnamentName && !draggingOrnamentId && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-10 pointer-events-none max-w-[88vw] text-center text-xs text-[#f3e3ec] bg-[#161922]/95 border border-white/10 px-4 py-2 rounded-lg">
          {notice}
        </div>
      )}

      {/* Live 3D Reward Celebration Showcase */}
      {rewardModal && (
        <RewardModal
          day={rewardModal.day}
          ornamentIds={rewardModal.ids}
          onCloseAndPlace={() => {
            setRewardModal(null);
            setDockCollapsed(false);
            setTrayOpen(true);
            engineRef.current?.focusCameraOnPot();
          }}
        />
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0e1015]/95 text-[#f3eef2] p-6">
          <p className="text-sm">3D görüntü bağlantısı yeniden kuruluyor…</p>
        </div>
      )}

      {/* Unified Collapsible Bottom Dock with integrated Drag-to-Pot Ornament Tray */}
      <ControlDock
        garden={garden}
        collapsed={dockCollapsed}
        trayOpen={trayOpen}
        draggingOrnamentId={draggingOrnamentId}
        activeCareTask={activeCareTask}
        toolHintText={toolHintText}
        toolHintProgress={toolHintProgress}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        onToggleTray={() => {
          if (activeCareTask) {
            handleCancelCareTool();
          }
          setTrayOpen((v) => !v);
        }}
        onCareAction={handleStartCareTool}
        onCancelCareTool={handleCancelCareTool}
        onNextDay={handleNextDay}
        onStartFinale={handleStartFinale}
        onFocusPot={() => engineRef.current?.focusCameraOnPot()}
        onResetCamera={() => {
          if (activeCareTask) {
            handleCancelCareTool();
          } else {
            engineRef.current?.resetCamera();
          }
        }}
        onStartTrayDrag={(id, x, y) => engineRef.current?.startTrayDrag(id, x, y)}
        onTestSelectDay={handleTestSelectDay}
        onTestResetDayTasks={handleTestResetDayTasks}
        canAdvanceDay={canAdvanceDay}
        timeRemainingLabel={timeRemainingLabel}
        finaleActive={finaleActive}
        finaleProgress={finaleProgress}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GardenExperience />
    </ErrorBoundary>
  );
}
