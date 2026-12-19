import { useState } from 'react';
import { OmokGame } from './game/OmokGame';
import { ReversiGame } from './game/ReversiGame';
import { isMuted, setMuted } from './ui/sound';
import './app.css';

type Screen = 'menu' | 'omok' | 'reversi';

export default function App() {
  const [screen, setScreen] = useState<Screen>('menu');
  const [muted, setMutedState] = useState(isMuted());
  const back = () => setScreen('menu');

  if (screen === 'omok') return <OmokGame onBack={back} />;
  if (screen === 'reversi') return <ReversiGame onBack={back} />;

  return (
    <main className="menu">
      <h1>흑백스톤</h1>
      <p className="subtitle">오목 &amp; 리버시</p>
      <button className="btn big" onClick={() => setScreen('omok')}>
        오목
        <small>2인 대전</small>
      </button>
      <button className="btn big" onClick={() => setScreen('reversi')}>
        리버시
        <small>2인 대전</small>
      </button>
      <p className="hint">AI 대전은 곧 추가됩니다</p>
      <button
        className="btn ghost"
        onClick={() => {
          setMuted(!muted);
          setMutedState(!muted);
        }}
      >
        효과음 {muted ? '꺼짐' : '켜짐'}
      </button>
      <footer className="maker">제작 · 우피라</footer>
    </main>
  );
}
