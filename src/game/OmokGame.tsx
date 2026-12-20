import { useEffect, useMemo, useState } from 'react';
import { AI_LEVEL_NAMES, withObjectParticle } from '../ai/random';
import type { Point } from '../engine/common/types';
import { checkOmokMove, createOmok, isDoubleThree, playOmok, undoOmok, type OmokState } from '../engine/omok/omok';
import { BoardCanvas } from '../ui/BoardCanvas';
import { GameLayout, StoneIcon, stoneName } from '../ui/GameLayout';
import type { ResultInfo } from '../ui/ResultOverlay';
import { playSound } from '../ui/sound';
import type { MatchConfig } from './types';
import { useAiTurn } from './useAiTurn';
import { useAiSpeech } from './useAiSpeech';
import { AI_CHARACTERS } from '../ai/characters';
import { clearSavedGame, replayOmok, saveGame } from './resume';
import { useHintButton } from './useHintButton';
import { useRecordResult } from './useRecordResult';
import { useMoveTimer } from './useMoveTimer';
import type { Stone } from '../engine/common/types';
import { rankName } from '../stats/rank';
import { loadStats, recordAiGame } from '../stats/stats';
import { loadNickname } from '../profile';
import { confirmMoveOn, setConfirmMove } from '../prefs';
import type { PlayerInfo } from '../ui/GameLayout';
import { MatchInfo } from '../ui/MatchInfo';
import { opponent as other } from '../engine/common/types';
import { KEY_MOMENT_TEXT } from '../ai/keyMoment';
import { useKeyMoment } from './useKeyMoment';

/** 오목: AI 대전 또는 로컬 2인 대전 */
export function OmokGame({ onBack, onSwitch, config, resume }: { onBack: () => void; onSwitch?: () => void; config: MatchConfig; resume?: Point[] }) {
  const [state, setState] = useState(() => (resume ? replayOmok(resume, {}, config.boardSize ?? 19) : createOmok({}, config.boardSize ?? 19)));
  const [message, setMessage] = useState<string | null>(null);
  const [confirmOn, setConfirmOn] = useState(confirmMoveOn);
  const ai = config.ai;
  const [gameId, setGameId] = useState(0);
  // 정규 대국(초읽기·무르기 없음·급수 반영). AI 대전에서만, 기본값
  const ranked = !!ai && config.ranked !== false;
  // 시간패·기권으로 끝난 판: 진 쪽 색 (resigned면 기권)
  const [timeoutLoser, setTimeoutLoser] = useState<Stone | null>(null);
  const [resigned, setResigned] = useState(false);
  // 끝난 판 복기: 몇 번째 수까지 보여 줄지
  const [reviewAt, setReviewAt] = useState<number | null>(null);
  // 결과 창에서 '그 장면 보기'를 눌렀는지
  const [kmView, setKmView] = useState(false);
  const playing = state.result.kind === 'playing' && !timeoutLoser;
  const aiTurn = !!ai && playing && state.turn === ai.color;
  const timer = useMoveTimer(ranked, playing && !aiTurn, state.moves.length, gameId, () => {
    setTimeoutLoser(state.turn);
    playSound('lose');
  });

  // 사람 차례일 때만, 쌍삼 금수 자리를 X로 표시
  const forbidden = useMemo(() => {
    if (!state.rules.forbidDoubleThree || !playing || aiTurn) return [];
    const out: Point[] = [];
    for (let y = 0; y < state.size; y++)
      for (let x = 0; x < state.size; x++) if (isDoubleThree(state, { x, y })) out.push({ x, y });
    return out;
  }, [state, playing, aiTurn]);

  const apply = (s: OmokState, p: Point) => {
    const next = playOmok(s, p);
    setState(next);
    setMessage(null);
    playSound(next.result.kind === 'win' ? 'win' : 'place');
  };

  const thinking = useAiTurn(aiTurn && ai ? { game: 'omok', state, level: ai.level } : null, (p) => {
    if (checkOmokMove(state, p) === null) apply(state, p);
  });

  // 연습 대국·2인 대전에서 쓸 수 있는 힌트
  const { hint, suggest } = useHintButton(playing && !aiTurn ? { game: 'omok', state, level: 5 } : null, !ranked);

  const onPlay = (p: Point) => {
    if (aiTurn) return;
    const err = checkOmokMove(state, p);
    if (err === 'forbidden-double-three') {
      setMessage('여기 두면 열린 삼이 두 개 생겨요 (쌍삼 금지)');
      playSound('error');
      return;
    }
    if (err) return;
    apply(state, p);
  };

  const undo = () => {
    // AI 대전이면 AI 수와 내 수를 함께 무른다
    let s = undoOmok(state);
    if (ai && s.moves.length > 0 && s.turn === ai.color) s = undoOmok(s);
    setState(s);
    setMessage(null);
  };

  const r: OmokState['result'] = timeoutLoser ? { kind: 'win', winner: other(timeoutLoser), line: [] } : state.result;
  const status =
    r.kind === 'win' ? (
      <>
        <StoneIcon color={r.winner} />
        {ai ? (r.winner === ai.color ? 'AI 승리' : '내가 이겼어요!') : `${stoneName(r.winner)} 승리!`}
      </>
    ) : r.kind === 'draw' ? (
      '무승부'
    ) : message ? (
      // 차례는 이름표의 '차례' 표시로 충분하니, 여기서는 알림만
      <>{message}</>
    ) : null;

  const levelName = ai ? AI_CHARACTERS[ai.level].name : '';
  const outcome = r.kind === 'playing' ? null : r.kind === 'draw' ? 'draw' : ai && r.winner === ai.color ? 'lose' : 'win';
  const { change: rankChange, justFinishedPractice, missions: missionsDone } = useRecordResult('omok', config, outcome, gameId);
  const speech = useAiSpeech(ai?.level, outcome, gameId);
  const myColor = ai ? other(ai.color) : 'black';
  // AI에게 진 판: 결정적 한 수 찾기
  const lostToAi = !!ai && outcome === 'lose' && state.moves.length >= 6;
  const keyMoment = useKeyMoment(lostToAi ? { analyze: 'omok', moves: [...state.moves], human: myColor, rules: state.rules, size: state.size } : null, gameId);
  const km = keyMoment.km;
  const kmShown = kmView && !!km && reviewAt === km.ply;
  const baseResult: ResultInfo | null =
    r.kind === 'win'
      ? ai
        ? r.winner === ai.color
          ? { tone: 'lose', title: resigned ? '기권패' : timeoutLoser ? '시간패' : '아쉬워요', subtitle: resigned ? '기권으로 대국을 마쳤어요' : timeoutLoser ? '초읽기를 모두 써서 시간이 다 됐어요' : `${levelName}에게 졌어요. 한 번 더 해 볼까요?` }
          : { tone: 'win', title: '승리!', subtitle: `${withObjectParticle(levelName)} 이겼어요! 🎉` }
        : { tone: 'win', title: `${stoneName(r.winner)} 승리!`, subtitle: resigned ? `${stoneName(other(r.winner))} 기권` : timeoutLoser ? '시간 초과' : `${state.moves.length}수 만에 5목 완성` }
      : r.kind === 'draw'
        ? { tone: 'draw', title: '무승부', subtitle: '판이 가득 찼어요' }
        : null;
  if (baseResult && lostToAi)
    baseResult.keyMoment = {
      text: keyMoment.loading ? null : km ? KEY_MOMENT_TEXT[km.kind] : '크게 실수한 수는 없었어요. 정말 아깝게 졌어요!',
      onShow: km
        ? () => {
            setReviewAt(km.ply);
            setKmView(true);
          }
        : undefined,
    };
  // 5목 완성 연출을 먼저 보여 주고 결과 창을 띄운다
  if (baseResult && r.kind === 'win' && r.line.length) baseResult.delayMs = 1700;

  if (baseResult && missionsDone.length) baseResult.mission = `🎯 미션 완료: ${missionsDone.map((m) => m.text).join(', ')} · 로비에서 보상 받기`;

  if (baseResult)
    baseResult.share = {
      game: 'omok',
      tone: baseResult.tone,
      title: baseResult.title,
      line: ai
        ? outcome === 'win'
          ? `${withObjectParticle(levelName)} 이겼어요`
          : `${levelName}에게 졌어요`
        : r.kind === 'win'
          ? `${stoneName(r.winner)} 승리`
          : '무승부',
      me: ai ? `${loadNickname()} · ${rankName(loadStats().omok.rank.step)}` : '흑',
      opponent: ai ? `${AI_CHARACTERS[ai.level].emoji} ${levelName} (AI ${AI_LEVEL_NAMES[ai.level]})` : '백',
      detail: `${state.moves.length}수 · ${state.size}줄 판${ranked ? ' · 정규 대국' : ''}`,
      board: { size: state.size, cells: state.board, mode: 'intersection', highlight: r.kind === 'win' ? r.line : undefined, lastMove: state.moves.at(-1) },
    };

  const result: ResultInfo | null =
    baseResult && justFinishedPractice
      ? { ...baseResult, badge: '🎓 연습 3판 완료! 다음 판부터는 정규 대국으로 급수를 올려요' }
      : baseResult && rankChange
      ? {
          ...baseResult,
          badge: rankChange.promoted
            ? `🎖️ 승급! ${rankName(rankChange.after.step)}`
            : rankChange.capped && outcome === 'win'
              ? '더 높은 급은 한 단계 위 난이도에서!'
              : undefined,
        }
      : baseResult;

  // 위: 상대(AI 또는 2P의 백), 아래: 나(또는 2P의 흑)
  const playerOf = (c: 'black' | 'white'): PlayerInfo => {
    const isAi = !!ai && c === ai.color;
    return {
      name: isAi ? AI_CHARACTERS[ai!.level].name : ai ? loadNickname() : `${stoneName(c)} 플레이어`,
      avatar: isAi ? AI_CHARACTERS[ai!.level].emoji : undefined,
      say: isAi ? speech.aiSay : ai ? speech.mySay : undefined,
      detail: isAi ? `AI ${AI_LEVEL_NAMES[ai!.level]} · ${stoneName(c)}` : ai ? `${rankName(loadStats().omok.rank.step)} · ${stoneName(c)}` : stoneName(c) === '흑' ? '먼저 둠' : '나중에 둠',
      color: c,
      active: playing && state.turn === c,
      timer: timer && !isAi ? `⏱ ${timer.seconds}초 · 초읽기 ${timer.periods}회` : undefined,
      urgent: !!timer && !isAi && playing && state.turn === c && timer.seconds <= 10,
      isAi,
      
    };
  };
  const players = { top: playerOf(other(myColor)), bottom: playerOf(myColor) };
  const reviewing = reviewAt !== null && reviewAt < state.moves.length;
  const shown = useMemo(() => (reviewing ? replayOmok(state.moves.slice(0, reviewAt!), state.rules, state.size) : state), [reviewing, reviewAt, state]);
  // 내가 한 수라도 두었고 아직 안 끝난 판
  const inProgress = playing && state.moves.length > (ai && ai.color === 'black' ? 1 : 0);
  // 두는 중인 판은 수마다 기기에 저장 (앱이 꺼져도 로비에서 이어 두기)
  useEffect(() => {
    if (inProgress) saveGame({ game: 'omok', config, moves: [...state.moves], rules: state.rules });
    else clearSavedGame();
  }, [state, inProgress, config]);

  return (
    <GameLayout
      quickChat={ai ? { onSay: speech.sayQuick, busy: speech.chatBusy } : undefined}
      players={players}
      info={<MatchInfo game="omok" level={ai?.level} ranked={ranked} />}
      thinking={thinking}
      result={result}
      resultKey={`${gameId}-${state.moves.length}`}
      title={`오목${state.size === 15 ? ' 15줄' : ''} · ${ai ? `AI ${AI_LEVEL_NAMES[ai.level]}${ranked ? ' · 정규' : ' · 연습'}` : '2인'}`}
      status={kmShown ? <>💡 {KEY_MOMENT_TEXT[km!.kind]}</> : status}
      onBack={onBack}
      onSwitch={onSwitch}
      canUndo={!ranked && playing && state.moves.length > (ai && ai.color === 'black' ? 1 : 0) && !aiTurn}
      onUndo={undo}
      game="omok"
      hint={hint}
      ranked={ranked}
      inProgress={inProgress}
      onResign={() => {
        // AI 대전은 내가, 2인 대전은 지금 차례인 사람이 기권
        setTimeoutLoser(ai ? myColor : state.turn);
        setResigned(true);
      }}
      onAbandon={() => {
        // 정규 대국을 중간에 그만두면 패배로 기록 (급수 부풀리기 방지)
        if (ranked && ai && inProgress) recordAiGame('omok', ai.level, 'lose');
        clearSavedGame();
      }}
      review={playing ? undefined : { at: reviewAt, total: state.moves.length, set: setReviewAt }}
      onRestart={() => {
        setReviewAt(null);
        setKmView(false);
        setGameId((g) => g + 1);
        setTimeoutLoser(null);
        setResigned(false);
        setState(createOmok(state.rules, state.size));
        setMessage(null);
      }}
      board={
        <BoardCanvas
          size={state.size}
          board={shown.board}
          mode="intersection"
          lastMove={shown.moves.at(-1)}
          forbidden={reviewing ? [] : forbidden}
          highlight={r.kind === 'win' && !reviewing ? r.line : undefined}
          disabled={!playing || aiTurn || reviewing}
          onPlay={onPlay}
          confirmMove={confirmOn}
          ghostColor={playing && !aiTurn ? state.turn : kmShown ? myColor : undefined}
          suggest={kmShown ? km!.better : suggest}
          mistake={kmShown ? km!.played : null}
        />
      }
      footer={
        <>
          <label className="hint confirm-toggle">
            <input
              type="checkbox"
              checked={confirmOn}
              onChange={(e) => {
                setConfirmOn(e.target.checked);
                setConfirmMove(e.target.checked);
              }}
            />{' '}
            착수 확인 (한 번 더 눌러야 둬요)
          </label>
          <p className="hint">정확히 5개를 먼저 이으면 승리 (6목은 무효) · 쌍삼(3-3) 금지 (X 표시)</p>
        </>
      }
    />
  );
}
