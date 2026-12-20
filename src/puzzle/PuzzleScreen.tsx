import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLayoutMode } from '../ui/useLayoutMode';
import { stoneName, StoneIcon } from '../ui/GameLayout';
import { BoardCanvas } from '../ui/BoardCanvas';
import { ScreenBar } from '../ui/ScreenBar';
import { playSound } from '../ui/sound';
import type { Point } from '../engine/common/types';
import { checkOmokMove, isDoubleThree, playOmok, type OmokState } from '../engine/omok/omok';
import { addBonusHints, confirmMoveOn } from '../prefs';
import { archiveList, ARCHIVE_DAYS, loadDailyPuzzles, loadPuzzlesFor, markArchiveSolved, markSolved, puzzleStreak, PUZZLE_REWARD_HINTS } from './daily';
import { reportMission } from '../daily/missions';
import { candidates, defenderReply, isWinningMove, PUZZLE_NAMES, puzzleState, type OmokPuzzle, type PuzzleLevel } from './omokPuzzle';

const GOAL: Record<PuzzleLevel, string> = {
  1: '한 수로 5목을 완성하세요',
  2: '두 수 안에 이기세요 (상대가 한 번 막아요)',
  3: '세 수 안에 이기세요 (4로 몰아서 끝내기)',
};
/** 이만큼 틀리면 '정답 보기'를 열어 준다 */
const TRIES_BEFORE_ANSWER = 2;

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const dateLabel = (d: Date) => `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;

/** 오늘의 묘수: 하루 3문제 (쉬움·보통·어려움). 지난 묘수 모음에서 지난 날 문제도 풀 수 있다 */
export function PuzzleScreen({ onBack }: { onBack: () => void }) {
  // null = 오늘 문제
  const [day, setDay] = useState<{ key: string; date: Date } | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [data, setData] = useState<{ puzzles: OmokPuzzle[]; solved: boolean[] } | null>(null);
  const [level, setLevel] = useState<PuzzleLevel>(1);
  const [streak, setStreak] = useState(() => puzzleStreak());
  useEffect(() => {
    let alive = true;
    setData(null);
    const load = day
      ? loadPuzzlesFor(day.key).then((puzzles) => ({ puzzles, solved: archiveList().find((a) => a.day === day.key)?.solved ?? [false, false, false] }))
      : loadDailyPuzzles();
    void load.then((d) => {
      if (!alive) return;
      setData(d);
      // 안 푼 첫 문제부터
      const first = d.solved.findIndex((v) => !v);
      setLevel(((first === -1 ? 0 : first) + 1) as PuzzleLevel);
    });
    return () => {
      alive = false;
    };
  }, [day]);

  const layout = useLayoutMode();
  const chip = day ? `지난 묘수 · ${dateLabel(day.date)}` : dateLabel(new Date());
  return (
    <div className={`screen puzzle-screen game-screen layout-${layout}`}>
      <ScreenBar title={day ? '묘수 모음' : '오늘의 묘수'} chip={chip} onHome={onBack} />
      {listOpen ? (
        <ArchiveList
          streak={streak}
          onPick={(key, date) => {
            setListOpen(false);
            setDay({ key, date });
          }}
          onToday={() => {
            setListOpen(false);
            setDay(null);
          }}
        />
      ) : !data ? (
        <main className="menu">
          <p className="puzzle-loading">{day ? '그날 문제를 불러오는 중…' : '오늘 문제를 만드는 중…'}</p>
        </main>
      ) : (
        <PuzzleBoard
          key={`${day?.key ?? 'today'}-${level}`}
          archive={!!day}
          tabs={
            <>
              <div className="puzzle-meta">
                <span className="puzzle-streak" title="그날 문제를 하루 하나 이상 푼 날이 이어진 수">
                  {streak > 0 ? `🔥 묘수 ${streak}일 연속` : '🔥 오늘 풀면 연속 시작!'}
                </span>
                <button className="btn soft puzzle-archive-btn" onClick={() => setListOpen(true)}>
                  📚 지난 묘수
                </button>
              </div>
              <div className="puzzle-tabs" role="tablist">
                {([1, 2, 3] as const).map((l) => (
                  <button key={l} role="tab" aria-selected={l === level} className={`btn seg-item ${l === level ? 'on' : ''}`} onClick={() => setLevel(l)}>
                    {data.solved[l - 1] ? '✅ ' : ''}
                    {PUZZLE_NAMES[l]}
                  </button>
                ))}
              </div>
            </>
          }
          puzzle={data.puzzles[level - 1]}
          solvedBefore={data.solved[level - 1]}
          onSolved={(rewardable) => {
            setData({ ...data, solved: data.solved.map((v, i) => v || i === level - 1) });
            if (day) {
              // 지난 문제: 모음에 푼 표시만 (힌트·연속 기록은 그날 푼 문제만)
              markArchiveSolved(day.key, data.puzzles[level - 1].level);
              return false;
            }
            // 정답을 보고 푼 문제도 푼 것으로 치지만, 힌트 보상은 스스로 푼 경우만
            const first = markSolved(data.puzzles[level - 1].level);
            if (first) reportMission({ type: 'puzzle' });
            const reward = first && rewardable;
            if (reward) addBonusHints(PUZZLE_REWARD_HINTS);
            setStreak(puzzleStreak());
            return reward;
          }}
          onNext={level < 3 ? () => setLevel((level + 1) as PuzzleLevel) : undefined}
        />
      )}
    </div>
  );
}

/** 지난 묘수 모음: 어제부터 2주치, 날마다 푼 문제 표시 */
function ArchiveList({ streak, onPick, onToday }: { streak: number; onPick: (day: string, date: Date) => void; onToday: () => void }) {
  const list = archiveList();
  return (
    <main className="menu puzzle-archive">
      <div className="archive-head">
        <b>📚 지난 묘수 모음</b>
        <span>최근 {ARCHIVE_DAYS}일 · 지난 문제는 연습용이라 힌트 보상은 없어요</span>
        <span className="puzzle-streak">{streak > 0 ? `🔥 묘수 ${streak}일 연속` : '🔥 오늘 문제를 풀면 연속 기록이 시작돼요'}</span>
      </div>
      <button className="btn primary archive-today" onClick={onToday}>
        🧩 오늘의 묘수로
      </button>
      <div className="archive-grid">
        {list.map((a) => (
          <button key={a.day} className="archive-day" onClick={() => onPick(a.day, a.date)}>
            <span className="archive-date">{dateLabel(a.date)}</span>
            <span className="archive-marks" aria-label={`${a.solved.filter(Boolean).length}/3 풂`}>
              {a.solved.map((v, i) => (
                <i key={i} className={v ? 'on' : ''} />
              ))}
            </span>
          </button>
        ))}
      </div>
    </main>
  );
}

function PuzzleBoard(props: { archive?: boolean; tabs: ReactNode; puzzle: OmokPuzzle; solvedBefore: boolean; onSolved: (rewardable: boolean) => boolean; onNext?: () => void }) {
  const start = useMemo(() => puzzleState(props.puzzle), [props.puzzle]);
  const me = start.turn;
  const [state, setState] = useState<OmokState>(start);
  const [left, setLeft] = useState<number>(props.puzzle.level);
  const [wrong, setWrong] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState<null | { reward: boolean }>(null);
  const [answer, setAnswer] = useState<Point | null>(null);
  const [peeked, setPeeked] = useState(false);
  const myTurn = state.turn === me && !done;

  const forbidden = useMemo(() => {
    if (!myTurn || !state.rules.forbidDoubleThree) return [];
    return candidates(state).filter((p) => isDoubleThree(state, p));
  }, [state, myTurn]);

  const reset = () => {
    setState(start);
    setLeft(props.puzzle.level);
    setMessage(null);
    setAnswer(null);
  };

  const onPlay = (p: Point) => {
    if (!myTurn) return;
    const err = checkOmokMove(state, p);
    if (err === 'forbidden-double-three') {
      setMessage('쌍삼 금지 자리예요');
      playSound('error');
      return;
    }
    if (err) return;
    if (!isWinningMove(state, p, left)) {
      setWrong((w) => w + 1);
      setMessage('아쉬워요! 그 수로는 상대가 막을 수 있어요. 다시 찾아보세요');
      playSound('error');
      return;
    }
    const next = playOmok(state, p);
    setState(next);
    setAnswer(null);
    setMessage(null);
    if (next.result.kind === 'win') {
      playSound('victory');
      setDone({ reward: props.onSolved(!peeked) });
      return;
    }
    playSound('place');
    setLeft((n) => n - 1);
    // 상대가 막는다
    setTimeout(() => {
      const r = defenderReply(next);
      if (!r) return;
      setState(playOmok(next, r));
      playSound('place');
    }, 650);
  };

  const showAnswer = () => {
    const m = candidates(state).find((c) => isWinningMove(state, c, left));
    if (m) {
      setAnswer(m);
      setPeeked(true);
    }
  };

  const layout = useLayoutMode();
  const head = (
    <>
      {props.tabs}
      <div className="puzzle-goal">
        <StoneIcon color={me} />
        <div>
          <b>{stoneName(me)} 차례</b> · {PUZZLE_NAMES[props.puzzle.level]}
          <div>{GOAL[props.puzzle.level]}</div>
          <div className="puzzle-reward">
            {props.solvedBefore ? (props.archive ? '✅ 이미 푼 문제' : '✅ 오늘 이미 푼 문제') : props.archive ? '지난 문제 · 연습용' : `스스로 풀면 💡 힌트 +${PUZZLE_REWARD_HINTS}`}
          </div>
        </div>
      </div>
    </>
  );
  return (
    <main className="game">
      <div className="game-main">
        <div className="board-col">
          {layout === 'stack' && head}
          <BoardCanvas
            size={state.size}
            board={state.board}
            mode="intersection"
            lastMove={state.moves.length > start.moves.length ? state.moves.at(-1) : null}
            forbidden={forbidden}
            highlight={state.result.kind === 'win' ? state.result.line : undefined}
            disabled={!myTurn}
            onPlay={onPlay}
            confirmMove={confirmMoveOn()}
            ghostColor={myTurn ? me : undefined}
            suggest={answer}
          />
        </div>
        <aside className="side-col">
          <div className="side-inner">
            {layout === 'wide' && head}
            <div className="status" role="status">
              {done ? (
                <>🎉 정답! {done.reward ? `힌트 ${PUZZLE_REWARD_HINTS}개를 받았어요` : props.solvedBefore ? '(이미 푼 문제)' : ''}</>
              ) : myTurn ? (
                (message ?? (left < props.puzzle.level ? `좋아요! 남은 수 ${left}` : '이기는 자리를 찾아 두세요'))
              ) : (
                '상대가 막는 중…'
              )}
            </div>
            <div className="controls">
              <button className="btn soft" onClick={reset}>
                ⟲ 처음부터
              </button>
              {!done && (
                <button className="btn soft hint-btn" onClick={showAnswer} disabled={wrong < TRIES_BEFORE_ANSWER || !myTurn}>
                  💡 {wrong < TRIES_BEFORE_ANSWER ? `정답 보기 · ${TRIES_BEFORE_ANSWER - wrong}번 더` : '정답 보기'}
                </button>
              )}
              {done && props.onNext && (
                <button className="btn primary" onClick={props.onNext}>
                  다음 문제 →
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
