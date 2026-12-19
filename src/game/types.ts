import type { AiLevel } from '../ai/random';
import type { Stone } from '../engine/common/types';

/** 대전 설정. ai가 없으면 로컬 2인 대전 */
export interface MatchConfig {
  ai?: { level: AiLevel; color: Stone };
  /** 오목 판 줄 수 (19 바둑판 기본, 15 렌주 규격) */
  boardSize?: 15 | 19;
  /** 정규 대국: 초읽기, 무르기 없음, 급수·전적 반영. false면 연습 대국(기록 안 함) */
  ranked?: boolean;
}
