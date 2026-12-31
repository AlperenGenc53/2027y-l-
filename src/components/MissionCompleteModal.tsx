import { ArrowRight, KeyRound, Sparkles } from 'lucide-react';
import { MissionMeta, PASSCODE_SLOTS } from '../data/gameData';
import { LiliumIcon } from './SvgIcons';
import { sound } from '../utils/sound';

interface MissionCompleteModalProps {
  mission: MissionMeta;
  isFirstClear: boolean;
  collectedDigitMissions: number[];
  onNext: () => void;
  onMenu: () => void;
}

export function MissionCompleteModal({
  mission,
  isFirstClear,
  collectedDigitMissions,
  onNext,
  onMenu,
}: MissionCompleteModalProps) {
  const hasDigitReward = Boolean(mission.rewardDigit);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040a18]/82 px-4 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#7cc4fa]/30 bg-gradient-to-b from-[#132b59] to-[#0a1a38] p-7 text-center shadow-[0_24px_80px_rgba(0,0,0,0.65)] animate-pop-in">
        <div className="pointer-events-none absolute -top-12 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full bg-[#e6c37a]/18 blur-3xl" />

        {hasDigitReward ? (
          <>
            <p className="relative text-xs font-medium tracking-[0.2em] text-[#f5dfad] uppercase">
              Görev {mission.id} Ödülü
            </p>

            {/* Big animated reward digit */}
            <div className="relative mx-auto my-4 flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-[#e6c37a] bg-gradient-to-b from-[#1d3e7a] to-[#0d2147] shadow-[0_0_40px_rgba(230,195,122,0.45)] animate-pop-in">
              <span className="font-mono-num text-6xl font-bold text-[#fff4d4]">
                {mission.rewardDigit}
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#f7e5b7]">
              <KeyRound className="h-4 w-4" />
              <span>
                {isFirstClear ? 'Şifre koleksiyonuna eklendi!' : 'Şifre koleksiyonunda kayıtlı'}
              </span>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-[#cfe3f8]/90">
              {mission.completeMessage}
            </p>
          </>
        ) : (
          <>
            <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center">
              <LiliumIcon className="h-16 w-16 drop-shadow-[0_0_20px_rgba(124,196,250,0.45)]" />
            </div>

            <p className="text-xs font-medium tracking-[0.18em] text-[#9cc6f0] uppercase">
              Görev {mission.id} Tamamlandı
            </p>

            <h2 className="font-display mt-2 text-3xl font-semibold text-[#f4f8ff]">
              Tebrikler Narin
            </h2>

            <p className="mt-2.5 text-sm leading-relaxed text-[#cfe3f8]/90">
              {mission.completeMessage}
            </p>

            {mission.hintOnlyText && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#e6c37a]/30 bg-[#081530]/80 px-4 py-3 text-left text-xs leading-relaxed text-[#f5e3b5]">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e6c37a]" />
                <span>{mission.hintOnlyText}</span>
              </div>
            )}
          </>
        )}

        {/* Mini 4-slot ordered passcode collection bar */}
        <div className="mt-5 rounded-2xl border border-[#7cc4fa]/15 bg-[#07142c]/80 px-4 py-3">
          <p className="mb-2 text-[11px] font-medium text-[#9cc6f0]/80">
            Şifre Koleksiyonu
          </p>
          <div className="flex items-center justify-center gap-2.5">
            {PASSCODE_SLOTS.map((slot) => {
              const unlocked = collectedDigitMissions.includes(slot.missionId);
              const isJustAdded = mission.id === slot.missionId;
              return (
                <div
                  key={slot.position}
                  className={`flex h-11 w-11 items-center justify-center rounded-lg border font-mono-num text-xl font-bold transition-all ${
                    isJustAdded
                      ? 'border-[#f7e5b7] bg-[#214585] text-[#fff6dc] scale-110 shadow-[0_0_16px_rgba(230,195,122,0.45)]'
                      : unlocked
                        ? 'border-[#e6c37a]/45 bg-[#153162] text-[#f5dfad]'
                        : 'border-[#7cc4fa]/14 bg-[#061126] text-[#45628b]'
                  }`}
                >
                  {unlocked ? slot.digit : '?'}
                </div>
              );
            })}
          </div>
        </div>

        <p className="mt-3.5 font-display text-base italic text-[#d8e8fa]/90">
          “{mission.personalNote}”
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              sound.click();
              onMenu();
            }}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl border border-[#7cc4fa]/25 bg-[#0d1f42]/80 px-5 text-sm font-medium text-[#d4e7fb] transition-colors hover:bg-[#173265] cursor-pointer"
          >
            Ana Menü
          </button>
          <button
            type="button"
            onClick={() => {
              sound.click();
              onNext();
            }}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2c6cc9] to-[#1e56a0] px-5 text-sm font-semibold text-white ring-1 ring-[#93c5fd]/40 transition-all hover:from-[#3a7ee0] hover:to-[#2463b8] cursor-pointer whitespace-nowrap"
          >
            <span>{mission.id < 7 ? 'Sonraki Görev' : 'Kutlamaya Geç'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
