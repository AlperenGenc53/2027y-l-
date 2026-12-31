import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import {
  BlueCrystalIcon,
  BoutiqueBagIcon,
  Crescent2027Icon,
  GiftBoxGlyph,
  LiliumIcon,
  MusicNoteIcon,
  PolarStarIcon,
  SilverKeyIcon,
  SnowflakeIcon,
  VolleyballIcon,
} from '../components/SvgIcons';
import { sound } from '../utils/sound';

interface MemoryCardsProps {
  onComplete: (moves: number) => void;
}

interface CardItem {
  uid: number;
  pairKey: string;
  label: string;
  icon: React.ReactNode;
}

// 10 pairs = 20 cards (+25% harder while remaining comfortable on touch screens)
const PAIR_DEFS = [
  { key: 'lilium', label: 'Lilium', render: () => <LiliumIcon className="h-9 w-9 sm:h-11 sm:w-11" /> },
  { key: 'crystal', label: 'Kristal', render: () => <BlueCrystalIcon className="h-9 w-9 sm:h-11 sm:w-11" /> },
  { key: 'music', label: 'Nota', render: () => <MusicNoteIcon className="h-9 w-9 sm:h-11 sm:w-11" /> },
  { key: 'star', label: 'Yıldız', render: () => <PolarStarIcon className="h-9 w-9 sm:h-11 sm:w-11" /> },
  { key: 'volley', label: 'Voleybol', render: () => <VolleyballIcon className="h-9 w-9 sm:h-11 sm:w-11" /> },
  { key: 'bag', label: 'Butik Çanta', render: () => <BoutiqueBagIcon className="h-9 w-9 sm:h-11 sm:w-11" /> },
  { key: 'gift', label: 'Sürpriz Kutu', render: () => <GiftBoxGlyph className="h-9 w-9 sm:h-11 sm:w-11" /> },
  { key: 'moon', label: 'Hilal', render: () => <Crescent2027Icon className="h-9 w-9 sm:h-11 sm:w-11" /> },
  { key: 'snow', label: 'Kar Tanesi', render: () => <SnowflakeIcon className="h-9 w-9 sm:h-11 sm:w-11" /> },
  { key: 'key', label: 'Altın Anahtar', render: () => <SilverKeyIcon className="h-9 w-9 sm:h-11 sm:w-11" /> },
];

function createShuffledDeck(): CardItem[] {
  const deck: CardItem[] = [];
  let uid = 1;
  for (const def of PAIR_DEFS) {
    deck.push({ uid: uid++, pairKey: def.key, label: def.label, icon: def.render() });
    deck.push({ uid: uid++, pairKey: def.key, label: def.label, icon: def.render() });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function MemoryCards({ onComplete }: MemoryCardsProps) {
  const [cards, setCards] = useState<CardItem[]>(() => createShuffledDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matchedKeys, setMatchedKeys] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [started, setStarted] = useState(false);
  const [locked, setLocked] = useState(false);
  const [showClueReveal, setShowClueReveal] = useState(false);

  const timerRef = useRef<number | null>(null);
  const mismatchRef = useRef<number | null>(null);

  useEffect(() => {
    if (!started || showClueReveal) return;
    timerRef.current = window.setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [started, showClueReveal]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mismatchRef.current) window.clearTimeout(mismatchRef.current);
    };
  }, []);

  const resetDeck = useCallback(() => {
    sound.click();
    if (mismatchRef.current) window.clearTimeout(mismatchRef.current);
    setCards(createShuffledDeck());
    setFlipped([]);
    setMatchedKeys([]);
    setMoves(0);
    setElapsed(0);
    setStarted(false);
    setLocked(false);
    setShowClueReveal(false);
  }, []);

  const handleCardClick = (card: CardItem) => {
    if (locked || showClueReveal) return;
    if (matchedKeys.includes(card.pairKey)) return;
    if (flipped.includes(card.uid)) return;

    if (!started) setStarted(true);
    sound.cardFlip();

    const nextFlipped = [...flipped, card.uid];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const first = cards.find((c) => c.uid === nextFlipped[0]);
      const second = cards.find((c) => c.uid === nextFlipped[1]);
      if (first && second && first.pairKey === second.pairKey) {
        sound.cardMatch();
        const nextMatched = [...matchedKeys, first.pairKey];
        setMatchedKeys(nextMatched);
        setFlipped([]);

        if (nextMatched.length === PAIR_DEFS.length) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          window.setTimeout(() => {
            sound.boxOpen(true);
            setShowClueReveal(true);
          }, 450);
        }
      } else {
        setLocked(true);
        mismatchRef.current = window.setTimeout(() => {
          sound.cardMismatch();
          setFlipped([]);
          setLocked(false);
        }, 620);
      }
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const goalPct = Math.round((matchedKeys.length / PAIR_DEFS.length) * 100);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#f4f8ff] sm:text-4xl">
            Hafıza Kartları
          </h1>
          <p className="mt-1 text-sm text-[#bdd6f2]/85">
            20 karttaki 10 özel çifti eşleştir. Az hamlede ve hızlı bitirmeye çalış!
          </p>
        </div>

        <button
          type="button"
          onClick={resetDeck}
          className="inline-flex min-h-[40px] items-center gap-1.5 self-start rounded-lg border border-[#7cc4fa]/20 bg-[#0d1f42]/80 px-3.5 text-xs font-medium text-[#cfe3f8] hover:bg-[#173265] cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Karıştır</span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#7cc4fa]/14 bg-[#0a1936]/75 px-4 py-3">
          <p className="text-[11px] text-[#9cc6f0]/80">Eşleşme</p>
          <p className="font-mono-num mt-0.5 text-lg font-semibold text-[#f4f8ff]">
            {matchedKeys.length} / {PAIR_DEFS.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#7cc4fa]/14 bg-[#0a1936]/75 px-4 py-3">
          <p className="text-[11px] text-[#9cc6f0]/80">Hamle</p>
          <p className="font-mono-num mt-0.5 text-lg font-semibold text-[#e6c37a]">{moves}</p>
        </div>
        <div className="rounded-xl border border-[#7cc4fa]/14 bg-[#0a1936]/75 px-4 py-3">
          <p className="text-[11px] text-[#9cc6f0]/80">Süre</p>
          <p className="font-mono-num mt-0.5 text-lg font-semibold text-[#9be0ff]">
            {formatTime(elapsed)}
          </p>
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#10264c]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#2c6cc9] via-[#7cc4fa] to-[#e6c37a] transition-all duration-300"
          style={{ width: `${goalPct}%` }}
        />
      </div>

      {/* Responsive 20-card grid: 4x5 mobile, 5x4 desktop so cards remain generous */}
      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5 sm:gap-3">
        {cards.map((card) => {
          const isMatched = matchedKeys.includes(card.pairKey);
          const isFlipped = isMatched || flipped.includes(card.uid);

          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleCardClick(card)}
              disabled={isMatched}
              aria-label={isFlipped ? card.label : 'Kapalı kartı çevir'}
              className="card-scene aspect-[4/5] w-full cursor-pointer sm:aspect-square touch-manipulation"
            >
              <div className={`card-inner h-full w-full ${isFlipped ? 'is-flipped' : ''}`}>
                <div className="card-face flex h-full w-full flex-col items-center justify-center rounded-xl border border-[#7cc4fa]/25 bg-gradient-to-br from-[#163164] to-[#0a1b3d] shadow-md transition-colors hover:border-[#e6c37a]/55">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e6c37a]/30 bg-[#0d224a]/70">
                    <span className="font-display text-lg text-[#e6c37a]">✦</span>
                  </div>
                </div>

                <div
                  className={`card-face card-face-back flex h-full w-full flex-col items-center justify-center gap-1 rounded-xl border p-2 shadow-lg ${
                    isMatched
                      ? 'border-[#e6c37a]/65 bg-gradient-to-br from-[#193b75] to-[#0e2249] shadow-[0_0_24px_rgba(230,195,122,0.25)]'
                      : 'border-[#7cc4fa]/45 bg-gradient-to-br from-[#133063] to-[#0b1c3e]'
                  }`}
                >
                  {card.icon}
                  <span className="text-[10px] font-medium text-[#d4e7fb] sm:text-xs truncate max-w-full">
                    {card.label}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Gentle reminder hint card (does NOT reveal 2027 directly) */}
      {showClueReveal && (
        <div className="rounded-2xl border border-[#e6c37a]/45 bg-gradient-to-br from-[#152e60] to-[#0a1936] p-6 text-center shadow-[0_18px_50px_rgba(0,0,0,0.45)] animate-pop-in">
          <div className="mx-auto mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#f5dfad]">
            <Sparkles className="h-4 w-4" />
            <span>10 Çiftin Tamamı Eşleşti</span>
          </div>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-[#e6f1fc]">
            Şifre koleksiyonundaki 4 kutucuğu 1’den 4’e doğru sırayla birleştirmen final kapısını açmak için yeterli.
          </p>
          <p className="mt-2 font-mono-num text-xs text-[#9cc6f0]/80">
            {moves} hamle · {formatTime(elapsed)}
          </p>
          <button
            type="button"
            onClick={() => {
              sound.click();
              onComplete(moves);
            }}
            className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2c6cc9] to-[#1e56a0] px-7 text-sm font-semibold text-white ring-1 ring-[#93c5fd]/40 hover:-translate-y-0.5 transition-transform cursor-pointer"
          >
            <span>Final Kapısına Geç</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
