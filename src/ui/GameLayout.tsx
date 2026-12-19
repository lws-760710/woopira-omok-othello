import { useState, type ReactNode } from 'react';
import type { Stone } from '../engine/common/types';
import { ResultOverlay, type ResultInfo } from './ResultOverlay';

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

export interface PlayerInfo {
  name: string;
  /** 급수나 AI 난이도 같은 한 줄 설명 */
  detail?: string;
  color: Stone;
  /** 지금 이 사람 차례 */
  active: boolean;
  /** 리버시 돌 수 등 */
  score?: number;
  isAi?: boolean;
  /** 정규 대국 남은 시간 표시 */
  timer?: string;
  /** 10초 이하: 빨갛게 */
  urgent?: boolean;
}

/** 대국 화면의 플레이어 표시줄 (상대는 판 위, 나는 판 아래) */
function PlayerBar({ p, thinking }: { p: PlayerInfo; thinking?: boolean }) {
  return (
    <div className={`player-bar ${p.active ? 'active' : ''}`}>
      <span className={`player-stone ${p.color}`} aria-hidden="true">
        {p.isAi ? '🤖' : ''}
      </span>
      <div className="player-text">
        <div className="player-name">{p.name}</div>
        {p.detail && <div className="player-detail">{p.detail}</div>}
        {p.timer && <div className={`player-timer ${p.urgent ? 'urgent' : ''}`}>{p.timer}</div>}
      </div>
      {p.score !== undefined && <div className="player-score">{p.score}</div>}
      {p.active && <div className="player-turn">{thinking ? '생각 중…' : '차례'}</div>}
    </div>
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
  /** 게임이 끝났으면 결과 창 내용 */
  result?: ResultInfo | null;
  /** 결과가 새로 날 때마다 바뀌는 값 (결과 창 다시 띄우기용) */
  resultKey?: string | number;
  /** 위(상대)·아래(나) 플레이어 */
  players?: { top: PlayerInfo; bottom: PlayerInfo };
  thinking?: boolean;
  /** 오른쪽 정보란 (상대·내 전적 등) */
  info?: ReactNode;
}) {
  const [infoOpen, setInfoOpen] = useState(false);
  return (
    <div className="game">
      <header className="game-header">
        <button className="btn ghost" onClick={props.onBack} aria-label="로비로">
          ← 로비
        </button>
        <h2>{props.title}</h2>
        <span style={{ width: 72 }} />
      </header>
      <div className="game-main">
        <div className="board-col">
          {props.players && <PlayerBar p={props.players.top} thinking={props.thinking} />}
          {props.board}
          {props.players && <PlayerBar p={props.players.bottom} thinking={props.thinking} />}
        </div>
        {/* 넓은 화면: 판 오른쪽, 판 높이에 맞춘 정보란 / 폰: 판 아래 한 줄 + 접는 정보 */}
        <aside className="side-col">
          <div className="side-inner">
            {props.players && (
              <div className="side-players">
                <PlayerBar p={props.players.top} thinking={props.thinking} />
                <div className="vs">VS</div>
                <PlayerBar p={props.players.bottom} thinking={props.thinking} />
              </div>
            )}
            <div className="status" role="status">
              {props.status}
            </div>
            <div className="controls">
              <button className="btn" onClick={props.onUndo} disabled={!props.canUndo}>
                무르기
              </button>
              <button className="btn" onClick={props.onRestart}>
                새 게임
              </button>
              {props.info && (
                <button className="btn info-toggle" onClick={() => setInfoOpen((o) => !o)} aria-expanded={infoOpen}>
                  {infoOpen ? '정보 닫기' : '📊 전적'}
                </button>
              )}
            </div>
            <div className={`side-info ${infoOpen ? 'open' : ''}`}>
              {props.info}
              {props.footer}
            </div>
          </div>
        </aside>
      </div>
      {props.result && <ResultOverlay key={props.resultKey} result={props.result} onRetry={props.onRestart} />}
    </div>
  );
}
