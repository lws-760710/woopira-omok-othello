import { describe, expect, it } from 'vitest';
import { createOmok, playOmok } from '../engine/omok/omok';
import { candidates, defenderReply, fiveCells, isWinningMove, makeOmokPuzzle, minWin, puzzleState } from './omokPuzzle';

const build = (moves: [number, number][]) => moves.reduce((s, [x, y]) => playOmok(s, { x, y }), createOmok({}, 15));

describe('오목 묘수 풀이기', () => {
  it('한 수 5목', () => {
    // 흑: (3..6,7) 가로 4개, 백은 멀리
    const s = build([[3, 7], [3, 1], [4, 7], [5, 1], [5, 7], [7, 1], [6, 7], [9, 1]]);
    expect(s.turn).toBe('black');
    expect(fiveCells(s, 'black').length).toBe(2);
    expect(isWinningMove(s, { x: 7, y: 7 }, 1)).toBe(true);
    expect(minWin(s, 3)).toBe(1);
  });

  it('열린 3에서 열린 4 만들기 = 두 수 안에 승리', () => {
    // 흑 (5,7)(6,7)(7,7) 열린 삼, 백은 멀리 흩어 둠
    const s = build([[5, 7], [1, 1], [6, 7], [13, 1], [7, 7], [1, 13]]);
    expect(minWin(s, 3)).toBe(2);
    expect(isWinningMove(s, { x: 8, y: 7 }, 2)).toBe(true);
    expect(isWinningMove(s, { x: 8, y: 8 }, 2)).toBe(false);
  });

  it('같은 날은 같은 문제, 난이도에 맞는 판', () => {
    for (const level of [1, 2, 3] as const) {
      const a = makeOmokPuzzle('2026-12-20', level);
      expect(makeOmokPuzzle('2026-12-20', level)).toEqual(a);
      const s = puzzleState(a);
      expect(minWin(s, 3)).toBe(a.level);
    }
  });

  it('정답대로 두면 상대가 어떻게 막아도 정해진 수 안에 이긴다', () => {
    for (const day of ['2026-12-20', '2027-01-02', '2027-03-15']) {
      for (const level of [2, 3] as const) {
        let s = puzzleState(makeOmokPuzzle(day, level));
        const me = s.turn;
        for (let left = level; left > 0 && s.result.kind === 'playing'; left--) {
          const m = candidates(s).find((c) => isWinningMove(s, c, left))!;
          expect(m).toBeTruthy();
          s = playOmok(s, m);
          if (s.result.kind !== 'playing') break;
          s = playOmok(s, defenderReply(s)!);
        }
        expect(s.result).toMatchObject({ kind: 'win', winner: me });
      }
    }
  });
});
