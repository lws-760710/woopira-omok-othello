import { describe, expect, it } from 'vitest';
import type { Cell, Point } from '../common/types';
import { checkOmokMove, createOmok, isDoubleThree, playOmok, undoOmok, type OmokState } from './omok';

/** 테스트용: 판 그림으로 상태 만들기. X=흑, O=백, .=빈칸. 차례는 흑 */
function fromDiagram(rows: string[], rules = {}): OmokState {
  const s = createOmok(rules);
  const board: Cell[] = s.board.slice();
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      board[y * s.size + x] = ch === 'X' ? 'black' : ch === 'O' ? 'white' : null;
    }),
  );
  return { ...s, board };
}

function playAll(moves: Point[]) {
  return moves.reduce((s, m) => playOmok(s, m), createOmok());
}

describe('오목 기본', () => {
  it('흑이 먼저 두고 차례가 번갈아 바뀐다', () => {
    let s = createOmok();
    expect(s.turn).toBe('black');
    s = playOmok(s, { x: 7, y: 7 });
    expect(s.turn).toBe('white');
    expect(s.board[7 * 15 + 7]).toBe('black');
  });

  it('이미 돌이 있는 곳과 판 밖은 둘 수 없다', () => {
    const s = playOmok(createOmok(), { x: 7, y: 7 });
    expect(checkOmokMove(s, { x: 7, y: 7 })).toBe('occupied');
    expect(checkOmokMove(s, { x: 15, y: 0 })).toBe('out-of-bounds');
  });

  it.each([
    ['가로', { x: 1, y: 0 }],
    ['세로', { x: 0, y: 1 }],
    ['대각선 ↘', { x: 1, y: 1 }],
    ['대각선 ↗', { x: 1, y: -1 }],
  ])('%s 5목이면 승리', (_name, d) => {
    const moves: Point[] = [];
    for (let i = 0; i < 5; i++) {
      moves.push({ x: 5 + d.x * i, y: 7 + d.y * i }); // 흑
      if (i < 4) moves.push({ x: i * 2, y: d.y === 0 ? 14 : 0 }); // 백은 멀리
    }
    const s = playAll(moves);
    expect(s.result.kind).toBe('win');
    if (s.result.kind === 'win') {
      expect(s.result.winner).toBe('black');
      expect(s.result.line).toHaveLength(5);
    }
    expect(checkOmokMove(s, { x: 14, y: 14 })).toBe('game-over');
  });

  it('4목은 아직 승리가 아니다', () => {
    const s = playAll([
      { x: 0, y: 7 }, { x: 0, y: 0 },
      { x: 1, y: 7 }, { x: 1, y: 0 },
      { x: 2, y: 7 }, { x: 2, y: 0 },
      { x: 3, y: 7 },
    ]);
    expect(s.result.kind).toBe('playing');
  });

  it('장목(6목)은 기본 규칙(국내 일반룰)에서 승리가 아니고, 옵션으로 허용할 수 있다', () => {
    const rows = ['XXX.XX'];
    const off = playOmok(fromDiagram(rows), { x: 3, y: 0 });
    expect(off.result.kind).toBe('playing');
    const on = playOmok(fromDiagram(rows, { allowOverline: true }), { x: 3, y: 0 });
    expect(on.result.kind).toBe('win');
  });

  it('무르기', () => {
    const s = playAll([{ x: 7, y: 7 }, { x: 8, y: 8 }, { x: 6, y: 6 }]);
    const u = undoOmok(s);
    expect(u.moves).toHaveLength(2);
    expect(u.turn).toBe('black');
    expect(u.board[6 * 15 + 6]).toBeNull();
  });
});

describe('쌍삼 금지', () => {
  it('열린 삼 두 개가 동시에 생기면 금수 (흑)', () => {
    // (7,7)에 두면 가로 ..XX? 와 세로 삼이 동시에 생김
    const s = fromDiagram([
      '...............',
      '...............',
      '...............',
      '...............',
      '...............',
      '.......X.......',
      '.......X.......',
      '.....XX........',
    ]);
    expect(isDoubleThree(s, { x: 7, y: 7 })).toBe(true);
    expect(checkOmokMove(s, { x: 7, y: 7 })).toBe('forbidden-double-three');
  });

  it('백에게도 적용된다', () => {
    const s = { ...fromDiagram([
      '...............',
      '...............',
      '...............',
      '...............',
      '...............',
      '.......O.......',
      '.......O.......',
      '.....OO........',
    ]), turn: 'white' as const };
    expect(checkOmokMove(s, { x: 7, y: 7 })).toBe('forbidden-double-three');
  });

  it('띈 삼(●●_●)도 열린 삼으로 센다', () => {
    const s = fromDiagram([
      '...............',
      '...............',
      '...............',
      '...............',
      '.......X.......',
      '...............',
      '.......X.......',
      '....XX.........',
    ]);
    // (7,7): 가로 XX.X 띈삼 + 세로 X.XX 띈삼
    expect(isDoubleThree(s, { x: 7, y: 7 })).toBe(true);
  });

  it('한쪽이 막힌 삼은 세지 않는다', () => {
    const s = fromDiagram([
      '...............',
      '...............',
      '...............',
      '...............',
      '...............',
      '.......X.......',
      '.......X.......',
      '....OXX........',
    ]);
    expect(isDoubleThree(s, { x: 7, y: 7 })).toBe(false);
  });

  it('판 끝에 붙은 삼은 열린 삼이 아니다', () => {
    const s = fromDiagram([
      'XX.............',
      '...............',
      '..X............',
      '..X............',
    ]);
    // (2,0): 가로 XXX 이지만 왼쪽이 판 끝 → 열린 삼 아님. 세로 삼만 하나
    expect(isDoubleThree(s, { x: 2, y: 0 })).toBe(false);
  });

  it('삼+사(4-3)는 허용', () => {
    const s = fromDiagram([
      '...............',
      '...............',
      '...............',
      '...............',
      '.......X.......',
      '.......X.......',
      '.......X.......',
      '.....XX........',
    ]);
    expect(checkOmokMove(s, { x: 7, y: 7 })).toBeNull();
  });

  it('5목이 완성되는 수는 쌍삼이어도 둘 수 있다', () => {
    const s = fromDiagram([
      '...............',
      '...............',
      '...............',
      '...............',
      '...............',
      '.......X.......',
      '.......X.......',
      '...XXXX........',
    ]);
    expect(checkOmokMove(s, { x: 7, y: 7 })).toBeNull();
  });

  it('채우면 6목이 되는 삼은 열린 삼으로 세지 않는다 (장목 불인정일 때)', () => {
    const s = fromDiagram([
      '...............',
      '...............',
      '...............',
      '...............',
      '...............',
      '.......X.......',
      '.......X.......',
      '.....XX..X.....',
    ]);
    // (7,7)에 두면 세로 삼 + 가로 .XXX.X
    // 가로를 열린 4로 만들 후보는 (4,7)뿐인데, 그 4의 오른쪽 끝(8,7)을 채우면 (9,7)과 이어져 6목 → 열린 4 아님
    // 장목 불인정이면 가로는 삼이 아니므로 쌍삼 아님. 장목 인정이면 쌍삼
    expect(isDoubleThree(s, { x: 7, y: 7 })).toBe(false);
    expect(isDoubleThree({ ...s, rules: { ...s.rules, allowOverline: true } }, { x: 7, y: 7 })).toBe(true);
  });

  it('옵션으로 끌 수 있다', () => {
    const s = fromDiagram(
      ['', '', '', '', '', '.......X', '.......X', '.....XX'],
      { forbidDoubleThree: false },
    );
    expect(checkOmokMove(s, { x: 7, y: 7 })).toBeNull();
  });
});
