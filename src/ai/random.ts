/** 난이도 1~5 공통 타입과 시드 가능한 난수 (테스트 재현용) */
export type AiLevel = 1 | 2 | 3 | 4 | 5;

export const AI_LEVEL_NAMES: Record<AiLevel, string> = {
  1: '입문',
  2: '초급',
  3: '중급',
  4: '고급',
  5: '고수',
};

export type Rng = () => number;

export function makeRng(seed = Date.now()): Rng {
  let s = seed >>> 0 || 1;
  return () => {
    // xorshift32
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x100000000;
  };
}

/** 받침에 따라 '을/를'을 붙인다 (예: 초급을, 고수를) */
export function withObjectParticle(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const hasBatchim = code >= 0 && code <= 11171 && code % 28 !== 0;
  return word + (hasBatchim ? '을' : '를');
}

/** 이름 뒤에 '와/과'를 붙인다 */
export function withAndParticle(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const hasBatchim = code >= 0 && code <= 11171 && code % 28 !== 0;
  return word + (hasBatchim ? '과' : '와');
}
