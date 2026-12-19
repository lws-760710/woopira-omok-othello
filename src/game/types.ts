import type { AiLevel } from '../ai/random';
import type { Stone } from '../engine/common/types';

/** 대전 설정. ai가 없으면 로컬 2인 대전 */
export interface MatchConfig {
  ai?: { level: AiLevel; color: Stone };
}
