import { type Cell, type Point, type Stone, LINE_DIRECTIONS, opponent } from '../common/types';

/**
 * 오목 규칙 엔진 (흑백스톤 기본룰 = "쉬운 일반룰")
 * - 15x15 판, 흑 선공
 * - 가로/세로/대각선으로 정확히 5개를 이으면 승리 (국내 일반룰: 6목 이상은 승리 아님, 옵션으로 허용 가능)
 * - 쌍삼(3-3) 금지: 흑·백 모두 적용 (옵션)
 *   단, 그 수로 바로 5목이 완성되면 금수가 아니다.
 * - 판이 가득 차면 무승부
 * 게임 상태는 불변(immutable) 객체로 다루고, play()가 새 상태를 돌려준다.
 */

export const OMOK_SIZE = 15;

export interface OmokRules {
  /** 쌍삼 금지 (기본 true) */
  forbidDoubleThree: boolean;
  /** 6목 이상도 승리로 인정 (기본 false = 국내 일반룰) */
  allowOverline: boolean;
}

export const DEFAULT_OMOK_RULES: OmokRules = {
  forbidDoubleThree: true,
  allowOverline: false,
};

export type OmokResult =
  | { kind: 'playing' }
  | { kind: 'win'; winner: Stone; line: Point[] }
  | { kind: 'draw' };

export interface OmokState {
  readonly size: number;
  readonly board: readonly Cell[]; // index = y * size + x
  readonly turn: Stone;
  readonly moves: readonly Point[];
  readonly result: OmokResult;
  readonly rules: OmokRules;
}

export type OmokMoveError = 'game-over' | 'out-of-bounds' | 'occupied' | 'forbidden-double-three';

export function createOmok(rules: Partial<OmokRules> = {}, size = OMOK_SIZE): OmokState {
  return {
    size,
    board: new Array<Cell>(size * size).fill(null),
    turn: 'black',
    moves: [],
    result: { kind: 'playing' },
    rules: { ...DEFAULT_OMOK_RULES, ...rules },
  };
}

const inBounds = (size: number, x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size;
const at = (s: { size: number; board: readonly Cell[] }, x: number, y: number): Cell | 'wall' =>
  inBounds(s.size, x, y) ? s.board[y * s.size + x] : 'wall';

export function getCell(state: OmokState, p: Point): Cell {
  return state.board[p.y * state.size + p.x];
}

/** 놓인 돌 p를 지나는 방향 d의 연속 돌 목록 */
function runThrough(board: { size: number; board: readonly Cell[] }, p: Point, d: Point, color: Stone): Point[] {
  const line: Point[] = [p];
  for (let k = 1; at(board, p.x + d.x * k, p.y + d.y * k) === color; k++) line.push({ x: p.x + d.x * k, y: p.y + d.y * k });
  for (let k = 1; at(board, p.x - d.x * k, p.y - d.y * k) === color; k++) line.unshift({ x: p.x - d.x * k, y: p.y - d.y * k });
  return line;
}

/** p에 color 돌이 놓였다고 보고, 5목(규칙에 맞는)이 생기면 그 줄을 돌려준다 */
function findFive(b: { size: number; board: readonly Cell[] }, p: Point, color: Stone, rules: OmokRules): Point[] | null {
  for (const d of LINE_DIRECTIONS) {
    const run = runThrough(b, p, d, color);
    if (run.length === 5 || (run.length > 5 && rules.allowOverline)) return run;
  }
  return null;
}

/**
 * 방향 d에서 p의 돌이 "열린 삼"을 이루는지.
 * 열린 삼 = 빈 칸 하나를 더 채우면 양쪽이 열린 4(열린 사, 막을 수 없는 4)가 되는 3.
 * 띈 삼(●●_●)도 포함된다.
 */
function isOpenThreeInDirection(b: { size: number; board: Cell[] }, p: Point, d: Point, color: Stone, rules: OmokRules): boolean {
  for (let k = -4; k <= 4; k++) {
    if (k === 0) continue;
    const q = { x: p.x + d.x * k, y: p.y + d.y * k };
    if (at(b, q.x, q.y) !== null) continue;
    const qi = q.y * b.size + q.x;
    b.board[qi] = color;
    const run = runThrough(b, q, d, color);
    const containsP = run.some((r) => r.x === p.x && r.y === p.y);
    let openFour = false;
    if (containsP && run.length === 4) {
      const first = run[0];
      const last = run[3];
      const before = { x: first.x - d.x, y: first.y - d.y };
      const after = { x: last.x + d.x, y: last.y + d.y };
      openFour = at(b, before.x, before.y) === null && at(b, after.x, after.y) === null;
      // 장목이 승리가 아니면, 끝을 채웠을 때 6목이 되는 쪽은 5목 자리가 아니다
      if (openFour && !rules.allowOverline) {
        const before2 = at(b, before.x - d.x, before.y - d.y);
        const after2 = at(b, after.x + d.x, after.y + d.y);
        openFour = before2 !== color && after2 !== color;
      }
    }
    b.board[qi] = null;
    if (openFour) return true;
  }
  return false;
}

/** p에 color를 두면 쌍삼(열린 삼 2개 이상)이 되는지. 5목이 완성되면 false */
export function isDoubleThree(state: OmokState, p: Point, color: Stone = state.turn): boolean {
  if (getCell(state, p) !== null) return false;
  const b = { size: state.size, board: state.board.slice() };
  b.board[p.y * b.size + p.x] = color;
  if (findFive(b, p, color, state.rules)) return false;
  let threes = 0;
  for (const d of LINE_DIRECTIONS) {
    if (isOpenThreeInDirection(b, p, d, color, state.rules)) threes++;
    if (threes >= 2) return true;
  }
  return false;
}

export function checkOmokMove(state: OmokState, p: Point): OmokMoveError | null {
  if (state.result.kind !== 'playing') return 'game-over';
  if (!inBounds(state.size, p.x, p.y)) return 'out-of-bounds';
  if (getCell(state, p) !== null) return 'occupied';
  if (state.rules.forbidDoubleThree && isDoubleThree(state, p)) return 'forbidden-double-three';
  return null;
}

export function isLegalOmokMove(state: OmokState, p: Point): boolean {
  return checkOmokMove(state, p) === null;
}

/** 수를 둔다. 불법이면 에러를 던진다. */
export function playOmok(state: OmokState, p: Point): OmokState {
  const err = checkOmokMove(state, p);
  if (err) throw new Error(`illegal omok move (${p.x},${p.y}): ${err}`);
  const board = state.board.slice();
  board[p.y * state.size + p.x] = state.turn;
  const moves = [...state.moves, p];
  const line = findFive({ size: state.size, board }, p, state.turn, state.rules);
  let result: OmokResult = { kind: 'playing' };
  if (line) result = { kind: 'win', winner: state.turn, line };
  else if (moves.length === state.size * state.size) result = { kind: 'draw' };
  return { ...state, board, moves, result, turn: opponent(state.turn) };
}

/** 한 수 무르기 (처음부터 다시 둬서 계산) */
export function undoOmok(state: OmokState, count = 1): OmokState {
  let s = createOmok(state.rules, state.size);
  for (const m of state.moves.slice(0, Math.max(0, state.moves.length - count))) s = playOmok(s, m);
  return s;
}
