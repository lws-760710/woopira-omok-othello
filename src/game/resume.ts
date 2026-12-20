import type { Point } from '../engine/common/types';
import { checkOmokMove, createOmok, playOmok, type OmokRules, type OmokState } from '../engine/omok/omok';
import { createReversi, isLegalReversiMove, playReversi, type ReversiState } from '../engine/reversi/reversi';
import { recordAiGame } from '../stats/stats';
import type { GameKind } from './setupStore';
import type { MatchConfig } from './types';

/**
 * 두던 판 이어하기
 * - 수를 둘 때마다 기기에 저장, 판이 끝나거나 그만두면 지운다
 * - 앱이 꺼지거나 새로고침돼도 로비에서 '이어 두기'로 돌아올 수 있다
 * - 정규 대국을 이어 두지 않고 버리면 진 판으로 기록 (급수 부풀리기 방지)
 */
export interface SavedGame {
  game: GameKind;
  config: MatchConfig;
  /** 실제로 둔 자리만 (리버시 패스는 다시 두면서 저절로 생김) */
  moves: Point[];
  rules?: Partial<OmokRules>;
  savedAt: number;
}

const KEY = 'hbs.resume.v1';
interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
const store = (): KV | null => (typeof localStorage === 'undefined' ? null : localStorage);

export function loadSavedGame(s = store()): SavedGame | null {
  try {
    const raw = s?.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as SavedGame;
    if ((v.game !== 'omok' && v.game !== 'reversi') || !Array.isArray(v.moves) || v.moves.length === 0) return null;
    return v;
  } catch {
    return null;
  }
}

export function saveGame(g: Omit<SavedGame, 'savedAt'>, s = store()) {
  try {
    s?.setItem(KEY, JSON.stringify({ ...g, savedAt: Date.now() }));
  } catch {
    // 저장 못 해도 대국은 계속
  }
}

export function clearSavedGame(s = store()) {
  try {
    s?.removeItem(KEY);
  } catch {
    // 무시
  }
}

/** 저장된 판을 버린다. 정규 대국이었으면 패배로 기록 */
export function abandonSavedGame(s = store()): boolean {
  const g = loadSavedGame(s);
  if (!g) return false;
  const ranked = !!g.config.ai && g.config.ranked !== false;
  if (ranked && g.config.ai) recordAiGame(g.game, g.config.ai.level, 'lose', s);
  clearSavedGame(s);
  return ranked;
}

/** 저장된 수를 처음부터 다시 둬서 판을 되살린다. 규칙에 어긋난 수가 있으면 거기서 멈춘다 */
export function replayOmok(moves: readonly Point[], rules: Partial<OmokRules> = {}, size: number = 19): OmokState {
  let s = createOmok(rules, size);
  for (const m of moves) {
    if (s.result.kind !== 'playing' || checkOmokMove(s, m)) break;
    s = playOmok(s, m);
  }
  return s;
}

export function replayReversi(moves: readonly Point[]): ReversiState {
  let s = createReversi();
  for (const m of moves) {
    if (s.result.kind !== 'playing' || !isLegalReversiMove(s, m)) break;
    s = playReversi(s, m);
  }
  return s;
}

/** 로비 안내용: 몇 수째인지 */
export function savedSummary(g: SavedGame): string {
  const name = g.game === 'omok' ? '오목' : '리버시';
  const mode = g.config.ai ? (g.config.ai && g.config.ranked !== false ? '정규' : '연습') : '2인';
  return `${name} · ${mode} · ${g.moves.length}수째`;
}
