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
  return true;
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
