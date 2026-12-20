import type { Point } from '../engine/common/types';
import { getLegalMoves, type ReversiState } from '../engine/reversi/reversi';
import { type AiLevel, type Rng, makeRng } from './random';

/**
 * 리버시 AI
 * - 평가: 자리 가중치(모서리 높음, 모서리 옆 X/C칸 낮음) + 둘 수 있는 수(기동력) + 확정된 모서리
 * - 탐색: 네가맥스 + 알파베타. 난이도가 오를수록 깊게 읽고, 막판엔 끝까지 읽는다.
 */

const WEIGHTS = [
  100, -20, 10, 5, 5, 10, -20, 100,
  -20, -50, -2, -2, -2, -2, -50, -20,
  10, -2, 1, 1, 1, 1, -2, 10,
  5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5,
  10, -2, 1, 1, 1, 1, -2, 10,
  -20, -50, -2, -2, -2, -2, -50, -20,
  100, -20, 10, 5, 5, 10, -20, 100,
];

interface LevelConfig {
  depth: number;
  /** 빈 칸이 이 개수 이하면 끝까지 읽기 */
  endgame: number;
  /** 최선이 아닌 수를 고를 확률 */
  blunder: number;
}

const LEVELS: Record<AiLevel, LevelConfig> = {
  1: { depth: 1, endgame: 0, blunder: 0.5 },
  2: { depth: 1, endgame: 0, blunder: 0.15 },
  3: { depth: 3, endgame: 6, blunder: 0.05 },
  4: { depth: 4, endgame: 10, blunder: 0 },
  5: { depth: 6, endgame: 12, blunder: 0 },
};

// ---- 빠른 탐색용 내부 표현: Int8Array (1 = 나, -1 = 상대, 0 = 빈 칸), 8x8 전용 ----
const N = 8;
const DIRS = [-9, -8, -7, -1, 1, 7, 8, 9];
const DX = [-1, 0, 1, -1, 1, -1, 0, 1];
/** 칸 i에서 방향 d로 끝까지 가는 칸 목록 (미리 계산) */
const RAYS: number[][][] = Array.from({ length: 64 }, (_, i) =>
  DIRS.map((_, di) => {
    const ray: number[] = [];
    let x = i % N;
    let y = Math.floor(i / N);
    for (;;) {
      x += DX[di];
      y += Math.sign(DIRS[di] - DX[di]);
      if (x < 0 || y < 0 || x >= N || y >= N) break;
      ray.push(y * N + x);
    }
    return ray;
  }),
);

/** side가 i에 두면 뒤집히는 칸을 out에 넣고 개수를 돌려준다 */
function flipsAt(b: Int8Array, i: number, side: number, out: number[] | null): number {
  if (b[i] !== 0) return 0;
  let total = 0;
  for (const ray of RAYS[i]) {
    let k = 0;
    while (k < ray.length && b[ray[k]] === -side) k++;
    if (k > 0 && k < ray.length && b[ray[k]] === side) {
      total += k;
      if (out) for (let j = 0; j < k; j++) out.push(ray[j]);
      else return total;
    }
  }
  return total;
}

function mobility(b: Int8Array, side: number): number {
  let n = 0;
  for (let i = 0; i < 64; i++) if (b[i] === 0 && flipsAt(b, i, side, null) > 0) n++;
  return n;
}

/** 나(+1) 기준 평가 */
function evaluate(b: Int8Array): number {
  let pos = 0;
  let mine = 0;
  let theirs = 0;
  for (let i = 0; i < 64; i++) {
    const c = b[i];
    if (c === 1) {
      pos += WEIGHTS[i];
      mine++;
    } else if (c === -1) {
      pos -= WEIGHTS[i];
      theirs++;
    }
  }
  const my = mobility(b, 1);
  const op = mobility(b, -1);
  const mob = (100 * (my - op)) / (my + op + 2);
  const discs = mine + theirs > 52 ? (mine - theirs) * 3 : 0;
  return pos + mob + discs;
}

function discDiff(b: Int8Array): number {
  let d = 0;
  for (let i = 0; i < 64; i++) d += b[i];
  return d;
}

const ORDER = Array.from({ length: 64 }, (_, i) => i).sort((a, b) => WEIGHTS[b] - WEIGHTS[a]);

/** side 차례에서 (나 기준 점수를 side 관점으로) 네가맥스 */
function negamax(b: Int8Array, side: number, depth: number, alpha: number, beta: number, passed: boolean): number {
  const flips: number[] = [];
  let any = false;
  let best = -Infinity;
  if (depth > 0) {
    for (const i of ORDER) {
      if (b[i] !== 0) continue;
      flips.length = 0;
      if (flipsAt(b, i, side, flips) === 0) continue;
      any = true;
      b[i] = side;
      for (const f of flips) b[f] = side;
      const v = -negamax(b, -side, depth - 1, -beta, -alpha, false);
      b[i] = 0;
      for (const f of flips) b[f] = -side;
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) return best;
    }
    if (any) return best;
  } else if (mobility(b, side) > 0) {
    return side * evaluate(b);
  }
  // 둘 곳이 없음
  if (passed || mobility(b, -side) === 0) return side * discDiff(b) * 10000;
  return -negamax(b, -side, depth, -beta, -alpha, true);
}

/** 지금 차례(state.turn)의 AI 수를 고른다. 둘 곳이 없으면 null */
export function chooseReversiMove(state: ReversiState, level: AiLevel, rng: Rng = makeRng()): Point | null {
  if (state.result.kind !== 'playing') return null;
  const me = state.turn;
  const moves = getLegalMoves(state, me);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];
  const cfg = LEVELS[level];
  const empties = state.board.filter((c) => c === null).length;
  if (state.size !== N) return moves[Math.floor(rng() * moves.length)];
  const depth = empties <= cfg.endgame ? empties : cfg.depth;
  const b = Int8Array.from(state.board, (c) => (c === null ? 0 : c === me ? 1 : -1));

  const scored = moves.map((m) => {
    const i = m.y * N + m.x;
    const flips: number[] = [];
    flipsAt(b, i, 1, flips);
    b[i] = 1;
    for (const f of flips) b[f] = 1;
    const v = -negamax(b, -1, depth - 1, -Infinity, Infinity, false);
    b[i] = 0;
    for (const f of flips) b[f] = -1;
    return { m, v };
  });
  scored.sort((a, b) => b.v - a.v);
  if (cfg.blunder > 0 && rng() < cfg.blunder) {
    // 실수: 상위 절반 중에서 무작위
    const pool = scored.slice(0, Math.max(2, Math.ceil(scored.length / 2)));
    return pool[Math.floor(rng() * pool.length)].m;
  }
  // 같은 점수끼리는 무작위로 골라 매번 같은 대국이 되지 않게
  const top = scored.filter((s) => s.v === scored[0].v);
  return top[Math.floor(rng() * top.length)].m;
}

/** 분석용: 지금 차례의 모든 수와 점수 (높을수록 좋음). 결정적 한 수 찾기에 쓴다 */
export function scoreReversiMoves(state: ReversiState, depth = 4, endgame = 10): { m: Point; v: number }[] {
  const me = state.turn;
  const moves = getLegalMoves(state, me);
  if (state.size !== N || moves.length === 0) return [];
  const empties = state.board.filter((c) => c === null).length;
  const d = empties <= endgame ? empties : depth;
  const b = Int8Array.from(state.board, (c) => (c === null ? 0 : c === me ? 1 : -1));
  return moves.map((m) => {
    const i = m.y * N + m.x;
    const flips: number[] = [];
    flipsAt(b, i, 1, flips);
    b[i] = 1;
    for (const f of flips) b[f] = 1;
    const v = -negamax(b, -1, d - 1, -Infinity, Infinity, false);
    b[i] = 0;
    for (const f of flips) b[f] = -1;
    return { m, v };
  });
}
