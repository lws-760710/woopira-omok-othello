/**
 * 출석 체크 (기기 안 localStorage에만 저장).
 * 하루 한 번 누르면 도장이 찍히고, 어제도 출석했으면 연속 일수가 이어진다.
 * 7일마다 한 바퀴(도장판 7칸)를 채우는 방식.
 */

export interface Attendance {
  /** 마지막 출석 날짜 (YYYY-MM-DD, 기기 현지 시간) */
  last: string | null;
  /** 연속 출석 일수 */
  streak: number;
  /** 누적 출석 일수 */
  total: number;
  /** '쉬는 날' 보호를 마지막으로 쓴 날 (하루 빠져도 연속 유지, 7일에 한 번) */
  shield?: string | null;
}

/** 출석 보상: 도장판 3칸째, 7칸째에 힌트 */
export const REWARDS: Record<number, { hints: number; label: string }> = {
  3: { hints: 2, label: '힌트 2개' },
  7: { hints: 5, label: '힌트 5개' },
};

export interface CheckInResult {
  a: Attendance;
  /** 오늘 처음 찍은 도장이면 true */
  fresh: boolean;
  /** 받은 보상 */
  reward?: { hints: number; label: string };
  /** 하루 빠졌지만 '쉬는 날' 보호로 연속이 이어짐 */
  shielded?: boolean;
}

const KEY = 'hbs.attend.v1';
export const CYCLE = 7;

interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
const store = (): KV | null => (typeof localStorage === 'undefined' ? null : localStorage);

export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function daysBefore(d: Date, n: number): string {
  const y = new Date(d);
  y.setDate(d.getDate() - n);
  return dayKey(y);
}
const yesterdayOf = (d: Date) => daysBefore(d, 1);

/** 보호를 쓴 지 7일이 지났는지 */
function shieldReady(a: Attendance, now: Date): boolean {
  if (!a.shield) return true;
  for (let i = 0; i < 7; i++) if (a.shield === daysBefore(now, i)) return false;
  return true;
}

export function loadAttendance(storage = store()): Attendance {
  try {
    const raw = storage?.getItem(KEY);
    if (raw) {
      const a = JSON.parse(raw) as Attendance;
      if (typeof a.streak === 'number' && typeof a.total === 'number') return a;
    }
  } catch {
    // 깨진 값이면 처음부터
  }
  return { last: null, streak: 0, total: 0 };
}

export const checkedToday = (a: Attendance, now = new Date()) => a.last === dayKey(now);

/** 연속이 끊겼으면 0으로 보이게 (어제도 오늘도 출석 안 함) */
export function currentStreak(a: Attendance, now = new Date()): number {
  if (a.last === dayKey(now) || a.last === yesterdayOf(now)) return a.streak;
  // 하루 빠진 경우: 보호를 쓸 수 있으면 아직 이어지는 것으로 보여 준다
  if (a.last === daysBefore(now, 2) && shieldReady(a, now)) return a.streak;
  return 0;
}

/** 도장판에 찍힌 칸 수 (1~7) */
export function stampsInCycle(streak: number): number {
  return streak === 0 ? 0 : ((streak - 1) % CYCLE) + 1;
}

/** 오늘 출석. 이미 했으면 그대로 돌려준다 */
export function checkIn(now = new Date(), storage = store()): CheckInResult {
  const a = loadAttendance(storage);
  const today = dayKey(now);
  if (a.last === today) return { a, fresh: false };
  const shielded = a.last === daysBefore(now, 2) && shieldReady(a, now);
  const continues = a.last === yesterdayOf(now) || shielded;
  const next: Attendance = {
    last: today,
    streak: continues ? a.streak + 1 : 1,
    total: a.total + 1,
    shield: shielded ? today : (a.shield ?? null),
  };
  try {
    storage?.setItem(KEY, JSON.stringify(next));
  } catch {
    // 저장 못 해도 화면은 진행
  }
  return { a: next, fresh: true, reward: REWARDS[stampsInCycle(next.streak)], shielded };
}
