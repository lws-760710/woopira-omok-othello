import { useEffect, useState, type ReactNode } from 'react';
import { ScreenBar } from './ScreenBar';
import { RulesDialog } from './RulesDialog';
import { markRulesSeen, rulesSeen } from '../prefs';
import type { Stone } from '../engine/common/types';
import { useLayoutMode } from './useLayoutMode';
import { QUICK_CHATS, type QuickKey } from '../ai/characters';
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
  /** AI 캐릭터 얼굴 (이모지) */
  avatar?: string;
  /** 말풍선 한마디 */
  say?: string;
}

/** 대국 화면의 플레이어 표시줄 (상대는 판 위, 나는 판 아래) */
function PlayerBar({ p, thinking }: { p: PlayerInfo; thinking?: boolean }) {
  return (
    <div className={`player-bar ${p.active ? 'active' : ''}`}>
      <span className={`player-stone ${p.color}`} aria-hidden="true">
        {p.isAi ? (p.avatar ?? '🤖') : ''}
      </span>
      <div className="player-text">
        <div className="player-name">{p.name}</div>
        {p.detail && <div className="player-detail">{p.detail}</div>}
        {p.timer && <div className={`player-timer ${p.urgent ? 'urgent' : ''}`}>{p.timer}</div>}
      </div>
      {p.score !== undefined && <div className="player-score">{p.score}</div>}
      {p.active && <div className="player-turn">{thinking ? '생각 중…' : '차례'}</div>}
      {p.say && (
        <div className="say-bubble" key={p.say} role="status">
          {p.say}
        </div>
      )}
    </div>
  );
}

type ConfirmKind = 'leave' | 'restart' | 'resign';

export function GameLayout(props: {
  title: string;
  status: ReactNode;
  board: ReactNode;
  onBack: () => void;
  /** 결과 창에서 다른 게임(오목↔리버시)으로 넘어가기 */
  onSwitch?: () => void;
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
  /** 수를 두기 시작했고 아직 안 끝남: 나가기·새 게임 전에 확인 */
  inProgress?: boolean;
  /** 정규 대국: 중간에 그만두면 패배로 기록 */
  ranked?: boolean;
  /** 기권 (결과 창이 뜨고 기록됨) */
  onResign?: () => void;
  /** 확인 후 나가거나 새 판을 시작할 때, 정규 대국이면 패배를 바로 기록 */
  onAbandon?: () => void;
  /** 규칙 카드 (처음 한 번 자동으로) */
  game?: 'omok' | 'reversi';
  /** 연습 대국 힌트 버튼 */
  hint?: { left: number; busy: boolean; enabled: boolean; onHint: () => void };
  /** 끝난 판 복기: 몇 번째 수까지 보여 줄지 (null이면 복기 아님) */
  review?: { at: number | null; total: number; set: (at: number | null) => void };
  /** AI 대전 빠른 말 (정해진 문구만, 캐릭터가 받아침) */
  quickChat?: { onSay: (key: QuickKey) => void; busy: boolean };
}) {
  const [rulesOpen, setRulesOpen] = useState(() => !!props.game && !rulesSeen(props.game));
  const [infoOpen, setInfoOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmKind | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [name, ...rest] = props.title.split(' · ');
  const rv = props.review;
  const layout = useLayoutMode();

  // 대국 중에 브라우저 탭을 닫거나 새로고침하려 하면 한 번 묻는다
  useEffect(() => {
    if (!props.inProgress) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [props.inProgress]);

  const ask = (kind: ConfirmKind, run: () => void) => (props.inProgress ? setConfirm(kind) : run());
  const doConfirm = () => {
    const kind = confirm;
    setConfirm(null);
    if (kind === 'resign') props.onResign?.();
    else {
      props.onAbandon?.();
      if (kind === 'leave') props.onBack();
      else props.onRestart();
    }
  };

  return (
    <div className={`game-screen layout-${layout}`}>
      <ScreenBar title={name} chip={rest.join(' · ') || undefined} onHome={() => ask('leave', props.onBack)} onRules={props.game ? () => setRulesOpen(true) : undefined} />
      <div className="game">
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
              {rv && rv.at !== null ? (
                <ReviewBar at={rv.at} total={rv.total} set={rv.set} />
              ) : (
              <div className="controls">
                <button className="btn soft" onClick={props.onUndo} disabled={!props.canUndo}>
                  ↩ 무르기
                </button>
                {props.inProgress && props.onResign ? (
                  <button className="btn soft danger" onClick={() => setConfirm('resign')}>
                    🏳 기권
                  </button>
                ) : (
                  <button className="btn soft" onClick={() => ask('restart', props.onRestart)}>
                    ⟳ 새 게임
                  </button>
                )}
                {props.hint && (
                  <button className="btn soft hint-btn" onClick={props.hint.onHint} disabled={!props.hint.enabled || props.hint.busy || props.hint.left <= 0} title="AI가 추천하는 자리를 보여 줘요">
                    💡 {props.hint.busy ? '…' : `힌트 ${props.hint.left}`}
                  </button>
                )}
                {rv && !props.inProgress && !!props.result && rv.total > 0 && (
                  <button className="btn soft" onClick={() => rv.set(0)}>
                    🔍 복기
                  </button>
                )}
                {props.quickChat && (
                  <button className="btn soft chat-toggle" onClick={() => setChatOpen((o) => !o)} aria-expanded={chatOpen}>
                    💬 한마디
                  </button>
                )}
                {props.info && (
                  <button className="btn soft info-toggle" onClick={() => setInfoOpen((o) => !o)} aria-expanded={infoOpen}>
                    {infoOpen ? '정보 닫기' : '📊 전적'}
                  </button>
                )}
              </div>
              )}
              {chatOpen && props.quickChat && !(rv && rv.at !== null) && (
                <div className="quick-chat" role="group" aria-label="빠른 말">
                  {QUICK_CHATS.map((q) => (
                    <button
                      key={q.key}
                      className="btn soft"
                      disabled={props.quickChat!.busy}
                      onClick={() => {
                        props.quickChat!.onSay(q.key);
                        setChatOpen(false);
                      }}
                    >
                      {q.text}
                    </button>
                  ))}
                </div>
              )}
              {infoOpen && layout === 'stack' && <div className="sheet-backdrop" onClick={() => setInfoOpen(false)} />}
              <div className={`side-info ${infoOpen ? 'open' : ''}`}>
                <button className="btn soft sheet-close" onClick={() => setInfoOpen(false)}>
                  닫기
                </button>
                {props.info}
                {props.footer}
              </div>
            </div>
          </aside>
        </div>
      </div>
      {props.result && (
        <ResultOverlay
          key={props.resultKey}
          result={props.result}
          onRetry={props.onRestart}
          onHome={props.onBack}
          onSwitch={props.onSwitch && props.game ? { label: props.game === 'omok' ? '⚪ 리버시 하러 가기' : '⚫ 오목 하러 가기', run: props.onSwitch } : undefined}
          onReview={props.review && props.review.total > 0 ? () => props.review!.set(0) : undefined}
        />
      )}
      {rulesOpen && props.game && (
        <RulesDialog
          game={props.game}
          onClose={() => {
            markRulesSeen(props.game!);
            setRulesOpen(false);
          }}
        />
      )}
      {confirm && <ConfirmDialog kind={confirm} ranked={!!props.ranked} onCancel={() => setConfirm(null)} onConfirm={doConfirm} />}
    </div>
  );
}

const CONFIRM_TEXT: Record<ConfirmKind, { title: string; ok: string }> = {
  leave: { title: '대국을 그만두고 로비로 갈까요?', ok: '그만두고 로비로' },
  restart: { title: '이 판을 그만두고 새로 시작할까요?', ok: '새 판 시작' },
  resign: { title: '기권할까요?', ok: '기권하기' },
};

/** 판이 날아가는 동작 전에 한 번 묻는 창. 기본 선택은 '계속 두기' */
function ConfirmDialog({ kind, ranked, onCancel, onConfirm }: { kind: ConfirmKind; ranked: boolean; onCancel: () => void; onConfirm: () => void }) {
  const t = CONFIRM_TEXT[kind];
  return (
    <div className="result-backdrop" role="dialog" aria-modal="true" aria-label={t.title} onClick={onCancel}>
      <div className="result-card confirm-card" onClick={(e) => e.stopPropagation()}>
        <div className="result-emoji">{kind === 'resign' ? '🏳️' : '🤔'}</div>
        <div className="confirm-title">{t.title}</div>
        <div className="result-sub">{ranked ? '정규 대국이라 이 판은 패배로 기록돼요.' : '두던 판은 저장되지 않아요.'}</div>
        <div className="result-actions">
          <button className="btn big primary" onClick={onCancel} autoFocus>
            계속 두기
          </button>
          <button className="btn ghost" onClick={onConfirm}>
            {t.ok}
          </button>
        </div>
      </div>
    </div>
  );
}

/** 복기 방식과 자동 재생 빠르기는 기기에 기억해 둔다 */
type ReviewMode = 'manual' | 'auto';
const REVIEW_SPEEDS = [
  { label: '느리게', ms: 2000 },
  { label: '보통', ms: 1100 },
  { label: '빠르게', ms: 500 },
] as const;
const loadReviewPref = (): { mode: ReviewMode; speed: number } => {
  try {
    const v = JSON.parse(localStorage.getItem('hbs.review') ?? '{}') as { mode?: string; speed?: number };
    return { mode: v.mode === 'auto' ? 'auto' : 'manual', speed: v.speed === 0 || v.speed === 2 ? v.speed : 1 };
  } catch {
    return { mode: 'manual', speed: 1 };
  }
};
const saveReviewPref = (p: { mode: ReviewMode; speed: number }) => {
  try {
    localStorage.setItem('hbs.review', JSON.stringify(p));
  } catch {
    // 저장 못 해도 복기는 된다
  }
};

/**
 * 복기
 * - 수동: 처음·한 수 뒤로·한 수 앞으로·끝, 막대로 원하는 수로 바로 이동 (키보드 ← →)
 * - 자동: 정해진 빠르기로 한 수씩 저절로 둔다. 재생·일시정지(스페이스), 빠르기 3단계
 */
function ReviewBar({ at, total, set }: { at: number; total: number; set: (at: number | null) => void }) {
  const [pref, setPref] = useState(loadReviewPref);
  const [playing, setPlaying] = useState(false);
  const mode = pref.mode;
  const updatePref = (p: Partial<typeof pref>) => {
    const next = { ...pref, ...p };
    setPref(next);
    saveReviewPref(next);
  };
  const go = (n: number) => {
    setPlaying(false);
    set(Math.max(0, Math.min(total, n)));
  };
  const togglePlay = () => {
    if (playing) return setPlaying(false);
    if (at >= total) set(0); // 끝에서 누르면 처음부터 다시
    setPlaying(true);
  };

  // 자동 재생: 빠르기마다 한 수씩, 끝에 닿으면 멈춤
  useEffect(() => {
    if (mode !== 'auto' || !playing) return;
    if (at >= total) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => set(at + 1), REVIEW_SPEEDS[pref.speed].ms);
    return () => clearTimeout(t);
  }, [mode, playing, at, total, pref.speed, set]);

  // 키보드: ← → 한 수, 스페이스 재생/정지(자동), Esc 복기 끝
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(at - 1);
      else if (e.key === 'ArrowRight') go(at + 1);
      else if (e.key === 'Escape') set(null);
      else if (e.key === ' ' && mode === 'auto') {
        e.preventDefault();
        togglePlay();
      } else return;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="review-bar" role="group" aria-label="복기">
      <div className="review-mode" role="tablist" aria-label="복기 방식">
        {(['manual', 'auto'] as const).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            className={`btn ${mode === m ? 'primary' : 'soft'}`}
            onClick={() => {
              setPlaying(m === 'auto');
              if (m === 'auto' && at >= total) set(0);
              updatePref({ mode: m });
            }}
          >
            {m === 'manual' ? '👆 수동 복기' : '▶ 자동 복기'}
          </button>
        ))}
      </div>

      <div className="review-count">
        <b>{at}</b> / {total}수
      </div>
      <input
        className="review-slider"
        type="range"
        min={0}
        max={total}
        value={at}
        onChange={(e) => go(Number(e.target.value))}
        aria-label="몇 번째 수로 이동"
      />

      {mode === 'manual' ? (
        <div className="review-nav">
          <button className="btn soft" onClick={() => go(0)} disabled={at === 0} aria-label="처음으로">
            ⏮
          </button>
          <button className="btn soft" onClick={() => go(at - 1)} disabled={at === 0} aria-label="한 수 뒤로">
            ◀
          </button>
          <button className="btn soft" onClick={() => go(at + 1)} disabled={at >= total} aria-label="한 수 앞으로">
            ▶
          </button>
          <button className="btn soft" onClick={() => go(total)} disabled={at >= total} aria-label="끝으로">
            ⏭
          </button>
        </div>
      ) : (
        <div className="review-auto">
          <button className="btn primary review-play" onClick={togglePlay} aria-label={playing ? '일시정지' : '재생'}>
            {playing ? '⏸ 일시정지' : at >= total ? '↺ 처음부터' : '▶ 재생'}
          </button>
          <div className="review-speed" role="radiogroup" aria-label="재생 빠르기">
            {REVIEW_SPEEDS.map((s, i) => (
              <button key={s.label} role="radio" aria-checked={pref.speed === i} className={`btn ${pref.speed === i ? 'on' : 'soft'}`} onClick={() => updatePref({ speed: i })}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <button className="btn soft review-close" onClick={() => set(null)}>
        복기 끝
      </button>
    </div>
  );
}
