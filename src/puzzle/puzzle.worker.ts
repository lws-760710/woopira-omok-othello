/// <reference lib="webworker" />
import { makeOmokPuzzle, type OmokPuzzle } from './omokPuzzle';

/** 문제 만들기는 1초 남짓 걸릴 수 있어 화면이 멈추지 않게 Worker에서 */
self.onmessage = (e: MessageEvent<{ day: string }>) => {
  const puzzles: OmokPuzzle[] = ([1, 2, 3] as const).map((l) => makeOmokPuzzle(e.data.day, l));
  self.postMessage(puzzles);
};
