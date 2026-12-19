import { useState } from 'react';
import { AI_LEVEL_NAMES, type AiLevel } from '../ai/random';
import { LEVEL_CAP, MAX_STEP, pointsToNext, rankName } from '../stats/rank';
import { loadStats, resetStats, totals, type GameStats } from '../stats/stats';

const LEVELS: AiLevel[] = [1, 2, 3, 4, 5];

/** 내 정보: 기기에 저장된 급수와 전적 */
export function MyInfo({ onBack }: { onBack: () => void }) {
  const [stats, setStats] = useState(() => loadStats());
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <main className="menu setup">
      <header className="game-header" style={{ width: '100%', maxWidth: 420 }}>
        <button className="btn ghost" onClick={onBack}>
          ← 로비
        </button>
        <h2>내 정보</h2>
        <span style={{ width: 72 }} />
      </header>

      <GameCard title="오목" g={stats.omok} />
      <GameCard title="리버시" g={stats.reversi} />

      <p className="hint">전적은 이 기기에만 저장돼요. AI를 이기면 급이 오르고, 져도 급은 내려가지 않아요.</p>
      <button
        className="btn ghost"
        onClick={() => {
          if (!confirmReset) return setConfirmReset(true);
          resetStats();
          setStats(loadStats());
          setConfirmReset(false);
        }}
      >
        {confirmReset ? '정말 지울까요? 한 번 더 누르면 초기화' : '전적 초기화'}
      </button>
    </main>
  );
}

function GameCard({ title, g }: { title: string; g: GameStats }) {
  const t = totals(g);
  const played = t.win + t.lose + t.draw;
  const rate = played ? Math.round((t.win / played) * 100) : 0;
  const atMax = g.rank.step >= MAX_STEP;
  const need = pointsToNext(g.rank.step);
  // 지금 급에서 더 오르려면 필요한 최소 난이도
  const nextLevel = LEVELS.find((l) => LEVEL_CAP[l] > g.rank.step);

  return (
    <section className="panel">
      <div className="rank-row">
        <h3>{title}</h3>
        <div className="rank-name">{rankName(g.rank.step)}</div>
      </div>
      {atMax ? (
        <div className="hint">최고 단계에 올랐어요!</div>
      ) : (
        <>
          <div className="progress" aria-label={`다음 급까지 ${g.rank.points}/${need}`}>
            <div style={{ width: `${(g.rank.points / need) * 100}%` }} />
          </div>
          <div className="label">
            다음 급까지 {need - g.rank.points}점 {nextLevel && nextLevel > 1 ? `· ${AI_LEVEL_NAMES[nextLevel]} 이상을 이겨야 올라요` : ''}
          </div>
        </>
      )}

      <div className="stat-grid">
        <Stat label="승" value={t.win} />
        <Stat label="패" value={t.lose} />
        <Stat label="무" value={t.draw} />
        <Stat label="승률" value={`${rate}%`} />
        <Stat label="연승" value={g.streak} />
        <Stat label="최다 연승" value={g.bestStreak} />
      </div>

      <table className="level-table">
        <thead>
          <tr>
            <th>AI</th>
            <th>승</th>
            <th>패</th>
            <th>무</th>
          </tr>
        </thead>
        <tbody>
          {LEVELS.map((l) => (
            <tr key={l}>
              <td>{AI_LEVEL_NAMES[l]}</td>
              <td>{g.vsAi[l].win}</td>
              <td>{g.vsAi[l].lose}</td>
              <td>{g.vsAi[l].draw}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="label">2인 대전 {g.pvpGames}판</div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
