import { dayKey } from './attendance';

/**
 * 일일 미션: 날마다 3개 (기기 안 localStorage).
 * - 날짜로 고르기 때문에 같은 날엔 언제 열어도 같은 미션
 * - 하나 끝낼 때마다 '받기'로 힌트 +1, 셋 다 받으면 완료 보상 힌트 +2
 */
export type MissionId = 'omok-play' | 'reversi-play' | 'omok-win' | 'reversi-win' | 'any-win' | 'games-3' | 'puzzle-1' | 'puzzle-2' | 'ranked-1';

export interface MissionDef {
  id: MissionId;
  icon: string;
  text: string;
  goal: number;
}

export const MISSIONS: Record<MissionId, MissionDef> = {
  'omok-play': { id: 'omok-play', icon: '⚫', text: '오목 1판 두기', goal: 1 },
  'reversi-play': { id: 'reversi-play', icon: '⚪', text: '리버시 1판 두기', goal: 1 },
  'omok-win': { id: 'omok-win', icon: '🏆', text: '오목에서 AI에게 1번 이기기', goal: 1 },
  'reversi-win': { id: 'reversi-win', icon: '🏆', text: '리버시에서 AI에게 1번 이기기', goal: 1 },
  'any-win': { id: 'any-win', icon: '🏆', text: 'AI에게 2번 이기기 (아무 게임)', goal: 2 },
  'games-3': { id: 'games-3', icon: '🎲', text: '아무 게임 3판 두기', goal: 3 },
  'puzzle-1': { id: 'puzzle-1', icon: '🧩', text: '오늘의 묘수 1문제 풀기', goal: 1 },
  'puzzle-2': { id: 'puzzle-2', icon: '🧩', text: '오늘의 묘수 2문제 풀기', goal: 2 },
  'ranked-1': { id: 'ranked-1', icon: '🎖️', text: '정규 대국 1판 두기', goal: 1 },
};

/** 하루 미션은 '두기 하나 · 이기기 하나 · 묘수/판수 하나'로 고른다 */
const SLOTS: MissionId[][] = [
  ['omok-play', 'reversi-play', 'ranked-1'],
  ['omok-win', 'reversi-win', 'any-win'],
  ['puzzle-1', 'games-3', 'puzzle-2'],
];

export const MISSION_REWARD = 1;
export const ALL_DONE_REWARD = 2;

export interface MissionDay {
  day: string;
  ids: MissionId[];
  progress: number[];
  claimed: boolean[];
  /** 셋 다 받고 완료 보상까지 받음 */
  bonus: boolean;
}

interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
const store = (): KV | null => (typeof localStorage === 'undefined' ? null : localStorage);
const KEY = 'hbs.missions.v1';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function missionsFor(day: string): MissionId[] {
  const h = hash(day);
  return SLOTS.map((slot, i) => slot[(h >>> (i * 4)) % slot.length]);
}

export function loadMissions(now = new Date(), s = store()): MissionDay {
  const day = dayKey(now);
  try {
    const raw = s?.getItem(KEY);
    if (raw) {
      const m = JSON.parse(raw) as MissionDay;
      if (m.day === day && m.ids?.length === 3) return m;
    }
  } catch {
    // 깨진 값이면 새로
  }
  return { day, ids: missionsFor(day), progress: [0, 0, 0], claimed: [false, false, false], bonus: false };
}

function save(m: MissionDay, s = store()) {
  try {
    s?.setItem(KEY, JSON.stringify(m));
  } catch {
    // 저장 못 해도 게임은 계속
  }
}

export type MissionEvent =
  | { type: 'game'; game: 'omok' | 'reversi'; vsAi: boolean; ranked: boolean; outcome: 'win' | 'lose' | 'draw' }
  | { type: 'puzzle' };

/** 이 사건으로 몇 칸 올라가는지 */
function gain(id: MissionId, e: MissionEvent): number {
  if (e.type === 'puzzle') return id === 'puzzle-1' || id === 'puzzle-2' ? 1 : 0;
  const win = e.vsAi && e.outcome === 'win';
  switch (id) {
    case 'omok-play':
      return e.game === 'omok' ? 1 : 0;
    case 'reversi-play':
      return e.game === 'reversi' ? 1 : 0;
    case 'omok-win':
      return win && e.game === 'omok' ? 1 : 0;
    case 'reversi-win':
      return win && e.game === 'reversi' ? 1 : 0;
    case 'any-win':
      return win ? 1 : 0;
    case 'games-3':
      return 1;
    case 'ranked-1':
      return e.vsAi && e.ranked ? 1 : 0;
    default:
      return 0;
  }
}

/** 게임·묘수가 끝날 때 부른다. 새로 다 채운 미션이 있으면 그 이름들을 돌려준다 */
export function reportMission(e: MissionEvent, now = new Date(), s = store()): MissionDef[] {
  const m = loadMissions(now, s);
  const done: MissionDef[] = [];
  m.ids.forEach((id, i) => {
    const goal = MISSIONS[id].goal;
    if (m.progress[i] >= goal) return;
    m.progress[i] = Math.min(goal, m.progress[i] + gain(id, e));
    if (m.progress[i] >= goal) done.push(MISSIONS[id]);
  });
  save(m, s);
  return done;
}

/** i번째 미션 보상 받기. 받은 힌트 수 (못 받으면 0). 셋 다 받으면 완료 보상까지 */
export function claimMission(i: number, now = new Date(), s = store()): number {
  const m = loadMissions(now, s);
  if (m.claimed[i] || m.progress[i] < MISSIONS[m.ids[i]].goal) return 0;
  m.claimed[i] = true;
  let hints = MISSION_REWARD;
  if (!m.bonus && m.claimed.every(Boolean)) {
    m.bonus = true;
    hints += ALL_DONE_REWARD;
  }
  save(m, s);
  return hints;
}

/** 받을 수 있는 보상 개수 (로비 알림 점) */
export function claimable(m: MissionDay): number {
  return m.ids.filter((id, i) => !m.claimed[i] && m.progress[i] >= MISSIONS[id].goal).length;
}
