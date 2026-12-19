/** 돌 색. 흑이 먼저 둔다. */
export type Stone = 'black' | 'white';
/** 칸 상태. null = 빈 칸 */
export type Cell = Stone | null;

export interface Point {
  x: number;
  y: number;
}

export const opponent = (s: Stone): Stone => (s === 'black' ? 'white' : 'black');

/** 가로, 세로, 대각선 두 방향 (반대쪽은 부호를 바꿔서 탐색) */
export const LINE_DIRECTIONS: readonly Point[] = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: 1, y: 1 },
  { x: 1, y: -1 },
];

/** 8방향 (리버시용) */
export const ALL_DIRECTIONS: readonly Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
];
