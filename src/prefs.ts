import { dayKey } from './daily/attendance';

/**
 * 작은 개인 설정·진행 정보 (모두 기기 안 localStorage)
 * - 착수 확인: 폰(손가락 터치)은 기본 켜짐, 마우스는 기본 꺼짐
 * - 둔 판 수: 처음 3판은 연습 대국을 기본으로 권하기 위해
 * - 규칙 카드를 봤는지
 * - 힌트: 하루 무료 3개 + 출석 보상으로 받은 보너스
 */

interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
const store = (): KV | null => (typeof localStorage === 'undefined' ? null : localStorage);
const read = <T>(key: string, fallback: T, s = store()): T => {
  try {
    const raw = s?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, v: unknown, s = store()) => {
  try {
    s?.setItem(key, JSON.stringify(v));
  } catch {
    // 저장 못 해도 진행
  }
};

const isTouch = () => {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  if (window.matchMedia('(pointer: coarse)').matches) return true;
  // 일부 브라우저는 pointer 값을 늦게 알려 줘서 터치 지점 수로 한 번 더 확인
  return (navigator.maxTouchPoints ?? 0) > 0 && !window.matchMedia('(hover: hover)').matches;
};

export function confirmMoveOn(): boolean {
  return read<boolean | null>('hbs.confirmMove', null) ?? isTouch();
}
export function setConfirmMove(on: boolean) {
  write('hbs.confirmMove', on);
}

/** 처음 몇 판은 연습 대국으로 */
export const FIRST_PRACTICE_GAMES = 3;
export function gamesPlayed(s = store()): number {
  return read<number>('hbs.played', 0, s);
}
export function addGamePlayed(s = store()): number {
  const n = gamesPlayed(s) + 1;
  write('hbs.played', n, s);
  return n;
}

export function rulesSeen(game: 'omok' | 'reversi'): boolean {
  return read<boolean>(`hbs.rules.${game}`, false);
}
export function markRulesSeen(game: 'omok' | 'reversi') {
  write(`hbs.rules.${game}`, true);
}

/* ---------- 힌트 ---------- */
export const FREE_HINTS_PER_DAY = 3;
interface HintWallet {
  day: string;
  freeLeft: number;
  bonus: number;
}
const HINT_KEY = 'hbs.hints';

function wallet(now: Date, s = store()): HintWallet {
  const w = read<HintWallet>(HINT_KEY, { day: '', freeLeft: FREE_HINTS_PER_DAY, bonus: 0 }, s);
  // 날이 바뀌면 무료 힌트를 다시 채운다
  return w.day === dayKey(now) ? w : { day: dayKey(now), freeLeft: FREE_HINTS_PER_DAY, bonus: w.bonus ?? 0 };
}

export function hintsLeft(now = new Date(), s = store()): number {
  const w = wallet(now, s);
  return w.freeLeft + w.bonus;
}

/** 힌트 하나 쓰기. 무료 힌트부터 쓴다. 남은 게 없으면 false */
export function spendHint(now = new Date(), s = store()): boolean {
  const w = wallet(now, s);
  if (w.freeLeft > 0) w.freeLeft--;
  else if (w.bonus > 0) w.bonus--;
  else return false;
  write(HINT_KEY, w, s);
  return true;
}

export function addBonusHints(n: number, now = new Date(), s = store()) {
  const w = wallet(now, s);
  w.bonus += n;
  write(HINT_KEY, w, s);
}

/** 글자 크기: 보통 18px · 크게 20px · 아주 크게 22px (판 그림은 그대로) */
export type TextSize = 'normal' | 'large' | 'xlarge';
export const TEXT_SIZES: { id: TextSize; label: string; px: number }[] = [
  { id: 'normal', label: '보통', px: 18 },
  { id: 'large', label: '크게', px: 20 },
  { id: 'xlarge', label: '최대', px: 22 },
];
export function textSize(s = store()): TextSize {
  const v = read<TextSize>('hbs.textSize', 'normal', s);
  return TEXT_SIZES.some((t) => t.id === v) ? v : 'normal';
}
export function applyTextSize(size: TextSize = textSize()) {
  if (typeof document === 'undefined') return;
  const px = TEXT_SIZES.find((t) => t.id === size)?.px ?? 18;
  document.documentElement.style.fontSize = `${px}px`;
}
export function setTextSize(size: TextSize, s = store()) {
  write('hbs.textSize', size, s);
  applyTextSize(size);
}
