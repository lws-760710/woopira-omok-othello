import { describe, expect, it } from 'vitest';
import type { Cell } from '../engine/common/types';
import { createOmok, isLegalOmokMove, playOmok, type OmokState } from '../engine/omok/omok';
import { createReversi, isLegalReversiMove, playReversi, type ReversiState } from '../engine/reversi/reversi';
import { chooseOmokMove } from './omokAi';
import { makeRng, type AiLevel } from './random';
import { chooseReversiMove } from './reversiAi';

const LEVELS: AiLevel[] = [1, 2, 3, 4, 5];

function omokFrom(rows: string[], turn: 'black' | 'white' = 'black'): OmokState {
  const s = createOmok();
  const board: Cell[] = s.board.slice();
  rows.forEach((row, y) => [...row].forEach((ch, x) => (board[y * 15 + x] = ch === 'X' ? 'black' : ch === 'O' ? 'white' : null)));
  const n = board.filter(Boolean).length;
  return { ...s, board, turn, moves: Array.from({ length: n }, () => ({ x: 0, y: 0 })) };
}

function reversiFrom(rows: string[], turn: 'black' | 'white' = 'black'): ReversiState {
  const s = createReversi();
  const board: Cell[] = new Array(64).fill(null);
  rows.forEach((row, y) => [...row].forEach((ch, x) => (board[y * 8 + x] = ch === 'X' ? 'black' : ch === 'O' ? 'white' : null)));
  return { ...s, board, turn };
}

describe('오목 AI', () => {
  it('첫 수는 가운데', () => {
    expect(chooseOmokMove(createOmok(), 3)).toEqual({ x: 7, y: 7 });
  });

  it.each([3, 4, 5] as AiLevel[])('레벨 %i: 이길 수 있으면 5목을 완성한다', (level) => {
    const s = omokFrom(['', '', '', '', '', '', '', '...XXXX', '', 'OOO'], 'black');
    const m = chooseOmokMove(s, level, makeRng(1))!;
    expect([{ x: 2, y: 7 }, { x: 7, y: 7 }]).toContainEqual(m);
  });

  it.each([3, 4, 5] as AiLevel[])('레벨 %i: 상대의 4를 막는다', (level) => {
    const s = omokFrom(['', '', '', '', '', '', '', '..OOOOX', '', '.X......X'], 'black');
    expect(chooseOmokMove(s, level, makeRng(2))).toEqual({ x: 1, y: 7 });
  });

  it.each([4, 5] as AiLevel[])('레벨 %i: 상대의 열린 3을 막는다', (level) => {
    const s = omokFrom(['', '', '', '', '', '', '', '....OOO', '', '..X.....X'], 'black');
    const m = chooseOmokMove(s, level, makeRng(3))!;
    expect([{ x: 3, y: 7 }, { x: 7, y: 7 }, { x: 2, y: 7 }, { x: 8, y: 7 }]).toContainEqual(m);
  });

  it('19줄 판: 첫 수는 가운데, 상대 4를 막는다', () => {
    expect(chooseOmokMove(createOmok({}, 19), 3)).toEqual({ x: 9, y: 9 });
    let s = createOmok({}, 19);
    for (const m of [{ x: 0, y: 18 }, { x: 10, y: 10 }, { x: 2, y: 18 }, { x: 11, y: 10 }, { x: 4, y: 18 }, { x: 12, y: 10 }, { x: 6, y: 18 }, { x: 13, y: 10 }])
      s = playOmok(s, m);
    expect([{ x: 9, y: 10 }, { x: 14, y: 10 }]).toContainEqual(chooseOmokMove(s, 4, makeRng(1)));
  });

  it('AI끼리 두어도 항상 둘 수 있는 수만 두고 끝난다', () => {
    for (const level of LEVELS) {
      let s = createOmok();
      const rng = makeRng(level * 7);
      while (s.result.kind === 'playing' && s.moves.length < 225) {
        const m = chooseOmokMove(s, level, rng);
        expect(m).not.toBeNull();
        expect(isLegalOmokMove(s, m!)).toBe(true);
        s = playOmok(s, m!);
      }
      expect(s.result.kind).not.toBe('playing');
    }
  });
});

describe('리버시 AI', () => {
  it.each(LEVELS)('레벨 %i: 항상 둘 수 있는 수를 둔다', (level) => {
    let s = createReversi();
    const rng = makeRng(level);
    while (s.result.kind === 'playing') {
      const m = chooseReversiMove(s, level, rng);
      expect(m).not.toBeNull();
      expect(isLegalReversiMove(s, m!)).toBe(true);
      s = playReversi(s, m!);
    }
    // 레벨 5는 한 판 전체를 깊게 읽어 로컬에서도 4초 가까이 걸려 기본 5초 제한에 걸린다.
  }, 30_000);

  it.each([3, 4, 5] as AiLevel[])('레벨 %i: 모서리를 잡을 수 있으면 잡는다', (level) => {
    const s = reversiFrom(['.OX.....', '..O.....', '...X....', '', '', '', '', ''], 'black');
    expect(chooseReversiMove(s, level, makeRng(5))).toEqual({ x: 0, y: 0 });
  });

  it('고수는 초급을 대부분 이긴다', () => {
    let strongWins = 0;
    for (let g = 0; g < 6; g++) {
      const strongIsBlack = g % 2 === 0;
      const rng = makeRng(100 + g);
      let s = createReversi();
      while (s.result.kind === 'playing') {
        const strongTurn = (s.turn === 'black') === strongIsBlack;
        s = playReversi(s, chooseReversiMove(s, strongTurn ? 4 : 2, rng)!);
      }
      if (s.result.kind === 'win' && (s.result.winner === 'black') === strongIsBlack) strongWins++;
    }
    expect(strongWins).toBeGreaterThanOrEqual(4);
  });
});
