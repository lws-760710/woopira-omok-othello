import { LINE_DIRECTIONS, opponent, type Point, type Stone } from '../engine/common/types';
import { candidates, fiveCells, isWinningMove, makesFive } from '../engine/omok/vcf';
export { candidates, fiveCells, isWinningMove };
import { checkOmokMove, createOmok, playOmok, type OmokState } from '../engine/omok/omok';

/**
 * 오늘의 묘수 (오목)
 * - 날짜로 정해지는 씨앗(seed)으로 대국을 흉내 내 두다가, 원하는 난이도의 '이기는 자리'가 생긴 판을 고른다
 * - 쉬움: 한 수로 5목 / 보통: 두 수 안에 (열린 4·4-4처럼 막을 수 없는 수) / 어려움: 세 수 안에 (4로 몰아서 끝내기)
 * - 정답 여부는 같은 풀이기로 확인한다 (정답이 여러 개면 모두 인정)
 */

export type PuzzleLevel = 1 | 2 | 3;
export interface OmokPuzzle {
  level: PuzzleLevel;
  size: number;
  /** 수순 (처음부터 두면 문제 판이 된다) */
  moves: Point[];
}

export const PUZZLE_SIZE = 15;
export const PUZZLE_NAMES: Record<PuzzleLevel, string> = { 1: '쉬움', 2: '보통', 3: '어려움' };

const idx = (s: OmokState, x: number, y: number) => y * s.size + x;
const inside = (s: OmokState, x: number, y: number) => x >= 0 && y >= 0 && x < s.size && y < s.size;

/** 이기는 데 필요한 가장 적은 수 (max 안에 없으면 0) */
export function minWin(s: OmokState, max: number): number {
  const cand = candidates(s);
  for (let n = 1; n <= max; n++) if (cand.some((m) => isWinningMove(s, m, n))) return n;
  return 0;
}

/** 상대가 막을 자리: 내 5목 자리가 있으면 그중 하나, 없으면 가장 급한 곳 */
export function defenderReply(s: OmokState): Point | null {
  const me = s.turn;
  const mine = fiveCells(s, me).filter((p) => !checkOmokMove(s, p));
  if (mine.length) return mine[0];
  const theirs = fiveCells(s, opponent(me)).filter((p) => !checkOmokMove(s, p));
  if (theirs.length) return theirs[0];
  const c = candidates(s).filter((p) => !checkOmokMove(s, p));
  return c[0] ?? null;
}

// ---- 생성 ----

/** 작은 씨앗 난수 (mulberry32) */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hashString = (str: string) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** 내 줄·상대 줄을 함께 보는 간단한 점수 (흉내 대국용) */
function cellScore(s: OmokState, p: Point, color: Stone): number {
  let score = 0;
  for (const c of [color, opponent(color)]) {
    for (const d of LINE_DIRECTIONS) {
      let n = 0;
      for (const sign of [1, -1]) {
        let x = p.x + d.x * sign;
        let y = p.y + d.y * sign;
        while (inside(s, x, y) && s.board[idx(s, x, y)] === c) {
          n++;
          x += d.x * sign;
          y += d.y * sign;
        }
      }
      score += (c === color ? 1.2 : 1) * 4 ** n;
    }
  }
  return score;
}

function simulatedMove(s: OmokState, rand: () => number): Point | null {
  if (s.moves.length === 0) {
    const c = Math.floor(s.size / 2);
    return { x: c - 2 + Math.floor(rand() * 5), y: c - 2 + Math.floor(rand() * 5) };
  }
  const legal = candidates(s).filter((p) => !checkOmokMove(s, p));
  if (!legal.length) return null;
  // 바로 이기거나 막아야 하는 자리는 피해서, 판이 더 무르익게 한다
  const safe = legal.filter((p) => !makesFive(s, p, s.turn) && !makesFive(s, p, opponent(s.turn)));
  const pool = safe.length ? safe : legal;
  const scored = pool.map((p) => ({ p, v: cellScore(s, p, s.turn) * (0.4 + rand()) }));
  scored.sort((a, b) => b.v - a.v);
  return scored[Math.floor(rand() * Math.min(3, scored.length))].p;
}

function isGoodPuzzle(s: OmokState, level: PuzzleLevel): boolean {
  if (s.result.kind !== 'playing' || s.moves.length < 9) return false;
  if (level >= 2 && fiveCells(s, opponent(s.turn)).length > 0) return false; // 막기부터 해야 하는 판은 제외
  if (level === 1) return fiveCells(s, s.turn).filter((p) => !checkOmokMove(s, p)).length === 1;
  return minWin(s, level) === level;
}

/** 날짜 문자열(예: 2026-12-20)과 난이도로 문제를 만든다. 같은 날은 언제나 같은 문제 */
export function makeOmokPuzzle(day: string, level: PuzzleLevel): OmokPuzzle {
  for (let attempt = 0; attempt < 60; attempt++) {
    const rand = seeded(hashString(`${day}#${level}#${attempt}`));
    let s = createOmok({}, PUZZLE_SIZE);
    while (s.result.kind === 'playing' && s.moves.length < 70) {
      if (isGoodPuzzle(s, level)) return { level, size: PUZZLE_SIZE, moves: [...s.moves] };
      const m = simulatedMove(s, rand);
      if (!m) break;
      s = playOmok(s, m);
    }
  }
  // 아주 드물게 못 찾으면 고정 문제 (흑 차례, 가로 4개)
  return { level: 1, size: PUZZLE_SIZE, moves: [{ x: 5, y: 7 }, { x: 5, y: 8 }, { x: 6, y: 7 }, { x: 6, y: 8 }, { x: 7, y: 7 }, { x: 7, y: 8 }, { x: 8, y: 7 }, { x: 9, y: 9 }] };
}

export function puzzleState(p: OmokPuzzle): OmokState {
  return p.moves.reduce((s, m) => playOmok(s, m), createOmok({}, p.size));
}
