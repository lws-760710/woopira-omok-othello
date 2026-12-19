import { describe, expect, it } from 'vitest';
import { checkIn, checkedToday, currentStreak, loadAttendance, stampsInCycle } from './attendance';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const day = (s: string) => new Date(`${s}T10:00:00`);

describe('출석 체크', () => {
  it('처음 출석하면 1일', () => {
    const s = mem();
    const a = checkIn(day('2026-12-20'), s);
    expect(a).toEqual({ last: '2026-12-20', streak: 1, total: 1 });
    expect(checkedToday(a, day('2026-12-20'))).toBe(true);
  });

  it('같은 날 두 번 눌러도 한 번만', () => {
    const s = mem();
    checkIn(day('2026-12-20'), s);
    expect(checkIn(day('2026-12-20'), s).total).toBe(1);
  });

  it('연속으로 오면 이어지고, 하루 빠지면 1부터', () => {
    const s = mem();
    checkIn(day('2026-12-30'), s);
    checkIn(day('2026-12-31'), s);
    expect(checkIn(day('2027-01-01'), s).streak).toBe(3); // 해 넘김
    const a = checkIn(day('2027-01-03'), s);
    expect(a.streak).toBe(1);
    expect(a.total).toBe(4);
  });

  it('하루 넘게 안 오면 연속은 0으로 보인다', () => {
    const s = mem();
    checkIn(day('2026-12-20'), s);
    const a = loadAttendance(s);
    expect(currentStreak(a, day('2026-12-21'))).toBe(1);
    expect(currentStreak(a, day('2026-12-22'))).toBe(0);
  });

  it('도장판은 7칸 단위로 돈다', () => {
    expect([0, 1, 7, 8, 14].map(stampsInCycle)).toEqual([0, 1, 7, 1, 7]);
  });
});
