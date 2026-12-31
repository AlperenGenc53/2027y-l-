import { ArrowRight, RotateCcw } from 'lucide-react';
import heroLiliumSky from '../assets/images/hero_lilium_sky_1798749637247.jpg';
import { LiliumIcon } from './SvgIcons';
import { sound } from '../utils/sound';

interface HeroLandingProps {
  completedCount: number;
  onStart: () => void;
  onOpenFinale: () => void;
}

export function HeroLanding({ completedCount, onStart, onOpenFinale }: HeroLandingProps) {
  const hasProgress = completedCount > 0;
  const allDone = completedCount === 7;

  return (
    <main className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#060e21]">
      {/* Generated celestial Lilium backdrop */}
      <div className="absolute inset-0">
        <img
          src={heroLiliumSky}
          alt="Yıldızlı mavi gece gökyüzü ve Lilium çiçekleri"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060e21]/55 via-[#060e21]/30 to-[#060e21]/80" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(30,86,160,0.22),transparent_62%)]" />
      </div>

      {/* Subtle corner glow accents */}
      <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-[#7cc4fa]/12 blur-3xl" />

      {/* Center focal content */}
      <section className="relative z-10 mx-auto flex max-w-2xl flex-col items-center px-6 py-12 text-center animate-fade-up">
        <div className="mb-6 flex items-center justify-center">
          <LiliumIcon className="h-14 w-14 drop-shadow-[0_0_24px_rgba(124,196,250,0.45)] sm:h-16 sm:w-16" />
        </div>

        <p className="mb-3 text-xs font-medium tracking-[0.22em] text-[#b9dcfb]/90 uppercase">
          Narin İçin Özel · 31 Aralık 2026
        </p>

        <h1
          className="font-display text-5xl font-semibold leading-[1.08] tracking-tight text-[#f4f8ff] sm:text-6xl md:text-7xl"
          style={{ textWrap: 'balance' }}
        >
          2027&apos;ye hazır mısın?
        </h1>

        <p className="mt-5 max-w-md text-base leading-relaxed text-[#cfe3f8]/90 sm:text-[17px]">
          Yedi eğlenceli görev, gizemli sürprizler ve sonunda seni bekleyen bir 2027 yılbaşı kutlaması.
        </p>

        <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              sound.unlock();
              sound.click();
              onStart();
            }}
            className="group inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#2c6cc9] to-[#1e56a0] px-8 py-3.5 text-sm font-semibold tracking-wide text-white shadow-[0_10px_32px_rgba(30,86,160,0.45)] ring-1 ring-[#93c5fd]/40 transition-all duration-200 hover:-translate-y-0.5 hover:from-[#3a7ee0] hover:to-[#2463b8] hover:shadow-[0_14px_40px_rgba(124,196,250,0.35)] active:translate-y-0 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{hasProgress && !allDone ? 'Maceraya Devam Et' : 'Maceraya Başla'}</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>

          {allDone && (
            <button
              type="button"
              onClick={() => {
                sound.unlock();
                sound.click();
                onOpenFinale();
              }}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#e6c37a]/40 bg-[#0d1f42]/75 px-6 py-3.5 text-sm font-medium text-[#f5dfad] transition-all duration-200 hover:bg-[#163063] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Kutlamayı İzle</span>
            </button>
          )}
        </div>

        {hasProgress && (
          <p className="mt-5 font-mono-num text-xs text-[#a9cff5]/80">
            İlerleme · {completedCount} / 7 görev tamamlandı
          </p>
        )}
      </section>
    </main>
  );
}
