import { useCallback, useEffect, useRef, useState } from 'react';
import { Music, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import { sound } from '../utils/sound';

interface RhythmGameProps {
  volume: number;
  onChangeVolume: (vol: number) => void;
  onComplete: (score: number) => void;
}

interface ChartNote {
  id: number;
  beat: number; // in beats from song start
  hitTime: number; // seconds from start
  lane: number; // 0..3
  freq: number; // Hz for exact synchronized melody note
  duration: number; // note duration in seconds
  bassFreq?: number; // optional harmony root
  fast?: boolean; // faster chorus section marker
  hit: boolean;
  missed: boolean;
  playedAudio: boolean;
  isPractice: boolean;
}

const TARGET_SCORE = 2000;
const HIT_LINE_Y = 82; // % from top
const LEAD_IN_SEC = 1.65; // seconds before first note hits

const LANES = [
  { key: 'A', altKey: 'ArrowLeft', label: 'A', noteLabel: 'Do' },
  { key: 'S', altKey: 'ArrowDown', label: 'S', noteLabel: 'Re' },
  { key: 'D', altKey: 'ArrowUp', label: 'D', noteLabel: 'Mi' },
  { key: 'F', altKey: 'ArrowRight', label: 'F', noteLabel: 'Sol' },
];

// Public-domain Jingle Bells melody (C major): [beatOffset, lane, freq, dur, bassFreq?, fast?]
const E4 = 329.63;
const F4 = 349.23;
const G4 = 392.0;
const C4 = 261.63;
const D4 = 293.66;
const C3 = 130.81;
const F3 = 174.61;
const G3 = 196.0;
const A4 = 440.0;
const B4 = 493.88;
const C5 = 523.25;

type MelEvent = [number, number, number, number, number?, boolean?];

const JINGLE_BELLS_PHRASE: MelEvent[] = [
  // "Jingle bells, jingle bells, jingle all the way"
  [0, 2, E4, 0.3, C3],
  [1, 2, E4, 0.3],
  [2, 2, E4, 0.55, G3],
  [4, 2, E4, 0.3, C3],
  [5, 2, E4, 0.3],
  [6, 2, E4, 0.55, G3],
  [8, 2, E4, 0.3, C3],
  [9, 3, G4, 0.3],
  [10, 0, C4, 0.45],
  [11.5, 1, D4, 0.25],
  [12, 2, E4, 0.85, C3],

  // "Oh what fun it is to ride in a one-horse open sleigh"
  [16, 3, F4, 0.28, F3, true],
  [17, 3, F4, 0.28, undefined, true],
  [18, 3, F4, 0.36, undefined, true],
  [19.5, 3, F4, 0.22, undefined, true],
  [20, 3, F4, 0.28, C3, true],
  [21, 2, E4, 0.28, undefined, true],
  [22, 2, E4, 0.28, undefined, true],
  [23, 2, E4, 0.22, undefined, true],
  [23.5, 2, E4, 0.22, undefined, true],
  [24, 2, E4, 0.28, G3, true],
  [25, 1, D4, 0.28, undefined, true],
  [26, 1, D4, 0.28, undefined, true],
  [27, 2, E4, 0.28, undefined, true],
  [28, 1, D4, 0.55, G3, true],
  [30, 3, G4, 0.55, G3, true],
];

// Second energetic verse ("Dashing through the snow" feeling transposed bright)
const BRIGHT_BRIDGE: MelEvent[] = [
  [32, 3, G4, 0.26, C3, true],
  [33, 2, E4, 0.26, undefined, true],
  [34, 1, D4, 0.26, undefined, true],
  [35, 0, C4, 0.35, undefined, true],
  [36, 3, G4, 0.65, G3, true],
  [38, 3, G4, 0.22, undefined, true],
  [39, 3, A4, 0.24, undefined, true],
  [40, 2, E4, 0.28, C3, true],
  [41, 3, G4, 0.28, undefined, true],
  [42, 3, A4, 0.28, undefined, true],
  [43, 3, B4, 0.28, undefined, true],
  [44, 3, C5, 0.72, C3, true],
];

function buildSongChart(): { notes: ChartNote[]; totalBeats: number; bpm: number } {
  const bpm = 128;
  const secPerBeat = 60 / bpm;
  const notes: ChartNote[] = [];
  let id = 1;

  // Two energetic loops (~76+ notes total) so reaching 2,000 is lively & achievable
  const loopBeats = 48;
  for (let loop = 0; loop < 2; loop++) {
    const offsetBeat = loop * loopBeats;
    const events = [...JINGLE_BELLS_PHRASE, ...BRIGHT_BRIDGE];
    for (const [b, lane, freq, dur, bassFreq, fast] of events) {
      const beat = offsetBeat + b;
      notes.push({
        id: id++,
        beat,
        hitTime: LEAD_IN_SEC + beat * secPerBeat,
        lane,
        freq,
        duration: dur,
        bassFreq,
        fast: Boolean(fast || loop === 1),
        hit: false,
        missed: false,
        playedAudio: false,
        isPractice: false,
      });
    }
  }

  return { notes, totalBeats: loopBeats * 2, bpm };
}

function buildPracticeChart(): ChartNote[] {
  const bpm = 86;
  const secPerBeat = 60 / bpm;
  const events: MelEvent[] = [
    [0, 0, C4, 0.38, C3],
    [2, 1, D4, 0.38, G3],
    [4, 2, E4, 0.42, C3],
    [6, 3, G4, 0.55, G3],
  ];
  return events.map(([b, lane, freq, dur, bassFreq], idx) => ({
    id: idx + 1,
    beat: b,
    hitTime: LEAD_IN_SEC + b * secPerBeat,
    lane,
    freq,
    duration: dur,
    bassFreq,
    hit: false,
    missed: false,
    playedAudio: false,
    isPractice: true,
  }));
}

export function RhythmGame({ volume, onChangeVolume, onComplete }: RhythmGameProps) {
  const [phase, setPhase] = useState<'intro' | 'practice' | 'playing' | 'paused' | 'failed' | 'won'>('intro');
  const [visibleNotes, setVisibleNotes] = useState<Array<{ id: number; lane: number; y: number; fast?: boolean; isPractice: boolean }>>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [songProgress, setSongProgress] = useState(0);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'perfect' | 'good' | 'miss'; id: number } | null>(null);
  const [activeLane, setActiveLane] = useState<number | null>(null);
  const [sectionLabel, setSectionLabel] = useState('Prova');

  const chartRef = useRef<ChartNote[]>([]);
  const songTimeRef = useRef(0);
  const lastBeatIndexRef = useRef(-1);
  const totalDurationRef = useRef(30);
  const bpmRef = useRef(128);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const phaseRef = useRef<typeof phase>('intro');
  const prevPlayModeRef = useRef<'practice' | 'playing'>('playing');
  const rafRef = useRef<number>(0);
  const lastNowRef = useRef<number>(0);

  phaseRef.current = phase;

  const pushFeedback = (text: string, tone: 'perfect' | 'good' | 'miss') => {
    const id = Date.now() + Math.random();
    setFeedback({ text, tone, id });
    window.setTimeout(() => {
      setFeedback((cur) => (cur?.id === id ? null : cur));
    }, 520);
  };

  const startPractice = useCallback(() => {
    const practiceNotes = buildPracticeChart();
    chartRef.current = practiceNotes;
    songTimeRef.current = 0;
    lastBeatIndexRef.current = -1;
    bpmRef.current = 86;
    totalDurationRef.current = practiceNotes[practiceNotes.length - 1].hitTime + 1.2;
    scoreRef.current = 0;
    comboRef.current = 0;
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setSongProgress(0);
    setSectionLabel('Prova Bölümü');
    setFeedback(null);
    prevPlayModeRef.current = 'practice';
    phaseRef.current = 'practice';
    setPhase('practice');
  }, []);

  const startMainSong = useCallback(() => {
    const built = buildSongChart();
    chartRef.current = built.notes;
    songTimeRef.current = 0;
    lastBeatIndexRef.current = -1;
    bpmRef.current = built.bpm;
    totalDurationRef.current = built.notes[built.notes.length - 1].hitTime + 1.6;
    scoreRef.current = 0;
    comboRef.current = 0;
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setSongProgress(0);
    setSectionLabel('Jingle Bells · Yılbaşı Ritmi');
    setFeedback({ text: 'Başla!', tone: 'perfect', id: Date.now() });
    prevPlayModeRef.current = 'playing';
    phaseRef.current = 'playing';
    setPhase('playing');
  }, []);

  const togglePause = () => {
    if (phase === 'practice' || phase === 'playing') {
      prevPlayModeRef.current = phase;
      setPhase('paused');
    } else if (phase === 'paused') {
      lastNowRef.current = performance.now();
      setPhase(prevPlayModeRef.current);
    }
  };

  const triggerLane = useCallback(
    (laneIndex: number) => {
      if (phaseRef.current !== 'practice' && phaseRef.current !== 'playing') return;

      setActiveLane(laneIndex);
      window.setTimeout(() => setActiveLane((cur) => (cur === laneIndex ? null : cur)), 120);

      const nowTime = songTimeRef.current;
      let bestIdx = -1;
      let bestDt = Infinity;

      for (let i = 0; i < chartRef.current.length; i++) {
        const n = chartRef.current[i];
        if (n.lane !== laneIndex || n.hit || n.missed) continue;
        const dt = Math.abs(n.hitTime - nowTime);
        if (dt < bestDt) {
          bestDt = dt;
          bestIdx = i;
        }
      }

      if (bestIdx !== -1 && bestDt <= 0.24) {
        const target = chartRef.current[bestIdx];
        target.hit = true;
        const isPerfect = bestDt <= 0.11;
        sound.rhythmHit(laneIndex, isPerfect ? 'perfect' : 'good');

        if (target.isPractice) {
          pushFeedback(isPerfect ? 'Mükemmel!' : 'Güzel!', isPerfect ? 'perfect' : 'good');
          return;
        }

        const nextCombo = comboRef.current + 1;
        comboRef.current = nextCombo;
        setCombo(nextCombo);
        setMaxCombo((prev) => Math.max(prev, nextCombo));

        const mult = Math.min(2.5, 1 + Math.floor(nextCombo / 6) * 0.25);
        const gained = Math.round((isPerfect ? 100 : 60) * mult);
        const nextScore = scoreRef.current + gained;
        scoreRef.current = nextScore;
        setScore(nextScore);
        pushFeedback(isPerfect ? `Mükemmel +${gained}` : `İyi +${gained}`, isPerfect ? 'perfect' : 'good');

        if (nextScore >= TARGET_SCORE) {
          phaseRef.current = 'won';
          setPhase('won');
          window.setTimeout(() => onComplete(nextScore), 750);
        }
      } else {
        sound.rhythmHit(laneIndex, 'miss');
        if (phaseRef.current === 'playing') {
          comboRef.current = 0;
          setCombo(0);
          const nextScore = Math.max(0, scoreRef.current - 20);
          scoreRef.current = nextScore;
          setScore(nextScore);
          pushFeedback('Kaçtı -20', 'miss');
        }
      }
    },
    [onComplete]
  );

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === ' ') {
        if (phaseRef.current === 'practice' || phaseRef.current === 'playing' || phaseRef.current === 'paused') {
          e.preventDefault();
          togglePause();
        }
        return;
      }
      const key = e.key.toUpperCase();
      const idx = LANES.findIndex((l) => l.key === key || l.altKey === e.key);
      if (idx !== -1) {
        e.preventDefault();
        triggerLane(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Synchronized audio-chart animation loop
  useEffect(() => {
    if (phase !== 'practice' && phase !== 'playing') return;
    lastNowRef.current = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastNowRef.current) / 1000);
      lastNowRef.current = now;

      songTimeRef.current += dt;
      const t = songTimeRef.current;
      const secPerBeat = 60 / bpmRef.current;

      // Sleigh-bell metronome locked to exact song clock
      const beatNow = Math.floor((t - LEAD_IN_SEC) / secPerBeat);
      if (t >= LEAD_IN_SEC && beatNow > lastBeatIndexRef.current && beatNow >= 0) {
        lastBeatIndexRef.current = beatNow;
        sound.sleighBell(beatNow % 4 === 0);
      }

      const rendered: Array<{ id: number; lane: number; y: number; fast?: boolean; isPractice: boolean }> = [];

      for (const n of chartRef.current) {
        // Trigger exact synchronized melody note on its beat
        if (!n.playedAudio && t >= n.hitTime - 0.015) {
          n.playedAudio = true;
          sound.festiveMelodyNote(n.freq, n.duration, Boolean(n.bassFreq));
          if (n.bassFreq) {
            sound.festiveBassNote(n.bassFreq, 0.55);
          }
        }

        // Mark missed once past hit window
        if (!n.hit && !n.missed && t - n.hitTime > 0.25) {
          n.missed = true;
          if (!n.isPractice && phaseRef.current === 'playing') {
            comboRef.current = 0;
            setCombo(0);
            const nextScore = Math.max(0, scoreRef.current - 15);
            scoreRef.current = nextScore;
            setScore(nextScore);
            pushFeedback('Geç kaldı -15', 'miss');
          }
        }

        if (!n.hit && !n.missed) {
          // Slight speed boost during fast chorus passage
          const speedPctPerSec = n.isPractice ? 42 : n.fast ? 58 : 49;
          const timeUntilHit = n.hitTime - t;
          const y = HIT_LINE_Y - timeUntilHit * speedPctPerSec;
          if (y >= -10 && y <= 104) {
            rendered.push({
              id: n.id,
              lane: n.lane,
              y,
              fast: n.fast,
              isPractice: n.isPractice,
            });
          }
        }
      }

      setVisibleNotes(rendered);
      setSongProgress(Math.min(100, Math.round((t / totalDurationRef.current) * 100)));

      if (phaseRef.current === 'playing') {
        const fastActive = rendered.some((r) => r.fast);
        setSectionLabel(fastActive ? 'Hızlı Bölüm · Nakarat' : 'Yılbaşı Melodisi');
      }

      // Transition from practice -> main song seamlessly
      if (t >= totalDurationRef.current) {
        if (phaseRef.current === 'practice') {
          startMainSong();
          return;
        }
        if (phaseRef.current === 'playing') {
          if (scoreRef.current >= TARGET_SCORE) {
            phaseRef.current = 'won';
            setPhase('won');
            window.setTimeout(() => onComplete(scoreRef.current), 600);
          } else {
            phaseRef.current = 'failed';
            setPhase('failed');
          }
          return;
        }
      }

      if (phaseRef.current === 'practice' || phaseRef.current === 'playing') {
        rafRef.current = requestAnimationFrame(frame);
      }
    };

    rafRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase, onComplete, startMainSong]);

  const goalPct = Math.min(100, Math.round((score / TARGET_SCORE) * 100));

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-5 sm:px-6 sm:py-7">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#f4f8ff] sm:text-4xl">
            Yılbaşı Ritim Oyunu
          </h1>
          <p className="mt-1 text-xs text-[#bdd6f2]/85 sm:text-sm">
            Jingle Bells melodisine eşlik et. Hedef <span className="font-mono-num text-[#f7e5b7]">{TARGET_SCORE}</span> puan · <span className="font-mono-num text-[#f4f8ff]">A S D F</span> veya dokunmatik pedler.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(phase === 'practice' || phase === 'playing' || phase === 'paused') && (
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e6c37a]/35 bg-[#122a57]/80 px-3 text-xs font-medium text-[#f5dfad] hover:bg-[#193870] cursor-pointer whitespace-nowrap"
            >
              {phase === 'paused' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span>{phase === 'paused' ? 'Devam Et' : 'Duraklat'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              sound.click();
              startMainSong();
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#7cc4fa]/20 bg-[#0d1f42]/80 px-3 text-xs font-medium text-[#cfe3f8] hover:bg-[#173265] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Yeniden</span>
          </button>
        </div>
      </div>

      {/* Volume slider + song status strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#7cc4fa]/14 bg-[#0a1936]/75 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-[#cfe3f8]">
          <Music className="h-3.5 w-3.5 text-[#e6c37a]" />
          <span className="font-medium">{sectionLabel}</span>
          <span className="font-mono-num text-[#8eb4dc]">· Şarkı %{songProgress}</span>
        </div>

        <label className="flex items-center gap-2 text-[#bdd6f2]">
          <Volume2 className="h-3.5 w-3.5 text-[#7cc4fa]" />
          <span>Ses</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(volume * 100)}
            onChange={(e) => {
              const next = Number(e.target.value) / 100;
              sound.unlock();
              onChangeVolume(next);
            }}
            className="h-1.5 w-20 accent-[#e6c37a] cursor-pointer"
            aria-label="Müzik ses seviyesi"
          />
          <span className="font-mono-num w-8 text-right text-[#f4f8ff]">
            {Math.round(volume * 100)}%
          </span>
        </label>
      </div>

      {/* Score & Combo Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#7cc4fa]/14 bg-[#0a1936]/75 px-4 py-2.5">
          <p className="text-[11px] text-[#9cc6f0]/80">Puan / Hedef</p>
          <p className="font-mono-num mt-0.5 text-base font-semibold text-[#f4f8ff] sm:text-lg">
            {score} <span className="text-xs font-normal text-[#8eb4dc]">/ {TARGET_SCORE}</span>
          </p>
        </div>
        <div className="rounded-xl border border-[#7cc4fa]/14 bg-[#0a1936]/75 px-4 py-2.5">
          <p className="text-[11px] text-[#9cc6f0]/80">Combo</p>
          <p className="font-mono-num mt-0.5 text-base font-semibold text-[#e6c37a] sm:text-lg">
            {combo}x <span className="text-[11px] font-normal text-[#9cc6f0]/75">(en iyi {maxCombo})</span>
          </p>
        </div>
        <div className="rounded-xl border border-[#7cc4fa]/14 bg-[#0a1936]/75 px-4 py-2.5">
          <p className="text-[11px] text-[#9cc6f0]/80">İlerleme</p>
          <p className="font-mono-num mt-0.5 text-base font-semibold text-[#9be0ff] sm:text-lg">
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

      {/* Note Highway */}
      <div className="relative h-[370px] w-full overflow-hidden rounded-2xl border border-[#7cc4fa]/22 bg-gradient-to-b from-[#07142e] via-[#0a1d42] to-[#061128] shadow-[0_20px_50px_rgba(0,0,0,0.5)] sm:h-[420px]">
        <div className="absolute inset-0 grid grid-cols-4">
          {LANES.map((lane, i) => (
            <div
              key={lane.key}
              className={`relative border-r border-[#7cc4fa]/10 last:border-r-0 transition-colors duration-100 ${
                activeLane === i ? 'bg-[#7cc4fa]/14' : ''
              }`}
            />
          ))}
        </div>

        {/* Target hit line */}
        <div className="pointer-events-none absolute inset-x-0" style={{ top: `${HIT_LINE_Y}%` }}>
          <div className="h-[3px] w-full bg-gradient-to-r from-[#7cc4fa]/30 via-[#e6c37a] to-[#7cc4fa]/30 shadow-[0_0_16px_rgba(230,195,122,0.6)]" />
        </div>

        <div
          className="pointer-events-none absolute inset-x-0 grid grid-cols-4 -translate-y-1/2"
          style={{ top: `${HIT_LINE_Y}%` }}
        >
          {LANES.map((lane, i) => (
            <div key={lane.key} className="flex justify-center">
              <div
                className={`h-11 w-11 rounded-full border-2 transition-transform duration-100 sm:h-12 sm:w-12 ${
                  activeLane === i
                    ? 'scale-110 border-[#f7e5b7] bg-[#e6c37a]/25'
                    : 'border-[#7cc4fa]/35 bg-[#0d1f42]/55'
                }`}
              />
            </div>
          ))}
        </div>

        {/* Synchronized Falling Notes */}
        {visibleNotes.map((n) => (
          <div
            key={n.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${(n.lane + 0.5) * 25}%`,
              top: `${n.y}%`,
            }}
          >
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-full border shadow-lg sm:h-11 sm:w-11 ${
                n.isPractice
                  ? 'border-[#e6c37a] bg-gradient-to-b from-[#f5dfad] to-[#c79d4b] text-[#08132a]'
                  : n.fast
                    ? 'border-[#fde68a] bg-gradient-to-b from-[#7cc4fa] via-[#2b74d6] to-[#1a408c] text-white'
                    : 'border-[#dbeafe] bg-gradient-to-b from-[#93d0ff] to-[#1e56a0] text-white'
              }`}
            >
              <Music className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
          </div>
        ))}

        {/* Timing Feedback */}
        {feedback && (
          <div
            key={feedback.id}
            className={`pointer-events-none absolute left-1/2 top-[35%] -translate-x-1/2 font-display text-2xl font-semibold tracking-wide animate-pop-in ${
              feedback.tone === 'perfect'
                ? 'text-[#f7e5b7]'
                : feedback.tone === 'good'
                  ? 'text-[#9bd5ff]'
                  : 'text-rose-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Lane Pads */}
        <div className="absolute inset-x-0 bottom-0 grid h-[17%] grid-cols-4 border-t border-[#7cc4fa]/15 bg-[#060f24]/88">
          {LANES.map((lane, i) => (
            <button
              key={lane.key}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                sound.unlock();
                triggerLane(i);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 border-r border-[#7cc4fa]/10 last:border-r-0 transition-colors cursor-pointer select-none touch-manipulation ${
                activeLane === i
                  ? 'bg-[#2c6cc9]/50 text-white'
                  : 'text-[#cfe3f8] hover:bg-[#142c5c]/60'
              }`}
            >
              <span className="font-mono-num text-base font-bold sm:text-lg">{lane.label}</span>
              <span className="text-[10px] text-[#9cc6f0]/75">{lane.noteLabel}</span>
            </button>
          ))}
        </div>

        {/* Intro overlay */}
        {phase === 'intro' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060e21]/84 px-6 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#e6c37a]/40 bg-[#122a57]">
              <Music className="h-6 w-6 text-[#e6c37a]" />
            </div>
            <h2 className="font-display text-3xl font-semibold text-[#f4f8ff]">
              Yılbaşı Melodisine Eşlik Et
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#c9def5]/90">
              Notalar Jingle Bells ritmine senkronize akar. Hızlı nakarat bölümü ekstra heyecanlı! Hedef: {TARGET_SCORE} puan.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  sound.unlock();
                  sound.click();
                  startPractice();
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#e6c37a]/45 bg-[#122a57] px-5 text-sm font-medium text-[#f5dfad] hover:bg-[#1b3a75] cursor-pointer"
              >
                <span>Önce Prova Yap</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.unlock();
                  sound.click();
                  startMainSong();
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2c6cc9] to-[#1e56a0] px-6 text-sm font-semibold text-white ring-1 ring-[#93c5fd]/40 hover:-translate-y-0.5 transition-transform cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Direkt Başla</span>
              </button>
            </div>
          </div>
        )}

        {/* Paused overlay */}
        {phase === 'paused' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060e21]/82 px-6 text-center backdrop-blur-sm animate-fade-in">
            <h2 className="font-display text-3xl font-semibold text-[#f4f8ff]">Oyun Duraklatıldı</h2>
            <p className="mt-1.5 text-sm text-[#bdd6f2]">Hazır olduğunda aynı yerden devam edebilirsin.</p>
            <button
              type="button"
              onClick={togglePause}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2c6cc9] to-[#1e56a0] px-7 text-sm font-semibold text-white cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Devam Et</span>
            </button>
          </div>
        )}

        {/* Failed / Song Finished Below Target */}
        {phase === 'failed' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060e21]/86 px-6 text-center backdrop-blur-sm animate-fade-in">
            <h2 className="font-display text-3xl font-semibold text-[#f4f8ff]">Az Kaldı</h2>
            <p className="mt-2 max-w-xs text-sm text-[#c9def5]">
              Skorun: <span className="font-mono-num font-semibold text-[#e6c37a]">{score}</span> / {TARGET_SCORE} puan. En iyi combo: {maxCombo}x.
            </p>
            <button
              type="button"
              onClick={() => {
                sound.click();
                startMainSong();
              }}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2c6cc9] to-[#1e56a0] px-7 text-sm font-semibold text-white cursor-pointer"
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
