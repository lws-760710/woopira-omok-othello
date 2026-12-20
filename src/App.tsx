import { useEffect, useState } from 'react';
import { setSafeToUpdate } from './pwa';
import { AI_LEVEL_NAMES, type AiLevel } from './ai/random';
import { AI_CHARACTERS } from './ai/characters';
import type { Point, Stone } from './engine/common/types';
import { abandonSavedGame, type SavedGame } from './game/resume';
import { OmokGame } from './game/OmokGame';
import { ReversiGame } from './game/ReversiGame';
import type { MatchConfig } from './game/types';
import { aiConfigFrom, loadSetup, saveSetup, type GameKind } from './game/setupStore';
import { Lobby } from './ui/Lobby';
import { MyInfo } from './ui/MyInfo';
import { ScreenBar } from './ui/ScreenBar';
import { PuzzleScreen } from './puzzle/PuzzleScreen';
import './app.css';
type Screen = { name: 'menu' } | { name: 'me' } | { name: 'puzzle' } | { name: 'setup'; game: GameKind } | { name: 'play'; game: GameKind; config: MatchConfig; resume?: Point[] };

const GAME_NAMES: Record<GameKind, string> = { omok: '오목', reversi: '리버시' };
const LEVELS: AiLevel[] = [1, 2, 3, 4, 5];

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'menu' });
  // 대국 화면에서는 새 버전이 와도 새로고침하지 않는다 (로비로 나오면 적용)
  useEffect(() => setSafeToUpdate(screen.name !== 'play'), [screen.name]);
  return (
    <div className="app-shell">
      <div className="app-frame">
        <Screens screen={screen} setScreen={setScreen} />
      </div>
    </div>
  );
}

function Screens({ screen, setScreen }: { screen: Screen; setScreen: (s: Screen) => void }) {
  const menu = () => setScreen({ name: 'menu' });
  const play = (game: GameKind, config: MatchConfig) => {
    // 이어 두지 않은 정규 대국이 남아 있으면 진 판으로 정리하고 새 판 시작
    abandonSavedGame();
    setScreen({ name: 'play', game, config });
  };
  const resume = (g: SavedGame) => setScreen({ name: 'play', game: g.game, config: g.config, resume: g.moves });

  if (screen.name === 'play') {
    // 결과 창의 '다른 게임 하러 가기': AI 대전이면 그 게임의 저장된 설정으로, 2인 대전이면 2인으로
    const other: GameKind = screen.game === 'omok' ? 'reversi' : 'omok';
    const onSwitch = () => play(other, screen.config.ai ? aiConfigFrom(other, loadSetup(other)) : {});
    return screen.game === 'omok' ? (
      <OmokGame onBack={menu} onSwitch={onSwitch} config={screen.config} resume={screen.resume} />
    ) : (
      <ReversiGame onBack={menu} onSwitch={onSwitch} config={screen.config} resume={screen.resume} />
    );
  }
  if (screen.name === 'me') return <MyInfo onBack={menu} />;
  if (screen.name === 'puzzle') return <PuzzleScreen onBack={menu} />;
  if (screen.name === 'setup') {
    return <Setup game={screen.game} onBack={menu} onStart={(config) => play(screen.game, config)} />;
  }
  return <Lobby onPlay={play} onResume={resume} onPuzzle={() => setScreen({ name: 'puzzle' })} onSetup={(game) => setScreen({ name: 'setup', game })} onMyInfo={() => setScreen({ name: 'me' })} />;
}

function Setup({ game, onBack, onStart }: { game: GameKind; onBack: () => void; onStart: (c: MatchConfig) => void }) {
  // 마지막 선택을 기억해 다음에도 같은 설정으로 시작 (로비의 "바로 시작"도 이 설정을 씀)
  const saved = loadSetup(game);
  const [level, setLevel] = useState<AiLevel>(saved.level);
  const [color, setColor] = useState<Stone>(saved.color);
  const [boardSize, setBoardSize] = useState<15 | 19>(saved.boardSize);
  const [ranked, setRanked] = useState(saved.ranked);
  const size = game === 'omok' ? { boardSize } : {};
  const remember = () => saveSetup(game, { level, color, boardSize, ranked });

  const startAi = () => {
    remember();
    onStart(aiConfigFrom(game, { level, color, boardSize, ranked }));
  };

  return (
    <div className="screen">
      <ScreenBar title={GAME_NAMES[game]} chip="대국 설정" onHome={onBack} />
      <main className="menu setup">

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
          <div className="label">대국 방식</div>
          <div className="seg">
            {[true, false].map((r) => (
              <button key={String(r)} className={`btn seg-item ${r === ranked ? 'on' : ''}`} onClick={() => setRanked(r)} aria-pressed={r === ranked}>
                {r ? '정규 대국' : '연습 대국'}
              </button>
            ))}
          </div>
          <div className="hint" style={{ textAlign: 'left' }}>
            {ranked ? '한 수 30초 · 초읽기 3회 · 무르기 없음 · 급수와 전적에 반영' : '시간 제한 없음 · 무르기 가능 · 기록하지 않음'}
          </div>
          <div className="label">난이도</div>
          <div className="seg">
            {LEVELS.map((l) => (
              <button key={l} className={`btn seg-item ${l === level ? 'on' : ''}`} onClick={() => setLevel(l)} aria-pressed={l === level}>
                <span className="lvl-face" aria-hidden="true">
                  {AI_CHARACTERS[l].emoji}
                </span>
                {AI_LEVEL_NAMES[l]}
              </button>
            ))}
          </div>
          <p className="hint setup-char">
            {AI_CHARACTERS[level].emoji} <b>{AI_CHARACTERS[level].name}</b> · {AI_CHARACTERS[level].intro}
          </p>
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
    </div>
  );
}
