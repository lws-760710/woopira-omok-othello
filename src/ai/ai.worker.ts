/// <reference lib="webworker" />
import { chooseOmokMove } from './omokAi';
import { chooseReversiMove } from './reversiAi';
import type { AiRequest, AiResponse } from './protocol';

/** 메인 화면이 멈추지 않도록 AI 계산은 Web Worker에서 한다 */
self.onmessage = (e: MessageEvent<AiRequest>) => {
  const req = e.data;
  const move = req.game === 'omok' ? chooseOmokMove(req.state, req.level) : chooseReversiMove(req.state, req.level);
  const res: AiResponse = { id: req.id, move };
  self.postMessage(res);
};
