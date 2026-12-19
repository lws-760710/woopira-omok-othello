import type { AiLevel } from '../ai/random';
import { AI_LEVEL_NAMES } from '../ai/random';
import type { Stone } from '../engine/common/types';
import type { MatchConfig } from './types';

export type GameKind = 'omok' | 'reversi';

/** 게임별로 마지막에 고른 대전 설정 (로비의 "바로 시작"과 설정 화면이 함께 쓴다) */
export interface SavedSetup {
  level: AiLevel;
  /** 내가 잡는 돌 */
  color: Stone;
  boardSize: 15 | 19;
}

const key = (game: GameKind) => `hbs.setup.${game}`;
const DEFAULT: SavedSetup = { level: 2, color: 'black', boardSize: 19 };

export function loadSetup(game: GameKind): SavedSetup {
  try {
    const v = JSON.parse(localStorage.getItem(key(game)) ?? '') as Partial<SavedSetup>;
    return {
      level: v.level && v.level >= 1 && v.level <= 5 ? v.level : DEFAULT.level,
      color: v.color === 'white' ? 'white' : 'black',
      boardSize: v.boardSize === 15 ? 15 : 19,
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
    ai: { level: s.level, color: s.color === 'black' ? 'white' : 'black' },
  };
}

export function describeSetup(game: GameKind, s: SavedSetup): string {
  const parts = [`AI ${AI_LEVEL_NAMES[s.level]}`, s.color === 'black' ? '흑' : '백'];
  if (game === 'omok') parts.push(`${s.boardSize}줄`);
  return parts.join(' · ');
}
