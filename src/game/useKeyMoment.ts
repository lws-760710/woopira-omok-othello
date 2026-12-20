import { useEffect, useState } from 'react';
import { askKeyMoment } from '../ai/client';
import type { KeyMoment } from '../ai/keyMoment';
import type { AnalyzeRequest } from '../ai/protocol';

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never;

/**
 * AI에게 진 판이면 "결정적 한 수"를 찾는다 (Worker에서, 화면은 멈추지 않음).
 * 판마다 한 번만 찾는다. 찾는 중이면 loading, 없으면 km = null.
 */
export function useKeyMoment(request: WithoutId<AnalyzeRequest> | null, gameKey: string | number) {
  const [res, setRes] = useState<{ key: string | number; km: KeyMoment | null } | null>(null);
  const active = !!request;
  useEffect(() => {
    if (!request) return;
    let alive = true;
    void askKeyMoment(request).then((km) => {
      if (alive) setRes({ key: gameKey, km });
    });
    return () => {
      alive = false;
    };
    // 판(gameKey)이 끝났을 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, gameKey]);
  const done = res && res.key === gameKey;
  return { loading: active && !done, km: active && done ? res.km : null };
}
