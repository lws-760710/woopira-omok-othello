import { dayKey } from '../daily/attendance';
import type { OmokPuzzle, PuzzleLevel } from './omokPuzzle';

/**
 * 오늘의 묘수 저장: 오늘 문제 3개와 푼 것 표시 (기기 안)
 * 날이 바뀌면 새 문제를 만든다.
 */
interface DailyPuzzles {
  day: string;
  puzzles: OmokPuzzle[];
  solved: boolean[];
}
const KEY = 'hbs.puzzle.v1';
/** 문제 하나를 처음 풀 때 받는 힌트 */
export const PUZZLE_REWARD_HINTS = 1;

interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
const store = (): KV | null => (typeof localStorage === 'undefined' ? null : localStorage);

function read(s = store()): DailyPuzzles | null {
  try {
    const raw = s?.getItem(KEY);
    return raw ? (JSON.parse(raw) as DailyPuzzles) : null;
  } catch {
    return null;
  }
}
function write(v: DailyPuzzles, s = store()) {
  try {
    s?.setItem(KEY, JSON.stringify(v));
  } catch {
    // 저장 못 해도 풀 수는 있다
  }
}

/** 오늘 푼 문제 수 (로비 표시용) */
export function solvedToday(now = new Date(), s = store()): number {
  const d = read(s);
  return d && d.day === dayKey(now) ? d.solved.filter(Boolean).length : 0;
}

export function solvedFlags(now = new Date(), s = store()): boolean[] {
  const d = read(s);
  return d && d.day === dayKey(now) ? d.solved : [false, false, false];
}

/** 푼 것으로 표시. 오늘 처음 푼 문제면 true */
export function markSolved(level: PuzzleLevel, now = new Date(), s = store()): boolean {
  const d = read(s);
  if (!d || d.day !== dayKey(now) || d.solved[level - 1]) return false;
  d.solved[level - 1] = true;
  write(d, s);
  const h = readHist(s);
  const e = h[d.day] ?? { on: [false, false, false] };
  e.on[level - 1] = true;
  h[d.day] = e;
  writeHist(h, s);
  return true;
}

/* ---------- 지난 묘수 모음 · 묘수 연속 ---------- */

/** 날짜별 기록: on = 그날 푼 문제(연속 기록에 들어감), late = 나중에 모음에서 푼 문제 */
interface HistEntry {
  on: boolean[];
  late?: boolean[];
}
const HIST_KEY = 'hbs.puzzle.hist';
const HIST_KEEP_DAYS = 90;
/** 모음에서 고를 수 있는 지난 날 수 */
export const ARCHIVE_DAYS = 14;

function readHist(s = store()): Record<string, HistEntry> {
  try {
    const raw = s?.getItem(HIST_KEY);
    return raw ? (JSON.parse(raw) as Record<string, HistEntry>) : {};
  } catch {
    return {};
  }
}
function writeHist(h: Record<string, HistEntry>, s = store()) {
  const days = Object.keys(h).sort();
  for (const d of days.slice(0, Math.max(0, days.length - HIST_KEEP_DAYS))) delete h[d];
  try {
    s?.setItem(HIST_KEY, JSON.stringify(h));
  } catch {
    // 무시
  }
}

const daysAgo = (now: Date, n: number) => {
  const d = new Date(now);
  d.setDate(now.getDate() - n);
  return d;
};

/** 묘수 연속: 그날 문제를 하루 하나 이상 푼 날이 며칠째 이어지는지 (오늘 아직 안 풀었으면 어제까지) */
export function puzzleStreak(now = new Date(), s = store()): number {
  const h = readHist(s);
  const today = read(s);
  if (today && today.day === dayKey(now) && today.solved.some(Boolean)) h[today.day] = { on: today.solved };
  const solvedOn = (d: Date) => !!h[dayKey(d)]?.on.some(Boolean);
  let n = 0;
  let i = solvedOn(now) ? 0 : 1;
  while (solvedOn(daysAgo(now, i))) {
    n++;
    i++;
  }
  return n;
}

/** 지난 묘수 모음 목록: 어제부터 ARCHIVE_DAYS일, 날마다 푼 표시 3개 */
export function archiveList(now = new Date(), s = store()): { day: string; date: Date; solved: boolean[] }[] {
  const h = readHist(s);
  return Array.from({ length: ARCHIVE_DAYS }, (_, k) => {
    const date = daysAgo(now, k + 1);
    const day = dayKey(date);
    const e = h[day];
    return { day, date, solved: [0, 1, 2].map((i) => !!(e?.on[i] || e?.late?.[i])) };
  });
}

/** 지난 날 문제를 모음에서 풂 (연속 기록·힌트 보상은 없음) */
export function markArchiveSolved(day: string, level: PuzzleLevel, s = store()) {
  const h = readHist(s);
  const e = h[day] ?? { on: [false, false, false] };
  e.late = e.late ?? [false, false, false];
  e.late[level - 1] = true;
  h[day] = e;
  writeHist(h, s);
}

const ARCH_KEY = 'hbs.puzzle.arch';
/** 지난 날 문제 3개 (최근에 연 하루치만 저장해 두고, 없으면 만든다) */
export async function loadPuzzlesFor(day: string, s = store()): Promise<OmokPuzzle[]> {
  try {
    const raw = s?.getItem(ARCH_KEY);
    const c = raw ? (JSON.parse(raw) as { day: string; puzzles: OmokPuzzle[] }) : null;
    if (c && c.day === day && c.puzzles?.length === 3) return c.puzzles;
  } catch {
    // 무시
  }
  const puzzles = await generate(day);
  try {
    s?.setItem(ARCH_KEY, JSON.stringify({ day, puzzles }));
  } catch {
    // 무시
  }
  return puzzles;
}

function generate(day: string): Promise<OmokPuzzle[]> {
  return new Promise((resolve) => {
    const fallback = () => import('./omokPuzzle').then((m) => resolve(([1, 2, 3] as const).map((l) => m.makeOmokPuzzle(day, l))));
    try {
      const w = new Worker(new URL('./puzzle.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<OmokPuzzle[]>) => {
        w.terminate();
        resolve(e.data);
      };
      w.onerror = () => {
        w.terminate();
        void fallback();
      };
      w.postMessage({ day });
    } catch {
      void fallback();
    }
  });
}

/** 오늘 문제 3개 (저장돼 있으면 바로, 없으면 만들어서 저장) */
export async function loadDailyPuzzles(now = new Date()): Promise<{ puzzles: OmokPuzzle[]; solved: boolean[] }> {
  const day = dayKey(now);
  const d = read();
  if (d && d.day === day && d.puzzles?.length === 3) return d;
  const puzzles = await generate(day);
  const fresh = { day, puzzles, solved: [false, false, false] };
  write(fresh);
  return fresh;
}
