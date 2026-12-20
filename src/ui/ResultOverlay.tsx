import { useEffect, useMemo, useState } from 'react';
import { playSound } from './sound';
import { duckMusic } from './music';
import { shareResult, type ShareInfo } from './shareCard';

export interface ResultInfo {
  tone: 'win' | 'lose' | 'draw';
  title: string;
  subtitle?: string;
  /** 승급 같은 추가 알림 */
  badge?: string;
  /** 결과 공유 카드 내용 */
  share?: ShareInfo;
  /** 이 판으로 다 채운 일일 미션 알림 */
  mission?: string;
  /** 진 판의 결정적 한 수 (text가 null이면 찾는 중) */
  keyMoment?: { text: string | null; onShow?: () => void };
  /** 결과 창을 띄우기 전 기다리는 시간 (5목 완성 연출을 먼저 보여 줄 때 길게) */
  delayMs?: number;
}

const CONFETTI_COLORS = ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#da77f2', '#ffa94d'];

/**
 * 게임이 끝나면 화면 가운데 크게 뜨는 결과 창.
 * 승리줄을 먼저 볼 수 있게 조금 늦게 뜨고, 승리면 색종이가 떨어진다.
 * 결과가 바뀔 때마다 새로 그리도록 부모에서 key를 바꿔 준다.
 */
export function ResultOverlay({
  result,
  onRetry,
  onReview,
  onHome,
  onSwitch,
}: {
  result: ResultInfo;
  onRetry: () => void;
  onReview?: () => void;
  onHome?: () => void;
  onSwitch?: { label: string; run: () => void };
}) {
  const [visible, setVisible] = useState(false);
  const [closed, setClosed] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setVisible(true);
      duckMusic(result.tone === 'win' ? 2.2 : 2.7);
      playSound(result.tone === 'win' ? 'victory' : result.tone === 'lose' ? 'lose' : 'draw');
    }, result.delayMs ?? 700);
    return () => clearTimeout(t);
  }, [result.tone, result.delayMs]);

  const confetti = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.8,
        duration: 2.2 + Math.random() * 1.6,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        size: 8 + Math.random() * 8,
        round: Math.random() < 0.3,
      })),
    [],
  );

  if (!visible || closed) return null;
  const emoji = result.tone === 'win' ? '🏆' : result.tone === 'lose' ? '🍵' : '🤝';

  return (
    <div className="result-backdrop" role="dialog" aria-modal="true" aria-label={result.title}>
      {result.tone === 'win' && (
        <div className="confetti" aria-hidden="true">
          {confetti.map((c, i) => (
            <span
              key={i}
              style={{
                left: `${c.left}%`,
                width: c.size,
                height: c.round ? c.size : c.size * 0.45,
                borderRadius: c.round ? '50%' : 2,
                background: c.color,
                animationDelay: `${c.delay}s`,
                animationDuration: `${c.duration}s`,
              }}
            />
          ))}
        </div>
      )}
      <div className={`result-card ${result.tone}`}>
        <div className="result-emoji">{emoji}</div>
        <div className="result-title">{result.title}</div>
        {result.subtitle && <div className="result-sub">{result.subtitle}</div>}
        {result.badge && <div className="result-badge">{result.badge}</div>}
        {result.mission && <div className="result-mission">{result.mission}</div>}
        {result.keyMoment && (
          <div className="key-moment">
            <div className="key-moment-title">💡 결정적 한 수</div>
            <div className="key-moment-text">{result.keyMoment.text ?? '판을 살펴보는 중이에요…'}</div>
            {result.keyMoment.onShow && (
              <button
                className="btn soft key-moment-btn"
                onClick={() => {
                  setClosed(true);
                  result.keyMoment!.onShow!();
                }}
              >
                그 장면 보기
              </button>
            )}
          </div>
        )}
        <div className="result-actions">
          <button className="btn big primary" onClick={onRetry} autoFocus>
            {result.tone === 'lose' ? '다시 도전' : '한 판 더'}
          </button>
          {(onHome || onSwitch) && (
            <div className="result-row">
              {onHome && (
                <button className="btn soft" onClick={onHome}>
                  🏠 로비로
                </button>
              )}
              {onSwitch && (
                <button className="btn soft" onClick={onSwitch.run}>
                  {onSwitch.label}
                </button>
              )}
            </div>
          )}
          {result.share && (
            <button
              className="btn soft share-btn"
              onClick={async () => {
                setShareMsg('공유 이미지를 만드는 중…');
                try {
                  const r = await shareResult(result.share!);
                  setShareMsg(r === 'saved' ? '결과 이미지를 저장하고 자랑 문구를 복사했어요. 카톡 대화창에 붙여 넣어 보내 보세요!' : null);
                } catch {
                  setShareMsg('공유하지 못했어요. 잠시 뒤 다시 해 주세요');
                }
              }}
            >
              📤 결과 공유하기 (카톡 등)
            </button>
          )}
          {shareMsg && (
            <div className="share-msg" role="status">
              {shareMsg}
            </div>
          )}
          <div className="result-row small">
            {onReview && (
              <button
                className="btn ghost"
                onClick={() => {
                  setClosed(true);
                  onReview();
                }}
              >
                🔍 복기
              </button>
            )}
            <button className="btn ghost" onClick={() => setClosed(true)}>
              판 보기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
