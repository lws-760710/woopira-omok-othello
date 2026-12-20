import { LINE_DIRECTIONS, opponent, type Cell, type Point, type Stone } from '../common/types';
import { checkOmokMove, playOmok, type OmokState } from './omok';

/**
 * 4로 몰아 이기기(VCF) 풀이기
 * - 묘수 문제 확인과 고수 AI가 함께 쓴다
 * - n수 = 내가 두는 수의 개수, 마지막 수가 5목
 * - 상대가 막아야 하는 4(5목 자리 하나)를 계속 만들어, 끝내 막을 수 없는 4-4·열린 4로 이긴다
 */

const idx = (s: OmokState, x: number, y: number) => y * s.size + x;
const inside = (s: OmokState, x: number, y: number) => x >= 0 && y >= 0 && x < s.size && y < s.size;

/** color가 p에 두면 5목(규칙상 승리)이 되는가 */
export function makesFive(s: OmokState, p: Point, color: Stone): boolean {
  for (const d of LINE_DIRECTIONS) {
    let n = 1;
    for (const sign of [1, -1]) {
      let x = p.x + d.x * sign;
      let y = p.y + d.y * sign;
      while (inside(s, x, y) && s.board[idx(s, x, y)] === color) {
        n++;
        x += d.x * sign;
        y += d.y * sign;
      }
    }
    if (n === 5 || (n > 5 && s.rules.allowOverline)) return true;
  }
  return false;
}

/** 돌 근처(2칸 안)의 빈 칸 */
export function candidates(s: OmokState): Point[] {
  const out: Point[] = [];
  const near = new Uint8Array(s.size * s.size);
  s.board.forEach((c: Cell, i) => {
    if (!c) return;
    const cx = i % s.size;
    const cy = Math.floor(i / s.size);
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) if (inside(s, cx + dx, cy + dy)) near[idx(s, cx + dx, cy + dy)] = 1;
  });
  for (let y = 0; y < s.size; y++)
    for (let x = 0; x < s.size; x++) if (near[idx(s, x, y)] && !s.board[idx(s, x, y)]) out.push({ x, y });
  return out;
}

/** color가 두면 바로 5목이 되는 빈 칸들 */
export function fiveCells(s: OmokState, color: Stone): Point[] {
  return candidates(s).filter((p) => makesFive(s, p, color));
}

/**
 * 지금 차례(s.turn)가 m에 두면 상대가 어떻게 막아도 n수 안에 이기는가
 * (n수 = 내가 두는 수의 개수, 마지막 수가 5목)
 */
export function isWinningMove(s: OmokState, m: Point, n: number, budget: Budget = { left: Infinity }): boolean {
  if (s.result.kind !== 'playing' || s.board[m.y * s.size + m.x] !== null) return false;
  const me = s.turn;
  // 가벼운 검사부터: 5목은 금수여도 둘 수 있고, 4를 만들지 않는 수는 이어서 이길 수 없다
  if (makesFive(s, m, me)) return !checkOmokMove(s, m);
  if (n < 2 || !makesThreat(s, m)) return false;
  if (--budget.left < 0 || checkOmokMove(s, m)) return false;
  const s1 = playOmok(s, m);
  if (fiveCells(s1, opponent(me)).length > 0) return false; // 상대가 먼저 5목
  const threats = fiveCells(s1, me);
  if (threats.length >= 2) return true; // 둘 다 막을 수 없다
  if (threats.length === 1 && n >= 3) {
    const block = threats[0];
    if (checkOmokMove(s1, block)) return true; // 막는 자리가 금수
    const s2 = playOmok(s1, block);
    if (s2.result.kind !== 'playing') return false;
    return candidates(s2).some((m2) => isWinningMove(s2, m2, n - 1, budget));
  }
  return false;
}

/** 탐색 노드 한도 (AI가 오래 생각하지 않게) */
export interface Budget {
  left: number;
}

/** 지금 차례가 n수 안에 4로 몰아 이기는 첫 수 (없으면 null). budget을 다 쓰면 찾은 것까지만 */
export function findVcf(s: OmokState, n: number, budget: Budget = { left: 4000 }): Point | null {
  if (s.result.kind !== 'playing') return null;
  // 첫 수는 5목이거나 4(5목 자리)를 만드는 수만 본다
  for (const m of candidates(s)) {
    if (checkOmokMove(s, m)) continue;
    if (makesFive(s, m, s.turn)) return m;
  }
  for (const m of candidates(s)) {
    if (isWinningMove(s, m, n, budget)) return m;
    if (budget.left < 0) return null;
  }
  return null;
}

/** m에 두면 5목 자리가 하나 이상 생기는가 (빠른 걸러내기) */
export function makesThreat(s: OmokState, m: Point): boolean {
  const me = s.turn;
  for (const d of LINE_DIRECTIONS) {
    // m을 지나는 5칸 창 중 내 돌 3개 + m + 빈칸 1개인 창이 있으면 4
    for (let start = -4; start <= 0; start++) {
      let mine = 0;
      let empty = 0;
      let ok = true;
      for (let k = start; k < start + 5; k++) {
        if (k === 0) continue;
        const x = m.x + d.x * k;
        const y = m.y + d.y * k;
        if (x < 0 || y < 0 || x >= s.size || y >= s.size) {
          ok = false;
          break;
        }
        const c = s.board[y * s.size + x];
        if (c === me) mine++;
        else if (c === null) empty++;
        else {
          ok = false;
          break;
        }
      }
      if (ok && mine === 3 && empty === 1) return true;
    }
  }
  return false;
}
