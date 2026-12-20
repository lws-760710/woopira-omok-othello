/// <reference lib="webworker" />
import { chooseOmokMove } from './omokAi';
import { chooseReversiMove } from './reversiAi';
import { analyzeOmok, analyzeReversi } from './keyMoment';
import type { AiRequest, AiResponse, AnalyzeRequest, AnalyzeResponse } from './protocol';

/** 메인 화면이 멈추지 않도록 AI 계산은 Web Worker에서 한다 */
self.onmessage = (e: MessageEvent<AiRequest | AnalyzeRequest>) => {
  const req = e.data;
  if ('analyze' in req) {
    let keyMoment = null;
    try {
      keyMoment = req.analyze === 'omok' ? analyzeOmok(req.moves, req.human, req.rules, req.size) : analyzeReversi(req.moves, req.human);
    } catch {
      keyMoment = null;
    }
    const res: AnalyzeResponse = { id: req.id, keyMoment };
    self.postMessage(res);
    return;
  }
  const move = req.game === 'omok' ? chooseOmokMove(req.state, req.level) : chooseReversiMove(req.state, req.level);
  const res: AiResponse = { id: req.id, move };
  self.postMessage(res);
};
