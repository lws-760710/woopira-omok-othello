import { useState } from 'react';
import { AI_LEVEL_NAMES, type AiLevel } from './ai/random';
import type { Stone } from './engine/common/types';
import { OmokGame } from './game/OmokGame';
import { ReversiGame } from './game/ReversiGame';
import type { MatchConfig } from './game/types';
import { MyInfo } from './ui/MyInfo';
import { isMuted, setMuted } from './ui/sound';
import { loadStats } from './stats/stats';
import { rankName } from './stats/rank';
import './app.css';

type GameKind = 'omok' | 'reversi';
type Screen = { name: 'menu' } | { name: 'me' } | { name: 'setup'; game: GameKind } | { name: 'play'; game: GameKind; config: MatchConfig };

const GAME_NAMES: Record<GameKind, string> = { omok: '오목', reversi: '리버시' };
const LEVELS: AiLevel[] = [1, 2, 3, 4, 5];

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'menu' });
  const [muted, setMutedState] = useState(isMuted());
  const menu = () => setScreen({ name: 'menu' });
  const stats = loadStats();

  if (screen.name === 'play') {
    const back = () => setScreen({ name: 'setup', game: screen.game });
    return screen.game === 'omok' ? <OmokGame onBack={back} config={screen.config} /> : <ReversiGame onBack={back} config={screen.config} />;
  }
  if (screen.name === 'me') return <MyInfo onBack={menu} />;
  if (screen.name === 'setup') {
    return <Setup game={screen.game} onBack={menu} onStart={(config) => setScreen({ name: 'play', game: screen.game, config })} />;
  }

  return (
    <main className="menu">
      <h1>흑백스톤</h1>
      <p className="subtitle">오목 &amp; 리버시</p>
      {(['omok', 'reversi'] as GameKind[]).map((g) => (
        <button key={g} className="btn big" onClick={() => setScreen({ name: 'setup', game: g })}>
          {GAME_NAMES[g]}
          <small>AI 대전 · 2인 대전</small>
        </button>
      ))}
      <button className="btn big" onClick={() => setScreen({ name: 'me' })}>
        내 정보
        <small>
          오목 {rankName(stats.omok.rank.step)} · 리버시 {rankName(stats.reversi.rank.step)}
        </small>
      </button>
      <button
        className="btn ghost"
        onClick={() => {
          setMuted(!muted);
          setMutedState(!muted);
        }}
      >
        효과음 {muted ? '꺼짐' : '켜짐'}
      </button>
      <footer className="maker">제작 · 우피라 · 버전 {__APP_VERSION__}</footer>
    </main>
  );
}

function Setup({ game, onBack, onStart }: { game: GameKind; onBack: () => void; onStart: (c: MatchConfig) => void }) {
  // 마지막 선택을 기억해 다음에도 같은 설정으로 시작
  const key = `hbs.setup.${game}`;
  const saved = (() => {
    try {
      return { boardSize: 19 as const, ...(JSON.parse(localStorage.getItem(key) ?? '') as { level: AiLevel; color: Stone; boardSize?: 15 | 19 }) };
    } catch {
      return { level: 2 as AiLevel, color: 'black' as Stone, boardSize: 19 as const };
    }
  })();
  const [level, setLevel] = useState<AiLevel>(saved.level);
  const [color, setColor] = useState<Stone>(saved.color);
  const [boardSize, setBoardSize] = useState<15 | 19>(saved.boardSize === 15 ? 15 : 19);
  const size = game === 'omok' ? { boardSize } : {};
  const remember = () => localStorage.setItem(key, JSON.stringify({ level, color, boardSize }));

  const startAi = () => {
    remember();
    onStart({ ...size, ai: { level, color: color === 'black' ? 'white' : 'black' } });
  };

  return (
    <main className="menu setup">
      <header className="game-header" style={{ width: '100%', maxWidth: 420 }}>
        <button className="btn ghost" onClick={onBack}>
          ← 메뉴
        </button>
        <h2>{GAME_NAMES[game]}</h2>
        <span style={{ width: 72 }} />
      </header>

      {game === 'omok' && (
        <section className="panel">
          <div className="label">판 크기</div>
          <div className="seg">
            {([19, 15] as const).map((n) => (
              <button key={n} className={`btn seg-item ${n === boardSize ? 'on' : ''}`} onClick={() => setBoardSize(n)} aria-pressed={n === boardSize}>
                {n === 19 ? '19줄 (바둑판)' : '15줄 (렌주 규격)'}
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="panel">
        <h3>AI와 대전</h3>
        <div className="label">난이도</div>
        <div className="seg">
          {LEVELS.map((l) => (
            <button key={l} className={`btn seg-item ${l === level ? 'on' : ''}`} onClick={() => setLevel(l)} aria-pressed={l === level}>
              {AI_LEVEL_NAMES[l]}
            </button>
          ))}
        </div>
        <div className="label">내 돌</div>
        <div className="seg">
          {(['black', 'white'] as Stone[]).map((c) => (
            <button key={c} className={`btn seg-item ${c === color ? 'on' : ''}`} onClick={() => setColor(c)} aria-pressed={c === color}>
              {c === 'black' ? '흑 (먼저 둠)' : '백 (나중에 둠)'}
            </button>
          ))}
        </div>
        <button className="btn big primary" onClick={startAi}>
          AI 대전 시작
        </button>
      </section>

      <button
        className="btn big"
        onClick={() => {
          remember();
          onStart(size);
        }}
      >
        2인 대전
        <small>한 기기에서 번갈아 두기</small>
      </button>
    </main>
  );
}
