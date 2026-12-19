import { useState } from 'react';
import type { Point } from '../engine/common/types';
import { countStones, createReversi, getLegalMoves, isLegalReversiMove, playReversi, undoReversi } from '../engine/reversi/reversi';
import { BoardCanvas } from '../ui/BoardCanvas';
import { GameLayout, StoneIcon, stoneName } from '../ui/GameLayout';
import { playSound } from '../ui/sound';

/** 리버시 로컬 2인 대전 */
export function ReversiGame({ onBack }: { onBack: () => void }) {
  const [state, setState] = useState(() => createReversi());
  const [showHints, setShowHints] = useState(true);
  const playing = state.result.kind === 'playing';
  const hints = playing && showHints ? getLegalMoves(state, state.turn) : [];
  const { black, white } = countStones(state);
  const lastReal = [...state.moves].reverse().find((m): m is Point => m !== null) ?? null;
  const passed = state.moves.at(-1) === null;

  const onPlay = (p: Point) => {
    if (!isLegalReversiMove(state, p)) {
      playSound('error');
      return;
    }
    const next = playReversi(state, p);
    setState(next);
    playSound(next.result.kind !== 'playing' ? 'win' : 'place');
    setTimeout(() => playSound('flip'), 70);
  };

  const r = state.result;
  const score = (
    <span className="score">
      <StoneIcon color="black" />
      {black} : {white}
      <StoneIcon color="white" />
    </span>
  );
  const status =
    r.kind === 'win' ? (
      <>
        <StoneIcon color={r.winner} />
        {stoneName(r.winner)} 승리! {score}
      </>
    ) : r.kind === 'draw' ? (
      <>무승부 {score}</>
    ) : (
      <>
        <StoneIcon color={state.turn} />
        {stoneName(state.turn)} 차례
        {passed ? ` (${stoneName(state.turn === 'black' ? 'white' : 'black')}은 둘 곳이 없어 넘어감)` : ''} {score}
      </>
    );

  return (
    <GameLayout
      title="리버시"
      status={status}
      onBack={onBack}
      canUndo={state.moves.length > 0}
      onUndo={() => setState(undoReversi(state))}
      onRestart={() => setState(createReversi())}
      board={
        <BoardCanvas
          size={state.size}
          board={state.board}
          mode="square"
          lastMove={lastReal}
          hints={hints}
          disabled={!playing}
          onPlay={onPlay}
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
