import { ArrowLeft, Check, KeyRound, Lock, Play, Settings, Volume2, VolumeX } from 'lucide-react';
import { MISSIONS, PASSCODE_SLOTS } from '../data/gameData';
import { isMissionUnlocked } from '../utils/storage';
import { LiliumIcon } from './SvgIcons';
import { sound } from '../utils/sound';

interface MissionHubProps {
  completedMissions: number[];
  collectedDigitMissions: number[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSelectMission: (missionId: number) => void;
  onBackToLanding: () => void;
  onOpenSettings: () => void;
  onOpenFinale: () => void;
}

export function MissionHub({
  completedMissions,
  collectedDigitMissions,
  soundEnabled,
  onToggleSound,
  onSelectMission,
  onBackToLanding,
  onOpenSettings,
  onOpenFinale,
}: MissionHubProps) {
  const completedCount = completedMissions.length;
  const pct = Math.round((completedCount / MISSIONS.length) * 100);
  const allCompleted = completedCount === MISSIONS.length;

  return (
    <div className="relative z-10 min-h-screen w-full pb-16">
      <header className="sticky top-0 z-20 border-b border-[#7cc4fa]/12 bg-[#060e21]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <button
            type="button"
            onClick={() => {
              sound.click();
              onBackToLanding();
            }}
            className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-[#cfe3f8] transition-colors hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Ana Ekran</span>
          </button>

          <span className="font-display text-xl font-semibold tracking-wide text-[#f4f8ff] whitespace-nowrap shrink-0">
            Narin · 2027
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Sesleri kapat' : 'Sesleri aç'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#7cc4fa]/15 bg-[#0d1f42]/60 text-[#cfe3f8] transition-colors hover:bg-[#173265] hover:text-white cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 opacity-70" />}
            </button>
            <button
              type="button"
              onClick={() => {
                sound.click();
                onOpenSettings();
              }}
              aria-label="Ayarlar"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#7cc4fa]/15 bg-[#0d1f42]/60 text-[#cfe3f8] transition-colors hover:bg-[#173265] hover:text-white cursor-pointer"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pt-10 sm:px-8 sm:pt-12">
        <section className="mb-10 flex flex-col gap-6 border-b border-[#7cc4fa]/12 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-[#9cc6f0]/85 uppercase">
              Görev Haritası
            </p>
            <h1 className="font-display mt-2 text-4xl font-semibold leading-tight text-[#f4f8ff] sm:text-5xl">
              Yedi Adımlı Yılbaşı Macerası
            </h1>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#bdd6f2]/85 sm:text-[15px]">
              İlk dört görevin her biri şifre koleksiyonuna gizli bir rakam ekler. Bütün görevleri tamamlayıp final kapısını aç.
            </p>
          </div>

          <div className="w-full max-w-xs shrink-0">
            <div className="mb-2 flex items-baseline justify-between text-xs text-[#b9dcfb]">
              <span>Genel İlerleme</span>
              <span className="font-mono-num text-[#f4f8ff]">{completedCount} / 7 · %{pct}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#0f2347]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2c6cc9] via-[#7cc4fa] to-[#e6c37a] transition-all duration-500 ease-out"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Passcode Collection Panel */}
        <section className="mb-8 rounded-2xl border border-[#e6c37a]/25 bg-[#0a1936]/80 p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#f5dfad]">
                <KeyRound className="h-4 w-4 text-[#e6c37a]" />
                <span>Şifre Koleksiyonu</span>
              </div>
              <p className="mt-1 text-xs text-[#a9cff5]/85 sm:text-sm">
                {collectedDigitMissions.length === 4
                  ? 'Dört rakamın tamamı hazır! Sırayla birleştirip final kapısında kullan.'
                  : 'İlk dört görevi tamamladıkça gizli rakamlar sırasıyla burada açılır.'}
              </p>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              {PASSCODE_SLOTS.map((slot) => {
                const earned = collectedDigitMissions.includes(slot.missionId);
                return (
                  <div
                    key={slot.position}
                    className={`flex h-14 w-13 flex-col items-center justify-center rounded-xl border transition-all sm:h-16 sm:w-14 ${
                      earned
                        ? 'border-[#e6c37a]/60 bg-gradient-to-b from-[#1a376c] to-[#0f2347] shadow-[0_0_20px_rgba(230,195,122,0.22)]'
                        : 'border-[#7cc4fa]/14 bg-[#071329]/80'
                    }`}
                  >
                    <span className="font-mono-num text-[9px] text-[#9cc6f0]/75">
                      {slot.position}.
                    </span>
                    <span
                      className={`font-mono-num text-2xl font-bold leading-none ${
                        earned ? 'text-[#fff4d4]' : 'text-[#45628b]'
                      }`}
                    >
                      {earned ? slot.digit : '?'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {allCompleted && (
          <section className="mb-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#e6c37a]/35 bg-gradient-to-r from-[#132955]/90 to-[#0e2042]/90 px-6 py-5 sm:flex-row sm:items-center animate-fade-up">
            <div className="flex items-center gap-4">
              <LiliumIcon className="h-11 w-11 shrink-0" />
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#f7e5b7]">
                  Bütün görevler tamamlandı
                </h2>
                <p className="text-sm text-[#d4e4f7]">
                  Final kutlamasını istediğin zaman yeniden izleyebilirsin.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.click();
                onOpenFinale();
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#e6c37a] px-6 py-2.5 text-sm font-semibold text-[#08132a] transition-transform hover:-translate-y-0.5 hover:bg-[#f1d596] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Kutlamayı Aç</span>
            </button>
          </section>
        )}

        {/* 7 Mission Grid */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MISSIONS.map((mission) => {
            const unlocked = isMissionUnlocked(mission.id, completedMissions);
            const completed = completedMissions.includes(mission.id);
            const isFinal = mission.id === 7;
            const hasDigit = mission.id <= 4;
            const earnedDigit = collectedDigitMissions.includes(mission.id);

            return (
              <button
                key={mission.id}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  if (!unlocked) return;
                  sound.click();
                  onSelectMission(mission.id);
                }}
                className={`group relative flex h-full flex-col justify-between rounded-2xl border p-6 text-left transition-all duration-200 ${
                  isFinal ? 'sm:col-span-2 lg:col-span-3' : ''
                } ${
                  completed
                    ? 'border-[#7cc4fa]/30 bg-[#0f244b]/75 hover:border-[#7cc4fa]/55 hover:bg-[#132d5e]/80 cursor-pointer'
                    : unlocked
                      ? 'border-[#e6c37a]/40 bg-gradient-to-br from-[#142d5e]/85 to-[#0b1b3a]/90 shadow-[0_10px_28px_rgba(6,14,33,0.45)] hover:-translate-y-0.5 hover:border-[#e6c37a]/70 cursor-pointer'
                      : 'border-[#7cc4fa]/10 bg-[#09152d]/55 opacity-60 cursor-not-allowed'
                }`}
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <span className="font-mono-num text-xs text-[#9cc6f0]/90">
                      0{mission.id}. Görev · {mission.duration} · {mission.goalLabel}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      {completed ? (
                        <span className="inline-flex items-center gap-1 text-[#9be0ff]">
                          <Check className="h-3.5 w-3.5" />
                          Tamamlandı
                        </span>
                      ) : unlocked ? (
                        <span className="text-[#f1d596]">Hazır</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#8ea9cc]">
                          <Lock className="h-3.5 w-3.5" />
                          Kilitli
                        </span>
                      )}
                    </span>
                  </div>

                  <h2 className="font-display text-2xl font-semibold leading-snug text-[#f4f8ff] sm:text-[26px]">
                    {mission.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#bdd6f2]/85">
                    {mission.subtitle}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#7cc4fa]/10 pt-4 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#a9cff5]/85">
                    {hasDigit ? (
                      <>
                        <KeyRound className="h-3.5 w-3.5 text-[#e6c37a]" />
                        {earnedDigit
                          ? `${mission.id}. rakam koleksiyonda`
                          : `Tamamla → ${mission.id}. gizli rakam`}
                      </>
                    ) : mission.id <= 6 ? (
                      <span>{completed ? 'Final ipucu açıldı' : 'Küçük final ipucu içerir'}</span>
                    ) : (
                      <span className="text-[#f5dfad]">
                        {collectedDigitMissions.length} / 4 rakam toplandı
                      </span>
                    )}
                  </span>

                  {unlocked && (
                    <span className="font-semibold text-[#f4f8ff] transition-transform group-hover:translate-x-0.5 whitespace-nowrap ml-3">
                      {completed ? 'Tekrar Oyna →' : 'Başla →'}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </section>
      </main>
    </div>
  );
}
