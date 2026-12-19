import type { ReactNode } from 'react';
import type { Stone } from '../engine/common/types';

export const stoneName = (s: Stone) => (s === 'black' ? '흑' : '백');

export function StoneIcon({ color }: { color: Stone }) {
  return (
    <span
      style={{
        display: 'inline-block',
        width: '1em',
        height: '1em',
        borderRadius: '50%',
        verticalAlign: '-0.15em',
        marginRight: 6,
        background: color === 'black' ? 'radial-gradient(circle at 35% 35%, #666, #111)' : 'radial-gradient(circle at 35% 35%, #fff, #cfcfcf)',
        border: '1px solid #888',
      }}
    />
  );
}

export function GameLayout(props: {
  title: string;
  status: ReactNode;
  board: ReactNode;
  onBack: () => void;
  onUndo: () => void;
  onRestart: () => void;
  canUndo: boolean;
  footer?: ReactNode;
}) {
  return (
    <div className="game">
      <header className="game-header">
        <button className="btn ghost" onClick={props.onBack} aria-label="메뉴로">
          ← 메뉴
        </button>
        <h2>{props.title}</h2>
        <span style={{ width: 72 }} />
      </header>
      <div className="status" role="status">
        {props.status}
      </div>
      {props.board}
      <div className="controls">
        <button className="btn" onClick={props.onUndo} disabled={!props.canUndo}>
          무르기
        </button>
        <button className="btn" onClick={props.onRestart}>
          새 게임
        </button>
      </div>
      {props.footer}
    </div>
  );
}
