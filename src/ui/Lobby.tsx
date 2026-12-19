import { useState } from 'react';
import { aiConfigFrom, describeSetup, loadSetup, type GameKind } from '../game/setupStore';
import type { MatchConfig } from '../game/types';
import { hasProfile, loadNickname, saveNickname } from '../profile';
import { MAX_STEP, pointsToNext, rankName } from '../stats/rank';
import { loadStats, totals, type GameStats, type Stats } from '../stats/stats';
import { CYCLE, checkIn, checkedToday, currentStreak, loadAttendance, stampsInCycle, type Attendance } from '../daily/attendance';
import { isMusicOn, setMusicOn } from './music';
import { isMuted, setMuted } from './sound';

const GAMES: { kind: GameKind; name: string; desc: string }[] = [
  { kind: 'omok', name: '오목', desc: '다섯 알을 먼저 이으면 승리' },
  { kind: 'reversi', name: '리버시', desc: '끼워서 뒤집고, 많이 차지하면 승리' },
];

/**
 * 로비 (앱 첫 화면)
 * - 위: 로고 바 + 소리 버튼
 * - 내 프로필 줄: 닉네임, 게임별 급수, 출석 연속 일수, 내 전적 바로가기
 * - 가운데: 오목·리버시 큰 카드 (급수·승급 진행·전적은 카드에만, 중복 없이)
 * - 아래: 오늘의 할 일 (출석 도장판, 오늘의 묘수·전체 랭킹 자리)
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
  const [attend, setAttend] = useState(loadAttendance());
  const [, refresh] = useState(0);

  return (
    <div className="lobby-screen">
      <header className="appbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <span className="s b" />
            <span className="s w" />
          </span>
          <span className="brand-text">
            <b>흑백스톤</b>
            <small>오목 &amp; 리버시</small>
          </span>
        </div>
        <div className="appbar-actions">
          <button
            className={`icon-btn ${music ? 'on' : ''}`}
            onClick={() => {
              setMusicOn(!music);
              setMusicState(!music);
            }}
            aria-pressed={music}
            aria-label={music ? '배경음악 끄기' : '배경음악 켜기'}
          >
            <span aria-hidden="true">🎵</span>
            <small>{music ? '음악 켬' : '음악 끔'}</small>
          </button>
          <button
            className={`icon-btn ${!muted ? 'on' : ''}`}
            onClick={() => {
              setMuted(!muted);
              setMutedState(!muted);
            }}
            aria-pressed={!muted}
            aria-label={muted ? '효과음 켜기' : '효과음 끄기'}
          >
            <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
            <small>{muted ? '효과음 끔' : '효과음 켬'}</small>
          </button>
        </div>
      </header>

      <main className="lobby">
        <ProfileBar key={String(welcome)} stats={stats} streak={currentStreak(attend)} onMyInfo={props.onMyInfo} />

        <section className="lobby-games" aria-label="게임 선택">
          {GAMES.map((g) => (
            <GameCard key={g.kind} kind={g.kind} name={g.name} desc={g.desc} g={stats[g.kind]} {...props} />
          ))}
        </section>

        <section className="today" aria-label="오늘의 할 일">
          <h3 className="section-title">오늘의 할 일</h3>
          <div className="today-grid">
            <AttendanceTile a={attend} onCheck={() => setAttend(checkIn())} />
            <div className="today-tile soon">
              <div className="tile-icon" aria-hidden="true">🧩</div>
              <div className="tile-body">
                <div className="tile-title">
                  오늘의 묘수 <span className="soon-badge">곧 열려요</span>
                </div>
                <p>매일 새 오목 문제 3개</p>
              </div>
            </div>
            <div className="today-tile soon">
              <div className="tile-icon" aria-hidden="true">🏆</div>
              <div className="tile-body">
                <div className="tile-title">
                  전체 랭킹 <span className="soon-badge">곧 열려요</span>
                </div>
                <p>다른 사람들과 실력 겨루기</p>
              </div>
            </div>
          </div>
        </section>

        <footer className="maker">제작 · 우피라 · 버전 {__APP_VERSION__}</footer>
      </main>

      {welcome && (
        <Welcome
          onDone={(name) => {
            saveNickname(name || '손님');
            setWelcome(false);
            refresh((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}

function ProfileBar({ stats, streak, onMyInfo }: { stats: Stats; streak: number; onMyInfo: () => void }) {
  const [name, setName] = useState(loadNickname());
  const [editing, setEditing] = useState(false);

  return (
    <section className="profile-bar">
      <div className="avatar" aria-hidden="true">
        <span className="s b" />
        <span className="s w" />
      </div>
      <div className="profile-main">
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
            {name} <span aria-hidden="true">✏️</span>
          </button>
        )}
        <div className="chips">
          <span className="chip">오목 {rankName(stats.omok.rank.step)}</span>
          <span className="chip">리버시 {rankName(stats.reversi.rank.step)}</span>
          {streak > 0 && <span className="chip fire">🔥 {streak}일 연속</span>}
        </div>
      </div>
      <button className="btn soft my-btn" onClick={onMyInfo}>
        <span aria-hidden="true">📊</span> 내 전적
      </button>
    </section>
  );
}

function GameCard(props: {
  kind: GameKind;
  name: string;
  desc: string;
  g: GameStats;
  onPlay: (game: GameKind, config: MatchConfig) => void;
  onSetup: (game: GameKind) => void;
}) {
  const { kind, g } = props;
  const setup = loadSetup(kind);
  const t = totals(g);
  const played = t.win + t.lose + t.draw;
  const atMax = g.rank.step >= MAX_STEP;
  const need = pointsToNext(g.rank.step);
  const pct = atMax ? 100 : Math.round((g.rank.points / need) * 100);

  return (
    <article className={`game-card ${kind}`}>
      <div className="game-art" aria-hidden="true">
        <MiniBoard kind={kind} />
      </div>
      <div className="game-card-body">
        <div className="game-title">
          <h2>{props.name}</h2>
          <span className="rank-pill">{rankName(g.rank.step)}</span>
        </div>
        <p className="game-desc">{props.desc}</p>
        <div className="rank-progress">
          <div className="progress">
            <div style={{ width: `${Math.max(pct, 4)}%` }} />
          </div>
          <div className="rank-progress-text">
            <span>{atMax ? '최고 단수 달성!' : `${rankName(g.rank.step + 1)}까지 ${Math.max(0, need - g.rank.points)}점`}</span>
            <span>{played ? `${t.win}승 ${t.lose}패${t.draw ? ` ${t.draw}무` : ''}` : '첫 대국을 둬 보세요'}</span>
          </div>
        </div>
        <button className="btn big primary" onClick={() => props.onPlay(kind, aiConfigFrom(kind, setup))}>
          ▶ 바로 시작
          <small>{describeSetup(kind, setup)}</small>
        </button>
        <div className="game-card-sub">
          <button className="btn soft" onClick={() => props.onSetup(kind)}>
            ⚙️ 난이도·설정
          </button>
          <button className="btn soft" onClick={() => props.onPlay(kind, kind === 'omok' ? { boardSize: setup.boardSize } : {})}>
            👥 2인 대전
          </button>
        </div>
      </div>
    </article>
  );
}

function AttendanceTile({ a, onCheck }: { a: Attendance; onCheck: () => void }) {
  const done = checkedToday(a);
  const streak = currentStreak(a);
  const stamps = stampsInCycle(streak);
  return (
    <div className={`today-tile attend ${done ? 'done' : ''}`}>
      <div className="tile-icon" aria-hidden="true">📅</div>
      <div className="tile-body">
        <div className="tile-title">출석 체크</div>
        <div className="stamps" aria-label={`도장 ${stamps}개 / ${CYCLE}개`}>
          {Array.from({ length: CYCLE }, (_, i) => (
            <span key={i} className={i < stamps ? 'stamp on' : 'stamp'}>
              {i < stamps ? '●' : i + 1}
            </span>
          ))}
        </div>
      </div>
      <button className="btn primary attend-btn" onClick={onCheck} disabled={done}>
        {done ? '출석 완료 ✓' : '출석하기'}
      </button>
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
