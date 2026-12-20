import type { AiLevel } from '../ai/random';
import { INITIAL_RANK, applyRankResult, type Rank, type RankChange } from './rank';

/** 기기 안(localStorage)에만 저장하는 개인 전적. 서버·로그인 없음 */

export type GameKind = 'omok' | 'reversi';
export type Outcome = 'win' | 'lose' | 'draw';

export interface Record3 {
  win: number;
  lose: number;
  draw: number;
}

export interface GameStats {
  /** AI 난이도별 전적 */
  vsAi: Record<AiLevel, Record3>;
  /** 2인 대전 판 수 */
  pvpGames: number;
  /** AI 상대 현재 연승 / 최다 연승 */
  streak: number;
  bestStreak: number;
  rank: Rank;
  /** 최근 AI 대전 결과 (오래된 것 → 최근, 최대 RECENT_MAX개) */
  recent: Outcome[];
}

export const RECENT_MAX = 10;

export interface Stats {
  version: 1;
  omok: GameStats;
  reversi: GameStats;
}

const KEY = 'hbs.stats.v1';

const empty3 = (): Record3 => ({ win: 0, lose: 0, draw: 0 });
const emptyGame = (): GameStats => ({
  vsAi: { 1: empty3(), 2: empty3(), 3: empty3(), 4: empty3(), 5: empty3() },
  pvpGames: 0,
  streak: 0,
  bestStreak: 0,
  rank: { ...INITIAL_RANK },
  recent: [],
});

export const emptyStats = (): Stats => ({ version: 1, omok: emptyGame(), reversi: emptyGame() });

export interface StatsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const defaultStorage = (): StatsStorage | null => (typeof localStorage === 'undefined' ? null : localStorage);

export function loadStats(storage = defaultStorage()): Stats {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return emptyStats();
    const parsed = JSON.parse(raw) as Stats;
    if (parsed.version !== 1) return emptyStats();
    // 나중에 필드가 늘어나도 깨지지 않게 기본값 위에 덮어쓴다
    const base = emptyStats();
    return {
      version: 1,
      omok: { ...base.omok, ...parsed.omok, vsAi: { ...base.omok.vsAi, ...parsed.omok?.vsAi } },
      reversi: { ...base.reversi, ...parsed.reversi, vsAi: { ...base.reversi.vsAi, ...parsed.reversi?.vsAi } },
    };
  } catch {
    return emptyStats();
  }
}

export function saveStats(stats: Stats, storage = defaultStorage()) {
  try {
    storage?.setItem(KEY, JSON.stringify(stats));
  } catch {
    // 저장 공간이 없거나 막혀 있으면 조용히 무시
  }
}

export function resetStats(storage = defaultStorage()) {
  storage?.removeItem(KEY);
}

/** AI 대전 결과를 기록하고 급수 변화를 돌려준다 */
export function recordAiGame(game: GameKind, level: AiLevel, outcome: Outcome, storage = defaultStorage()): RankChange {
  const stats = loadStats(storage);
  const g = stats[game];
  g.vsAi[level] = { ...g.vsAi[level], [outcome]: g.vsAi[level][outcome] + 1 };
  if (outcome === 'win') {
    g.streak += 1;
    g.bestStreak = Math.max(g.bestStreak, g.streak);
  } else if (outcome === 'lose') {
    g.streak = 0;
  }
  g.recent = [...(Array.isArray(g.recent) ? g.recent : []), outcome].slice(-RECENT_MAX);
  const change = applyRankResult(g.rank, level, outcome);
  g.rank = change.after;
  saveStats(stats, storage);
  return change;
}

export function recordPvpGame(game: GameKind, storage = defaultStorage()) {
  const stats = loadStats(storage);
  stats[game].pvpGames += 1;
  saveStats(stats, storage);
}

export function totals(g: GameStats): Record3 {
  const t = empty3();
  for (const r of Object.values(g.vsAi)) {
    t.win += r.win;
    t.lose += r.lose;
    t.draw += r.draw;
  }
  return t;
}
