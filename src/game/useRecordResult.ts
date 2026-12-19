import { useEffect, useRef, useState } from 'react';
import type { RankChange } from '../stats/rank';
import { recordAiGame, recordPvpGame, type GameKind, type Outcome } from '../stats/stats';
import type { MatchConfig } from './types';

/**
 * 게임이 끝나면 전적을 한 번만 기록한다.
 * gameId는 새 게임마다 바뀌어서, 끝난 뒤 무르고 다시 이겨도 두 번 기록되지 않는다.
 */
export function useRecordResult(game: GameKind, config: MatchConfig, outcome: Outcome | null, gameId: number): RankChange | null {
  const recorded = useRef<number | null>(null);
  const [change, setChange] = useState<RankChange | null>(null);

  useEffect(() => {
    if (!outcome || recorded.current === gameId) return;
    recorded.current = gameId;
    if (!config.ai) recordPvpGame(game);
    // 연습 대국은 전적·급수에 넣지 않는다
    else if (config.ranked !== false) setChange(recordAiGame(game, config.ai.level, outcome));
  }, [outcome, gameId, game, config.ai, config.ranked]);

  useEffect(() => setChange(null), [gameId]);
  return change;
}
