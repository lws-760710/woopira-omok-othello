import { useState } from 'react';
import { aiConfigFrom, describeSetup, loadSetup, type GameKind } from '../game/setupStore';
import type { MatchConfig } from '../game/types';
import { hasProfile, loadNickname, saveNickname } from '../profile';
import { MAX_STEP, pointsToNext, rankName } from '../stats/rank';
import { loadStats, totals, type GameStats } from '../stats/stats';
import { isMusicOn, setMusicOn } from './music';
import { isMuted, setMuted } from './sound';

const GAMES: { kind: GameKind; name: string; desc: string }[] = [
  { kind: 'omok', name: '오목', desc: '다섯 개를 먼저 잇는 사람이 승리' },
  { kind: 'reversi', name: '리버시', desc: '상대 돌을 사이에 끼워 뒤집기' },
];

/**
 * 로비: 한 화면에서 내 프로필(급수·전적 요약)과 게임 선택·바로 시작을 함께 보여 준다.
 * 큰 화면은 왼쪽 프로필 / 오른쪽 게임, 폰은 위아래.
 */
export function Lobby(props: {
  onPlay: (game: GameKind, config: MatchConfig) => void;
  onSetup: (game: GameKind) => void;
  onMyInfo: () => void;
}) {
  const stats = loadStats();
  const [muted, setMutedState] = useState(isMuted());
  const [music, setMusicState] = useState(isMusicOn());
  const [welcome, setWelcome] = useState(!hasProfile());
  const [, refresh] = useState(0);

  return (
    <main className="lobby">
      <header className="lobby-top">
        <div className="logo">
          흑백스톤 <span>오목 &amp; 리버시</span>
        </div>
        <div className="sound-toggles">
          <button
            className="btn ghost sound-toggle"
            onClick={() => {
              setMusicOn(!music);
              setMusicState(!music);
            }}
            aria-pressed={music}
          >
            {music ? '🎵 음악 켜짐' : '🎵 음악 꺼짐'}
          </button>
          <button
            className="btn ghost sound-toggle"
            onClick={() => {
              setMuted(!muted);
              setMutedState(!muted);
            }}
            aria-pressed={!muted}
          >
            {muted ? '🔇 효과음 꺼짐' : '🔊 효과음 켜짐'}
          </button>
        </div>
      </header>

      <div className="lobby-body">
        <ProfileCard key={String(welcome)} omok={stats.omok} reversi={stats.reversi} onMyInfo={props.onMyInfo} />

        <section className="lobby-games">
          {GAMES.map((g) => {
            const setup = loadSetup(g.kind);
            const gs = stats[g.kind];
            const t = totals(gs);
            return (
              <article key={g.kind} className={`game-card ${g.kind}`}>
                <div className="game-card-head">
                  <MiniBoard kind={g.kind} />
                  <div>
                    <h2>{g.name}</h2>
                    <p>{g.desc}</p>
                    <p className="game-card-rank">
                      <b>{rankName(gs.rank.step)}</b> · {t.win}승 {t.lose}패
                    </p>
                  </div>
                </div>
                <button className="btn big primary" onClick={() => props.onPlay(g.kind, aiConfigFrom(g.kind, setup))}>
                  바로 시작
                  <small>{describeSetup(g.kind, setup)}</small>
                </button>
                <div className="game-card-sub">
                  <button className="btn" onClick={() => props.onSetup(g.kind)}>
                    난이도·설정
                  </button>
                  <button className="btn" onClick={() => props.onPlay(g.kind, g.kind === 'omok' ? { boardSize: setup.boardSize } : {})}>
                    2인 대전
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      </div>

      {welcome && (
        <Welcome
          onDone={(name) => {
            saveNickname(name || '손님');
            setWelcome(false);
            refresh((n) => n + 1);
          }}
        />
      )}
      <footer className="maker">제작 · 우피라 · 버전 {__APP_VERSION__}</footer>
    </main>
  );
}

function ProfileCard({ omok, reversi, onMyInfo }: { omok: GameStats; reversi: GameStats; onMyInfo: () => void }) {
  const [name, setName] = useState(loadNickname());
  const [editing, setEditing] = useState(false);
  const all = [totals(omok), totals(reversi)].reduce((a, b) => ({ win: a.win + b.win, lose: a.lose + b.lose, draw: a.draw + b.draw }));
  const played = all.win + all.lose + all.draw;
  const rate = played ? Math.round((all.win / played) * 100) : 0;

  return (
    <section className="profile-card">
      <div className="profile-head">
        <div className="avatar" aria-hidden="true">
          <span className="s b" />
          <span className="s w" />
        </div>
        {editing ? (
          <form
            className="nick-form"
            onSubmit={(e) => {
              e.preventDefault();
              saveNickname(name);
              setName(loadNickname());
              setEditing(false);
            }}
          >
            <input value={name} maxLength={12} autoFocus onChange={(e) => setName(e.target.value)} aria-label="닉네임" />
            <button className="btn" type="submit">
              저장
            </button>
          </form>
        ) : (
          <button className="nick" onClick={() => setEditing(true)} aria-label="닉네임 바꾸기">
            {name} <span>✏️</span>
          </button>
        )}
      </div>

      <div className="rank-badges">
        <RankBadge title="오목" g={omok} />
        <RankBadge title="리버시" g={reversi} />
      </div>

      <div className="stat-grid">
        <div className="stat">
          <div className="stat-value">
            {all.win}승 {all.lose}패
          </div>
          <div className="stat-label">AI 전적</div>
        </div>
        <div className="stat">
          <div className="stat-value">{rate}%</div>
          <div className="stat-label">승률</div>
        </div>
        <div className="stat">
          <div className="stat-value">{Math.max(omok.streak, reversi.streak)}</div>
          <div className="stat-label">연승 중</div>
        </div>
      </div>

      <button className="btn ghost more" onClick={onMyInfo}>
        전적 자세히 보기 →
      </button>
    </section>
  );
}

function RankBadge({ title, g }: { title: string; g: GameStats }) {
  const atMax = g.rank.step >= MAX_STEP;
  const pct = atMax ? 100 : (g.rank.points / pointsToNext(g.rank.step)) * 100;
  return (
    <div className="rank-badge">
      <div className="rank-badge-title">{title}</div>
      <div className="rank-badge-name">{rankName(g.rank.step)}</div>
      <div className="progress">
        <div style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** 게임 카드의 작은 판 그림 */
function MiniBoard({ kind }: { kind: GameKind }) {
  const cells = kind === 'omok' ? ['', '', '', '', '', '', 'b', 'w', '', '', '', 'b', 'b', 'w', '', '', '', 'w', 'b', '', '', '', '', '', ''] : ['', '', '', '', '', '', 'w', 'b', 'b', '', '', 'b', 'w', 'w', '', '', 'b', 'b', 'w', '', '', '', '', '', ''];
  return (
    <div className={`mini-board ${kind}`} aria-hidden="true">
      {cells.map((c, i) => (
        <span key={i} className={c ? `s ${c}` : ''} />
      ))}
    </div>
  );
}

/** 처음 실행: 닉네임 정하기 */
function Welcome({ onDone }: { onDone: (name: string) => void }) {
  const [name, setName] = useState('');
  return (
    <div className="result-backdrop" role="dialog" aria-modal="true" aria-label="닉네임 정하기">
      <form
        className="result-card welcome"
        onSubmit={(e) => {
          e.preventDefault();
          onDone(name.trim());
        }}
      >
        <div className="result-emoji">⚫⚪</div>
        <div className="result-title" style={{ fontSize: '1.8rem' }}>
          반가워요!
        </div>
        <div className="result-sub">게임에서 쓸 닉네임을 정해 주세요</div>
        <input className="welcome-input" value={name} maxLength={12} autoFocus placeholder="예: 오목고수" onChange={(e) => setName(e.target.value)} aria-label="닉네임" />
        <div className="result-actions">
          <button className="btn big primary" type="submit">
            시작하기
          </button>
          <button className="btn ghost" type="button" onClick={() => onDone('')}>
            나중에 정할게요
          </button>
        </div>
      </form>
    </div>
  );
}
