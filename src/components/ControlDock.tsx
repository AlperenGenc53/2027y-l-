import {
  Check,
  ChevronDown,
  ChevronUp,
  Droplets,
  Flower2,
  Leaf,
  RotateCcw,
  Sparkles,
  Sprout,
} from 'lucide-react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  GARDEN_CONFIG,
  ORNAMENT_IDS,
  type CareTaskId,
  type DayNumber,
  type OrnamentId,
} from '../config/gardenConfig';
import type { GardenState } from '../types/garden';

interface ControlDockProps {
  garden: GardenState;
  collapsed: boolean;
  trayOpen: boolean;
  draggingOrnamentId: OrnamentId | null;
  activeCareTask: CareTaskId | null;
  toolHintText: string | null;
  toolHintProgress: number;
  onToggleCollapsed: () => void;
  onToggleTray: () => void;
  onCareAction: (taskId: CareTaskId) => void;
  onCancelCareTool: () => void;
  onNextDay: () => void;
  onStartFinale: () => void;
  onFocusPot: () => void;
  onResetCamera: () => void;
  onStartTrayDrag: (id: OrnamentId, clientX: number, clientY: number) => void;
  onTestSelectDay: (day: DayNumber) => void;
  onTestResetDayTasks: () => void;
  canAdvanceDay: boolean;
  timeRemainingLabel: string | null;
  finaleActive: boolean;
  finaleProgress: number;
}

const TASK_ICON: Record<CareTaskId, typeof Droplets> = {
  water: Droplets,
  soil: Sprout,
  leaf: Leaf,
  bud: Sparkles,
};

export function ControlDock({
  garden,
  collapsed,
  trayOpen,
  draggingOrnamentId,
  activeCareTask,
  toolHintText,
  toolHintProgress,
  onToggleCollapsed,
  onToggleTray,
  onCareAction,
  onCancelCareTool,
  onNextDay,
  onStartFinale,
  onFocusPot,
  onResetCamera,
  onStartTrayDrag,
  onTestSelectDay,
  onTestResetDayTasks,
  canAdvanceDay,
  timeRemainingLabel,
  finaleActive,
  finaleProgress,
}: ControlDockProps) {
  const earnedIds = ORNAMENT_IDS.filter((id) => garden.ornaments[id]?.earned);
  const unplacedCount = earnedIds.filter((id) => !garden.ornaments[id]?.placed).length;
  const allTasksDone =
    garden.dayTasks.water &&
    garden.dayTasks.soil &&
    garden.dayTasks.leaf &&
    garden.dayTasks.bud;

  const handleTrayPointerDown = (id: OrnamentId, e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    onStartTrayDrag(id, e.clientX, e.clientY);
  };

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[min(940px,94vw)] pointer-events-none transition-transform duration-300 ease-out"
      style={{
        transform: collapsed ? 'translate(-50%, calc(100% - 34px))' : 'translate(-50%, 0)',
      }}
    >
      {/* Collapse / Expand toggle tab */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-1 text-xs font-medium text-[#d4ced6] bg-[#14171f]/90 border border-b-0 border-white/10 rounded-t-lg hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            Kontroller
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            Gizle
          </>
        )}
      </button>

      {/* Main Dock Panel (solid rgba, NO backdrop-filter over WebGL) */}
      <div className="pointer-events-auto w-full bg-[#14171f]/92 border border-white/10 rounded-xl shadow-[0_18px_48px_rgba(0,0,0,0.48)] px-3.5 py-2.5 sm:px-4 sm:py-3">
        {/* Manual Drag-and-Drop Ornament Placement Tray */}
        {trayOpen && earnedIds.length > 0 && (
          <div className="mb-2.5 pb-2.5 border-b border-white/10">
            <div className="flex items-center justify-between mb-2 text-xs">
              <span className="text-[#e8c6d8] font-medium">
                Süslemelerini saksının üzerine sürükleyip bırak
              </span>
              <span className="text-[#9e98a6] tabular-nums">
                {unplacedCount > 0 ? `${unplacedCount} yerleştirilmeyi bekliyor` : 'Tümü saksıda'}
              </span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {earnedIds.map((id) => {
                const meta = GARDEN_CONFIG.ORNAMENTS.find((o) => o.id === id)!;
                const isPlaced = garden.ornaments[id]?.placed;
                const isDragging = draggingOrnamentId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onPointerDown={(e) => handleTrayPointerDown(id, e)}
                    className={`flex flex-col items-start px-3 py-2 rounded-lg border text-left transition-colors shrink-0 cursor-grab active:cursor-grabbing touch-none select-none min-w-[116px] ${
                      isDragging
                        ? 'bg-[#3b293b] border-[#f49bc3] text-white'
                        : isPlaced
                          ? 'bg-[#1c202a] border-white/12 text-[#d8d2db] hover:border-white/25'
                          : 'bg-[#2a202d] border-[#f2b4d2]/45 text-[#fce7f1] hover:border-[#f49bc3]'
                    }`}
                  >
                    <span className="text-xs font-medium whitespace-nowrap">{meta.name}</span>
                    <span className="text-[11px] text-[#a59eae] mt-0.5 whitespace-nowrap">
                      {isPlaced ? 'Taşımak için sürükle' : 'Saksıya sürükle'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active interactive 3D care tool guidance bar */}
        {activeCareTask && toolHintText && !finaleActive && (
          <div className="mb-2.5 pb-2.5 border-b border-white/10">
            <div className="flex items-center justify-between gap-3 mb-1.5 text-xs">
              <span className="text-[#f7dce9] font-medium truncate">{toolHintText}</span>
              <button
                type="button"
                onClick={onCancelCareTool}
                className="text-[#a59eae] hover:text-white transition-colors shrink-0 cursor-pointer whitespace-nowrap"
              >
                İptal
              </button>
            </div>
            <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#f4b9d5] transition-[width] duration-150 ease-out"
                style={{ width: `${Math.round(Math.max(0, Math.min(1, toolHintProgress)) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Finale progress bar when active */}
        {finaleActive && (
          <div className="mb-2.5 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#e8c6d8]">
              <span>Büyük çiçeklenme açılıyor</span>
              <span className="tabular-nums">{Math.round(finaleProgress * 100)}%</span>
            </div>
            <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#f49bc3] transition-[width] duration-100 ease-linear"
                style={{ width: `${Math.round(finaleProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Primary interactive care & progression row */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
          {/* 4 Daily Care Actions */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            {GARDEN_CONFIG.CARE_TASKS.map((task) => {
              const Icon = TASK_ICON[task.id];
              const done = garden.dayTasks[task.id];
              const isActive = activeCareTask === task.id;
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onCareAction(task.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                    isActive
                      ? 'bg-[#352638] border-[#f49bc3] text-white'
                      : done
                        ? 'bg-[#2a232d] border-[#e8a3c4]/40 text-[#f8d7e7]'
                        : 'bg-[#1c202a] border-white/10 text-[#e4dfe7] hover:bg-[#252a36] hover:border-white/20'
                  }`}
                >
                  {done ? (
                    <Check className="w-3.5 h-3.5 text-[#f49bc3]" />
                  ) : (
                    <Icon className="w-3.5 h-3.5 text-[#bdb7c2]" />
                  )}
                  <span>{task.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right action group */}
          <div className="flex items-center gap-2 shrink-0 ml-auto">
            {earnedIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onToggleTray();
                  if (!trayOpen) onFocusPot();
                }}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                  trayOpen || unplacedCount > 0
                    ? 'bg-[#2e2331] border-[#f2b4d2]/45 text-[#fce7f1]'
                    : 'bg-[#1c202a] border-white/10 text-[#d4ced6] hover:text-white hover:bg-[#252a36]'
                }`}
              >
                {unplacedCount > 0
                  ? `Süslemeler (${unplacedCount} yeni)`
                  : `Süslemeler (${earnedIds.length}/6)`}
              </button>
            )}

            <button
              type="button"
              onClick={onResetCamera}
              title="Kamerayı sıfırla"
              className="p-2 text-[#b8b2bd] bg-[#1c202a] border border-white/10 rounded-lg hover:text-white hover:bg-[#252a36] transition-colors shrink-0 cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {garden.currentDay < 4 ? (
              <button
                type="button"
                onClick={onNextDay}
                disabled={!canAdvanceDay}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                  canAdvanceDay
                    ? 'bg-[#f4b9d5] text-[#171118] hover:bg-[#f9cbe1] cursor-pointer'
                    : 'bg-[#222630] text-[#7c7782] cursor-not-allowed'
                }`}
              >
                {timeRemainingLabel
                  ? timeRemainingLabel
                  : allTasksDone
                    ? `${garden.currentDay + 1}. Güne Geç`
                    : 'Sonraki Gün'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartFinale}
                disabled={
                  finaleActive ||
                  (!GARDEN_CONFIG.TEST_MODE && (!allTasksDone || garden.bloomPlayed))
                }
                className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                  finaleActive ||
                  (!GARDEN_CONFIG.TEST_MODE && (!allTasksDone || garden.bloomPlayed))
                    ? 'bg-[#2d232f] text-[#cfa7ba] cursor-not-allowed'
                    : 'bg-[#f4b9d5] text-[#171118] hover:bg-[#f9cbe1] cursor-pointer'
                }`}
              >
                <Flower2 className="w-3.5 h-3.5" />
                <span>
                  {!GARDEN_CONFIG.TEST_MODE
                    ? garden.bloomPlayed
                      ? 'Çiçekler Açtı'
                      : finaleActive
                        ? 'Açılıyor…'
                        : allTasksDone
                          ? 'Açılışı Başlat'
                          : 'Bakımları Tamamla'
                    : garden.bloomPlayed
                      ? 'Tekrar Aç'
                      : 'Açılışı Başlat'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* TEST_MODE strip */}
        {GARDEN_CONFIG.TEST_MODE && (
          <div className="mt-2.5 pt-2.5 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9e98a6]">
            <div className="flex items-center gap-2">
              <span className="text-[#c9a9ba] font-medium">Test Modu</span>
              <span aria-hidden="true">·</span>
              <div className="flex items-center gap-1">
                {([1, 2, 3, 4] as DayNumber[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onTestSelectDay(d)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      garden.currentDay === d
                        ? 'bg-[#312635] text-[#f8d7e7]'
                        : 'text-[#9e98a6] hover:text-white hover:bg-white/6'
                    }`}
                  >
                    {d}. Gün
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onTestResetDayTasks}
                className="text-[#9e98a6] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Bakımı Sıfırla
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onStartFinale}
                disabled={finaleActive}
                className="text-[#f4b9d5] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                4. Gün Finali
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
