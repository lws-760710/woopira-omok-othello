import { SoundButtons } from './SoundButtons';

/** 로비 외 화면의 상단 바: 크고 분명한 '로비' 버튼 + 제목(+작은 칩) + 소리 버튼 */
export function ScreenBar({ title, chip, onHome, onRules }: { title: string; chip?: string; onHome: () => void; onRules?: () => void }) {
  return (
    <header className="appbar game-bar">
      <button className="home-btn" onClick={onHome} aria-label="로비로 돌아가기">
        <span aria-hidden="true">🏠</span> 로비
      </button>
      <div className="bar-title">
        <b>{title}</b>
        {chip && <span className="mode-chip">{chip}</span>}
      </div>
      {onRules && (
        <button className="icon-btn on rules-btn" onClick={onRules} aria-label="규칙 보기">
          <span aria-hidden="true">📖</span>
          <small>규칙</small>
        </button>
      )}
      <SoundButtons />
    </header>
  );
}
