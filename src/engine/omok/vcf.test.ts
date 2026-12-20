import { describe, expect, it } from 'vitest';
import { createOmok, playOmok } from './omok';
import { findVcf } from './vcf';
import { chooseOmokMove } from '../../ai/omokAi';

const build = (moves: [number, number][]) => moves.reduce((s, [x, y]) => playOmok(s, { x, y }), createOmok({}, 19));

describe('4로 몰아 이기기 (VCF)', () => {
  it('4-4를 만드는 첫 수를 찾는다', () => {
    // 흑: 가로 (5,9)(6,9)(7,9) 막힌 삼 + 세로 (8,6)(8,7)(8,8) 막힌 삼 → (8,9)에 두면 4-4
    const s = build([
      [5, 9], [4, 9], [6, 9], [8, 5], [7, 9], [1, 1],
      [8, 6], [17, 1], [8, 7], [1, 17], [8, 8], [17, 17],
    ]);
    expect(s.turn).toBe('black');
    expect(findVcf(s, 2)).toEqual({ x: 8, y: 9 });
  });

  it('고수 AI는 상대의 4-4 자리를 먼저 막는다', () => {
    // 위와 같은 흑 모양에서 백 차례
    const s = build([
      [5, 9], [4, 9], [6, 9], [8, 5], [7, 9], [1, 1],
      [8, 6], [17, 1], [8, 7], [1, 17], [8, 8], [17, 17], [0, 18],
    ]);
    expect(s.turn).toBe('white');
    const m = chooseOmokMove(s, 5);
    const after = playOmok(s, m!);
    expect(findVcf(after, 5)).toBeNull();
  });
});
