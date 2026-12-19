import type { AiLevel } from '../ai/random';

/**
 * 급수 제도 (오목 앱들의 18급 → 1급 → 단 방식)
 * - 단계 0 = 18급, 17 = 1급, 18 = 1단 … 22 = 5단
 * - AI를 이기면 점수를 얻고, 단계마다 정해진 점수가 차면 승급
 * - 지면 점수가 조금 깎이지만 급은 내려가지 않는다 (부담 없이 즐기도록)
 * - 쉬운 AI만 이겨서 끝까지 오르지 못하게, 난이도별로 오를 수 있는 한계가 있다
 */

export const MAX_STEP = 22;

export function rankName(step: number): string {
  return step < 18 ? `${18 - step}급` : `${step - 17}단`;
}

/** 다음 단계까지 필요한 점수 */
export function pointsToNext(step: number): number {
  return 3 + Math.floor(step / 3);
}

/** 이겼을 때 얻는 점수 */
export const WIN_POINTS: Record<AiLevel, number> = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 8 };
/** 졌을 때 잃는 점수 */
export const LOSS_POINTS = 1;
/** 그 난이도로 오를 수 있는 최고 단계 (입문 15급, 초급 10급, 중급 5급, 고급 1급, 고수 5단) */
export const LEVEL_CAP: Record<AiLevel, number> = { 1: 3, 2: 8, 3: 13, 4: 17, 5: MAX_STEP };

export interface Rank {
  step: number;
  points: number;
}

export const INITIAL_RANK: Rank = { step: 0, points: 0 };

export interface RankChange {
  before: Rank;
  after: Rank;
  promoted: boolean;
  /** 이 난이도로는 더 오를 수 없음 */
  capped: boolean;
}

export function applyRankResult(rank: Rank, level: AiLevel, outcome: 'win' | 'lose' | 'draw'): RankChange {
  let { step, points } = rank;
  const cap = LEVEL_CAP[level];
  let capped = false;
  if (outcome === 'win') {
    if (step >= cap) {
      capped = true;
    } else {
      points += WIN_POINTS[level];
      while (step < cap && points >= pointsToNext(step)) {
        points -= pointsToNext(step);
        step++;
      }
      if (step >= cap) {
        points = 0;
        capped = step < MAX_STEP;
      }
    }
  } else if (outcome === 'lose') {
    points = Math.max(0, points - LOSS_POINTS);
  }
  const after = { step, points };
  return { before: rank, after, promoted: step > rank.step, capped };
}
