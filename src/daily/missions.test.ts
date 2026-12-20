import { describe, expect, it } from 'vitest';
import { claimMission, loadMissions, missionsFor, reportMission, MISSIONS } from './missions';

function mem() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('일일 미션', () => {
  const now = new Date(2026, 11, 21, 10);
  it('날마다 같은 3개를 고르고, 칸마다 하나씩', () => {
    expect(missionsFor('2026-12-21')).toEqual(missionsFor('2026-12-21'));
    expect(new Set(missionsFor('2026-12-21')).size).toBe(3);
  });
  it('진행·받기·완료 보상', () => {
    const s = mem();
    const m = loadMissions(now, s);
    // 모든 미션을 채울 만큼 사건을 보낸다
    for (let k = 0; k < 3; k++) {
      reportMission({ type: 'game', game: 'omok', vsAi: true, ranked: true, outcome: 'win' }, now, s);
      reportMission({ type: 'game', game: 'reversi', vsAi: true, ranked: true, outcome: 'win' }, now, s);
      reportMission({ type: 'puzzle' }, now, s);
    }
    const after = loadMissions(now, s);
    after.ids.forEach((id, i) => expect(after.progress[i]).toBe(MISSIONS[id].goal));
    expect(m.ids).toEqual(after.ids);
    expect(claimMission(0, now, s)).toBe(1);
    expect(claimMission(0, now, s)).toBe(0);
    expect(claimMission(1, now, s)).toBe(1);
    expect(claimMission(2, now, s)).toBe(3); // 마지막 + 완료 보상 2
  });
  it('다음 날엔 새로 시작', () => {
    const s = mem();
    reportMission({ type: 'puzzle' }, now, s);
    const next = loadMissions(new Date(2026, 11, 22, 10), s);
    expect(next.progress).toEqual([0, 0, 0]);
  });
});
