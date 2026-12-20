import { useState } from 'react';
import { askAi } from '../ai/client';
import type { AiRequest } from '../ai/protocol';
import type { Point } from '../engine/common/types';
import { hintsLeft, spendHint } from '../prefs';

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never;

/**
 * 연습 대국·2인 대전의 힌트 버튼: 누르면 힌트 하나를 쓰고, 가장 강한 AI가 고른 자리를 판에 보여 준다.
 * request는 사람이 둘 차례일 때의 판 (아니면 null). 판이 바뀌면 추천 표시는 사라진다.
 */
export function useHintButton(request: WithoutId<AiRequest> | null, enabled: boolean) {
  const [left, setLeft] = useState(() => hintsLeft());
  const [busy, setBusy] = useState(false);
  const [suggest, setSuggest] = useState<{ state: unknown; p: Point } | null>(null);

  const onHint = async () => {
    if (!request || busy || !spendHint()) return;
    setLeft(hintsLeft());
    setBusy(true);
    const p = await askAi({ ...request, level: 5 }, 0);
    setBusy(false);
    if (p) setSuggest({ state: request.state, p });
  };

  return {
    hint: enabled ? { left, busy, enabled: !!request, onHint } : undefined,
    suggest: suggest && request && suggest.state === request.state ? suggest.p : null,
  };
}
