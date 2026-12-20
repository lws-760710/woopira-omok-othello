import type { Point } from '../engine/common/types';
import type { KeyMoment } from './keyMoment';
import type { AiRequest, AiResponse, AnalyzeRequest, AnalyzeResponse } from './protocol';

type Pending = (move: Point | null | 'failed') => void;
const analyzing = new Map<number, (k: KeyMoment | null) => void>();

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();

/** Worker가 이 시간 안에 답하지 않으면 멈춘 것으로 보고 다시 시도한다 */
export const AI_TIMEOUT_MS = 10_000;

function resetWorker() {
  worker?.terminate();
  worker = null;
  // 기다리던 요청은 모두 실패로 알려 다시 시도하게 한다
  for (const cb of pending.values()) cb('failed');
  pending.clear();
  for (const cb of analyzing.values()) cb(null);
  analyzing.clear();
}

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<AiResponse | AnalyzeResponse>) => {
      if ('keyMoment' in e.data) {
        const done = analyzing.get(e.data.id);
        analyzing.delete(e.data.id);
        done?.(e.data.keyMoment);
        return;
      }
      const cb = pending.get(e.data.id);
      pending.delete(e.data.id);
      cb?.(e.data.move);
    };
    worker.onerror = () => resetWorker();
  }
  return worker;
}

/** Worker에 한 번 물어본다. 시간 초과나 오류면 'failed' */
function askWorker(req: WithoutId<AiRequest>): Promise<Point | null | 'failed'> {
  const id = nextId++;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (pending.has(id)) resetWorker();
    }, AI_TIMEOUT_MS);
    pending.set(id, (move) => {
      clearTimeout(timer);
      resolve(move);
    });
    try {
      getWorker().postMessage({ ...req, id } as AiRequest);
    } catch {
      pending.delete(id);
      clearTimeout(timer);
      resolve('failed');
    }
  });
}

/** 마지막 수단: 화면 쪽에서 직접 계산 (잠깐 멈출 수 있지만 대국은 이어진다) */
async function computeHere(req: WithoutId<AiRequest>): Promise<Point | null> {
  if (req.game === 'omok') return (await import('./omokAi')).chooseOmokMove(req.state, req.level);
  return (await import('./reversiAi')).chooseReversiMove(req.state, req.level);
}

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never;

/** AI가 두기 전 최소 대기 시간: 내 수를 눈으로 확인할 여유를 주려고 0.8~1.5초 사이에서 무작위 */
export const randomThinkDelay = () => 800 + Math.random() * 700;

/**
 * AI에게 수를 물어본다. 계산이 빨라도 minDelayMs만큼은 기다려 사람이 생각하는 듯한 템포를 준다.
 * Worker가 멈추거나 오류가 나면 한 번 더 시도하고, 그래도 안 되면 화면 쪽에서 계산한다.
 */
export async function askAi(req: WithoutId<AiRequest>, minDelayMs = randomThinkDelay()): Promise<Point | null> {
  const started = performance.now();
  let move = await askWorker(req);
  if (move === 'failed') move = await askWorker(req);
  if (move === 'failed') move = await computeHere(req);
  const wait = Math.max(0, minDelayMs - (performance.now() - started));
  await new Promise((r) => setTimeout(r, wait));
  return move;
}

/** 진 판의 결정적 한 수를 Worker에서 찾는다. 오래 걸리거나 실패하면 null */
export function askKeyMoment(req: WithoutId<AnalyzeRequest>): Promise<KeyMoment | null> {
  const id = nextId++;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      analyzing.delete(id);
      resolve(null);
    }, 15_000);
    analyzing.set(id, (k) => {
      clearTimeout(timer);
      resolve(k);
    });
    try {
      getWorker().postMessage({ ...req, id } as AnalyzeRequest);
    } catch {
      analyzing.delete(id);
      clearTimeout(timer);
      resolve(null);
    }
  });
}
