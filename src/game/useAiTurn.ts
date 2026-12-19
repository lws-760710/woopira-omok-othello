import { useEffect, useRef, useState } from 'react';
import { askAi } from '../ai/client';
import type { AiRequest } from '../ai/protocol';
import type { Point } from '../engine/common/types';

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never;

/**
 * AI 차례가 되면 Worker에 수를 물어보고 onMove로 돌려준다.
 * 기다리는 동안 상태가 바뀌면(무르기·새 게임) 늦게 온 답은 버린다.
 */
export function useAiTurn(request: WithoutId<AiRequest> | null, onMove: (p: Point) => void): boolean {
  const [thinking, setThinking] = useState(false);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    if (!request) return;
    let cancelled = false;
    setThinking(true);
    askAi(request).then((move) => {
      if (cancelled) return;
      setThinking(false);
      if (move) onMoveRef.current(move);
    });
    return () => {
      cancelled = true;
      setThinking(false);
    };
    // request.state가 바뀔 때마다 새로 물어본다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.state, request?.level]);

  return thinking;
}
