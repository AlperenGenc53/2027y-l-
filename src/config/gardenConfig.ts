export type DayNumber = 1 | 2 | 3 | 4;
export type CareTaskId = 'water' | 'soil' | 'leaf' | 'bud';
export type OrnamentId =
  | 'o1_pearl'
  | 'o2_crescent'
  | 'o3_quartz'
  | 'o4_leaf'
  | 'o5_wing'
  | 'o6_star';

export interface OrnamentMeta {
  id: OrnamentId;
  name: string;
  unlockDay: 1 | 2 | 3;
  defaultTheta: number;
  defaultY: number;
}

/**
 * TEK MERKEZLİ YAPILANDIRMA DOSYASI
 *
 * TEST_MODE:
 *   true  -> 4 günlük tüm aşamalar aynı gün içinde beklemeden test edilebilir.
 *   false -> Gerçek 4 günlük zaman kilitli sisteme geçilir (DAY_DURATIONS_HOURS kullanılır).
 */
export const GARDEN_CONFIG = {
  TEST_MODE: false,

  // TEST_MODE: false iken her günden sonraki güne geçiş için gereken bekleme süresi (saat cinsinden)
  DAY_DURATIONS_HOURS: {
    1: 24,
    2: 24,
    3: 24,
  } as Record<1 | 2 | 3, number>,

  // Her gün bakım sonunda kazanılan süsleme ID listesi (Gün 1: 1, Gün 2: 2, Gün 3: 3)
  REWARDS_BY_DAY: {
    1: ['o1_pearl'] as OrnamentId[],
    2: ['o2_crescent', 'o3_quartz'] as OrnamentId[],
    3: ['o4_leaf', 'o5_wing', 'o6_star'] as OrnamentId[],
  },

  // Saksı yüzeyindeki süslemelerin izin verilen yükseklik sınırları (Firestore kurallarıyla uyumlu)
  ORNAMENT_BOUNDS: {
    minY: 0.16,
    maxY: 0.84,
    minTheta: -6.2832,
    maxTheta: 6.2832,
  },

  // Günlerin Türkçe başlıkları
  DAY_TITLES: {
    1: '1. Gün · Filiz',
    2: '2. Gün · Gövde ve Yapraklar',
    3: '3. Gün · Tomurcuklar',
    4: '4. Gün · Büyük Çiçeklenme',
  } as Record<DayNumber, string>,

  // Günlük bakım görevleri
  CARE_TASKS: [
    { id: 'water' as CareTaskId, label: 'Sulama' },
    { id: 'soil' as CareTaskId, label: 'Toprak' },
    { id: 'leaf' as CareTaskId, label: 'Yaprak' },
    { id: 'bud' as CareTaskId, label: 'Tomurcuk' },
  ],

  // 6 özel el işçiliği 3D saksı süslemesi (Firestore anahtarları uyumlu korunur)
  ORNAMENTS: [
    {
      id: 'o1_pearl',
      name: 'İnci Dizisi',
      unlockDay: 1,
      defaultTheta: 1.57,
      defaultY: 0.62,
    },
    {
      id: 'o2_crescent',
      name: 'Beyaz ve Pembe Çiçek',
      unlockDay: 2,
      defaultTheta: 0.95,
      defaultY: 0.56,
    },
    {
      id: 'o3_quartz',
      name: 'Kristal Taşlar',
      unlockDay: 2,
      defaultTheta: 2.18,
      defaultY: 0.54,
    },
    {
      id: 'o4_leaf',
      name: 'Altın Sarmaşık',
      unlockDay: 3,
      defaultTheta: 0.15,
      defaultY: 0.58,
    },
    {
      id: 'o5_wing',
      name: 'Zarif Kelebek',
      unlockDay: 3,
      defaultTheta: 2.95,
      defaultY: 0.60,
    },
    {
      id: 'o6_star',
      name: 'Işıklı Yıldız',
      unlockDay: 3,
      defaultTheta: -1.57,
      defaultY: 0.57,
    },
  ] as OrnamentMeta[],

  // Tek ana gövdede açacak lilyum çiçek sayısı
  BLOOM_COUNT: 7,

  // 4. gün büyük açılış animasyonunun toplam süresi (saniye)
  FINALE_DURATION_SEC: 14.5,
};

export const ORNAMENT_IDS: OrnamentId[] = GARDEN_CONFIG.ORNAMENTS.map((o) => o.id);

export function getTodayUtcKey(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getEarnedCountForDay(day: DayNumber): number {
  let count = 0;
  if (day >= 2) count += GARDEN_CONFIG.REWARDS_BY_DAY[1].length;
  if (day >= 3) count += GARDEN_CONFIG.REWARDS_BY_DAY[2].length;
  if (day >= 4) count += GARDEN_CONFIG.REWARDS_BY_DAY[3].length;
  return count;
}
