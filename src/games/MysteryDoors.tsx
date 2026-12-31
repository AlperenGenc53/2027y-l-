import { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import hallwayBg from '../assets/images/mystery_room_doors_1798749637433.jpg';
import {
  BlueCrystalIcon,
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

interface MysteryDoorsProps {
  onComplete: () => void;
}

interface DoorOption {
  id: string;
  title: string;
  materialClass: string;
  borderColor: string;
  knobColor: string;
  emblem: React.ReactNode;
  wrongNote: string;
  extraHint?: string;
}

interface RoomStage {
  roomNumber: number;
  title: string;
  riddle: string;
  correctDoorId: string;
  doors: DoorOption[];
}

// 5 distinct rooms with more thoughtful riddles
const ROOMS: RoomStage[] = [
  {
    roomNumber: 1,
    title: 'Oda 1 · Melodi Koridoru',
    riddle: 'İpucu: Göze görünmez, elde tutulmaz; ama doğru zamana denk gelince ruhu hemen hafifletir.',
    correctDoorId: 'melody',
    doors: [
      {
        id: 'star',
        title: 'Yıldızlı Kapı',
        materialClass: 'from-[#16305f] to-[#0a1834]',
        borderColor: '#7cc4fa',
        knobColor: '#dbeafe',
        emblem: <PolarStarIcon className="h-12 w-12" />,
        wrongNote: 'Yükseklerde parlıyor ama sessiz bir oda.',
        extraHint: 'Ek ipucu: Kulaklarınla takip edebileceğin sembolü seç.',
      },
      {
        id: 'melody',
        title: 'Notalı Kapı',
        materialClass: 'from-[#1e407a] to-[#0e2146]',
        borderColor: '#e6c37a',
        knobColor: '#f5dfad',
        emblem: <MusicNoteIcon className="h-12 w-12" />,
        wrongNote: '',
      },
      {
        id: 'crystal',
        title: 'Kristal Kapı',
        materialClass: 'from-[#1d5488] to-[#0c2647]',
        borderColor: '#9fd7ff',
        knobColor: '#e0f2fe',
        emblem: <BlueCrystalIcon className="h-12 w-12" />,
        wrongNote: 'Soğuk ışığı göz alıyor ama elde tutulur bir taş bu.',
        extraHint: 'Ek ipucu: Şarkıların yazıldığı işarete dokun.',
      },
    ],
  },
  {
    roomNumber: 2,
    title: 'Oda 2 · Bahçe Geçidi',
    riddle: 'İpucu: Ne gökyüzünden düşer ne de sahada zıplar; geceyi zarifçe açan canlı bir kokuyu taşır.',
    correctDoorId: 'lily',
    doors: [
      {
        id: 'lily',
        title: 'Lilium Kapısı',
        materialClass: 'from-[#1d4375] to-[#0c203e]',
        borderColor: '#cfe7ff',
        knobColor: '#f5dfad',
        emblem: <LiliumIcon className="h-12 w-12" />,
        wrongNote: '',
      },
      {
        id: 'snow',
        title: 'Kış Kristali Kapısı',
        materialClass: 'from-[#142a56] to-[#08152e]',
        borderColor: '#bae6fd',
        knobColor: '#e0f2fe',
        emblem: <SnowflakeIcon className="h-12 w-12" />,
        wrongNote: 'Bu gökyüzünden sessizce düşer, bahçe kokusu başka tarafta.',
        extraHint: 'Ek ipucu: Canlı ve yapraklı çiçeği taşıyan kapıyı seç.',
      },
      {
        id: 'volley',
        title: 'Saha Kapısı',
        materialClass: 'from-[#1f4e8f] to-[#0f264f]',
        borderColor: '#93c5fd',
        knobColor: '#f7e5b7',
        emblem: <VolleyballIcon className="h-12 w-12" />,
        wrongNote: 'Harika bir maç sahası ama aradığımız canlı koku burada değil.',
        extraHint: 'Ek ipucu: Soldaki çiçek motifli kapı doğru geçit.',
      },
    ],
  },
  {
    roomNumber: 3,
    title: 'Oda 3 · Yıldız Kulesi',
    riddle: 'İpucu: Üçü de parlar; fakat bunlardan sadece biri kuzeyi gösterir ve yönünü kaybetmene izin vermez.',
    correctDoorId: 'northstar',
    doors: [
      {
        id: 'wreath',
        title: 'Çelenk Kapısı',
        materialClass: 'from-[#1b4a82] to-[#0b2345]',
        borderColor: '#7cc4fa',
        knobColor: '#dbeafe',
        emblem: <WinterWreathIcon className="h-12 w-12" />,
        wrongNote: 'Güzel bir süs ama yol göstermek için değil.',
        extraHint: 'Ek ipucu: Gökyüzünde yön gösteren sivri ışığa bak.',
      },
      {
        id: 'northstar',
        title: 'Kutup Yıldızı Kapısı',
        materialClass: 'from-[#1f4580] to-[#0d2045]',
        borderColor: '#f5dfad',
        knobColor: '#f7e5b7',
        emblem: <PolarStarIcon className="h-12 w-12" />,
        wrongNote: '',
      },
      {
        id: 'key',
        title: 'Anahtar Kapısı',
        materialClass: 'from-[#163466] to-[#0a1a38]',
        borderColor: '#e6c37a',
        knobColor: '#f5dfad',
        emblem: <SilverKeyIcon className="h-12 w-12" />,
        wrongNote: 'Kilidi açar ama kuzeyi göstermez.',
        extraHint: 'Ek ipucu: Ortadaki parlak yıldızlı kapı doğru.',
      },
    ],
  },
  {
    roomNumber: 4,
    title: 'Oda 4 · Kristal Galeri',
    riddle: 'İpucu: Altısı eşit köşelidir ama hiçbiri diğerinin aynısı değildir; sıcak bir dokunuşta hemen erir.',
    correctDoorId: 'snowflake',
    doors: [
      {
        id: 'gem',
        title: 'Safir Kapısı',
        materialClass: 'from-[#183f78] to-[#0b1f40]',
        borderColor: '#93c5fd',
        knobColor: '#dbeafe',
        emblem: <BlueCrystalIcon className="h-12 w-12" />,
        wrongNote: 'Sert ve kalıcıdır; sıcaklıkla erimez.',
        extraHint: 'Ek ipucu: Kışın pencere kenarına konan beyaz deseni bul.',
      },
      {
        id: 'moon',
        title: 'Hilal Kapısı',
        materialClass: 'from-[#142e5d] to-[#081733]',
        borderColor: '#e6c37a',
        knobColor: '#f7e5b7',
        emblem: <Crescent2027Icon className="h-12 w-12" />,
        wrongNote: 'Geceyi aydınlatır ama dokununca erimez.',
        extraHint: 'Ek ipucu: Sağdaki narin kış kristali doğru kapı.',
      },
      {
        id: 'snowflake',
        title: 'Kar Tanesi Kapısı',
        materialClass: 'from-[#22528f] to-[#0c2345]',
        borderColor: '#bae6fd',
        knobColor: '#f4f8ff',
        emblem: <SnowflakeIcon className="h-12 w-12" />,
        wrongNote: '',
      },
    ],
  },
  {
    roomNumber: 5,
    title: 'Oda 5 · Geceyarısı Salonu',
    riddle: 'İpucu: Dolunay olmaya henüz hazırlanıyor; yanındaki küçük yıldızla geceye yeni bir sayfa açıyor.',
    correctDoorId: 'newyear',
    doors: [
      {
        id: 'note2',
        title: 'Ritim Kapısı',
        materialClass: 'from-[#143063] to-[#0a1836]',
        borderColor: '#a5d8ff',
        knobColor: '#f3d89b',
        emblem: <MusicNoteIcon className="h-12 w-12" />,
        wrongNote: 'Birinci odanın yankısı güzel ama son geçiş burası değil.',
        extraHint: 'Ek ipucu: Ayın ince yay biçimini taşıyan kapıya dokun.',
      },
      {
        id: 'newyear',
        title: 'Hilal Kapısı',
        materialClass: 'from-[#224782] to-[#0f2144]',
        borderColor: '#e6c37a',
        knobColor: '#f7e5b7',
        emblem: <Crescent2027Icon className="h-12 w-12" />,
        wrongNote: '',
      },
      {
        id: 'wreath2',
        title: 'Yılbaşı Çelengi Kapısı',
        materialClass: 'from-[#1b467a] to-[#0b2140]',
        borderColor: '#7cc4fa',
        knobColor: '#dbeafe',
        emblem: <WinterWreathIcon className="h-12 w-12" />,
        wrongNote: 'Hoş bir karşılama ama dolunaya hazırlanan ay başka kapıda.',
        extraHint: 'Ek ipucu: Ortadaki hilal ve yıldız kapısı çıkışı açar.',
      },
    ],
  },
];

export function MysteryDoors({ onComplete }: MysteryDoorsProps) {
  const [stageIndex, setStageIndex] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [extraHint, setExtraHint] = useState<string | null>(null);
  const [openedCorrect, setOpenedCorrect] = useState<string | null>(null);
  const [shakingId, setShakingId] = useState<string | null>(null);

  const stage = ROOMS[stageIndex];

  const handleChoose = (door: DoorOption) => {
    if (openedCorrect) return;

    if (door.id === stage.correctDoorId) {
      sound.doorOpen();
      setOpenedCorrect(door.id);
      setMessage('Doğru kapı açıldı!');
      setExtraHint(null);
      window.setTimeout(() => {
        if (stageIndex < ROOMS.length - 1) {
          setStageIndex((prev) => prev + 1);
          setWrongIds([]);
          setOpenedCorrect(null);
          setMessage(null);
          setExtraHint(null);
        } else {
          onComplete();
        }
      }, 900);
    } else {
      sound.doorWrong();
      setShakingId(door.id);
      if (!wrongIds.includes(door.id)) {
        setWrongIds((prev) => [...prev, door.id]);
      }
      setMessage(door.wrongNote);
      if (door.extraHint) setExtraHint(door.extraHint);
      window.setTimeout(() => setShakingId(null), 460);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono-num text-xs text-[#e6c37a]">
            {stage.title} · {stageIndex + 1} / {ROOMS.length}
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold text-[#f4f8ff] sm:text-4xl">
            Doğru Kapıyı Bul
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          {ROOMS.map((r, i) => (
            <span
              key={r.roomNumber}
              className={`h-2 w-7 rounded-full transition-colors duration-300 ${
                i < stageIndex
                  ? 'bg-[#7cc4fa]'
                  : i === stageIndex
                    ? 'bg-[#e6c37a]'
                    : 'bg-[#17305c]'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-[#7cc4fa]/18 bg-[#0a1936]/80 px-5 py-4">
        <p className="text-sm leading-relaxed text-[#e6f1fc] sm:text-[15px]">
          {stage.riddle}
        </p>
        {extraHint && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#f5dfad] animate-fade-in">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>{extraHint}</span>
          </p>
        )}
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-[#7cc4fa]/22 bg-[#07152e] shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
        <img
          src={hallwayBg}
          alt="Mavi ışıklı koridor"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060e21]/50 via-[#060e21]/25 to-[#060e21]/80" />

        <div className="relative z-10 grid grid-cols-1 gap-4 p-5 sm:grid-cols-3 sm:gap-6 sm:p-8 lg:p-10">
          {stage.doors.map((door) => {
            const isWrong = wrongIds.includes(door.id);
            const isCorrectOpen = openedCorrect === door.id;
            const isShaking = shakingId === door.id;

            return (
              <button
                key={door.id}
                type="button"
                disabled={Boolean(openedCorrect)}
                onClick={() => handleChoose(door)}
                className={`group relative flex min-h-[205px] flex-col items-center justify-between overflow-hidden rounded-t-[60px] rounded-b-xl border-2 bg-gradient-to-b p-5 transition-all duration-300 cursor-pointer sm:min-h-[265px] ${
                  door.materialClass
                } ${isShaking ? 'animate-shake' : ''} ${
                  isCorrectOpen
                    ? 'scale-[1.03] border-[#f7e5b7] shadow-[0_0_50px_rgba(230,195,122,0.5)]'
                    : isWrong
                      ? 'opacity-50 border-rose-300/40'
                      : 'hover:-translate-y-1 hover:shadow-[0_14px_34px_rgba(0,0,0,0.5)]'
                }`}
                style={{
                  borderColor: isCorrectOpen
                    ? '#f7e5b7'
                    : isWrong
                      ? 'rgba(253,164,175,0.4)'
                      : door.borderColor,
                }}
              >
                {isCorrectOpen && (
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(247,229,183,0.65),rgba(124,196,250,0.28)_55%,transparent_80%)] animate-fade-in" />
                )}

                <div className="pointer-events-none absolute inset-3 rounded-t-[48px] rounded-b-md border border-white/12" />

                <span className="relative mt-4 flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-[#061126]/55 transition-transform duration-300 group-hover:scale-110">
                  {door.emblem}
                </span>

                <span
                  className="pointer-events-none absolute right-6 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full shadow-md"
                  style={{ backgroundColor: door.knobColor }}
                />

                <div className="relative mt-auto pt-4 text-center">
                  <p className="font-display text-xl font-semibold text-[#f4f8ff] sm:text-2xl">
                    {door.title}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#b9dcfb]/80">
                    {isCorrectOpen ? (
                      <>
                        <span>Açıldı</span>
                        <ArrowRight className="h-3 w-3" />
                      </>
                    ) : isWrong ? (
                      <span>Denedin</span>
                    ) : (
                      <span>Seçmek için dokun</span>
                    )}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-[44px] rounded-xl border border-[#7cc4fa]/12 bg-[#0a1936]/70 px-4 py-3 text-center text-sm text-[#d4e7fb]">
        {message ?? `Üç kapıdan sadece biri doğru (${stageIndex + 1}/${ROOMS.length}).`}
      </div>
    </div>
  );
}
