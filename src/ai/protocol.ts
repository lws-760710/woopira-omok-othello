import type { Point } from '../engine/common/types';
import type { OmokState } from '../engine/omok/omok';
import type { ReversiState } from '../engine/reversi/reversi';
import type { AiLevel } from './random';
import type { KeyMoment } from './keyMoment';
import type { Stone } from '../engine/common/types';

export type AiRequest =
  | { id: number; game: 'omok'; state: OmokState; level: AiLevel }
  | { id: number; game: 'reversi'; state: ReversiState; level: AiLevel };

export interface AiResponse {
  id: number;
  move: Point | null;
}

/** 진 판 분석 요청 (결정적 한 수) */
export type AnalyzeRequest =
  | { id: number; analyze: 'omok'; moves: Point[]; human: Stone; rules: OmokState['rules']; size: number }
  | { id: number; analyze: 'reversi'; moves: (Point | null)[]; human: Stone };

export interface AnalyzeResponse {
  id: number;
  keyMoment: KeyMoment | null;
}
