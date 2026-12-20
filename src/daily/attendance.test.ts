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
    const a = checkIn(day('2026-12-20'), s).a;
    expect(a).toEqual({ last: '2026-12-20', streak: 1, total: 1, shield: null });
    expect(checkedToday(a, day('2026-12-20'))).toBe(true);
  });

  it('같은 날 두 번 눌러도 한 번만', () => {
    const s = mem();
    checkIn(day('2026-12-20'), s);
    expect(checkIn(day('2026-12-20'), s).a.total).toBe(1);
  });

  it('연속으로 오면 이어지고, 하루 빠지면 1부터', () => {
    const s = mem();
    checkIn(day('2026-12-30'), s);
    checkIn(day('2026-12-31'), s);
    expect(checkIn(day('2027-01-01'), s).a.streak).toBe(3); // 해 넘김
    // 하루 빠짐: 쉬는 날 보호로 이어짐
    const b = checkIn(day('2027-01-03'), s);
    expect(b.shielded).toBe(true);
    expect(b.a.streak).toBe(4);
    // 한 주 안에 또 빠지면 끊김
    const c = checkIn(day('2027-01-05'), s);
    expect(c.a.streak).toBe(1);
    expect(c.a.total).toBe(5);
  });

  it('하루 넘게 안 오면 연속은 0으로 보인다', () => {
    const s = mem();
    checkIn(day('2026-12-20'), s);
    const a = loadAttendance(s);
    expect(currentStreak(a, day('2026-12-21'))).toBe(1);
    expect(currentStreak(a, day('2026-12-22'))).toBe(1); // 하루 빠짐은 보호로 이어질 수 있음
    expect(currentStreak(a, day('2026-12-23'))).toBe(0);
  });

  it('도장판은 7칸 단위로 돈다', () => {
    expect([0, 1, 7, 8, 14].map(stampsInCycle)).toEqual([0, 1, 7, 1, 7]);
  });
});

describe('출석 보상', () => {
  it('3일째 힌트 2개, 7일째 힌트 5개', () => {
    const s = mem();
    const got: (number | undefined)[] = [];
    for (let d = 1; d <= 7; d++) got.push(checkIn(day(`2026-12-0${d}`), s).reward?.hints);
    expect(got).toEqual([undefined, undefined, 2, undefined, undefined, undefined, 5]);
  });
});
