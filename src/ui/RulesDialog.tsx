import { useState } from 'react';

/** 그림으로 보는 규칙 카드 (첫 대국 전에 한 번, 이후 '규칙' 버튼으로) */

type Page = { title: string; text: string; board: string[]; kind: 'omok' | 'reversi'; caption?: string };

// 판 그림 기호: b 흑, w 백, x 둘 수 없음, o 둘 수 있음, B/W 방금 뒤집힌 돌, * 방금 둔 돌
const PAGES: Record<'omok' | 'reversi', Page[]> = {
  omok: [
    {
      kind: 'omok',
      title: '다섯 알을 먼저 이으면 승리',
      text: '흑부터 한 수씩 번갈아 둬요. 가로·세로·대각선 어느 쪽이든 내 돌 다섯 개를 한 줄로 이으면 이겨요.',
      board: ['.......', '.b.....', '..b..w.', '...b.w.', '....bw.', '.....*.', '.......'],
      caption: '흑이 대각선으로 다섯 개!',
    },
    {
      kind: 'omok',
      title: '여섯 개 이상은 승리가 아니에요',
      text: '정확히 다섯 개여야 해요. 여섯 개 이상 이어지면(장목) 이긴 것으로 치지 않아요.',
      board: ['.......', '.......', 'bbbbbb.', '.......', '.wwwww.', '.......', '.......'],
      caption: '위: 6개라 무효 · 아래: 정확히 5개라 승리',
    },
    {
      kind: 'omok',
      title: '쌍삼(3-3)은 둘 수 없어요',
      text: '한 수로 양쪽이 열린 삼이 두 개 생기는 자리는 판에 빨간 X로 표시되고 둘 수 없어요. 4-4, 4-3은 괜찮아요.',
      board: ['.......', '.......', '..b....', '...x...', '..b.b..', '.....b.', '.......'],
      caption: 'X에 두면 삼이 두 개 → 금지',
    },
  ],
  reversi: [
    {
      kind: 'reversi',
      title: '끼우면 뒤집혀요',
      text: '내 돌 두 개 사이에 상대 돌을 한 줄로 끼우면, 끼인 돌이 모두 뒤집혀 내 돌이 돼요.',
      board: ['......', '......', '*BBb..', '......', '......', '......'],
      caption: '흑이 두자 사이의 백 두 개가 흑으로',
    },
    {
      kind: 'reversi',
      title: '뒤집을 수 있는 곳에만 둬요',
      text: '하나라도 뒤집을 수 있는 자리에만 둘 수 있어요. 판의 작은 점이 둘 수 있는 곳이에요. 둘 곳이 없으면 차례가 넘어가요.',
      board: ['......', '..o...', '.obw..', '..wb..', '...o..', '......'],
      caption: '점 표시 = 흑이 둘 수 있는 곳',
    },
    {
      kind: 'reversi',
      title: '돌이 많은 쪽이 승리',
      text: '판이 다 차거나 둘 다 둘 곳이 없으면 끝나요. 돌이 많은 쪽이 이겨요. 귀퉁이는 다시 뒤집히지 않아서 아주 유리해요!',
      board: ['bbbbbw', 'bbbbww', 'bbbwbw', 'bbwbbw', 'bwbbbw', 'bbbbbb'],
      caption: '귀퉁이를 잡으면 든든해요',
    },
  ],
};

function Diagram({ page }: { page: Page }) {
  const n = page.board.length;
  return (
    <div className={`rule-board ${page.kind}`} style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} aria-hidden="true">
      {page.board.join('').split('').map((c, i) => {
        const cls = c === 'b' || c === '*' || c === 'B' ? 'b' : c === 'w' || c === 'W' ? 'w' : '';
        return (
          <span key={i} className="rule-cell">
            {cls && <span className={`rs ${cls} ${c === '*' ? 'new' : ''} ${c === 'B' || c === 'W' ? 'flipped' : ''}`} />}
            {c === 'x' && <span className="rx">✕</span>}
            {c === 'o' && <span className="ro" />}
          </span>
        );
      })}
    </div>
  );
}

export function RulesDialog({ game, onClose }: { game: 'omok' | 'reversi'; onClose: () => void }) {
  const pages = PAGES[game];
  const [i, setI] = useState(0);
  const page = pages[i];
  const last = i === pages.length - 1;
  return (
    <div className="result-backdrop" role="dialog" aria-modal="true" aria-label={`${game === 'omok' ? '오목' : '리버시'} 규칙`}>
      <div className="result-card rules-card">
        <div className="rules-head">
          <span>{game === 'omok' ? '오목' : '리버시'} 규칙</span>
          <span className="rules-step">
            {i + 1} / {pages.length}
          </span>
        </div>
        <Diagram page={page} />
        {page.caption && <div className="rules-caption">{page.caption}</div>}
        <div className="confirm-title">{page.title}</div>
        <p className="rules-text">{page.text}</p>
        <div className="rules-nav">
          <button className="btn soft" onClick={() => (i === 0 ? onClose() : setI(i - 1))}>
            {i === 0 ? '닫기' : '← 이전'}
          </button>
          <button className="btn primary" onClick={() => (last ? onClose() : setI(i + 1))} autoFocus>
            {last ? '알겠어요!' : '다음 →'}
          </button>
        </div>
      </div>
    </div>
  );
}
