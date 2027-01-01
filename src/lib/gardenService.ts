import {
  GARDEN_CONFIG,
  ORNAMENT_IDS,
  type CareTaskId,
  type DayNumber,
  type OrnamentId,
} from '../config/gardenConfig';
import type { GardenState, OrnamentPlacement, OrnamentsMap } from '../types/garden';

export const GARDEN_STORAGE_KEY = 'lilyum_bahcem_state_v1';
const GARDEN_BACKUP_KEY = 'lilyum_bahcem_state_backup_v1';
const IDB_NAME = 'lilyum_bahcem_db';
const IDB_VERSION = 1;
const IDB_STORE = 'garden';
const IDB_RECORD_KEY = 'active_garden';
const DAY_KEY_REGEX = /^(|[0-9]{4}-[0-9]{2}-[0-9]{2})$/;

// Monotonic clock anchored to HTTP Date header when available, with safe Date.now() fallback
let clockAnchorMs = Date.now();
let clockAnchorPerf = typeof performance !== 'undefined' ? performance.now() : 0;
let clockSynced = false;

export async function syncServerClock(): Promise<number> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return getNowMs();
  }
  try {
    const res = await fetch(`${window.location.origin}/?clock=${Date.now()}`, {
      method: 'HEAD',
      cache: 'no-store',
    });
    const dateHeader = res.headers.get('date');
    if (dateHeader) {
      const parsed = Date.parse(dateHeader);
      if (Number.isFinite(parsed)) {
        clockAnchorMs = parsed;
        clockAnchorPerf = typeof performance !== 'undefined' ? performance.now() : 0;
        clockSynced = true;
        return parsed;
      }
    }
  } catch {
    // Offline or blocked HEAD request — keep local clock
  }
  return getNowMs();
}

export function getNowMs(): number {
  if (!clockSynced) {
    return Date.now();
  }
  const perfNow = typeof performance !== 'undefined' ? performance.now() : 0;
  return clockAnchorMs + Math.max(0, perfNow - clockAnchorPerf);
}

export function getUtcDayKey(ms = getNowMs()): string {
  const now = new Date(ms);
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialOrnaments(): OrnamentsMap {
  const map = {} as OrnamentsMap;
  for (const meta of GARDEN_CONFIG.ORNAMENTS) {
    map[meta.id] = {
      earned: false,
      placed: false,
      theta: meta.defaultTheta,
      y: meta.defaultY,
    };
  }
  return map;
}

export function createLocalGardenState(nowMs = getNowMs()): GardenState {
  return {
    version: 1,
    ownerId: 'local',
    currentDay: 1,
    growthStage: 1,
    dayStartedAt: nowMs,
    dayCompletedAt: null,
    lastWateredDayKey: '',
    dayTasks: { water: false, soil: false, leaf: false, bud: false },
    dayCompleted: { '1': false, '2': false, '3': false, '4': false },
    bloomPlayed: false,
    ornaments: createInitialOrnaments(),
    createdAt: nowMs,
    updatedAt: nowMs,
  };
}

export function clampTheta(theta: number): number {
  const wrapped = Math.atan2(Math.sin(theta), Math.cos(theta));
  return Math.max(
    GARDEN_CONFIG.ORNAMENT_BOUNDS.minTheta,
    Math.min(GARDEN_CONFIG.ORNAMENT_BOUNDS.maxTheta, Number(wrapped.toFixed(4))),
  );
}

export function clampPotY(y: number): number {
  return Math.max(
    GARDEN_CONFIG.ORNAMENT_BOUNDS.minY,
    Math.min(GARDEN_CONFIG.ORNAMENT_BOUNDS.maxY, Number(y.toFixed(4))),
  );
}

function sanitizeOrnaments(raw: unknown): OrnamentsMap {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<OrnamentsMap>;
  const out = {} as OrnamentsMap;
  for (const meta of GARDEN_CONFIG.ORNAMENTS) {
    const item = source[meta.id] as Partial<OrnamentPlacement> | undefined;
    const earned = Boolean(item?.earned);
    const placed = earned && (typeof item?.placed === 'boolean' ? item.placed : true);
    out[meta.id] = {
      earned,
      placed,
      theta: Number.isFinite(item?.theta) ? clampTheta(Number(item!.theta)) : meta.defaultTheta,
      y: Number.isFinite(item?.y) ? clampPotY(Number(item!.y)) : meta.defaultY,
    };
  }
  return out;
}

function sanitizeDayKey(key: unknown): string {
  const trimmed = String(key ?? '').slice(0, 16);
  return DAY_KEY_REGEX.test(trimmed) ? trimmed : '';
}

function toFiniteMsOrNull(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (value && typeof value === 'object' && 'toMillis' in value) {
    const fn = (value as { toMillis?: unknown }).toMillis;
    if (typeof fn === 'function') {
      const ms = Number(fn.call(value));
      if (Number.isFinite(ms) && ms > 0) return ms;
    }
  }
  return null;
}

export function normalizeGardenState(raw: unknown): GardenState | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const rawDay = Number(data.currentDay);
  const currentDay: DayNumber =
    rawDay === 1 || rawDay === 2 || rawDay === 3 || rawDay === 4 ? rawDay : 1;

  const rawTasks = (data.dayTasks && typeof data.dayTasks === 'object'
    ? data.dayTasks
    : {}) as Record<string, unknown>;
  const rawCompleted = (data.dayCompleted && typeof data.dayCompleted === 'object'
    ? data.dayCompleted
    : {}) as Record<string, unknown>;

  const nowMs = getNowMs();
  const createdAt = toFiniteMsOrNull(data.createdAt) ?? nowMs;
  const updatedAt = toFiniteMsOrNull(data.updatedAt) ?? createdAt;
  const dayStartedAt = toFiniteMsOrNull(data.dayStartedAt) ?? createdAt;
  const dayCompletedAt = toFiniteMsOrNull(data.dayCompletedAt);

  return {
    version: 1,
    ownerId: 'local',
    currentDay,
    growthStage: currentDay,
    dayStartedAt,
    dayCompletedAt,
    lastWateredDayKey: sanitizeDayKey(data.lastWateredDayKey),
    dayTasks: {
      water: Boolean(rawTasks.water),
      soil: Boolean(rawTasks.soil),
      leaf: Boolean(rawTasks.leaf),
      bud: Boolean(rawTasks.bud),
    },
    dayCompleted: {
      '1': Boolean(rawCompleted['1']),
      '2': Boolean(rawCompleted['2']),
      '3': Boolean(rawCompleted['3']),
      '4': Boolean(rawCompleted['4']),
    },
    bloomPlayed: Boolean(data.bloomPlayed),
    ornaments: sanitizeOrnaments(data.ornaments),
    createdAt,
    updatedAt,
  };
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readGardenFromLocalStorage(): GardenState | null {
  const storage = getSafeLocalStorage();
  if (!storage) return null;

  const candidates: GardenState[] = [];
  for (const key of [GARDEN_STORAGE_KEY, GARDEN_BACKUP_KEY]) {
    try {
      const raw = storage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const normalized = normalizeGardenState(parsed);
      if (normalized) candidates.push(normalized);
    } catch {
      // Ignore corrupt entry and try backup key
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.updatedAt - a.updatedAt);
  return candidates[0];
}

function writeGardenToLocalStorage(state: GardenState): boolean {
  const storage = getSafeLocalStorage();
  if (!storage) return false;

  const serialized = JSON.stringify(state);
  try {
    storage.setItem(GARDEN_STORAGE_KEY, serialized);
    storage.setItem(GARDEN_BACKUP_KEY, serialized);
    // Read back immediately to verify persistence succeeded
    const verifiedRaw = storage.getItem(GARDEN_STORAGE_KEY);
    return verifiedRaw === serialized;
  } catch {
    return false;
  }
}

function openGardenDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readGardenFromIndexedDb(): Promise<GardenState | null> {
  const db = await openGardenDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_RECORD_KEY);
      req.onsuccess = () => {
        resolve(normalizeGardenState(req.result));
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeGardenToIndexedDb(state: GardenState): Promise<boolean> {
  const db = await openGardenDb();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(state, IDB_RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function requestBrowserPersistentStorage(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      await navigator.storage.persist();
    }
  } catch {
    // Non-fatal; browser manages quota automatically
  }
}

export function loadInitialGardenSync(): GardenState {
  const fromLs = readGardenFromLocalStorage();
  if (fromLs) return fromLs;
  const fresh = createLocalGardenState();
  writeGardenToLocalStorage(fresh);
  return fresh;
}

export async function hydrateAndHealGardenState(): Promise<GardenState> {
  void requestBrowserPersistentStorage();
  const fromLs = readGardenFromLocalStorage();
  const fromIdb = await readGardenFromIndexedDb();

  let chosen: GardenState;
  if (fromLs && fromIdb) {
    // Pick the more recently saved valid snapshot; if equal, prefer the one with more progress
    if (fromIdb.updatedAt > fromLs.updatedAt) {
      chosen = fromIdb;
    } else if (fromLs.updatedAt > fromIdb.updatedAt) {
      chosen = fromLs;
    } else {
      chosen = scoreProgress(fromIdb) > scoreProgress(fromLs) ? fromIdb : fromLs;
    }
  } else {
    chosen = fromLs ?? fromIdb ?? createLocalGardenState();
  }

  // Ensure both storage layers stay mirrored and up to date
  if (!fromLs || fromLs.updatedAt !== chosen.updatedAt) {
    writeGardenToLocalStorage(chosen);
  }
  if (!fromIdb || fromIdb.updatedAt !== chosen.updatedAt) {
    await writeGardenToIndexedDb(chosen);
  }

  return chosen;
}

function scoreProgress(s: GardenState): number {
  const tasks =
    Number(s.dayTasks.water) +
    Number(s.dayTasks.soil) +
    Number(s.dayTasks.leaf) +
    Number(s.dayTasks.bud);
  const completed =
    Number(s.dayCompleted['1']) +
    Number(s.dayCompleted['2']) +
    Number(s.dayCompleted['3']) +
    Number(s.dayCompleted['4']);
  const ornaments = ORNAMENT_IDS.reduce(
    (acc, id) => acc + (s.ornaments[id]?.earned ? 1 : 0) + (s.ornaments[id]?.placed ? 1 : 0),
    0,
  );
  return s.currentDay * 100 + completed * 20 + tasks * 5 + ornaments + (s.bloomPlayed ? 10 : 0);
}

// Keep IndexedDB mirror strictly ordered so rapid actions never write stale snapshots
let idbQueue: Promise<boolean> = Promise.resolve(true);

export function persistGardenState(state: GardenState): {
  savedState: GardenState;
  localStorageOk: boolean;
  indexedDbPromise: Promise<boolean>;
} {
  const nowMs = getNowMs();
  const savedState: GardenState = {
    ...state,
    version: 1,
    ownerId: 'local',
    growthStage: state.currentDay,
    ornaments: sanitizeOrnaments(state.ornaments),
    lastWateredDayKey: sanitizeDayKey(state.lastWateredDayKey),
    updatedAt: Math.max(nowMs, state.updatedAt + 1),
  };

  // Immediate synchronous localStorage write + readback verification
  const localStorageOk = writeGardenToLocalStorage(savedState);

  // Ordered asynchronous mirror write to IndexedDB
  const nextIdb = idbQueue.then(
    () => writeGardenToIndexedDb(savedState),
    () => writeGardenToIndexedDb(savedState),
  );
  idbQueue = nextIdb.catch(() => false);

  return {
    savedState,
    localStorageOk,
    indexedDbPromise: nextIdb,
  };
}

export async function flushPendingLocalWrites(): Promise<void> {
  await idbQueue;
}

export function applyCareTask(
  current: GardenState,
  taskId: CareTaskId,
): {
  next: GardenState;
  unlockedOrnamentIds: OrnamentId[];
  dayJustCompleted: boolean;
} {
  const nextTasks = { ...current.dayTasks, [taskId]: true };
  const allDone = nextTasks.water && nextTasks.soil && nextTasks.leaf && nextTasks.bud;
  const dayKey = String(current.currentDay) as '1' | '2' | '3' | '4';
  const nextCompleted = { ...current.dayCompleted };
  const nextOrnaments: OrnamentsMap = { ...current.ornaments };
  const unlockedOrnamentIds: OrnamentId[] = [];
  let dayJustCompleted = false;
  const nowMs = getNowMs();

  if (allDone && !nextCompleted[dayKey]) {
    nextCompleted[dayKey] = true;
    dayJustCompleted = true;
    if (current.currentDay === 1 || current.currentDay === 2 || current.currentDay === 3) {
      for (const oid of GARDEN_CONFIG.REWARDS_BY_DAY[current.currentDay]) {
        if (!nextOrnaments[oid].earned) {
          nextOrnaments[oid] = { ...nextOrnaments[oid], earned: true, placed: false };
          unlockedOrnamentIds.push(oid);
        }
      }
    }
  }

  const nextLastWater =
    taskId === 'water' ? sanitizeDayKey(getUtcDayKey(nowMs)) : current.lastWateredDayKey;

  const next: GardenState = {
    ...current,
    growthStage: current.currentDay,
    dayTasks: nextTasks,
    dayCompleted: nextCompleted,
    dayCompletedAt: allDone ? current.dayCompletedAt ?? nowMs : null,
    lastWateredDayKey: nextLastWater,
    ornaments: sanitizeOrnaments(nextOrnaments),
  };

  return { next, unlockedOrnamentIds, dayJustCompleted };
}

export function applyOrnamentPlacement(
  current: GardenState,
  id: OrnamentId,
  theta: number,
  y: number,
): GardenState {
  const existing = current.ornaments[id];
  return {
    ...current,
    ornaments: {
      ...current.ornaments,
      [id]: {
        earned: Boolean(existing?.earned),
        placed: true,
        theta: clampTheta(theta),
        y: clampPotY(y),
      },
    },
  };
}

export function applyAdvanceDay(current: GardenState): {
  next: GardenState;
  previousDay: DayNumber;
  newlyUnlockedIds: OrnamentId[];
} {
  const previousDay = current.currentDay;
  if (previousDay >= 4) {
    return { next: current, previousDay, newlyUnlockedIds: [] };
  }

  const nextDay = (previousDay + 1) as DayNumber;
  const nextCompleted = { ...current.dayCompleted };
  const nextOrnaments: OrnamentsMap = { ...current.ornaments };
  const newlyUnlockedIds: OrnamentId[] = [];

  for (let d = 1; d < nextDay; d++) {
    nextCompleted[String(d) as '1' | '2' | '3' | '4'] = true;
    if (d === 1 || d === 2 || d === 3) {
      for (const oid of GARDEN_CONFIG.REWARDS_BY_DAY[d]) {
        if (!nextOrnaments[oid].earned) {
          nextOrnaments[oid] = { ...nextOrnaments[oid], earned: true, placed: false };
          newlyUnlockedIds.push(oid);
        }
      }
    }
  }

  const nowMs = getNowMs();
  const next: GardenState = {
    ...current,
    currentDay: nextDay,
    growthStage: nextDay,
    dayStartedAt: nowMs,
    dayCompletedAt: null,
    dayTasks: { water: false, soil: false, leaf: false, bud: false },
    dayCompleted: nextCompleted,
    ornaments: sanitizeOrnaments(nextOrnaments),
    bloomPlayed: nextDay === 4 ? false : current.bloomPlayed,
  };

  return { next, previousDay, newlyUnlockedIds };
}

export function applyBloomPlayed(current: GardenState): GardenState {
  return {
    ...current,
    bloomPlayed: true,
    dayCompleted: {
      ...current.dayCompleted,
      '4': true,
    },
  };
}

export function getTimeRemainingMs(state: GardenState): number {
  if (GARDEN_CONFIG.TEST_MODE) return 0;
  if (state.currentDay !== 1 && state.currentDay !== 2 && state.currentDay !== 3) return 0;

  const dayKey = String(state.currentDay) as '1' | '2' | '3';
  if (!state.dayCompleted[dayKey]) return 0;

  const requiredHours = GARDEN_CONFIG.DAY_DURATIONS_HOURS[state.currentDay];
  const requiredMs = requiredHours * 60 * 60 * 1000;
  if (!state.dayCompletedAt) return 0;

  const elapsed = getNowMs() - state.dayCompletedAt;
  return Math.max(0, requiredMs - elapsed);
}
