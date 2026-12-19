import type { Point } from '../engine/common/types';
import type { OmokState } from '../engine/omok/omok';
import type { ReversiState } from '../engine/reversi/reversi';
import type { AiLevel } from './random';

export type AiRequest =
  | { id: number; game: 'omok'; state: OmokState; level: AiLevel }
  | { id: number; game: 'reversi'; state: ReversiState; level: AiLevel };

export interface AiResponse {
  id: number;
  move: Point | null;
}
