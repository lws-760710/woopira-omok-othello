import { useEffect, useState } from 'react';
import { AI_CHARACTERS, pickLine } from '../ai/characters';
import type { AiLevel } from '../ai/random';

/** 판이 시작될 때 인사, 끝나면 한마디. 몇 초 뒤 사라진다 */
export function useAiSpeech(level: AiLevel | undefined, outcome: 'win' | 'lose' | 'draw' | null, gameId: number): string | undefined {
  const [line, setLine] = useState<string | undefined>();
  useEffect(() => {
    if (!level) return;
    const c = AI_CHARACTERS[level];
    // outcome은 사람 기준: 사람이 지면 AI가 이긴 것
    const pool = outcome === 'lose' ? c.win : outcome === 'win' ? c.lose : outcome === 'draw' ? ['좋은 승부였어요!'] : c.hello;
    setLine(pickLine(pool, gameId + Math.floor(Math.random() * 10)));
    const t = setTimeout(() => setLine(undefined), outcome ? 6000 : 3500);
    return () => clearTimeout(t);
  }, [level, outcome, gameId]);
  return line;
}
