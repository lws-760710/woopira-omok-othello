import { useEffect, useRef, useState } from 'react';
import { playSound } from '../ui/sound';

/** 정규 대국 초읽기: 한 수 30초, 시간을 다 쓰면 초읽기 1회를 쓰고 다시 30초. 초읽기를 다 쓰면 시간패 */
export const MOVE_SECONDS = 30;
export const BYOYOMI_COUNT = 3;

export interface MoveTimer {
  /** 이번 수에 남은 초 */
  seconds: number;
  /** 남은 초읽기 횟수 */
  periods: number;
}

/**
 * running이 true인 동안(사람 차례) 초를 센다. turnKey가 바뀌면(수를 두면) 30초로 다시 시작.
 * 마지막 10초는 매초 똑딱 소리, 초읽기를 다 쓰고 0초가 되면 onTimeout.
 */
export function useMoveTimer(enabled: boolean, running: boolean, turnKey: unknown, resetKey: unknown, onTimeout: () => void): MoveTimer | null {
  const [timer, setTimer] = useState<MoveTimer>({ seconds: MOVE_SECONDS, periods: BYOYOMI_COUNT });
  const ref = useRef(timer);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;
  const update = (t: MoveTimer) => {
    ref.current = t;
    setTimer(t);
  };

  // 새 게임이면 초읽기 횟수도 처음부터
  useEffect(() => update({ seconds: MOVE_SECONDS, periods: BYOYOMI_COUNT }), [resetKey]);
  // 수를 둘 때마다 30초로
  useEffect(() => update({ ...ref.current, seconds: MOVE_SECONDS }), [turnKey]);

  useEffect(() => {
    if (!enabled || !running) return;
    const id = setInterval(() => {
      const { seconds, periods } = ref.current;
      const next = seconds - 1;
      if (next > 0) {
        if (next <= 10) playSound('tick');
        update({ seconds: next, periods });
      } else if (periods > 0) {
        // 초읽기 1회 사용
        playSound('error');
        update({ seconds: MOVE_SECONDS, periods: periods - 1 });
      } else {
        update({ seconds: 0, periods: 0 });
        clearInterval(id);
        onTimeoutRef.current();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [enabled, running, turnKey]);

  return enabled ? timer : null;
}
