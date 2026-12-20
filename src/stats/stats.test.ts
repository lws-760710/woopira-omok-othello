import { describe, expect, it } from 'vitest';
import { applyRankResult, INITIAL_RANK, MAX_STEP, pointsToNext, rankName } from './rank';
import { loadStats, recordAiGame, recordPvpGame, resetStats, totals, type StatsStorage } from './stats';

function memStorage(): StatsStorage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe('급수', () => {
  it('이름: 18급부터 1급, 그다음 단', () => {
    expect(rankName(0)).toBe('18급');
    expect(rankName(17)).toBe('1급');
    expect(rankName(18)).toBe('1단');
    expect(rankName(MAX_STEP)).toBe('5단');
  });

  it('중급을 한 번 이기면 18급 → 17급 (3점 필요)', () => {
    const c = applyRankResult(INITIAL_RANK, 3, 'win');
    expect(c.promoted).toBe(true);
    expect(c.after).toEqual({ step: 1, points: 0 });
  });

  it('지면 점수만 깎이고 급은 내려가지 않는다', () => {
    const c = applyRankResult({ step: 5, points: 0 }, 3, 'lose');
    expect(c.after).toEqual({ step: 5, points: 0 });
    expect(applyRankResult({ step: 5, points: 2 }, 3, 'lose').after.points).toBe(1);
  });

  it('입문 AI만으로는 15급까지만 오른다', () => {
    let r = INITIAL_RANK;
    for (let i = 0; i < 100; i++) r = applyRankResult(r, 1, 'win').after;
    expect(rankName(r.step)).toBe('15급');
    expect(applyRankResult(r, 1, 'win').capped).toBe(true);
  });

  it('고수 AI를 계속 이기면 5단까지', () => {
    let r = INITIAL_RANK;
    for (let i = 0; i < 200; i++) r = applyRankResult(r, 5, 'win').after;
    expect(r.step).toBe(MAX_STEP);
    expect(pointsToNext(0)).toBe(3);
  });
});

describe('전적 저장', () => {
  it('승/패/무와 연승을 기록한다', () => {
    const s = memStorage();
    recordAiGame('omok', 2, 'win', s);
    recordAiGame('omok', 2, 'win', s);
    recordAiGame('omok', 3, 'lose', s);
    recordAiGame('omok', 3, 'win', s);
    recordAiGame('reversi', 1, 'draw', s);
    recordPvpGame('omok', s);
    const st = loadStats(s);
    expect(st.omok.vsAi[2]).toEqual({ win: 2, lose: 0, draw: 0 });
    expect(totals(st.omok)).toEqual({ win: 3, lose: 1, draw: 0 });
    expect(st.omok.streak).toBe(1);
    expect(st.omok.bestStreak).toBe(2);
    expect(st.omok.pvpGames).toBe(1);
    expect(st.reversi.vsAi[1].draw).toBe(1);
    expect(st.omok.rank.step).toBeGreaterThan(0);
  });

  it('최근 결과는 최근 10판만 순서대로 남긴다', () => {
    const s = memStorage();
    for (let i = 0; i < 12; i++) recordAiGame('omok', 2, i % 3 === 0 ? 'lose' : 'win', s);
    const r = loadStats(s).omok.recent;
    expect(r).toHaveLength(10);
    expect(r.slice(-3)).toEqual(['lose', 'win', 'win']);
    expect(loadStats(s).reversi.recent).toEqual([]);
  });

  it('초기화와 깨진 데이터', () => {
    const s = memStorage();
    recordAiGame('omok', 2, 'win', s);
    resetStats(s);
    expect(totals(loadStats(s).omok).win).toBe(0);
    s.setItem('hbs.stats.v1', '{망가짐');
    expect(loadStats(s).omok.rank.step).toBe(0);
  });
});
