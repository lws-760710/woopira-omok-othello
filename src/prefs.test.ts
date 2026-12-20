import { describe, expect, it } from 'vitest';
import { addBonusHints, addGamePlayed, gamesPlayed, hintsLeft, spendHint } from './prefs';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const day = (s: string) => new Date(`${s}T10:00:00`);

describe('힌트', () => {
  it('하루 3개 무료, 다 쓰면 못 씀, 다음 날 다시 3개', () => {
    const s = mem();
    const d = day('2026-12-20');
    expect(hintsLeft(d, s)).toBe(3);
    expect([spendHint(d, s), spendHint(d, s), spendHint(d, s), spendHint(d, s)]).toEqual([true, true, true, false]);
    expect(hintsLeft(d, s)).toBe(0);
    expect(hintsLeft(day('2026-12-21'), s)).toBe(3);
  });

  it('보너스는 무료를 다 쓴 뒤에 쓰고, 날이 바뀌어도 남는다', () => {
    const s = mem();
    const d = day('2026-12-20');
    addBonusHints(2, d, s);
    expect(hintsLeft(d, s)).toBe(5);
    for (let i = 0; i < 4; i++) spendHint(d, s);
    expect(hintsLeft(d, s)).toBe(1);
    expect(hintsLeft(day('2026-12-21'), s)).toBe(4);
  });
});

describe('둔 판 수', () => {
  it('하나씩 늘어난다', () => {
    const s = mem();
    expect(gamesPlayed(s)).toBe(0);
    addGamePlayed(s);
    expect(addGamePlayed(s)).toBe(2);
  });
});
