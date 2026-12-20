import type { Cell, Point, Stone } from '../engine/common/types';
import { LINE_DIRECTIONS, opponent } from '../engine/common/types';
import { isLegalOmokMove, playOmok, type OmokState } from '../engine/omok/omok';
import { findVcf } from '../engine/omok/vcf';
import { type AiLevel, type Rng, makeRng } from './random';

/**
 * 오목 AI
 * - 후보: 이미 놓인 돌 주변 2칸 안의 빈 칸 중 둘 수 있는 곳 (쌍삼 금수 제외)
 * - 점수: 그 자리에 놓았을 때 생기는 "5칸 창"들의 돌 수로 공격 점수 + 상대가 놓았을 때의 수비 점수
 *   (5칸 창 안에 상대 돌이 없을 때만 셈. 열린 3·4는 여러 창에 걸쳐 자연히 높은 점수가 된다)
 * - 우선순위: 내 5목 > 상대 5목 막기 > 내 열린 4 > 상대 4 막기 > 점수
 * - 고급 이상: 상위 후보에 대해 상대의 최선 응수까지 한 번 더 읽는다
 * - 고급 이상: 4로 몰아 이기는 수순(VCF)을 찾아 두고, 상대의 VCF 첫 수 자리는 먼저 막는다
 */

interface LevelConfig {
  /** 수비 가중치 (낮으면 공격만 하는 초보처럼) */
  defense: number;
  /** 점수에 섞는 무작위 비율 */
  noise: number;
  /** 상대 응수까지 읽을 상위 후보 수 (0이면 안 읽음) */
  lookahead: number;
  /** 급한 수(5목·4 막기)를 놓칠 확률 */
  miss: number;
  /** 4로 몰아 이기기(VCF)를 몇 수까지 읽을지 (0이면 안 읽음). 상대의 VCF도 같은 깊이로 막는다 */
  vcf: number;
}

const LEVELS: Record<AiLevel, LevelConfig> = {
  1: { defense: 0.4, noise: 0.9, lookahead: 0, miss: 0.5, vcf: 0 },
  2: { defense: 0.7, noise: 0.5, lookahead: 0, miss: 0.2, vcf: 0 },
  3: { defense: 0.9, noise: 0.2, lookahead: 0, miss: 0.03, vcf: 0 },
  4: { defense: 1.0, noise: 0.05, lookahead: 6, miss: 0, vcf: 3 },
  5: { defense: 1.1, noise: 0, lookahead: 12, miss: 0, vcf: 5 },
};

/** 5칸 창 안의 내 돌 개수별 점수 */
const WINDOW_SCORE = [0, 2, 20, 300, 6000, 1_000_000];

type BoardView = { size: number; board: Cell[] };

const at = (b: BoardView, x: number, y: number): Cell | 'wall' =>
  x >= 0 && y >= 0 && x < b.size && y < b.size ? b.board[y * b.size + x] : 'wall';

/** p에 color를 놓았다고 보고 그 자리가 만드는 공격 가치 */
function pointScore(b: BoardView, p: Point, color: Stone, allowOverline: boolean): number {
  let total = 0;
  for (const d of LINE_DIRECTIONS) {
    // 연속 5목 체크 (장목 규칙 반영)
    let run = 1;
    for (let k = 1; at(b, p.x + d.x * k, p.y + d.y * k) === color; k++) run++;
    for (let k = 1; at(b, p.x - d.x * k, p.y - d.y * k) === color; k++) run++;
    if (run === 5 || (run > 5 && allowOverline)) return WINDOW_SCORE[5] * 10;
    for (let start = -4; start <= 0; start++) {
      let mine = 1;
      let blocked = false;
      for (let k = start; k < start + 5; k++) {
        if (k === 0) continue;
        const c = at(b, p.x + d.x * k, p.y + d.y * k);
        if (c === color) mine++;
        else if (c !== null) {
          blocked = true;
          break;
        }
      }
      if (!blocked) total += WINDOW_SCORE[Math.min(mine, 4)];
    }
  }
  return total;
}

function candidates(state: OmokState): Point[] {
  const { size, board } = state;
  if (state.moves.length === 0) return [{ x: Math.floor(size / 2), y: Math.floor(size / 2) }];
  const seen = new Set<number>();
  const out: Point[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (board[y * size + x] === null) continue;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
          const i = ny * size + nx;
          if (board[i] !== null || seen.has(i)) continue;
          seen.add(i);
          out.push({ x: nx, y: ny });
        }
    }
  return out;
}

interface Scored {
  p: Point;
  attack: number;
  defend: number;
  score: number;
}

function scoreAll(state: OmokState, me: Stone, cfg: LevelConfig, rng: Rng): Scored[] {
  const b: BoardView = { size: state.size, board: state.board.slice() };
  const opp = opponent(me);
  const allow = state.rules.allowOverline;
  const list: Scored[] = [];
  for (const p of candidates(state)) {
    if (!isLegalOmokMove(state, p)) continue;
    const attack = pointScore(b, p, me, allow);
    const defend = pointScore(b, p, opp, allow);
    const score = (attack + defend * cfg.defense) * (1 + (rng() - 0.5) * cfg.noise);
    list.push({ p, attack, defend, score });
  }
  return list.sort((a, b) => b.score - a.score);
}

const FIVE = WINDOW_SCORE[5] * 10;

/** 지금 차례(state.turn)의 AI 수를 고른다 */
export function chooseOmokMove(state: OmokState, level: AiLevel, rng: Rng = makeRng()): Point | null {
  if (state.result.kind !== 'playing') return null;
  const me = state.turn;
  const cfg = LEVELS[level];
  const list = scoreAll(state, me, cfg, rng);
  if (list.length === 0) {
    // 후보가 모두 금수면 판 전체에서 둘 수 있는 곳 아무 데나
    for (let y = 0; y < state.size; y++)
      for (let x = 0; x < state.size; x++) if (isLegalOmokMove(state, { x, y })) return { x, y };
    return null;
  }

  const urgent = (pick: (s: Scored) => boolean) => {
    if (cfg.miss > 0 && rng() < cfg.miss) return null;
    return list.find(pick) ?? null;
  };
  // 1) 내가 바로 이기는 수  2) 상대가 바로 이기는 자리 막기
  const win = list.find((s) => s.attack >= FIVE);
  if (win) return win.p;
  const block = urgent((s) => s.defend >= FIVE);
  if (block) return block.p;

  if (cfg.vcf > 0) {
    const mine = findVcf(state, cfg.vcf);
    if (mine) return mine;
    // 상대에게 4로 몰아 이기는 수순이 있으면, 두고 나서 그 수순이 사라지는 자리 중 점수가 높은 곳
    const theirs = findVcf({ ...state, turn: opponent(me) }, cfg.vcf);
    if (theirs) {
      const tries = [theirs, ...list.slice(0, 12).map((s) => s.p)];
      for (const p of tries) {
        if (!isLegalOmokMove(state, p)) continue;
        const after = playOmok(state, p);
        if (!findVcf(after, cfg.vcf, { left: 1500 })) return p;
      }
    }
  }

  if (cfg.lookahead > 0) {
    // 상위 후보마다 상대의 최선 응수 점수를 빼서 다시 고른다
    const top = list.slice(0, cfg.lookahead);
    let best = top[0];
    let bestVal = -Infinity;
    for (const c of top) {
      const board = state.board.slice();
      board[c.p.y * state.size + c.p.x] = me;
      const after: OmokState = { ...state, board, turn: opponent(me), moves: [...state.moves, c.p] };
      const reply = scoreAll(after, opponent(me), { ...cfg, noise: 0 }, rng)[0];
      const val = c.score - (reply ? reply.score * 0.8 : 0);
      if (val > bestVal) {
        bestVal = val;
        best = c;
      }
    }
    return best.p;
  }
  return list[0].p;
}
