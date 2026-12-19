import type { Point } from '../engine/common/types';
import type { AiRequest, AiResponse } from './protocol';

type Pending = (move: Point | null) => void;

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<AiResponse>) => {
      const cb = pending.get(e.data.id);
      pending.delete(e.data.id);
      cb?.(e.data.move);
    };
  }
  return worker;
}

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never;

/** AI가 두기 전 최소 대기 시간: 내 수를 눈으로 확인할 여유를 주려고 0.9~1.4초 사이에서 무작위 */
export const randomThinkDelay = () => 900 + Math.random() * 500;

/** AI에게 수를 물어본다. 계산이 빨라도 minDelayMs만큼은 기다려 사람이 생각하는 듯한 템포를 준다 */
export function askAi(req: WithoutId<AiRequest>, minDelayMs = randomThinkDelay()): Promise<Point | null> {
  const id = nextId++;
  const started = performance.now();
  return new Promise((resolve) => {
    pending.set(id, (move) => {
      const wait = Math.max(0, minDelayMs - (performance.now() - started));
      setTimeout(() => resolve(move), wait);
    });
    getWorker().postMessage({ ...req, id } as AiRequest);
  });
}
