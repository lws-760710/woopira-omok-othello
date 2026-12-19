import { useMemo, useState } from 'react';
import type { Point } from '../engine/common/types';
import { checkOmokMove, createOmok, isDoubleThree, playOmok, undoOmok } from '../engine/omok/omok';
import { BoardCanvas } from '../ui/BoardCanvas';
import { GameLayout, StoneIcon, stoneName } from '../ui/GameLayout';
import { playSound } from '../ui/sound';

/** 오목 로컬 2인 대전 (한 기기에서 번갈아 두기) */
export function OmokGame({ onBack }: { onBack: () => void }) {
  const [state, setState] = useState(() => createOmok());
  const [message, setMessage] = useState<string | null>(null);

  // 지금 차례에게 쌍삼 금수인 자리 (초보자도 알 수 있게 X 표시)
  const forbidden = useMemo(() => {
    if (!state.rules.forbidDoubleThree || state.result.kind !== 'playing') return [];
    const out: Point[] = [];
    for (let y = 0; y < state.size; y++)
      for (let x = 0; x < state.size; x++) if (isDoubleThree(state, { x, y })) out.push({ x, y });
    return out;
  }, [state]);

  const onPlay = (p: Point) => {
    const err = checkOmokMove(state, p);
    if (err === 'forbidden-double-three') {
      setMessage('쌍삼(3-3)은 둘 수 없어요');
      playSound('error');
      return;
    }
    if (err) return;
    const next = playOmok(state, p);
    setState(next);
    setMessage(null);
    playSound(next.result.kind === 'win' ? 'win' : 'place');
  };

  const r = state.result;
  const status =
    r.kind === 'win' ? (
      <>
        <StoneIcon color={r.winner} />
        {stoneName(r.winner)} 승리!
      </>
    ) : r.kind === 'draw' ? (
      '무승부'
    ) : (
      <>
        <StoneIcon color={state.turn} />
        {stoneName(state.turn)} 차례{message ? ` · ${message}` : ''}
      </>
    );

  return (
    <GameLayout
      title="오목"
      status={status}
      onBack={onBack}
      canUndo={state.moves.length > 0}
      onUndo={() => {
        setState(undoOmok(state));
        setMessage(null);
      }}
      onRestart={() => {
        setState(createOmok(state.rules));
        setMessage(null);
      }}
      board={
        <BoardCanvas
          size={state.size}
          board={state.board}
          mode="intersection"
          lastMove={state.moves.at(-1)}
          forbidden={forbidden}
          highlight={r.kind === 'win' ? r.line : undefined}
          disabled={r.kind !== 'playing'}
          onPlay={onPlay}
        />
      }
      footer={<p className="hint">정확히 5개를 먼저 이으면 승리 (6목은 무효) · 쌍삼(3-3) 금지 (X 표시)</p>}
    />
  );
}
