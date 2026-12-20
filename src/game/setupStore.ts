import type { AiLevel } from '../ai/random';
import { AI_LEVEL_NAMES } from '../ai/random';
import type { Stone } from '../engine/common/types';
import type { MatchConfig } from './types';
import { FIRST_PRACTICE_GAMES, gamesPlayed } from '../prefs';

export type GameKind = 'omok' | 'reversi';

/** 게임별로 마지막에 고른 대전 설정 (로비의 "바로 시작"과 설정 화면이 함께 쓴다) */
export interface SavedSetup {
  level: AiLevel;
  /** 내가 잡는 돌 */
  color: Stone;
  boardSize: 15 | 19;
  /** 정규 대국(초읽기, 급수 반영) / 연습 대국 */
  ranked: boolean;
}

const key = (game: GameKind) => `hbs.setup.${game}`;
const DEFAULT: SavedSetup = { level: 2, color: 'black', boardSize: 19, ranked: true };

/** 설정 화면에서 직접 고른 적이 있는지 */
export function hasSavedSetup(game: GameKind): boolean {
  try {
    return !!localStorage.getItem(key(game));
  } catch {
    return false;
  }
}

/** 아직 고른 적이 없으면: 처음 몇 판은 연습 대국(시간 제한 없음, 무르기 가능)으로 시작 */
const defaultRanked = () => gamesPlayed() >= FIRST_PRACTICE_GAMES;

export function loadSetup(game: GameKind): SavedSetup {
  if (!hasSavedSetup(game)) return { ...DEFAULT, ranked: defaultRanked() };
  try {
    const v = JSON.parse(localStorage.getItem(key(game)) ?? '') as Partial<SavedSetup>;
    return {
      level: v.level && v.level >= 1 && v.level <= 5 ? v.level : DEFAULT.level,
      color: v.color === 'white' ? 'white' : 'black',
      boardSize: v.boardSize === 15 ? 15 : 19,
      ranked: v.ranked !== false,
    };
  } catch {
    return { ...DEFAULT };
  }
}

export function saveSetup(game: GameKind, s: SavedSetup) {
  try {
    localStorage.setItem(key(game), JSON.stringify(s));
  } catch {
    // 저장 못 해도 게임은 계속
  }
}

/** 저장된 설정으로 AI 대전 설정 만들기 */
export function aiConfigFrom(game: GameKind, s: SavedSetup): MatchConfig {
  return {
    ...(game === 'omok' ? { boardSize: s.boardSize } : {}),
    ranked: s.ranked,
    ai: { level: s.level, color: s.color === 'black' ? 'white' : 'black' },
  };
}

export function describeSetup(game: GameKind, s: SavedSetup): string {
  const parts = [s.ranked ? '정규' : '연습', `AI ${AI_LEVEL_NAMES[s.level]}`, s.color === 'black' ? '흑' : '백'];
  if (game === 'omok') parts.push(`${s.boardSize}줄`);
  return parts.join(' · ');
}
