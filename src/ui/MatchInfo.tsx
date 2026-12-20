import { AI_LEVEL_NAMES, type AiLevel } from '../ai/random';
import { AI_CHARACTERS } from '../ai/characters';
import { loadNickname } from '../profile';
import { LEVEL_CAP, MAX_STEP, WIN_POINTS, pointsToNext, rankName } from '../stats/rank';
import { loadStats, totals, type GameKind, type Record3 } from '../stats/stats';

/** AI 난이도별 한 줄 소개 */
const AI_STRENGTH: Record<AiLevel, string> = {
  1: '처음 두는 분께 딱',
  2: '규칙을 익힌 분께',
  3: '수읽기를 조금 하는 상대',
  4: '공격과 수비가 단단한 상대',
  5: '최강 AI',
};

const rate = (r: Record3) => {
  const n = r.win + r.lose + r.draw;
  return n === 0 ? '-' : `${Math.round((r.win / n) * 100)}%`;
};
const recordText = (r: Record3) => `${r.win}승 ${r.lose}패${r.draw ? ` ${r.draw}무` : ''}`;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="mi-row">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

/**
 * 대국 화면 오른쪽 정보란: 누구와 두는지, 상대 전적, 내 급수·전적·승률·연승, 순위.
 * 기록은 기기 안에만 있으므로 그릴 때마다 새로 읽는다 (판이 끝나면 바로 반영).
 */
export function MatchInfo({ game, level, ranked }: { game: GameKind; level?: AiLevel; ranked: boolean }) {
  const g = loadStats()[game];
  const gameName = game === 'omok' ? '오목' : '리버시';

  if (!level) {
    return (
      <div className="match-info">
        <div className="mi-title">2인 대국</div>
        <Row label="함께 둔 판" value={`${g.pvpGames}판`} />
        <p className="mi-note">한 기기에서 번갈아 두는 친선 대국이라 급수에는 반영되지 않아요.</p>
      </div>
    );
  }

  const vs = g.vsAi[level];
  const all = totals(g);
  const step = g.rank.step;
  const need = pointsToNext(step);
  const atCap = step >= LEVEL_CAP[level];
  const progress = step >= MAX_STEP ? 100 : Math.round((g.rank.points / need) * 100);

  return (
    <div className="match-info">
      <section>
        <div className="mi-title">
          상대 · {AI_CHARACTERS[level].emoji} {AI_CHARACTERS[level].name} <span className="mi-level">AI {AI_LEVEL_NAMES[level]}</span>
        </div>
        <p className="mi-note mi-desc">
          {AI_CHARACTERS[level].intro} · {AI_STRENGTH[level]} · {rankName(LEVEL_CAP[level])}까지 승급 가능
        </p>
        <Row label="상대 전적" value={vs.win + vs.lose + vs.draw ? `${recordText(vs)} · 승률 ${rate(vs)}` : '첫 대국'} />
      </section>
      <section>
        <div className="mi-title">나 · {loadNickname()}</div>
        <Row label={`${gameName} 급수`} value={rankName(step)} />
        <div className="mi-bar" aria-label={`승급까지 ${progress}%`}>
          <span style={{ width: `${progress}%` }} />
        </div>
        <p className="mi-note mi-progress">
          {step >= MAX_STEP
            ? '최고 단수예요!'
            : atCap
              ? '이 난이도로는 더 오를 수 없어요. 한 단계 위에 도전!'
              : `승급까지 ${Math.max(0, need - g.rank.points)}점 · 이기면 +${WIN_POINTS[level]}점`}
        </p>
        <Row label="전체 전적" value={`${recordText(all)} (${rate(all)})`} />
        <Row label="연승" value={`${g.streak}연승 (최다 ${g.bestStreak})`} />
        <Row label="전체 순위" value="준비 중" />
      </section>
      {!ranked && <p className="mi-note">연습 대국은 결과가 기록되지 않아요.</p>}
    </div>
  );
}
