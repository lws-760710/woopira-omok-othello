import { useEffect, useMemo, useState } from 'react';
import { AI_LEVEL_NAMES, withAndParticle, withObjectParticle } from '../ai/random';
import type { Point, Stone } from '../engine/common/types';
import { opponent } from '../engine/common/types';
import { countStones, createReversi, getLegalMoves, isLegalReversiMove, playReversi, undoReversi, type ReversiState } from '../engine/reversi/reversi';
import { BoardCanvas, diffBoards, FLIP_MS } from '../ui/BoardCanvas';
import { GameLayout, StoneIcon, stoneName } from '../ui/GameLayout';
import type { ResultInfo } from '../ui/ResultOverlay';
import { playSound } from '../ui/sound';
import type { MatchConfig } from './types';
import { useAiTurn } from './useAiTurn';
import { useAiSpeech } from './useAiSpeech';
import { setMusicTheme } from '../ui/music';
import { AI_CHARACTERS } from '../ai/characters';
import { clearSavedGame, replayReversi, saveGame } from './resume';
import { useHintButton } from './useHintButton';
import { useRecordResult } from './useRecordResult';
import { useMoveTimer } from './useMoveTimer';
import { rankName } from '../stats/rank';
import { loadStats, recordAiGame } from '../stats/stats';
import { loadNickname } from '../profile';
import type { PlayerInfo } from '../ui/GameLayout';
import { MatchInfo } from '../ui/MatchInfo';
import { opponent as other } from '../engine/common/types';
import { KEY_MOMENT_TEXT } from '../ai/keyMoment';
import { useKeyMoment } from './useKeyMoment';

const realMoves = (s: ReversiState) => s.moves.filter((m) => m !== null).length;

/** 리버시: AI 대전 또는 로컬 2인 대전 */
export function ReversiGame({ onBack, onSwitch, config, resume }: { onBack: () => void; onSwitch?: () => void; config: MatchConfig; resume?: Point[] }) {
  const [state, setState] = useState(() => (resume ? replayReversi(resume) : createReversi()));
  // 리버시 화면에서는 리버시 곡("초록 섬"), 나가면 기본 곡으로
  useEffect(() => {
    setMusicTheme('reversi');
    return () => setMusicTheme('omok');
  }, []);
  const [showHints, setShowHints] = useState(true);
  const ai = config.ai;
  const [gameId, setGameId] = useState(0);
  // 정규 대국(초읽기·무르기 없음·급수 반영). AI 대전에서만, 기본값
  const ranked = !!ai && config.ranked !== false;
  // 시간패·기권으로 끝난 판: 진 쪽 색 (resigned면 기권)
  const [timeoutLoser, setTimeoutLoser] = useState<Stone | null>(null);
  const [resigned, setResigned] = useState(false);
  // 끝난 판 복기: 몇 번째 수까지 보여 줄지
  const [reviewAt, setReviewAt] = useState<number | null>(null);
  const [kmView, setKmView] = useState(false);
  const playing = state.result.kind === 'playing' && !timeoutLoser;
  const aiTurn = !!ai && playing && state.turn === ai.color;
  const timer = useMoveTimer(ranked, playing && !aiTurn, state.moves.length, gameId, () => {
    setTimeoutLoser(state.turn);
    playSound('lose');
  });
  const hints = playing && showHints && !aiTurn ? getLegalMoves(state, state.turn) : [];
  const { black, white } = countStones(state);
  const lastReal = [...state.moves].reverse().find((m): m is Point => m !== null) ?? null;
  const passed = state.moves.at(-1) === null;

  const apply = (s: ReversiState, p: Point) => {
    const next = playReversi(s, p);
    setState(next);
    playSound(next.result.kind !== 'playing' ? 'win' : 'place');
    // 뒤집히는 돌마다 '딱' 소리 (판 그림의 뒤집기 순서와 맞춤)
    const d = diffBoards(s.size, s.board, next.board);
    const delays = [...(d?.flips.values() ?? [])].sort((a, b) => a - b).slice(0, 10);
    for (const ms of delays) setTimeout(() => playSound('flip'), ms + FLIP_MS / 2);
  };

  const thinking = useAiTurn(aiTurn && ai ? { game: 'reversi', state, level: ai.level } : null, (p) => {
    if (isLegalReversiMove(state, p)) apply(state, p);
  });

  // 연습 대국·2인 대전에서 쓸 수 있는 힌트
  const { hint, suggest } = useHintButton(playing && !aiTurn ? { game: 'reversi', state, level: 5 } : null, !ranked);

  const onPlay = (p: Point) => {
    if (aiTurn) return;
    if (!isLegalReversiMove(state, p)) {
      playSound('error');
      return;
    }
    apply(state, p);
  };

  const undo = () => {
    // AI 대전이면 내 차례가 될 때까지 되돌린다
    let s = undoReversi(state);
    while (ai && realMoves(s) > 0 && s.turn === ai.color) s = undoReversi(s);
    setState(s);
  };

  const r: ReversiState['result'] = timeoutLoser ? { kind: 'win', winner: other(timeoutLoser), black, white } : state.result;
  const who = (c: Stone) => (ai ? (c === ai.color ? `AI(${stoneName(c)})` : `나(${stoneName(c)})`) : stoneName(c));
  const score = (
    <span className="score">
      <StoneIcon color="black" />
      {black} : {white}{' '}
      <StoneIcon color="white" />
    </span>
  );
  const status =
    r.kind === 'win' ? (
      <>
        <StoneIcon color={r.winner} />
        {ai ? (r.winner === ai.color ? 'AI 승리' : '내가 이겼어요!') : `${stoneName(r.winner)} 승리!`} {score}
      </>
    ) : r.kind === 'draw' ? (
      <>무승부 {score}</>
    ) : passed ? (
      // 차례·돌 수는 이름표에 있으니, 여기서는 넘어간 것만 알린다
      <>{who(opponent(state.turn))}은 둘 곳이 없어 넘어갔어요</>
    ) : null;

  const humanCanUndo = ai ? realMoves(state) > (ai.color === 'black' ? 1 : 0) && !aiTurn : state.moves.length > 0;

  const levelName = ai ? AI_CHARACTERS[ai.level].name : '';
  const scoreText = `흑 ${black} : 백 ${white}`;
  const outcome = r.kind === 'playing' ? null : r.kind === 'draw' ? 'draw' : ai && r.winner === ai.color ? 'lose' : 'win';
  const { change: rankChange, justFinishedPractice, missions: missionsDone } = useRecordResult('reversi', config, outcome, gameId);
  const speech = useAiSpeech(ai?.level, outcome, gameId);
  const myColor = ai ? other(ai.color) : 'black';
  // AI에게 진 판: 결정적 한 수 찾기
  const lostToAi = !!ai && outcome === 'lose' && state.moves.length >= 6;
  const keyMoment = useKeyMoment(lostToAi ? { analyze: 'reversi', moves: [...state.moves], human: myColor } : null, gameId);
  const km = keyMoment.km;
  const kmShown = kmView && !!km && reviewAt === km.ply;
  const baseResult: ResultInfo | null =
    r.kind === 'win'
      ? ai
        ? r.winner === ai.color
          ? { tone: 'lose', title: resigned ? '기권패' : timeoutLoser ? '시간패' : '아쉬워요', subtitle: resigned ? '기권으로 대국을 마쳤어요' : timeoutLoser ? '초읽기를 모두 써서 시간이 다 됐어요' : `${levelName}에게 졌어요 · ${scoreText}` }
          : { tone: 'win', title: '승리!', subtitle: `${withObjectParticle(levelName)} 이겼어요! · ${scoreText}` }
        : { tone: 'win', title: `${stoneName(r.winner)} 승리!`, subtitle: resigned ? `${stoneName(other(r.winner))} 기권` : scoreText }
      : r.kind === 'draw'
        ? { tone: 'draw', title: '무승부', subtitle: scoreText }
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

  if (baseResult && missionsDone.length) baseResult.mission = `🎯 미션 완료: ${missionsDone.map((m) => m.text).join(', ')} · 로비에서 보상 받기`;

  if (baseResult)
    baseResult.share = {
      game: 'reversi',
      tone: baseResult.tone,
      title: baseResult.title,
      line: ai
        ? outcome === 'win'
          ? `${withObjectParticle(levelName)} 이겼어요`
          : outcome === 'lose'
            ? `${levelName}에게 졌어요`
            : `${withAndParticle(levelName)} 비겼어요`
        : r.kind === 'win'
          ? `${stoneName(r.winner)} 승리`
          : '무승부',
      me: ai ? `${loadNickname()} · ${rankName(loadStats().reversi.rank.step)}` : '흑',
      opponent: ai ? `${AI_CHARACTERS[ai.level].emoji} ${levelName} (AI ${AI_LEVEL_NAMES[ai.level]})` : '백',
      detail: `흑 ${black} : ${white} 백${ranked ? ' · 정규 대국' : ''}`,
      board: { size: state.size, cells: state.board, mode: 'square' },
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
      detail: isAi ? `AI ${AI_LEVEL_NAMES[ai!.level]} · ${stoneName(c)}` : ai ? `${rankName(loadStats().reversi.rank.step)} · ${stoneName(c)}` : stoneName(c) === '흑' ? '먼저 둠' : '나중에 둠',
      color: c,
      active: playing && state.turn === c,
      timer: timer && !isAi ? `⏱ ${timer.seconds}초 · 초읽기 ${timer.periods}회` : undefined,
      urgent: !!timer && !isAi && playing && state.turn === c && timer.seconds <= 10,
      isAi,
      score: c === 'black' ? black : white,
    };
  };
  const players = { top: playerOf(other(myColor)), bottom: playerOf(myColor) };
  // 내가 한 수라도 두었고 아직 안 끝난 판
  const reviewing = reviewAt !== null && reviewAt < realMoves(state);
  const shown = useMemo(
    () => (reviewing ? replayReversi(state.moves.filter((m): m is Point => m !== null).slice(0, reviewAt!)) : state),
    [reviewing, reviewAt, state],
  );
  const shownLast = [...shown.moves].reverse().find((m): m is Point => m !== null) ?? null;
  const inProgress = playing && state.moves.length > (ai && ai.color === 'black' ? 1 : 0);
  // 두는 중인 판은 수마다 기기에 저장 (앱이 꺼져도 로비에서 이어 두기)
  useEffect(() => {
    if (inProgress) saveGame({ game: 'reversi', config, moves: state.moves.filter((m): m is Point => m !== null) });
    else clearSavedGame();
  }, [state, inProgress, config]);

  return (
    <GameLayout
      quickChat={ai ? { onSay: speech.sayQuick, busy: speech.chatBusy } : undefined}
      players={players}
      info={<MatchInfo game="reversi" level={ai?.level} ranked={ranked} />}
      thinking={thinking}
      result={result}
      resultKey={`${gameId}-${state.moves.length}`}
      title={ai ? `리버시 · AI ${AI_LEVEL_NAMES[ai.level]}${ranked ? ' · 정규' : ' · 연습'}` : '리버시 · 2인'}
      status={kmShown ? <>💡 {KEY_MOMENT_TEXT[km!.kind]}</> : status}
      onBack={onBack}
      onSwitch={onSwitch}
      canUndo={!ranked && playing && humanCanUndo}
      onUndo={undo}
      game="reversi"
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
        if (ranked && ai && inProgress) recordAiGame('reversi', ai.level, 'lose');
        clearSavedGame();
      }}
      review={playing ? undefined : { at: reviewAt, total: realMoves(state), set: setReviewAt }}
      onRestart={() => {
        setReviewAt(null);
        setKmView(false);
        setGameId((g) => g + 1);
        setTimeoutLoser(null);
        setResigned(false);
        setState(createReversi());
      }}
      board={
        <BoardCanvas
          size={state.size}
          board={shown.board}
          mode="square"
          lastMove={reviewing ? shownLast : lastReal}
          hints={reviewing ? [] : hints}
          disabled={!playing || aiTurn || reviewing}
          onPlay={onPlay}
          ghostColor={playing && !aiTurn ? state.turn : kmShown ? myColor : undefined}
          suggest={kmShown ? km!.better : suggest}
          mistake={kmShown ? km!.played : null}
        />
      }
      footer={
        <label className="hint">
          <input type="checkbox" checked={showHints} onChange={(e) => setShowHints(e.target.checked)} /> 둘 수 있는 곳 표시
        </label>
      }
    />
  );
}
