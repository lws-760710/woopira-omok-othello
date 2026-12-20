import { describe, expect, it } from 'vitest';
import { archiveList, markArchiveSolved, puzzleStreak } from './daily';

function mem(init: Record<string, unknown> = {}) {
  const m = new Map<string, string>(Object.entries(init).map(([k, v]) => [k, JSON.stringify(v)]));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('묘수 연속·모음', () => {
  const now = new Date(2026, 11, 21, 12);
  it('그날 푼 날이 이어진 수 (오늘 아직이면 어제까지)', () => {
    const s = mem({ 'hbs.puzzle.hist': { '2026-12-20': { on: [true, false, false] }, '2026-12-19': { on: [false, true, false] }, '2026-12-17': { on: [true, true, true] } } });
    expect(puzzleStreak(now, s)).toBe(2);
  });
  it('모음에서 푼 문제는 표시되지만 연속엔 안 들어감', () => {
    const s = mem();
    markArchiveSolved('2026-12-20', 2, s);
    expect(archiveList(now, s)[0].solved).toEqual([false, true, false]);
    expect(puzzleStreak(now, s)).toBe(0);
  });
});
