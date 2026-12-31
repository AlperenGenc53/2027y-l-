// LocalStorage persistence layer (no backend required)

export interface SavedProgress {
  completedMissions: number[];
  collectedDigitMissions: number[]; // subset of [1, 2, 3, 4] — prevents duplicates
  soundEnabled: boolean;
  volume: number; // 0..1
  finaleSeen: boolean;
  bestRhythmScore: number;
  bestBalloonScore: number;
  bestMemoryMoves: number | null;
}

const STORAGE_KEY = 'narin_2027_progress_v3';

export const DEFAULT_PROGRESS: SavedProgress = {
  completedMissions: [],
  collectedDigitMissions: [],
  soundEnabled: true,
  volume: 0.75,
  finaleSeen: false,
  bestRhythmScore: 0,
  bestBalloonScore: 0,
  bestMemoryMoves: null,
};

export function loadProgress(): SavedProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      completedMissions: Array.isArray(parsed.completedMissions)
        ? Array.from(new Set(parsed.completedMissions.filter((n) => typeof n === 'number' && n >= 1 && n <= 7)))
        : [],
      collectedDigitMissions: Array.isArray(parsed.collectedDigitMissions)
        ? Array.from(new Set(parsed.collectedDigitMissions.filter((n) => typeof n === 'number' && n >= 1 && n <= 4))).sort((a, b) => a - b)
        : [],
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : 0.75,
      finaleSeen: Boolean(parsed.finaleSeen),
      bestRhythmScore: typeof parsed.bestRhythmScore === 'number' ? parsed.bestRhythmScore : 0,
      bestBalloonScore: typeof parsed.bestBalloonScore === 'number' ? parsed.bestBalloonScore : 0,
      bestMemoryMoves: typeof parsed.bestMemoryMoves === 'number' ? parsed.bestMemoryMoves : null,
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: SavedProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function clearProgress(): SavedProgress {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore errors
  }
  return { ...DEFAULT_PROGRESS };
}

export function isMissionUnlocked(missionId: number, completedMissions: number[]): boolean {
  if (missionId === 1) return true;
  return completedMissions.includes(missionId - 1);
}
