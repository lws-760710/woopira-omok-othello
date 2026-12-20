import { useEffect, useRef, useState } from 'react';
import type { RankChange } from '../stats/rank';
import { recordAiGame, recordPvpGame, type GameKind, type Outcome } from '../stats/stats';
import type { MatchConfig } from './types';
import { FIRST_PRACTICE_GAMES, addGamePlayed } from '../prefs';
import { hasSavedSetup } from './setupStore';
import { reportMission, type MissionDef } from '../daily/missions';

/**
 * 게임이 끝나면 전적을 한 번만 기록한다.
 * gameId는 새 게임마다 바뀌어서, 끝난 뒤 무르고 다시 이겨도 두 번 기록되지 않는다.
 */
export function useRecordResult(game: GameKind, config: MatchConfig, outcome: Outcome | null, gameId: number): { change: RankChange | null; justFinishedPractice: boolean; missions: MissionDef[] } {
  const recorded = useRef<number | null>(null);
  const [change, setChange] = useState<RankChange | null>(null);
  // 처음 연습 판들을 막 다 둔 순간 (정규 대국 권유용)
  const [justFinishedPractice, setJustFinishedPractice] = useState(false);
  // 이 판으로 새로 다 채운 일일 미션
  const [missions, setMissions] = useState<MissionDef[]>([]);

  useEffect(() => {
    if (!outcome || recorded.current === gameId) return;
    recorded.current = gameId;
    setMissions(reportMission({ type: 'game', game, vsAi: !!config.ai, ranked: !!config.ai && config.ranked !== false, outcome }));
    if (config.ai && addGamePlayed() === FIRST_PRACTICE_GAMES && config.ranked === false && !hasSavedSetup(game)) setJustFinishedPractice(true);
    if (!config.ai) recordPvpGame(game);
    // 연습 대국은 전적·급수에 넣지 않는다
    else if (config.ranked !== false) setChange(recordAiGame(game, config.ai.level, outcome));
  }, [outcome, gameId, game, config.ai, config.ranked]);

  useEffect(() => {
    setChange(null);
    setJustFinishedPractice(false);
    setMissions([]);
  }, [gameId]);
  return { change, justFinishedPractice, missions };
}
