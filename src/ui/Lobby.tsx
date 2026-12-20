import { useEffect, useState } from 'react';
import { PUZZLE_REWARD_HINTS, solvedToday } from '../puzzle/daily';
import { abandonSavedGame, loadSavedGame, savedSummary, type SavedGame } from '../game/resume';
import { aiConfigFrom, describeSetup, loadSetup, type GameKind } from '../game/setupStore';
import type { MatchConfig } from '../game/types';
import { hasProfile, loadNickname, saveNickname } from '../profile';
import { MAX_STEP, pointsToNext, rankName } from '../stats/rank';
import { loadStats, totals, type GameStats, type Stats } from '../stats/stats';
import { CYCLE, REWARDS, checkIn, currentStreak, loadAttendance, stampsInCycle, type Attendance, type CheckInResult } from '../daily/attendance';
import { FREE_HINTS_PER_DAY, addBonusHints, hintsLeft } from '../prefs';
import { SoundButtons } from './SoundButtons';
import { setMusicOn } from './music';
import { setMuted } from './sound';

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
  onResume: (g: SavedGame) => void;
  onPuzzle: () => void;
}) {
  const stats = loadStats();
  const [saved, setSaved] = useState(loadSavedGame);
  const [welcome, setWelcome] = useState(!hasProfile());
  const [attend, setAttend] = useState(loadAttendance());
  const [stampToast, setStampToast] = useState<CheckInResult | null>(null);
  // 로비를 열면 오늘 출석 도장을 자동으로 찍고, 보상이 있으면 알려 준다
  useEffect(() => {
    const r = checkIn();
    setAttend(r.a);
    if (!r.fresh) return;
    if (r.reward) addBonusHints(r.reward.hints);
    setStampToast(r);
  }, []);
  useEffect(() => {
    if (!stampToast) return;
    const t = setTimeout(() => setStampToast(null), 4500);
    return () => clearTimeout(t);
  }, [stampToast]);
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
        <SoundButtons key={String(welcome)} textSizeButton />
      </header>

      <main className="lobby">
        <ProfileBar key={String(welcome)} stats={stats} streak={currentStreak(attend)} onMyInfo={props.onMyInfo} />

        {saved && (
          <ResumeCard
            g={saved}
            onResume={() => props.onResume(saved)}
            onDrop={() => {
              abandonSavedGame();
              setSaved(null);
            }}
          />
        )}

        <section className="lobby-games" aria-label="게임 선택">
          {GAMES.map((g) => (
            <GameCard key={g.kind} kind={g.kind} name={g.name} desc={g.desc} g={stats[g.kind]} onPlay={props.onPlay} onSetup={props.onSetup} />
          ))}
        </section>

        <section className="today" aria-label="오늘의 할 일">
          <h3 className="section-title">오늘의 할 일</h3>
          <div className="today-grid">
            <AttendanceTile a={attend} />
            <div className="today-tile">
              <div className="tile-icon" aria-hidden="true">💡</div>
              <div className="tile-body">
                <div className="tile-title">힌트 {hintsLeft()}개</div>
                <p>연습 대국에서 💡 버튼으로 써요 · 매일 {FREE_HINTS_PER_DAY}개 무료</p>
              </div>
            </div>
            <button className="today-tile puzzle-tile" onClick={props.onPuzzle}>
              <div className="tile-icon" aria-hidden="true">🧩</div>
              <div className="tile-body">
                <div className="tile-title">
                  오늘의 묘수 <span className="puzzle-count">{solvedToday()}/3</span>
                </div>
                <p>
                  {solvedToday() >= 3 ? (
                    '오늘 문제를 다 풀었어요! 내일 또 만나요'
                  ) : (
                    <>
                      매일 새 오목 문제 3개 · <span className="nowrap">풀면 힌트 +{PUZZLE_REWARD_HINTS}</span>
                    </>
                  )}
                </p>
              </div>
              <span className="tile-go" aria-hidden="true">›</span>
            </button>
          </div>
        </section>

        <footer className="maker">제작 · 우피라 · 버전 {__APP_VERSION__}</footer>
      </main>

      {stampToast && (
        <div className="stamp-toast" role="status" onClick={() => setStampToast(null)}>
          <span className="stamp-toast-mark" aria-hidden="true">
            출석
          </span>
          <div>
            <b>출석 도장 쾅! {stampToast.a.streak}일 연속</b>
            {stampToast.reward ? <small>🎁 보상: {stampToast.reward.label}</small> : stampToast.shielded ? <small>어제 쉬었지만 '쉬는 날' 보호로 이어졌어요</small> : <small>{nextRewardText(stampToast.a.streak)}</small>}
          </div>
        </div>
      )}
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

/** 다음 출석 보상까지 남은 날 */
function nextRewardText(streak: number): string {
  const pos = stampsInCycle(streak);
  const next = Object.keys(REWARDS)
    .map(Number)
    .find((d) => d > pos);
  return next ? `${next - pos}일 더 오면 ${REWARDS[next].label}` : '내일부터 새 도장판이 시작돼요';
}

function AttendanceTile({ a }: { a: Attendance }) {
  const streak = currentStreak(a);
  const stamps = stampsInCycle(streak);
  return (
    <div className="today-tile attend done">
      <div className="tile-icon" aria-hidden="true">📅</div>
      <div className="tile-body">
        <div className="tile-title">
          출석 {streak}일 연속 <span className="ok-badge">오늘 완료 ✓</span>
        </div>
        <div className="stamps" aria-label={`도장 ${stamps}개 / ${CYCLE}개`}>
          {Array.from({ length: CYCLE }, (_, i) => (
            <span key={i} className={`${i < stamps ? 'stamp on' : 'stamp'} ${REWARDS[i + 1] ? 'gift' : ''}`} title={REWARDS[i + 1]?.label}>
              {i < stamps ? '●' : REWARDS[i + 1] ? '🎁' : i + 1}
            </span>
          ))}
        </div>
        <p>{nextRewardText(streak)}</p>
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
  // 처음엔 배경음악 끔, 효과음 켬. 지하철 등에서 갑자기 소리 나지 않게 직접 고르게 한다
  const [music, setMusic] = useState(false);
  const [sfx, setSfx] = useState(true);
  const finish = (n: string) => {
    setMusicOn(music);
    setMuted(!sfx);
    onDone(n);
  };
  return (
    <div className="result-backdrop" role="dialog" aria-modal="true" aria-label="닉네임 정하기">
      <form
        className="result-card welcome"
        onSubmit={(e) => {
          e.preventDefault();
          finish(name.trim());
        }}
      >
        <div className="result-emoji">⚫⚪</div>
        <div className="result-title" style={{ fontSize: '1.8rem' }}>
          반가워요!
        </div>
        <div className="result-sub">게임에서 쓸 닉네임을 정해 주세요</div>
        <input className="welcome-input" value={name} maxLength={12} autoFocus placeholder="예: 오목고수" onChange={(e) => setName(e.target.value)} aria-label="닉네임" />
        <div className="welcome-sound">
          <span>소리</span>
          <button type="button" className={`chip-toggle ${music ? 'on' : ''}`} aria-pressed={music} onClick={() => setMusic(!music)}>
            🎵 배경음악 {music ? '켬' : '끔'}
          </button>
          <button type="button" className={`chip-toggle ${sfx ? 'on' : ''}`} aria-pressed={sfx} onClick={() => setSfx(!sfx)}>
            {sfx ? '🔊' : '🔇'} 효과음 {sfx ? '켬' : '끔'}
          </button>
        </div>
        <div className="result-actions">
          <button className="btn big primary" type="submit">
            시작하기
          </button>
          <button className="btn ghost" type="button" onClick={() => finish('')}>
            나중에 정할게요
          </button>
        </div>
      </form>
    </div>
  );
}

/** 두다 만 판 이어 두기 카드 */
function ResumeCard({ g, onResume, onDrop }: { g: SavedGame; onResume: () => void; onDrop: () => void }) {
  const [asking, setAsking] = useState(false);
  const ranked = !!g.config.ai && g.config.ranked !== false;
  return (
    <section className="resume-card" aria-label="두던 판">
      <div className="resume-icon" aria-hidden="true">
        ⏸
      </div>
      <div className="resume-body">
        <div className="resume-title">두던 판이 있어요</div>
        <div className="resume-sub">
          {savedSummary(g)}
          {ranked ? ' · 새 판을 시작하면 진 판으로 기록돼요' : ''}
        </div>
      </div>
      {asking ? (
        <div className="resume-actions">
          <button className="btn danger" onClick={onDrop}>
            {ranked ? '진 판으로 그만두기' : '그만두기'}
          </button>
          <button className="btn" onClick={() => setAsking(false)}>
            취소
          </button>
        </div>
      ) : (
        <div className="resume-actions">
          <button className="btn primary" onClick={onResume}>
            ▶ 이어 두기
          </button>
          <button className="btn soft" onClick={() => setAsking(true)}>
            그만두기
          </button>
        </div>
      )}
    </section>
  );
}
