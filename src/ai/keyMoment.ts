import type { Point, Stone } from '../engine/common/types';
import { opponent } from '../engine/common/types';
import { createOmok, playOmok, type OmokState } from '../engine/omok/omok';
import { fiveCells, findVcf } from '../engine/omok/vcf';
import { createReversi, playReversi, type ReversiState } from '../engine/reversi/reversi';
import { chooseOmokMove } from './omokAi';
import { scoreReversiMoves } from './reversiAi';

/**
 * 진 판의 "결정적 한 수"
 * - ply: 그 수가 moves에서 몇 번째인지 (복기에서 그 수 직전 판을 보여 준다)
 * - played: 실제로 둔 자리, better: 대신 두면 좋았을 자리
 */
export type KeyMomentKind =
  | 'missed-win' // 이길 수 있었던 자리를 놓침 (오목)
  | 'missed-block' // 상대 4를 막지 못함 (오목)
  | 'opened' // 상대가 4로 몰아 이기는 길이 열림 (오목)
  | 'corner' // 모서리를 잡을 수 있었음 (리버시)
  | 'x-square' // 모서리 옆 위험한 칸에 둠 (리버시)
  | 'better'; // 더 좋은 자리가 있었음

export interface KeyMoment {
  /** 그 수 직전까지 둔 수의 개수 (리버시는 패스 빼고) */
  ply: number;
  played: Point;
  better: Point | null;
  kind: KeyMomentKind;
}

export const KEY_MOMENT_TEXT: Record<KeyMomentKind, string> = {
  'missed-win': '여기서 이길 수 있었어요! 초록 자리에 두면 4로 몰아 이기는 길이 있었어요.',
  'missed-block': '상대의 4(5목 직전)를 막아야 했어요. 초록 자리가 막는 자리예요.',
  opened: '이 수 다음부터 상대가 4로 몰아 이기는 길이 열렸어요. 초록 자리가 더 안전했어요.',
  corner: '모서리를 잡을 수 있었어요. 모서리는 다시 뒤집히지 않는 좋은 자리예요.',
  'x-square': '모서리 대각선 옆 칸은 상대에게 모서리를 내주기 쉬운 자리예요.',
  better: '이 수에서 형세가 크게 기울었어요. 초록 자리가 더 좋았어요.',
};

const VCF_DEPTH = 5;
const same = (a: Point | null, b: Point | null) => !!a && !!b && a.x === b.x && a.y === b.y;

export function analyzeOmok(moves: readonly Point[], human: Stone, rules: OmokState['rules'], size: number): KeyMoment | null {
  let s = createOmok(rules, size);
  const opp = opponent(human);
  let missedWin: KeyMoment | null = null;
  let blunder: KeyMoment | null = null;
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (s.turn === human && s.result.kind === 'playing') {
      const win = findVcf(s, VCF_DEPTH, { left: 3000 });
      const after = playOmok(s, m);
      if (win && !same(win, m) && after.result.kind === 'playing') {
        // 이긴 길을 놓친 마지막 자리가 진짜 놓친 곳
        const keeps = findVcf({ ...after, turn: human }, VCF_DEPTH, { left: 1500 });
        if (!keeps) missedWin = { ply: i, played: m, better: win, kind: 'missed-win' };
      }
      if (!blunder && after.result.kind === 'playing') {
        const theirFives = fiveCells(after, opp);
        const lost = theirFives.length > 0 || !!findVcf(after, VCF_DEPTH, { left: 3000 });
        if (lost) {
          const mustBlock = fiveCells(s, opp);
          const better = mustBlock.length ? mustBlock[0] : chooseOmokMove(s, 5, () => 0.5);
          blunder = { ply: i, played: m, better: better && !same(better, m) ? better : null, kind: mustBlock.length ? 'missed-block' : 'opened' };
        }
      }
      s = after;
    } else {
      s = playOmok(s, m);
    }
  }
  return missedWin ?? blunder;
}

const CORNERS = [0, 7, 56, 63];
const X_SQUARES: Record<number, number> = { 9: 0, 14: 7, 49: 56, 54: 63 };

export function analyzeReversi(moves: readonly (Point | null)[], human: Stone): KeyMoment | null {
  let s: ReversiState = createReversi();
  let worst: { loss: number; km: KeyMoment } | null = null;
  for (const m of moves) {
    if (m === null) continue; // 패스
    if (s.result.kind !== 'playing') break;
    if (s.turn === human) {
      const scored = scoreReversiMoves(s);
      if (scored.length > 1) {
        scored.sort((a, b) => b.v - a.v);
        const played = scored.find((x) => same(x.m, m));
        const best = scored[0];
        const loss = played ? best.v - played.v : 0;
        if (played && !same(best.m, m) && loss > 0 && (!worst || loss > worst.loss)) {
          const bi = best.m.y * 8 + best.m.x;
          const pi = m.y * 8 + m.x;
          const xCorner = X_SQUARES[pi];
          let kind: KeyMomentKind = 'better';
          if (CORNERS.includes(bi)) kind = 'corner';
          else if (xCorner !== undefined && s.board[xCorner] === null) kind = 'x-square';
          worst = { loss, km: { ply: s.moves.filter((x) => x !== null).length, played: m, better: best.m, kind } };
        }
      }
    }
    s = playReversi(s, m);
  }
  return worst?.km ?? null;
}
