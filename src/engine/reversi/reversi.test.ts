import { describe, expect, it } from 'vitest';
import type { Cell } from '../common/types';
import { countStones, createReversi, getFlips, getLegalMoves, isLegalReversiMove, playReversi, undoReversi, type ReversiState } from './reversi';

function fromDiagram(rows: string[], turn: 'black' | 'white' = 'black'): ReversiState {
  const s = createReversi();
  const board: Cell[] = new Array(64).fill(null);
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      board[y * 8 + x] = ch === 'X' ? 'black' : ch === 'O' ? 'white' : null;
    }),
  );
  return { ...s, board, turn };
}

describe('리버시', () => {
  it('시작 배치: 가운데 4개, 흑 선공, 둘 수 있는 곳 4개', () => {
    const s = createReversi();
    expect(countStones(s)).toEqual({ black: 2, white: 2 });
    expect(s.turn).toBe('black');
    expect(getLegalMoves(s, 'black')).toEqual([
      { x: 3, y: 2 },
      { x: 2, y: 3 },
      { x: 5, y: 4 },
      { x: 4, y: 5 },
    ]);
  });

  it('끼운 돌을 뒤집는다', () => {
    const s = playReversi(createReversi(), { x: 3, y: 2 });
    expect(s.board[3 * 8 + 3]).toBe('black');
    expect(countStones(s)).toEqual({ black: 4, white: 1 });
    expect(s.turn).toBe('white');
  });

  it('여러 방향을 한 번에 뒤집는다', () => {
    const s = fromDiagram([
      'X.X.X...',
      '.OOO....',
      'XO.OX...',
      '.OOO....',
      'X.X.X...',
    ]);
    expect(getFlips(s, { x: 2, y: 2 }, 'black')).toHaveLength(8);
  });

  it('뒤집을 돌이 없는 자리는 둘 수 없다', () => {
    const s = createReversi();
    expect(isLegalReversiMove(s, { x: 0, y: 0 })).toBe(false);
    expect(() => playReversi(s, { x: 0, y: 0 })).toThrow();
  });

  it('상대가 둘 곳이 없으면 패스되고 같은 사람이 또 둔다', () => {
    // 흑이 (2,0)에 두면 백은 둘 곳이 없고, 흑은 (4,0)에 둘 수 있다
    const s = fromDiagram(['XO...OOX']);
    const n = playReversi(s, { x: 2, y: 0 });
    expect(n.board[1]).toBe('black');
    expect(n.turn).toBe('black');
    expect(n.moves.at(-1)).toBeNull();
    expect(n.result.kind).toBe('playing');
  });

  it('둘 다 둘 곳이 없으면 끝나고 돌이 많은 쪽이 이긴다', () => {
    const s = fromDiagram(['XO......']);
    const n = playReversi(s, { x: 2, y: 0 });
    expect(n.result).toEqual({ kind: 'win', winner: 'black', black: 3, white: 0 });
  });

  it('돌 수가 같으면 무승부', () => {
    const s = fromDiagram(['XO......', '', '', '', '', '', '', 'OOO.....']);
    const n = playReversi(s, { x: 2, y: 0 });
    expect(n.result).toEqual({ kind: 'draw', black: 3, white: 3 });
  });

  it('한 수로 여러 방향 끼우고 끝나는 경우', () => {
    const m = playReversi(fromDiagram(['XO.OX']), { x: 2, y: 0 });
    expect(m.result).toEqual({ kind: 'win', winner: 'black', black: 5, white: 0 });
  });

  it('무르기는 패스를 함께 되돌린다', () => {
    let s = createReversi();
    s = playReversi(s, { x: 3, y: 2 });
    s = playReversi(s, { x: 2, y: 2 });
    const u = undoReversi(s);
    expect(u.moves).toHaveLength(1);
    expect(u.turn).toBe('white');
  });

  it('랜덤 대국은 항상 끝나고 돌 수가 맞는다', () => {
    let seed = 42;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let g = 0; g < 50; g++) {
      let s = createReversi();
      let guard = 0;
      while (s.result.kind === 'playing' && guard++ < 100) {
        const moves = getLegalMoves(s, s.turn);
        expect(moves.length).toBeGreaterThan(0);
        s = playReversi(s, moves[Math.floor(rand() * moves.length)]);
      }
      expect(s.result.kind).not.toBe('playing');
      const c = countStones(s);
      expect(c.black + c.white).toBeLessThanOrEqual(64);
    }
  });
});
