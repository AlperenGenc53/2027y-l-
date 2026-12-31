import { Home, Volume2, VolumeX } from 'lucide-react';
import { sound } from '../utils/sound';

interface MissionHeaderProps {
  missionId: number;
  title: string;
  completedCount: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackToMenu: () => void;
}

export function MissionHeader({
  missionId,
  title,
  completedCount,
  soundEnabled,
  onToggleSound,
  onBackToMenu,
}: MissionHeaderProps) {
  const progressPct = Math.round((completedCount / 7) * 100);

  return (
    <header className="sticky top-0 z-20 border-b border-[#7cc4fa]/14 bg-[#060e21]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
        {/* Back to Menu */}
        <button
          type="button"
          onClick={() => {
            sound.click();
            onBackToMenu();
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#7cc4fa]/15 bg-[#0d1f42]/65 px-3 text-xs font-medium text-[#d4e7fb] transition-colors hover:bg-[#173265] hover:text-white whitespace-nowrap shrink-0 cursor-pointer sm:text-sm"
        >
          <Home className="h-4 w-4" />
          <span className="hidden sm:inline">Ana Menü</span>
        </button>

        {/* Center progress & mission label */}
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1 px-2">
          <div className="flex items-center gap-2 text-xs text-[#b9dcfb] whitespace-nowrap">
            <span className="font-mono-num font-semibold text-[#f4f8ff]">Görev {missionId}/7</span>
            <span aria-hidden="true" className="text-[#7cc4fa]/50">·</span>
            <span className="truncate font-medium max-w-[160px] sm:max-w-xs">{title}</span>
            <span aria-hidden="true" className="hidden text-[#7cc4fa]/50 md:inline">·</span>
            <span className="hidden font-mono-num text-[#e6c37a] md:inline">
              {completedCount}/7 tamam
            </span>
          </div>
          <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[#10264c]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#2c6cc9] via-[#7cc4fa] to-[#e6c37a] transition-all duration-500 ease-out"
              style={{ width: `${Math.max(8, progressPct)}%` }}
            />
          </div>
        </div>

        {/* Audio Toggle */}
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Sesleri kapat' : 'Sesleri aç'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#7cc4fa]/15 bg-[#0d1f42]/65 text-[#cfe3f8] transition-colors hover:bg-[#173265] hover:text-white shrink-0 cursor-pointer"
        >
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 opacity-70" />}
        </button>
      </div>
    </header>
  );
}
