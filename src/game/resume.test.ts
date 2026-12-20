import { describe, expect, it } from 'vitest';
import { loadStats } from '../stats/stats';
import { abandonSavedGame, clearSavedGame, loadSavedGame, replayOmok, replayReversi, saveGame } from './resume';

const mem = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
};

describe('이어하기', () => {
  it('저장한 판을 다시 불러오고, 지우면 사라진다', () => {
    const s = mem();
    expect(loadSavedGame(s)).toBeNull();
    saveGame({ game: 'omok', config: { boardSize: 15 }, moves: [{ x: 7, y: 7 }] }, s);
    expect(loadSavedGame(s)?.moves).toEqual([{ x: 7, y: 7 }]);
    clearSavedGame(s);
    expect(loadSavedGame(s)).toBeNull();
  });

  it('정규 대국을 버리면 패배로 기록, 연습은 기록 안 함', () => {
    const s = mem();
    saveGame({ game: 'omok', config: { ai: { level: 2, color: 'white' }, ranked: true }, moves: [{ x: 9, y: 9 }] }, s);
    expect(abandonSavedGame(s)).toBe(true);
    expect(loadStats(s).omok.vsAi[2].lose).toBe(1);
    saveGame({ game: 'omok', config: { ai: { level: 2, color: 'white' }, ranked: false }, moves: [{ x: 9, y: 9 }] }, s);
    expect(abandonSavedGame(s)).toBe(false);
    expect(loadStats(s).omok.vsAi[2].lose).toBe(1);
    expect(loadSavedGame(s)).toBeNull();
  });

  it('수를 다시 둬서 판을 되살린다 (오목·리버시)', () => {
    const o = replayOmok([{ x: 9, y: 9 }, { x: 10, y: 10 }], {}, 19);
    expect(o.moves.length).toBe(2);
    expect(o.turn).toBe('black');
    const r = replayReversi([{ x: 2, y: 3 }, { x: 2, y: 2 }]);
    expect(r.moves.length).toBe(2);
    expect(r.turn).toBe('black');
  });

  it('규칙에 어긋난 수에서 멈춘다', () => {
    const o = replayOmok([{ x: 9, y: 9 }, { x: 9, y: 9 }], {}, 19);
    expect(o.moves.length).toBe(1);
  });
});
