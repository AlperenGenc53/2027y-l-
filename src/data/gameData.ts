// Shared game data, mission metadata, and hidden passcode digit rewards

export type Screen =
  | 'landing'
  | 'hub'
  | 'mission'
  | 'finale';

export interface PasscodeDigitDef {
  position: number; // 1..4
  missionId: number; // 1..4
  digit: string; // '2', '0', '2', '7'
}

export interface MissionMeta {
  id: number;
  title: string;
  subtitle: string;
  duration: string;
  goalLabel: string;
  completeMessage: string;
  personalNote: string;
  rewardDigit?: string;
  hintOnlyText?: string;
}

// Final passcode is strictly and exclusively "2027"
// Collected sequentially across missions 1 -> 4: 2, 0, 2, 7
export const FINAL_PASSCODE = '2027';

export const PASSCODE_SLOTS: PasscodeDigitDef[] = [
  { position: 1, missionId: 1, digit: '2' },
  { position: 2, missionId: 2, digit: '0' },
  { position: 3, missionId: 3, digit: '2' },
  { position: 4, missionId: 4, digit: '7' },
];

export const MISSIONS: MissionMeta[] = [
  {
    id: 1,
    title: 'Gizli Lilium Çiçekleri',
    subtitle: 'Alacakaranlık bahçesinde daha iyi gizlenmiş 12 Lilium çiçeğini bul.',
    duration: 'Keşif',
    goalLabel: '12 çiçek',
    completeMessage: 'Harika gözlerin var Narin. Bahçedeki 12 Liliumun hepsi ışık saçtı.',
    personalNote: 'Yeni yılın da en sevdiğin çiçekler kadar sakin ve güzel geçsin.',
    rewardDigit: '2',
  },
  {
    id: 2,
    title: 'Yılbaşı Ritim Oyunu',
    subtitle: 'Yılbaşı melodisinin ritmine uyarak akan notaları yakala.',
    duration: 'Ritim',
    goalLabel: '2.000 puan',
    completeMessage: 'Müzikle uyumun harikaydı. Hızlı bölümde bile ritmi hiç kaçırmadın.',
    personalNote: 'Yeni yılda hep keyifle dinleyeceğin neşeli melodiler denk gelsin.',
    rewardDigit: '0',
  },
  {
    id: 3,
    title: 'Gizemli Kutular',
    subtitle: '9 özel kutudan en az 7 tanesini açıp nadir sürprizleri keşfet.',
    duration: 'Sürpriz',
    goalLabel: '7 kutu',
    completeMessage: 'Bütün güzel sürprizler ortaya çıktı, koleksiyonun tamamlandı.',
    personalNote: 'Beklenmedik güzel anlar ve sevindiren küçük sürprizler bol olsun.',
    rewardDigit: '2',
  },
  {
    id: 4,
    title: 'Balon Patlatma',
    subtitle: '50 saniye dolmadan renkli balonları ve yıldız hedefleri patlat.',
    duration: '50 sn',
    goalLabel: '400 puan',
    completeMessage: 'Reflekslerin çok keskindir demiştim, hedefi rahatça geçtin.',
    personalNote: 'Enerjin ve voleybol sahasındaki hızın hep seninle kalsın.',
    rewardDigit: '7',
  },
  {
    id: 5,
    title: 'Doğru Kapıyı Bul',
    subtitle: 'Düşündürücü ipuçlarını çözerek 5 farklı odadan doğru kapıyla geç.',
    duration: 'Bulmaca',
    goalLabel: '5 oda',
    completeMessage: 'Beş odanın tamamını çözdün, final yolun artık neredeyse açık.',
    personalNote: 'Karşına çıkan her yeni kapı hep güzel haberlere açılsın.',
    hintOnlyText: 'Küçük hatırlatma: İlk dört görevden topladığın rakamları sırayla okuduğunda tanıdık bir yıl ortaya çıkacak.',
  },
  {
    id: 6,
    title: 'Hafıza Kartları',
    subtitle: '20 karttaki 10 özel çifti eşleştir ve son hazırlığı tamamla.',
    duration: 'Hafıza',
    goalLabel: '10 çift',
    completeMessage: 'On çiftin tamamı eşleşti. Artık gizli final kapısının önündesin.',
    personalNote: 'Güzel anılar hafızada kalsın, yeni yıl daha güzellerini getirsin.',
    hintOnlyText: 'Şifre koleksiyonundaki 4 kutucuğu 1’den 4’e doğru sırayla birleştirmen final kapısını açmak için yeterli.',
  },
  {
    id: 7,
    title: 'Gizli Final Şifresi',
    subtitle: 'Koleksiyonundaki 4 rakamı sırayla gir ve final kapısını aç.',
    duration: 'Final',
    goalLabel: '4 rakam',
    completeMessage: 'Kapı açıldı. Yeni yıl kutlaması başlamak üzere.',
    personalNote: 'Güzel bir başlangıç zamanı.',
  },
];
