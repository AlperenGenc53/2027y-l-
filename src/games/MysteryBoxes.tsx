import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  BlueCrystalIcon,
  BoutiqueBagIcon,
  Crescent2027Icon,
  LiliumIcon,
  MusicNoteIcon,
  PolarStarIcon,
  SilverKeyIcon,
  SnowflakeIcon,
  VolleyballIcon,
  WinterWreathIcon,
} from '../components/SvgIcons';
import { sound } from '../utils/sound';

interface MysteryBoxesProps {
  onComplete: () => void;
}

type BoxAnimType = 'flip' | 'split' | 'spin' | 'launch' | 'tilt' | 'halo';

interface BoxDef {
  id: number;
  name: string;
  bodyGradient: string;
  lidColor: string;
  ribbonColor: string;
  borderColor: string;
  animType: BoxAnimType;
  rarity: 'Standart' | 'Özel' | 'Nadir';
  surpriseTitle: string;
  surpriseDesc: string;
  icon: React.ReactNode;
}

// 9 distinct boxes; only 2 are Nadir; player must open 7 to complete
const BOXES: BoxDef[] = [
  {
    id: 1,
    name: 'Lacivert Kadife Kutu',
    bodyGradient: 'from-[#1b3668] to-[#0d1f42]',
    lidColor: '#254a8a',
    ribbonColor: '#e6c37a',
    borderColor: 'border-[#7cc4fa]/30',
    animType: 'flip',
    rarity: 'Standart',
    surpriseTitle: 'Gece Yıldızı',
    surpriseDesc: 'Yeni yılda yolunu aydınlatacak parlak bir kutup yıldızı.',
    icon: <PolarStarIcon className="h-12 w-12" />,
  },
  {
    id: 2,
    name: 'Buz Kristali Sandık',
    bodyGradient: 'from-[#28649f] to-[#123359]',
    lidColor: '#4e9be0',
    ribbonColor: '#e8f5ff',
    borderColor: 'border-[#bae6fd]/35',
    animType: 'split',
    rarity: 'Standart',
    surpriseTitle: 'Kar Tanesi',
    surpriseDesc: 'Mavi kış gecesinin zarif ve eşsiz kristal sembolü.',
    icon: <SnowflakeIcon className="h-12 w-12" />,
  },
  {
    id: 3,
    name: 'Melodi Kutusu',
    bodyGradient: 'from-[#1e40af] to-[#0f2557]',
    lidColor: '#3b82f6',
    ribbonColor: '#f3d89b',
    borderColor: 'border-[#93c5fd]/35',
    animType: 'tilt',
    rarity: 'Özel',
    surpriseTitle: 'Altın Nota',
    surpriseDesc: 'Kulaklık takıp keyifle dinlenecek yeni çalma listeleri için.',
    icon: <MusicNoteIcon className="h-12 w-12" />,
  },
  {
    id: 4,
    name: 'Spor Ruhu Silindiri',
    bodyGradient: 'from-[#173e72] to-[#0b1f3d]',
    lidColor: '#2767b0',
    ribbonColor: '#e6c37a',
    borderColor: 'border-[#7cc4fa]/35',
    animType: 'launch',
    rarity: 'Özel',
    surpriseTitle: 'Şanslı Voleybol Topu',
    surpriseDesc: 'Yeni maçlara güzel sayılar ve bol eğlence getirsin.',
    icon: <VolleyballIcon className="h-12 w-12" />,
  },
  {
    id: 5,
    name: 'Safir Mücevher Kutusu',
    bodyGradient: 'from-[#1f497f] to-[#0d2244]',
    lidColor: '#3874bd',
    ribbonColor: '#f5e2b3',
    borderColor: 'border-[#e6c37a]/45',
    animType: 'halo',
    rarity: 'Nadir',
    surpriseTitle: 'Nadir Safir Kristal',
    surpriseDesc: 'Kutuların yalnızca ikisinden çıkan nadir mavi kristal.',
    icon: <BlueCrystalIcon className="h-12 w-12" />,
  },
  {
    id: 6,
    name: 'Butik Şeritli Paket',
    bodyGradient: 'from-[#1f3b70] to-[#101e40]',
    lidColor: '#3463ad',
    ribbonColor: '#d9ecff',
    borderColor: 'border-[#a5d8ff]/35',
    animType: 'spin',
    rarity: 'Standart',
    surpriseTitle: 'Mavi Alışveriş Çantası',
    surpriseDesc: 'Keyifli vitrin gezileri ve güzel seçimler için küçük bir simge.',
    icon: <BoutiqueBagIcon className="h-12 w-12" />,
  },
  {
    id: 7,
    name: 'Kış Çelengi Kutusu',
    bodyGradient: 'from-[#1a3c6b] to-[#0c1d38]',
    lidColor: '#2e66a8',
    ribbonColor: '#e6c37a',
    borderColor: 'border-[#93c5fd]/30',
    animType: 'flip',
    rarity: 'Standart',
    surpriseTitle: 'Mavi Yılbaşı Çelengi',
    surpriseDesc: 'Yeni yıl akşamına sıcaklık katan zarif bir dekor.',
    icon: <WinterWreathIcon className="h-12 w-12" />,
  },
  {
    id: 8,
    name: 'Gümüş Mühürlü Paket',
    bodyGradient: 'from-[#153564] to-[#0a1b38]',
    lidColor: '#3b6ea5',
    ribbonColor: '#e0f2fe',
    borderColor: 'border-[#7cc4fa]/30',
    animType: 'launch',
    rarity: 'Özel',
    surpriseTitle: 'Altın Anahtar',
    surpriseDesc: 'Güzel kapılar ve yepyeni başlangıçlar için uğurlu sembol.',
    icon: <SilverKeyIcon className="h-12 w-12" />,
  },
  {
    id: 9,
    name: 'Ay Işığı Lilium Kutusu',
    bodyGradient: 'from-[#224c8c] to-[#0f2347]',
    lidColor: '#6aaee8',
    ribbonColor: '#f6dfa4',
    borderColor: 'border-[#e6c37a]/45',
    animType: 'halo',
    rarity: 'Nadir',
    surpriseTitle: 'Nadir Beyaz Lilium',
    surpriseDesc: 'Koleksiyonun en değerli parçası; zarif, sakin ve parlak.',
    icon: <LiliumIcon className="h-12 w-12" />,
  },
];

const REQUIRED_OPENS = 7;

export function MysteryBoxes({ onComplete }: MysteryBoxesProps) {
  const [openedIds, setOpenedIds] = useState<number[]>([]);
  const [lastOpened, setLastOpened] = useState<BoxDef | null>(null);

  const openBox = (box: BoxDef) => {
    if (openedIds.includes(box.id)) {
      setLastOpened(box);
      return;
    }
    sound.boxOpen(box.rarity === 'Nadir');
    const next = [...openedIds, box.id];
    setOpenedIds(next);
    setLastOpened(box);
  };

  const rareCount = BOXES.filter((b) => b.rarity === 'Nadir' && openedIds.includes(b.id)).length;
  const canFinish = openedIds.length >= REQUIRED_OPENS;
  const progressPct = Math.min(100, Math.round((openedIds.length / REQUIRED_OPENS) * 100));

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#f4f8ff] sm:text-4xl">
            Gizemli Kutular
          </h1>
          <p className="mt-1 text-sm text-[#bdd6f2]/85">
            9 kutudan en az {REQUIRED_OPENS} tanesini aç. İçlerinde sadece 2 adet nadir ödül saklı!
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono-num text-xs text-[#9cc6f0]">
            Nadir: {rareCount}/2
          </span>
          <span className="font-mono-num text-sm font-semibold text-[#f7e5b7]">
            {openedIds.length} / {REQUIRED_OPENS}
          </span>
          {canFinish && (
            <button
              type="button"
              onClick={() => {
                sound.click();
                onComplete();
              }}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2c6cc9] to-[#1e56a0] px-4 text-sm font-semibold text-white ring-1 ring-[#93c5fd]/40 transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
            >
              <span>Görevi Tamamla</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Slim progress bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#10264c]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#2c6cc9] via-[#7cc4fa] to-[#e6c37a] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* 3x3 Grid of 9 unique boxes */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4">
        {BOXES.map((box) => {
          const isOpen = openedIds.includes(box.id);
          const isRare = box.rarity === 'Nadir';

          return (
            <button
              key={box.id}
              type="button"
              onClick={() => openBox(box)}
              className={`group relative flex min-h-[168px] flex-col items-center justify-between overflow-hidden rounded-2xl border p-3.5 text-center transition-all duration-300 cursor-pointer sm:min-h-[188px] sm:p-4 ${
                isOpen
                  ? isRare
                    ? 'border-[#e6c37a]/60 bg-[#132c59]/90 shadow-[0_0_28px_rgba(230,195,122,0.25)]'
                    : 'border-[#7cc4fa]/35 bg-[#0e2349]/85'
                  : `${box.borderColor} bg-[#091833]/80 hover:-translate-y-1 hover:border-[#93c5fd]/60`
              }`}
            >
              {isOpen && (
                <div
                  className={`pointer-events-none absolute inset-0 ${
                    isRare
                      ? 'bg-[radial-gradient(circle_at_50%_40%,rgba(230,195,122,0.26),transparent_65%)]'
                      : 'bg-[radial-gradient(circle_at_50%_40%,rgba(124,196,250,0.2),transparent_65%)]'
                  }`}
                />
              )}

              <div className="relative flex h-24 w-full items-center justify-center sm:h-28">
                {!isOpen ? (
                  <div
                    className={`relative flex h-16 w-20 items-center justify-center transition-transform duration-300 group-hover:scale-105 ${
                      box.animType === 'tilt' ? 'group-hover:-rotate-3' : ''
                    } ${box.animType === 'spin' ? 'group-hover:rotate-3' : ''}`}
                  >
                    <div
                      className={`absolute bottom-0 h-12 w-[72px] rounded-md bg-gradient-to-b ${box.bodyGradient} border border-white/15 shadow-xl`}
                    >
                      <div
                        className="absolute inset-y-0 left-1/2 w-2.5 -translate-x-1/2 opacity-90"
                        style={{ backgroundColor: box.ribbonColor }}
                      />
                      <div
                        className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 opacity-85"
                        style={{ backgroundColor: box.ribbonColor }}
                      />
                    </div>
                    <div
                      className="absolute bottom-[43px] h-4 w-[80px] rounded-sm border border-white/25 shadow-md"
                      style={{ backgroundColor: box.lidColor }}
                    >
                      <div
                        className="absolute inset-y-0 left-1/2 w-3 -translate-x-1/2"
                        style={{ backgroundColor: box.ribbonColor }}
                      />
                      <div className="absolute -top-2.5 left-1/2 flex -translate-x-1/2 gap-0.5">
                        <span
                          className="h-3 w-3.5 rounded-full -rotate-20 border border-black/15"
                          style={{ backgroundColor: box.ribbonColor }}
                        />
                        <span
                          className="h-3 w-3.5 rounded-full rotate-20 border border-black/15"
                          style={{ backgroundColor: box.ribbonColor }}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="relative flex h-20 w-20 items-center justify-center">
                    <span
                      className="pointer-events-none absolute -top-2 h-2.5 w-14 rounded-sm opacity-60"
                      style={{
                        backgroundColor: box.lidColor,
                        animation:
                          box.animType === 'launch'
                            ? 'box-lid-launch 0.65s ease-out forwards'
                            : box.animType === 'halo'
                              ? 'box-halo-lift 0.7s ease-out forwards'
                              : 'box-lid-flip 0.55s ease-out forwards',
                      }}
                    />
                    <div style={{ animation: 'surprise-rise 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}>
                      {box.icon}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative w-full">
                <p className="text-xs font-semibold text-[#f4f8ff] truncate sm:text-sm">
                  {isOpen ? box.surpriseTitle : box.name}
                </p>
                <p className={`mt-0.5 text-[11px] ${isOpen && isRare ? 'text-[#f7e5b7]' : 'text-[#9cc6f0]/75'}`}>
                  {isOpen ? box.rarity : 'Açmak için dokun'}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Surprise detail tray */}
      <div className="min-h-[76px] rounded-2xl border border-[#7cc4fa]/15 bg-[#0a1936]/75 px-5 py-3.5 flex items-center gap-4">
        {lastOpened ? (
          <>
            <div className="shrink-0">{lastOpened.icon}</div>
            <div>
              <p className="text-xs font-medium text-[#e6c37a]">
                {lastOpened.name} · {lastOpened.rarity}
              </p>
              <p className="font-display text-xl font-semibold text-[#f4f8ff] sm:text-2xl">
                {lastOpened.surpriseTitle}
              </p>
              <p className="text-xs text-[#c7ddf5]/85 sm:text-sm">{lastOpened.surpriseDesc}</p>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3 text-sm text-[#a9cff5]/80">
            <Crescent2027Icon className="h-8 w-8 shrink-0 opacity-75" />
            <span>İlk sürprizi görmek için 9 kutudan birini seç.</span>
          </div>
        )}
      </div>
    </div>
  );
}
