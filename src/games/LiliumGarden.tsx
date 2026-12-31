import { useCallback, useEffect, useRef, useState } from 'react';
import { Lightbulb, RotateCcw } from 'lucide-react';
import gardenBg from '../assets/images/lilium_garden_bg_1798749637640.jpg';
import { LiliumIcon } from '../components/SvgIcons';
import { sound } from '../utils/sound';

interface LiliumGardenProps {
  onComplete: () => void;
}

interface HiddenSpot {
  id: number;
  x: number;
  y: number;
  size: number;
  rotation: number;
  cover?: 'ferns' | 'shrub' | 'lantern' | 'ivy';
  label: string;
}

// 12 thoughtfully concealed Lilium flowers across the twilight garden
const SPOTS: HiddenSpot[] = [
  { id: 1, x: 9, y: 74, size: 42, rotation: -14, cover: 'ferns', label: 'Sol eğreltiotu arkası' },
  { id: 2, x: 18, y: 40, size: 34, rotation: 12, cover: 'ivy', label: 'Sol çalılık üst dalı' },
  { id: 3, x: 29, y: 58, size: 36, rotation: 8, cover: 'lantern', label: 'Taş fenerin gölgesi' },
  { id: 4, x: 21, y: 88, size: 38, rotation: 18, cover: 'shrub', label: 'Ön çiçekli çalı dibi' },
  { id: 5, x: 38, y: 26, size: 32, rotation: -10, cover: 'ivy', label: 'Kemer sütunu arası' },
  { id: 6, x: 46, y: 48, size: 34, rotation: 6, cover: 'lantern', label: 'Kıvrımlı patika kenarı' },
  { id: 7, x: 54, y: 78, size: 38, rotation: -16, cover: 'ferns', label: 'Taş yol kenarı yaprakları' },
  { id: 8, x: 60, y: 53, size: 36, rotation: -8, cover: 'ferns', label: 'Bankın sol dibindeki otlar' },
  { id: 9, x: 74, y: 56, size: 40, rotation: 11, label: 'Demir bankın köşesi' },
  { id: 10, x: 68, y: 22, size: 34, rotation: 19, cover: 'ivy', label: 'Sağ üst sarmaşık dalı' },
  { id: 11, x: 86, y: 44, size: 34, rotation: -20, cover: 'shrub', label: 'Sağ orta ağaç gölgesi' },
  { id: 12, x: 89, y: 80, size: 42, rotation: -6, cover: 'shrub', label: 'Sağ alt yaprak demeti' },
];

interface Particle {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  rot: number;
}

export function LiliumGarden({ onComplete }: LiliumGardenProps) {
  const [foundIds, setFoundIds] = useState<number[]>([]);
  const [partedIds, setPartedIds] = useState<number[]>([]);
  const [hintId, setHintId] = useState<number | null>(null);
  const [hintCooldown, setHintCooldown] = useState(false);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [lastFoundLabel, setLastFoundLabel] = useState<string | null>(null);
  const completedRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const spawnPetals = (x: number, y: number) => {
    const base = Date.now() + Math.random() * 1000;
    const burst: Particle[] = Array.from({ length: 9 }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / 9 + Math.random() * 0.4;
      const dist = 34 + Math.random() * 38;
      return {
        id: base + idx,
        x,
        y,
        tx: Math.cos(angle) * dist,
        ty: Math.sin(angle) * dist - 18,
        rot: Math.round((Math.random() - 0.5) * 110),
      };
    });
    setParticles((prev) => [...prev, ...burst]);
    window.setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !burst.some((b) => b.id === p.id)));
    }, 950);
  };

  const handleSpotClick = useCallback(
    (spot: HiddenSpot) => {
      if (foundIds.includes(spot.id)) return;

      if (spot.cover && !partedIds.includes(spot.id)) {
        sound.rustle();
        setPartedIds((prev) => [...prev, spot.id]);
        if (hintId === spot.id) setHintId(null);
        return;
      }

      const nextFound = [...foundIds, spot.id];
      setFoundIds(nextFound);
      setHintId(null);
      setLastFoundLabel(spot.label);
      sound.lilyFound(nextFound.length);
      spawnPetals(spot.x, spot.y);

      if (nextFound.length === SPOTS.length && !completedRef.current) {
        completedRef.current = true;
        timerRef.current = window.setTimeout(() => {
          onComplete();
        }, 900);
      }
    },
    [foundIds, partedIds, hintId, onComplete]
  );

  const handleHint = () => {
    if (hintCooldown) return;
    const remaining = SPOTS.find((s) => !foundIds.includes(s.id));
    if (!remaining) return;
    sound.click();
    setHintId(remaining.id);
    setHintCooldown(true);
    window.setTimeout(() => setHintId((cur) => (cur === remaining.id ? null : cur)), 2400);
    window.setTimeout(() => setHintCooldown(false), 4000);
  };

  const handleReset = () => {
    sound.click();
    completedRef.current = false;
    setFoundIds([]);
    setPartedIds([]);
    setHintId(null);
    setLastFoundLabel(null);
  };

  const progressPct = Math.round((foundIds.length / SPOTS.length) * 100);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#f4f8ff] sm:text-4xl">
            Gizli Lilium Çiçekleri
          </h1>
          <p className="mt-1 text-sm text-[#bdd6f2]/85">
            Bahçeye iyi gizlenmiş <span className="font-mono-num text-[#f4f8ff]">12</span> Lilium çiçeğini bul. Örtülü noktalara önce dokunup yaprakları arala.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-mono-num text-sm font-semibold text-[#f7e5b7]">
            {foundIds.length} / {SPOTS.length}
          </span>
          <button
            type="button"
            onClick={handleHint}
            disabled={foundIds.length === SPOTS.length || hintCooldown}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#e6c37a]/35 bg-[#122a57]/80 px-3.5 text-xs font-medium text-[#f5dfad] transition-colors hover:bg-[#193870] disabled:opacity-45 whitespace-nowrap cursor-pointer"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>{hintCooldown ? 'Bekle...' : 'İpucu'}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Yeniden başlat"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#7cc4fa]/20 bg-[#0d1f42]/80 text-[#cfe3f8] transition-colors hover:bg-[#173265] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Slim goal progress bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#10264c]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#2c6cc9] via-[#7cc4fa] to-[#e6c37a] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Denser twilight garden scene */}
      <div className="relative w-full overflow-hidden rounded-2xl border border-[#7cc4fa]/22 bg-[#07152e] shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
        <div className="relative aspect-[16/10] w-full sm:aspect-[16/9]">
          <img
            src={gardenBg}
            alt="Gece bahçesi arka planı"
            referrerPolicy="no-referrer"
            className="h-full w-full select-none object-cover object-center"
            draggable={false}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060e21]/40 via-transparent to-[#060e21]/25" />

          {/* Extra decorative garden ambiance: fireflies, moonlight wisps & subtle corner foliage */}
          <span className="pointer-events-none absolute left-[14%] top-[34%] h-1.5 w-1.5 rounded-full bg-[#f5dfad] animate-twinkle" />
          <span className="pointer-events-none absolute left-[34%] top-[44%] h-1.5 w-1.5 rounded-full bg-[#9cd4ff] animate-twinkle" style={{ animationDelay: '0.6s' }} />
          <span className="pointer-events-none absolute left-[52%] top-[30%] h-2 w-2 rounded-full bg-[#f5dfad]/85 animate-twinkle" style={{ animationDelay: '1.1s' }} />
          <span className="pointer-events-none absolute left-[64%] top-[68%] h-1.5 w-1.5 rounded-full bg-[#9cd4ff] animate-twinkle" style={{ animationDelay: '1.6s' }} />
          <span className="pointer-events-none absolute left-[82%] top-[34%] h-1.5 w-1.5 rounded-full bg-[#f5dfad] animate-twinkle" style={{ animationDelay: '2.1s' }} />
          <span className="pointer-events-none absolute left-[48%] top-[62%] h-1.5 w-1.5 rounded-full bg-[#b9e2ff] animate-twinkle" style={{ animationDelay: '0.3s' }} />

          {/* Extra foreground decorative blue fern silhouettes (non-blocking) */}
          <svg
            viewBox="0 0 120 90"
            className="pointer-events-none absolute bottom-0 left-0 h-20 w-24 opacity-55 sm:h-28 sm:w-36"
            aria-hidden="true"
          >
            <path d="M0 90 Q18 42 58 26 Q32 54 14 90 Z" fill="#081c30" />
            <path d="M10 90 Q40 50 92 48 Q56 64 26 90 Z" fill="#0d2a42" />
          </svg>
          <svg
            viewBox="0 0 120 90"
            className="pointer-events-none absolute bottom-0 right-0 h-20 w-24 scale-x-[-1] opacity-55 sm:h-28 sm:w-36"
            aria-hidden="true"
          >
            <path d="M0 90 Q18 42 58 26 Q32 54 14 90 Z" fill="#081c30" />
            <path d="M10 90 Q40 50 92 48 Q56 64 26 90 Z" fill="#0d2a42" />
          </svg>

          {/* 12 Hidden Lilium spots */}
          {SPOTS.map((spot) => {
            const isFound = foundIds.includes(spot.id);
            const isParted = !spot.cover || partedIds.includes(spot.id);
            const isHinted = hintId === spot.id;

            if (isFound) return null;

            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => handleSpotClick(spot)}
                aria-label={isParted ? 'Lilium çiçeğini topla' : 'Yaprakları arala'}
                className="group absolute -translate-x-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-[#e6c37a] cursor-pointer sm:h-12 sm:w-12"
                style={{
                  left: `${spot.x}%`,
                  top: `${spot.y}%`,
                }}
              >
                {isHinted && (
                  <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#e6c37a] bg-[#e6c37a]/20 animate-ping" />
                )}

                <span
                  className="relative flex items-center justify-center transition-all duration-300 group-hover:scale-110"
                  style={{
                    transform: `rotate(${spot.rotation}deg) scale(${isParted ? 0.96 : 0.68})`,
                    opacity: isParted ? 0.94 : 0.44,
                    filter: isParted
                      ? 'drop-shadow(0 0 11px rgba(200,232,255,0.75))'
                      : 'drop-shadow(0 2px 6px rgba(0,0,0,0.75))',
                  }}
                >
                  <LiliumIcon
                    className={
                      spot.size >= 40
                        ? 'h-8 w-8 sm:h-10 sm:w-10'
                        : spot.size >= 36
                          ? 'h-7 w-7 sm:h-9 sm:w-9'
                          : 'h-6 w-6 sm:h-8 sm:w-8'
                    }
                  />
                </span>

                {spot.cover && (
                  <svg
                    viewBox="0 0 64 64"
                    className={`pointer-events-none absolute inset-0 h-full w-full transition-all duration-500 ease-out ${
                      isParted ? 'translate-x-5 rotate-12 opacity-0 scale-90' : 'opacity-98'
                    }`}
                    aria-hidden="true"
                  >
                    {spot.cover === 'ferns' && (
                      <g>
                        <path
                          d="M6 54 C14 26, 28 14, 52 12 C38 32, 26 44, 16 56 Z"
                          fill="#10364c"
                          stroke="#266178"
                          strokeWidth="1"
                        />
                        <path
                          d="M56 58 C46 34, 34 20, 14 18 C26 38, 36 48, 46 58 Z"
                          fill="#0b283a"
                          stroke="#1e4f63"
                          strokeWidth="1"
                        />
                      </g>
                    )}
                    {spot.cover === 'shrub' && (
                      <g>
                        <circle cx="22" cy="36" r="16" fill="#0d3145" opacity="0.97" />
                        <circle cx="42" cy="34" r="15" fill="#133d54" opacity="0.97" />
                        <circle cx="32" cy="23" r="13" fill="#184963" opacity="0.95" />
                      </g>
                    )}
                    {spot.cover === 'lantern' && (
                      <g>
                        <path
                          d="M10 48 Q30 12 56 34 Q42 54 10 48 Z"
                          fill="#12384d"
                          stroke="#2c6780"
                          strokeWidth="1"
                        />
                        <circle cx="44" cy="22" r="3.5" fill="#e6c37a" opacity="0.72" />
                      </g>
                    )}
                    {spot.cover === 'ivy' && (
                      <g>
                        <path d="M8 14 Q34 28 54 18 Q40 46 18 52 Q24 30 8 14 Z" fill="#0e3044" opacity="0.96" />
                        <path d="M18 16 Q32 34 52 44" stroke="#2f6e86" strokeWidth="1.2" fill="none" />
                      </g>
                    )}
                  </svg>
                )}
              </button>
            );
          })}

          {particles.map((p) => (
            <span
              key={p.id}
              className="pointer-events-none absolute h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#ffffff] to-[#7cc4fa]"
              style={
                {
                  left: `${p.x}%`,
                  top: `${p.y}%`,
                  animation: 'petal-rise 0.85s ease-out forwards',
                  '--tx': `${p.tx}px`,
                  '--ty': `${p.ty}px`,
                  '--rot': `${p.rot}deg`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      </div>

      {/* Collected 12 flowers tray */}
      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-[#7cc4fa]/14 bg-[#0a1936]/70 px-4 py-3.5 sm:flex-row">
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
          {SPOTS.map((spot) => {
            const collected = foundIds.includes(spot.id);
            return (
              <div
                key={spot.id}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-all duration-300 sm:h-9 sm:w-9 ${
                  collected
                    ? 'border-[#7cc4fa]/45 bg-[#153162] scale-100'
                    : 'border-[#7cc4fa]/10 bg-[#071329]/60 opacity-35 scale-90'
                }`}
              >
                <LiliumIcon className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
            );
          })}
        </div>

        <p className="text-xs text-[#b9dcfb]/90 whitespace-nowrap">
          {foundIds.length === SPOTS.length
            ? 'Bütün çiçekler toplandı!'
            : lastFoundLabel
              ? `Bulundu: ${lastFoundLabel}`
              : `${SPOTS.length - foundIds.length} çiçek daha saklanıyor`}
        </p>
      </div>
    </div>
  );
}
