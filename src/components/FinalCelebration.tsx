import { useCallback, useEffect, useRef, useState } from 'react';
import { Home, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import finaleBg from '../assets/images/new_year_finale_bg_1798749637938.jpg';
import { LiliumIcon } from './SvgIcons';
import { sound } from '../utils/sound';

interface FinalCelebrationProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackToMenu: () => void;
}

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  color: string;
  size: number;
  isConfetti: boolean;
  rot: number;
  rotSpeed: number;
}

interface Rocket {
  x: number;
  y: number;
  vy: number;
  targetY: number;
  color: string;
}

const PALETTE = ['#7cc4fa', '#f4f8ff', '#e6c37a', '#9fd7ff', '#f7e5b7', '#5ca8f5'];

export function FinalCelebration({
  soundEnabled,
  onToggleSound,
  onBackToMenu,
}: FinalCelebrationProps) {
  // Choreography: darken -> 3 -> 2 -> 1 -> fireworks + lilies + exact message
  const [stage, setStage] = useState<'darken' | 'count3' | 'count2' | 'count1' | 'celebrate'>('darken');
  const [showMessage, setShowMessage] = useState(false);
  const [runKey, setRunKey] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const startSequence = useCallback(() => {
    clearTimers();
    setStage('darken');
    setShowMessage(false);

    timersRef.current.push(
      window.setTimeout(() => {
        setStage('count3');
        sound.countdownTick(3);
      }, 650),
      window.setTimeout(() => {
        setStage('count2');
        sound.countdownTick(2);
      }, 1650),
      window.setTimeout(() => {
        setStage('count1');
        sound.countdownTick(1);
      }, 2650),
      window.setTimeout(() => {
        setStage('celebrate');
        sound.fireworkBurst();
      }, 3650),
      window.setTimeout(() => {
        setShowMessage(true);
      }, 4550)
    );
  }, []);

  useEffect(() => {
    startSequence();
    return () => clearTimers();
  }, [runKey, startSequence]);

  // Layered Canvas Fireworks + Confetti + Star sparkles
  useEffect(() => {
    if (stage !== 'celebrate') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let rafId = 0;
    const rockets: Rocket[] = [];
    const particles: FireworkParticle[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const explode = (x: number, y: number, primaryColor: string) => {
      sound.fireworkBurst();
      const count = prefersReduced ? 18 : 54;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = 1.6 + Math.random() * 4.4;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.012,
          color: Math.random() > 0.3 ? primaryColor : PALETTE[Math.floor(Math.random() * PALETTE.length)],
          size: 1.8 + Math.random() * 2.2,
          isConfetti: false,
          rot: 0,
          rotSpeed: 0,
        });
      }
      // Subtle gold/ice confetti ribbons falling softly
      const confettiCount = prefersReduced ? 0 : 12;
      for (let i = 0; i < confettiCount; i++) {
        particles.push({
          x: x + (Math.random() - 0.5) * 140,
          y: y + (Math.random() - 0.5) * 40,
          vx: (Math.random() - 0.5) * 1.4,
          vy: 0.6 + Math.random() * 1.4,
          alpha: 0.9,
          decay: 0.004 + Math.random() * 0.004,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          size: 4 + Math.random() * 3,
          isConfetti: true,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.14,
        });
      }
    };

    const launchRocket = (customX?: number) => {
      rockets.push({
        x: customX ?? width * (0.14 + Math.random() * 0.72),
        y: height + 10,
        vy: -(6.5 + Math.random() * 3.5),
        targetY: height * (0.14 + Math.random() * 0.32),
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      });
    };

    // Opening salvo of 3 dramatic fireworks
    const salvoTimers: number[] = [];
    explode(width * 0.3, height * 0.28, '#7cc4fa');
    salvoTimers.push(window.setTimeout(() => explode(width * 0.7, height * 0.26, '#e6c37a'), 220));
    salvoTimers.push(window.setTimeout(() => explode(width * 0.5, height * 0.22, '#f4f8ff'), 480));

    let spawnClock = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(40, now - last) / 16.67;
      last = now;

      // Translucent trail fade
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      spawnClock += dt;
      if (spawnClock > (prefersReduced ? 95 : 44)) {
        spawnClock = 0;
        launchRocket();
      }

      // Rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.y += r.vy * dt;
        ctx.fillStyle = '#fff5dc';
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2);
        ctx.fill();

        if (r.y <= r.targetY) {
          explode(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      // Particles & confetti
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (p.isConfetti) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.rotSpeed * dt;
          p.alpha -= p.decay * dt;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8);
          ctx.restore();
        } else {
          p.vx *= Math.pow(0.985, dt);
          p.vy = p.vy * Math.pow(0.985, dt) + 0.045 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.alpha -= p.decay * dt;
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }

        if (p.alpha <= 0 || p.y > height + 30) {
          particles.splice(i, 1);
        }
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      salvoTimers.forEach((id) => window.clearTimeout(id));
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [stage, runKey]);

  const countDigit = stage === 'count3' ? '3' : stage === 'count2' ? '2' : stage === 'count1' ? '1' : null;

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#020612]">
      {/* Generated serene midnight Lilium horizon backdrop */}
      <div
        className={`absolute inset-0 transition-opacity duration-1000 ${
          stage === 'celebrate' ? 'opacity-90' : 'opacity-20'
        }`}
      >
        <img
          src={finaleBg}
          alt="Yılbaşı gökyüzü ve Lilium çiçekleri"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-bottom"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#020612]/65 via-transparent to-[#040c1f]/75" />
      </div>

      {/* Fireworks & confetti canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        aria-hidden="true"
      />

      {/* Corner glowing Lilium blossoms emerging on celebrate */}
      <div
        className={`pointer-events-none fixed bottom-4 left-4 z-20 flex items-end gap-1 transition-all duration-1000 sm:bottom-8 sm:left-8 ${
          stage === 'celebrate' ? 'translate-y-0 opacity-95' : 'translate-y-12 opacity-0'
        }`}
      >
        <LiliumIcon className="h-16 w-16 drop-shadow-[0_0_24px_rgba(124,196,250,0.6)] sm:h-24 sm:w-24" />
        <LiliumIcon className="h-10 w-10 -ml-4 mb-1 drop-shadow-[0_0_18px_rgba(230,195,122,0.5)] sm:h-14 sm:w-14" />
      </div>

      <div
        className={`pointer-events-none fixed bottom-4 right-4 z-20 flex items-end gap-1 transition-all duration-1000 sm:bottom-8 sm:right-8 ${
          stage === 'celebrate' ? 'translate-y-0 opacity-95' : 'translate-y-12 opacity-0'
        }`}
      >
        <LiliumIcon className="h-10 w-10 -mr-4 mb-1 drop-shadow-[0_0_18px_rgba(230,195,122,0.5)] sm:h-14 sm:w-14" />
        <LiliumIcon className="h-16 w-16 drop-shadow-[0_0_24px_rgba(124,196,250,0.6)] sm:h-24 sm:w-24" />
      </div>

      {/* Top right sound control */}
      <div className="fixed right-4 top-4 z-30 flex items-center gap-2 sm:right-6 sm:top-6">
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Sesleri kapat' : 'Sesleri aç'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#7cc4fa]/25 bg-[#08152e]/75 text-[#d4e7fb] backdrop-blur-md transition-colors hover:bg-[#142c5c] cursor-pointer"
        >
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 opacity-70" />}
        </button>
      </div>

      {/* Centered Countdown OR Final Celebration Message */}
      <div className="relative z-20 mx-auto flex max-w-4xl flex-col items-center px-6 text-center">
        {countDigit && (
          <div
            key={countDigit}
            className="font-display text-[130px] font-semibold leading-none text-[#f7e5b7] drop-shadow-[0_0_50px_rgba(230,195,122,0.55)] animate-countdown sm:text-[180px]"
          >
            {countDigit}
          </div>
        )}

        {showMessage && (
          <div className="flex flex-col items-center gap-5 animate-fade-up">
            <LiliumIcon className="h-14 w-14 drop-shadow-[0_0_28px_rgba(124,196,250,0.6)] sm:h-16 sm:w-16" />

            {/* EXACT REQUIRED CELEBRATION TEXT — UNMODIFIED */}
            <h1
              className="font-display text-4xl font-semibold leading-tight tracking-wide text-[#f4f8ff] drop-shadow-[0_4px_30px_rgba(124,196,250,0.4)] sm:text-6xl md:text-7xl"
              style={{ textWrap: 'balance' }}
            >
              2027 YILIN KUTLU OLSUN
            </h1>

            <p className="font-display text-2xl font-medium tracking-wide text-[#f7e5b7] drop-shadow-[0_2px_20px_rgba(230,195,122,0.4)] sm:text-4xl">
              NİCE BENLİ SENELERE 💗
            </p>

            {/* Unobtrusive navigation controls */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setRunKey((k) => k + 1);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#e6c37a]/40 bg-[#0d1f42]/80 px-5 text-sm font-medium text-[#f5dfad] backdrop-blur-md transition-colors hover:bg-[#193870] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Tekrar İzle</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.click();
                  onBackToMenu();
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2c6cc9] to-[#1e56a0] px-6 text-sm font-semibold text-white ring-1 ring-[#93c5fd]/40 transition-colors hover:from-[#3a7ee0] hover:to-[#2463b8] cursor-pointer whitespace-nowrap"
              >
                <Home className="h-4 w-4" />
                <span>Ana Menü</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
