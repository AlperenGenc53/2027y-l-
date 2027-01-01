import type { CareTaskId, DayNumber, OrnamentId } from '../config/gardenConfig';

export interface OrnamentPlacement {
  earned: boolean;
  placed: boolean;
  theta: number;
  y: number;
}

export type OrnamentsMap = Record<OrnamentId, OrnamentPlacement>;

export type DayTasksMap = Record<CareTaskId, boolean>;

export type DayCompletedMap = Record<'1' | '2' | '3' | '4', boolean>;

export interface GardenState {
  version: 1;
  ownerId: string;
  currentDay: DayNumber;
  growthStage: DayNumber;
  dayStartedAt: number | null;
  dayCompletedAt: number | null;
  lastWateredDayKey: string;
  dayTasks: DayTasksMap;
  dayCompleted: DayCompletedMap;
  bloomPlayed: boolean;
  ornaments: OrnamentsMap;
  createdAt: number;
  updatedAt: number;
}
