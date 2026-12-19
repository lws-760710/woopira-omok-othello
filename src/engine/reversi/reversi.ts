import { type Cell, type Point, type Stone, ALL_DIRECTIONS, opponent } from '../common/types';

/**
 * 리버시 규칙 엔진 (8x8)
 * - 시작: 가운데 4칸 (d4 백, e4 흑, d5 흑, e5 백), 흑 선공
 * - 상대 돌을 한 방향 이상 사이에 끼우는 자리에만 둘 수 있고, 끼운 돌은 모두 뒤집힌다
 * - 둘 곳이 없으면 자동으로 차례가 넘어간다(패스). 둘 다 둘 곳이 없으면 종료
 * - 종료 시 돌이 많은 쪽 승리, 같으면 무승부
 */

export const REVERSI_SIZE = 8;

export type ReversiResult =
  | { kind: 'playing' }
  | { kind: 'win'; winner: Stone; black: number; white: number }
  | { kind: 'draw'; black: number; white: number };

export interface ReversiState {
  readonly size: number;
  readonly board: readonly Cell[];
  readonly turn: Stone;
  /** 둔 수 기록. null = 패스 */
  readonly moves: readonly (Point | null)[];
  readonly result: ReversiResult;
}

const idx = (size: number, p: Point) => p.y * size + p.x;
const inBounds = (size: number, x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size;

export function createReversi(size = REVERSI_SIZE): ReversiState {
  const board = new Array<Cell>(size * size).fill(null);
  const m = size / 2;
  board[idx(size, { x: m - 1, y: m - 1 })] = 'white';
  board[idx(size, { x: m, y: m })] = 'white';
  board[idx(size, { x: m, y: m - 1 })] = 'black';
  board[idx(size, { x: m - 1, y: m })] = 'black';
  return { size, board, turn: 'black', moves: [], result: { kind: 'playing' } };
}

/** color가 p에 두면 뒤집히는 돌 목록. 빈 배열이면 둘 수 없는 자리 */
export function getFlips(state: Pick<ReversiState, 'size' | 'board'>, p: Point, color: Stone): Point[] {
  const { size, board } = state;
  if (!inBounds(size, p.x, p.y) || board[idx(size, p)] !== null) return [];
  const other = opponent(color);
  const flips: Point[] = [];
  for (const d of ALL_DIRECTIONS) {
    const line: Point[] = [];
    let x = p.x + d.x;
    let y = p.y + d.y;
    while (inBounds(size, x, y) && board[y * size + x] === other) {
      line.push({ x, y });
      x += d.x;
      y += d.y;
    }
    if (line.length > 0 && inBounds(size, x, y) && board[y * size + x] === color) flips.push(...line);
  }
  return flips;
}

export function getLegalMoves(state: Pick<ReversiState, 'size' | 'board'>, color: Stone): Point[] {
  const out: Point[] = [];
  for (let y = 0; y < state.size; y++)
    for (let x = 0; x < state.size; x++) if (getFlips(state, { x, y }, color).length > 0) out.push({ x, y });
  return out;
}

export function countStones(state: Pick<ReversiState, 'board'>): { black: number; white: number } {
  let black = 0;
  let white = 0;
  for (const c of state.board) {
    if (c === 'black') black++;
    else if (c === 'white') white++;
  }
  return { black, white };
}

function finalResult(board: readonly Cell[]): ReversiResult {
  const { black, white } = countStones({ board });
  if (black === white) return { kind: 'draw', black, white };
  return { kind: 'win', winner: black > white ? 'black' : 'white', black, white };
}

export function isLegalReversiMove(state: ReversiState, p: Point): boolean {
  return state.result.kind === 'playing' && getFlips(state, p, state.turn).length > 0;
}

/**
 * 수를 둔다. 다음 차례가 둘 곳이 없으면 패스(moves에 null 기록)하고,
 * 양쪽 모두 둘 곳이 없으면 게임을 끝낸다. 불법이면 에러를 던진다.
 */
export function playReversi(state: ReversiState, p: Point): ReversiState {
  if (state.result.kind !== 'playing') throw new Error('game over');
  const flips = getFlips(state, p, state.turn);
  if (flips.length === 0) throw new Error(`illegal reversi move (${p.x},${p.y})`);
  const board = state.board.slice();
  board[idx(state.size, p)] = state.turn;
  for (const f of flips) board[idx(state.size, f)] = state.turn;
  const moves: (Point | null)[] = [...state.moves, p];
  const next = opponent(state.turn);
  const view = { size: state.size, board };
  if (getLegalMoves(view, next).length > 0) return { ...state, board, moves, turn: next };
  if (getLegalMoves(view, state.turn).length > 0) {
    moves.push(null); // next 패스
    return { ...state, board, moves, turn: state.turn };
  }
  return { ...state, board, moves, turn: next, result: finalResult(board) };
}

/** 무르기: 마지막 count개의 "실제 수"를 되돌린다 (패스는 자동으로 함께 제거) */
export function undoReversi(state: ReversiState, count = 1): ReversiState {
  const real = state.moves.filter((m): m is Point => m !== null);
  let s = createReversi(state.size);
  for (const m of real.slice(0, Math.max(0, real.length - count))) s = playReversi(s, m);
  return s;
}
