import { describe, expect, it } from 'vitest';
import { analyzeOmok, analyzeReversi } from './keyMoment';
import { DEFAULT_OMOK_RULES } from '../engine/omok/omok';
import { createReversi, getLegalMoves, playReversi } from '../engine/reversi/reversi';
import type { Point } from '../engine/common/types';

describe('결정적 한 수', () => {
  it('오목: 상대 4를 막지 않은 수를 찾고 막는 자리를 알려 준다', () => {
    const p = (x: number, y: number): Point => ({ x, y });
    // 흑(사람)이 엉뚱한 곳에 두는 사이 백이 윗줄에 4를 만들고, 흑이 또 안 막음
    const moves = [p(9, 9), p(0, 0), p(18, 18), p(1, 0), p(18, 16), p(2, 0), p(16, 18), p(3, 0), p(14, 14), p(4, 0)];
    const km = analyzeOmok(moves, 'black', DEFAULT_OMOK_RULES, 19);
    expect(km).not.toBeNull();
    expect(km!.ply).toBe(8);
    expect(km!.kind).toBe('missed-block');
    expect(km!.better).toEqual(p(4, 0));
  });

  it('리버시: 끝까지 둔 판에서 오류 없이 사람 차례의 수를 고른다', () => {
    let s = createReversi();
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    while (s.result.kind === 'playing') {
      const ms = getLegalMoves(s, s.turn);
      s = playReversi(s, ms[Math.floor(rnd() * ms.length)]);
    }
    const km = analyzeReversi(s.moves, 'black');
    expect(km).not.toBeNull();
    const real = s.moves.filter((m): m is Point => m !== null);
    expect(real[km!.ply]).toEqual(km!.played);
  }, 30_000);
});
