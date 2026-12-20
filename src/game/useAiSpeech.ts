import { useEffect, useRef, useState } from 'react';
import { AI_CHARACTERS, QUICK_CHATS, pickLine, type QuickKey } from '../ai/characters';
import type { AiLevel } from '../ai/random';

/**
 * AI 캐릭터 말풍선
 * - 판이 시작될 때 인사, 끝나면 한마디 (몇 초 뒤 사라짐)
 * - 내가 빠른 말을 하면 내 말풍선을 띄우고, 잠시 뒤 캐릭터가 성격대로 받아친다
 */
export function useAiSpeech(level: AiLevel | undefined, outcome: 'win' | 'lose' | 'draw' | null, gameId: number) {
  const [aiSay, setAiSay] = useState<string | undefined>();
  const [mySay, setMySay] = useState<string | undefined>();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
  const clearAll = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearAll, []);

  useEffect(() => {
    if (!level) return;
    const c = AI_CHARACTERS[level];
    // outcome은 사람 기준: 사람이 지면 AI가 이긴 것
    const pool = outcome === 'lose' ? c.win : outcome === 'win' ? c.lose : outcome === 'draw' ? ['좋은 승부였어요!'] : c.hello;
    setAiSay(pickLine(pool, gameId + Math.floor(Math.random() * 10)));
    const t = setTimeout(() => setAiSay(undefined), outcome ? 6000 : 3500);
    return () => clearTimeout(t);
  }, [level, outcome, gameId]);

  const sayQuick = (key: QuickKey) => {
    if (!level || mySay) return;
    const text = QUICK_CHATS.find((q) => q.key === key)?.text;
    if (!text) return;
    clearAll();
    setMySay(text);
    setAiSay(undefined);
    later(900, () => setAiSay(pickLine(AI_CHARACTERS[level].replies[key], Math.floor(Math.random() * 100))));
    later(3000, () => setMySay(undefined));
    later(4600, () => setAiSay(undefined));
  };

  return { aiSay, mySay, sayQuick, chatBusy: !!mySay };
}
