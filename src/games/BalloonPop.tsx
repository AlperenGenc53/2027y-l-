import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { PolarStarIcon, VolleyballIcon } from '../components/SvgIcons';
import { sound } from '../utils/sound';

interface BalloonPopProps {
  onComplete: (score: number) => void;
}

type BalloonKind = 'sky' | 'navy' | 'pearl' | 'teal' | 'volleyball' | 'gold' | 'star';

interface Balloon {
  id: number;
  kind: BalloonKind;
  x: number;
  y: number;
  speed: number;
  swayAmp: number;
  swayPhase: number;
  points: number;
  size: number;
}

interface Burst {
  id: number;
  x: number;
  y: number;
  color: string;
  label: string;
}

const TARGET_SCORE = 400; // +33% harder
const ROUND_TIME = 50;

const BALLOON_STYLE: Record<BalloonKind, { bg: string; border: string; points: number; size: number; label: string }> = {
  sky: { bg: 'from-[#9fd7ff] to-[#2b7de9]', border: '#e0f2fe', points: 15, size: 52, label: 'Mavi' },
  navy: { bg: 'from-[#3b6bb5] to-[#132c5c]', border: '#93c5fd', points: 25, size: 48, label: 'Lacivert' },
  pearl: { bg: 'from-[#ffffff] to-[#a7c8ee]', border: '#ffffff', points: 35, size: 44, label: 'İnci' },
  teal: { bg: 'from-[#67e8f9] to-[#0284c7]', border: '#cffafe', points: 40, size: 42, label: 'Buz' },
  volleyball: { bg: '', border: '#e6c37a', points: 55, size: 52, label: 'Voleybol' },
  gold: { bg: 'from-[#fff2c6] to-[#d9a644]', border: '#fef3c7', points: 60, size: 42, label: 'Altın' },
  star: { bg: '', border: '#f7e5b7', points: 75, size: 48, label: 'Yıldız' },
};

export function BalloonPop({ onComplete }: BalloonPopProps) {
  const [phase, setPhase] = useState<'intro' | 'playing' | 'timeout' | 'won'>('intro');
  const [balloons, setBalloons] = useState<Balloon[]>([]);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_TIME);

  const balloonsRef = useRef<Balloon[]>([]);
  const scoreRef = useRef(0);
  const phaseRef = useRef<'intro' | 'playing' | 'timeout' | 'won'>('intro');
  const idRef = useRef(1);
  const spawnTimerRef = useRef(0);
  const rafRef = useRef<number>(0);
  const lastRef = useRef<number>(0);
  const countdownRef = useRef<number | null>(null);

  phaseRef.current = phase;

  const stopTimers = () => {
    cancelAnimationFrame(rafRef.current);
    if (countdownRef.current) {
      window.clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
  };

  const startRound = useCallback(() => {
    stopTimers();
    balloonsRef.current = [];
    setBalloons([]);
    setBursts([]);
    scoreRef.current = 0;
    setScore(0);
    setTimeLeft(ROUND_TIME);
    spawnTimerRef.current = 0.15;
    phaseRef.current = 'playing';
    setPhase('playing');
  }, []);

  useEffect(() => {
    return () => stopTimers();
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    countdownRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          stopTimers();
          if (scoreRef.current >= TARGET_SCORE) {
            phaseRef.current = 'won';
            setPhase('won');
            window.setTimeout(() => onComplete(scoreRef.current), 600);
          } else {
            phaseRef.current = 'timeout';
            setPhase('timeout');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (countdownRef.current) window.clearInterval(countdownRef.current);
    };
  }, [phase, onComplete]);

  useEffect(() => {
    if (phase !== 'playing') return;
    lastRef.current = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastRef.current) / 1000);
      lastRef.current = now;

      spawnTimerRef.current -= dt;
      if (spawnTimerRef.current <= 0) {
        // Livelier spawn rhythm across 7 balloon varieties
        spawnTimerRef.current = 0.48 + Math.random() * 0.28;
        const r = Math.random();
        let kind: BalloonKind = 'sky';
        if (r > 0.94) kind = 'star';
        else if (r > 0.86) kind = 'volleyball';
        else if (r > 0.74) kind = 'gold';
        else if (r > 0.58) kind = 'teal';
        else if (r > 0.42) kind = 'pearl';
        else if (r > 0.22) kind = 'navy';

        const cfg = BALLOON_STYLE[kind];
        const baseSpeed =
          kind === 'star'
            ? 38
            : kind === 'gold'
              ? 34
              : kind === 'volleyball'
                ? 30
                : kind === 'teal'
                  ? 29
                  : kind === 'pearl'
                    ? 26
                    : kind === 'navy'
                      ? 23
                      : 19;

        balloonsRef.current.push({
          id: idRef.current++,
          kind,
          x: 9 + Math.random() * 82,
          y: 112,
          speed: baseSpeed + Math.random() * 4,
          swayAmp: 2.2 + Math.random() * 4,
          swayPhase: Math.random() * Math.PI * 2,
          points: cfg.points,
          size: cfg.size,
        });
      }

      for (const b of balloonsRef.current) {
        b.y -= b.speed * dt;
        b.swayPhase += dt * 2.3;
      }
      balloonsRef.current = balloonsRef.current.filter((b) => b.y > -16);
      setBalloons([...balloonsRef.current]);

      if (phaseRef.current === 'playing') {
        rafRef.current = requestAnimationFrame(loop);
      }
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase]);

  const popBalloon = (balloon: Balloon) => {
    if (phaseRef.current !== 'playing') return;
    balloonsRef.current = balloonsRef.current.filter((b) => b.id !== balloon.id);
    setBalloons([...balloonsRef.current]);

    const bonus = balloon.kind === 'gold' || balloon.kind === 'volleyball' || balloon.kind === 'star';
    sound.balloonPop(bonus);

    const nextScore = scoreRef.current + balloon.points;
    scoreRef.current = nextScore;
    setScore(nextScore);

    const burstId = Date.now() + Math.random();
    const color =
      balloon.kind === 'star' || balloon.kind === 'gold'
        ? '#f7e5b7'
        : balloon.kind === 'volleyball'
          ? '#e6c37a'
          : balloon.kind === 'teal'
            ? '#67e8f9'
            : balloon.kind === 'pearl'
              ? '#ffffff'
              : '#7cc4fa';
    setBursts((prev) => [
      ...prev,
      { id: burstId, x: balloon.x, y: balloon.y, color, label: `+${balloon.points}` },
    ]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((item) => item.id !== burstId));
    }, 650);

    if (nextScore >= TARGET_SCORE) {
      stopTimers();
      phaseRef.current = 'won';
      setPhase('won');
      window.setTimeout(() => onComplete(nextScore), 650);
    }
  };

  const goalPct = Math.min(100, Math.round((score / TARGET_SCORE) * 100));

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#f4f8ff] sm:text-4xl">
            Balon Patlatma
          </h1>
          <p className="mt-1 text-sm text-[#bdd6f2]/85">
            {ROUND_TIME} saniye içinde <span className="font-mono-num text-[#f7e5b7]">{TARGET_SCORE}</span> puana ulaş. Yıldız (+75), altın (+60) ve voleybol (+55) hızlı uçar!
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            sound.click();
            startRound();
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 self-start rounded-lg border border-[#7cc4fa]/20 bg-[#0d1f42]/80 px-3.5 text-xs font-medium text-[#cfe3f8] hover:bg-[#173265] cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Yeniden Oyna</span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#7cc4fa]/14 bg-[#0a1936]/75 px-4 py-3">
          <p className="text-[11px] text-[#9cc6f0]/80">Puan</p>
          <p className="font-mono-num mt-0.5 text-lg font-semibold text-[#f4f8ff] sm:text-xl">
            {score} <span className="text-xs font-normal text-[#8eb4dc]">/ {TARGET_SCORE}</span>
          </p>
        </div>
        <div className="rounded-xl border border-[#7cc4fa]/14 bg-[#0a1936]/75 px-4 py-3">
          <p className="text-[11px] text-[#9cc6f0]/80">Kalan Süre</p>
          <p
            className={`font-mono-num mt-0.5 text-lg font-semibold sm:text-xl ${
              timeLeft <= 10 ? 'text-rose-300' : 'text-[#e6c37a]'
            }`}
          >
            {timeLeft} sn
          </p>
        </div>
        <div className="rounded-xl border border-[#7cc4fa]/14 bg-[#0a1936]/75 px-4 py-3">
          <p className="text-[11px] text-[#9cc6f0]/80">Hedef</p>
          <p className="font-mono-num mt-0.5 text-lg font-semibold text-[#9be0ff] sm:text-xl">
            %{goalPct}
          </p>
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#10264c]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#2c6cc9] via-[#7cc4fa] to-[#e6c37a] transition-all duration-200"
          style={{ width: `${goalPct}%` }}
        />
      </div>

      {/* Arena */}
      <div className="relative h-[400px] w-full overflow-hidden rounded-2xl border border-[#7cc4fa]/22 bg-[radial-gradient(circle_at_50%_15%,#16356b_0%,#091834_55%,#050d1e_100%)] shadow-[0_20px_50px_rgba(0,0,0,0.5)] sm:h-[440px] touch-manipulation select-none">
        {balloons.map((b) => {
          const cfg = BALLOON_STYLE[b.kind];
          const displayX = Math.max(7, Math.min(93, b.x + Math.sin(b.swayPhase) * b.swayAmp));
          return (
            <button
              key={b.id}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                popBalloon(b);
              }}
              aria-label={`${cfg.label} hedef (+${b.points})`}
              className="absolute -translate-x-1/2 -translate-y-1/2 transition-transform active:scale-90 cursor-pointer"
              style={{
                left: `${displayX}%`,
                top: `${b.y}%`,
              }}
            >
              {b.kind === 'volleyball' ? (
                <div className="relative flex flex-col items-center">
                  <VolleyballIcon className="h-14 w-14 drop-shadow-[0_6px_18px_rgba(230,195,122,0.5)]" />
                  <span className="mt-0.5 font-mono-num text-[11px] font-bold text-[#f7e5b7]">
                    +{b.points}
                  </span>
                </div>
              ) : b.kind === 'star' ? (
                <div className="relative flex flex-col items-center">
                  <PolarStarIcon className="h-13 w-13 drop-shadow-[0_0_20px_rgba(247,229,183,0.75)]" />
                  <span className="mt-0.5 font-mono-num text-[11px] font-bold text-[#fff4d4]">
                    +{b.points}
                  </span>
                </div>
              ) : (
                <div className="relative flex flex-col items-center">
                  <div
                    className={`flex items-center justify-center rounded-full bg-gradient-to-br ${cfg.bg} border shadow-[0_8px_20px_rgba(0,0,0,0.38)]`}
                    style={{
                      width: `${b.size}px`,
                      height: `${Math.round(b.size * 1.15)}px`,
                      borderColor: cfg.border,
                    }}
                  >
                    <span
                      className={`font-mono-num text-xs font-bold ${
                        b.kind === 'pearl' || b.kind === 'gold' || b.kind === 'teal'
                          ? 'text-[#0b1b3a]'
                          : 'text-white'
                      }`}
                    >
                      +{b.points}
                    </span>
                    <span className="pointer-events-none absolute left-2.5 top-2.5 h-3 w-2 rotate-12 rounded-full bg-white/50" />
                  </div>
                  <span className="h-5 w-[1.5px] bg-[#cfe3f8]/45" />
                </div>
              )}
            </button>
          );
        })}

        {bursts.map((burst) => (
          <div
            key={burst.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${burst.x}%`, top: `${burst.y}%` }}
          >
            <div
              className="h-12 w-12 rounded-full border-2 animate-ping"
              style={{ borderColor: burst.color }}
            />
            <span
              className="font-mono-num absolute left-1/2 top-0 -translate-x-1/2 -translate-y-3 text-sm font-bold"
              style={{ color: burst.color }}
            >
              {burst.label}
            </span>
          </div>
        ))}

        {phase === 'intro' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060e21]/82 px-6 text-center backdrop-blur-sm">
            <VolleyballIcon className="mb-3 h-12 w-12" />
            <h2 className="font-display text-3xl font-semibold text-[#f4f8ff]">
              Hızlı Refleks Zamanı
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#c9def5]/90">
              {ROUND_TIME} saniye içinde 7 farklı balon ve hedefi yakalayarak {TARGET_SCORE} puana ulaş!
            </p>
            <button
              type="button"
              onClick={() => {
                sound.unlock();
                sound.click();
                startRound();
              }}
              className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2c6cc9] to-[#1e56a0] px-7 text-sm font-semibold text-white ring-1 ring-[#93c5fd]/40 hover:-translate-y-0.5 transition-transform cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Oyunu Başlat</span>
            </button>
          </div>
        )}

        {phase === 'timeout' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060e21]/86 px-6 text-center backdrop-blur-sm animate-fade-in">
            <h2 className="font-display text-3xl font-semibold text-[#f4f8ff]">
              Süre Doldu
            </h2>
            <p className="mt-2 text-sm text-[#c9def5]">
              Skorun: <span className="font-mono-num font-semibold text-[#e6c37a]">{score}</span> / {TARGET_SCORE} puan. Bir deneme daha!
            </p>
            <button
              type="button"
              onClick={() => {
                sound.click();
                startRound();
              }}
              className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2c6cc9] to-[#1e56a0] px-7 text-sm font-semibold text-white cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Tekrar Dene</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
