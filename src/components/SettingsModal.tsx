import { useState } from 'react';
import { RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { SavedProgress } from '../utils/storage';
import { sound } from '../utils/sound';

interface SettingsModalProps {
  progress: SavedProgress;
  onToggleSound: () => void;
  onChangeVolume: (vol: number) => void;
  onResetAll: () => void;
  onClose: () => void;
}

export function SettingsModal({
  progress,
  onToggleSound,
  onChangeVolume,
  onResetAll,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#040a18]/80 px-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[#7cc4fa]/25 bg-gradient-to-b from-[#122752] to-[#0a1936] p-6 shadow-2xl animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#7cc4fa]/12 pb-4">
          <h2 className="font-display text-2xl font-semibold text-[#f4f8ff]">Ayarlar</h2>
          <button
            type="button"
            onClick={() => {
              sound.click();
              onClose();
            }}
            aria-label="Kapat"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#a9cff5] hover:bg-[#1a376f] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Audio toggle & volume slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#f4f8ff]">Oyun Sesleri</p>
                <p className="text-xs text-[#9fc3e8]/80">Melodiler ve efekt seslerini açıp kapat</p>
              </div>
              <button
                type="button"
                onClick={onToggleSound}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  progress.soundEnabled
                    ? 'border-[#7cc4fa]/40 bg-[#1c4b91] text-white'
                    : 'border-[#7cc4fa]/15 bg-[#09162e] text-[#8ea9cc]'
                }`}
              >
                {progress.soundEnabled ? (
                  <>
                    <Volume2 className="h-4 w-4" />
                    <span>Açık</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-4 w-4" />
                    <span>Kapalı</span>
                  </>
                )}
              </button>
            </div>
            <label className="flex items-center justify-between gap-3 text-xs text-[#b9dcfb]">
              <span>Ses Seviyesi</span>
              <input
                type="range"
                min={0}
                max={100}
                value={progress.soundEnabled ? Math.round(progress.volume * 100) : 0}
                onChange={(e) => {
                  sound.unlock();
                  onChangeVolume(Number(e.target.value) / 100);
                }}
                className="h-1.5 flex-1 accent-[#e6c37a] cursor-pointer"
              />
              <span className="font-mono-num w-9 text-right text-[#f4f8ff]">
                {progress.soundEnabled ? Math.round(progress.volume * 100) : 0}%
              </span>
            </label>
          </div>

          {/* Progress summary */}
          <div className="border-t border-[#7cc4fa]/12 pt-5">
            <p className="mb-3 text-sm font-medium text-[#f4f8ff]">Kayıtlı İlerleme</p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[#7cc4fa]/12 bg-[#081530]/75 p-3">
                <p className="text-[#9cc6f0]/80">Tamamlanan Görev</p>
                <p className="font-mono-num mt-1 text-lg font-semibold text-[#f4f8ff]">
                  {progress.completedMissions.length} / 7
                </p>
              </div>
              <div className="rounded-xl border border-[#7cc4fa]/12 bg-[#081530]/75 p-3">
                <p className="text-[#9cc6f0]/80">Şifre Koleksiyonu</p>
                <p className="font-mono-num mt-1 text-lg font-semibold text-[#e6c37a]">
                  {progress.collectedDigitMissions.length} / 4
                </p>
              </div>
            </div>
            {(progress.bestRhythmScore > 0 || progress.bestBalloonScore > 0 || progress.bestMemoryMoves !== null) && (
              <p className="mt-3 font-mono-num text-[11px] text-[#9cc6f0]/75">
                {progress.bestRhythmScore > 0 && `Ritim rekor: ${progress.bestRhythmScore}  ·  `}
                {progress.bestBalloonScore > 0 && `Balon rekor: ${progress.bestBalloonScore}  ·  `}
                {progress.bestMemoryMoves !== null && `Hafıza en az hamle: ${progress.bestMemoryMoves}`}
              </p>
            )}
          </div>

          {/* Reset progress */}
          <div className="border-t border-[#7cc4fa]/12 pt-5">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setConfirmReset(true);
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-300/25 bg-rose-950/35 px-4 text-sm font-medium text-rose-200 transition-colors hover:bg-rose-900/45 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Tüm İlerlemeyi Sıfırla</span>
              </button>
            ) : (
              <div className="space-y-3 rounded-2xl border border-rose-300/35 bg-rose-950/40 p-4">
                <p className="text-xs leading-relaxed text-rose-100">
                  Tamamlanan tüm görevler ve rekorlar silinecek. Baştan başlamak istediğine emin misin?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[40px] flex-1 rounded-lg border border-[#7cc4fa]/20 bg-[#0d1f42] text-xs font-medium text-[#d4e7fb] hover:bg-[#173265] cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      setConfirmReset(false);
                      onResetAll();
                    }}
                    className="min-h-[40px] flex-1 rounded-lg bg-rose-500 text-xs font-semibold text-white hover:bg-rose-400 cursor-pointer"
                  >
                    Evet, Sıfırla
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
