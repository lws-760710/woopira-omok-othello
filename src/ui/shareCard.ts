import type { Cell, Point } from '../engine/common/types';
import { drawBoard } from './BoardCanvas';

/**
 * 결과 공유 카드: 판 그림 + 결과를 한 장의 이미지(1080×1350)로 만들어
 * 휴대폰 공유 창(카카오톡 등)으로 보낸다. 공유 창이 없는 PC에서는 이미지를 저장하고 문구를 복사한다.
 */
export interface ShareInfo {
  game: 'omok' | 'reversi';
  tone: 'win' | 'lose' | 'draw';
  title: string;
  /** 예: "청룡 도사에게 이겼어요" */
  line: string;
  /** 예: "마스터 · 12급" */
  me: string;
  /** 예: "🐲 청룡 도사 (AI 고수)" */
  opponent: string;
  /** 예: "42수" 또는 "흑 40 : 24 백" */
  detail: string;
  board: { size: number; cells: readonly Cell[]; mode: 'intersection' | 'square'; highlight?: readonly Point[]; lastMove?: Point | null };
}

const W = 1080;
const H = 1350;

export function appUrl(): string {
  return typeof location === 'undefined' ? '' : `${location.origin}${import.meta.env.BASE_URL}`;
}

export function shareText(i: ShareInfo): string {
  const name = i.game === 'omok' ? '오목' : '리버시';
  const head = i.tone === 'win' ? `흑백스톤 ${name}에서 ${i.line}! 🎉` : i.tone === 'lose' ? `흑백스톤 ${name}에서 ${i.line}. 다음엔 꼭 이길 거예요 💪` : `흑백스톤 ${name}에서 무승부! 🤝`;
  return `${head}\n같이 둬요 👉 ${appUrl()}`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderShareCard(i: ShareInfo): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const font = (w: number, px: number) => `${w} ${px}px "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif`;

  // 바탕
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#6b4220');
  bg.addColorStop(1, '#3e2410');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fbf3e6';
  roundRect(ctx, 40, 40, W - 80, H - 80, 48);
  ctx.fill();

  // 위: 앱 이름
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8c6a44';
  ctx.font = font(700, 34);
  ctx.fillText(`흑백스톤 · ${i.game === 'omok' ? '오목' : '리버시'}`, W / 2, 110);

  // 결과
  const emoji = i.tone === 'win' ? '🏆' : i.tone === 'lose' ? '🍵' : '🤝';
  ctx.font = font(800, 92);
  ctx.fillStyle = i.tone === 'win' ? '#d9480f' : '#4a2c14';
  ctx.fillText(`${emoji} ${i.title}`, W / 2, 215);
  ctx.font = font(600, 38);
  ctx.fillStyle = '#5c4630';
  ctx.fillText(i.line, W / 2, 275);

  // 판
  const bs = 780;
  const bx = (W - bs) / 2;
  const by = 310;
  ctx.save();
  ctx.translate(bx, by);
  ctx.shadowColor = 'rgba(0,0,0,.25)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, 0, 0, bs, bs, 22);
  ctx.fillStyle = '#c99a55';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  roundRect(ctx, 0, 0, bs, bs, 22);
  ctx.clip();
  drawBoard(ctx, bs, { size: i.board.size, board: i.board.cells, mode: i.board.mode, highlight: i.board.highlight, lastMove: i.board.lastMove, onPlay: () => {} }, null, 0);
  ctx.restore();

  // 아래: 대국 정보
  ctx.font = font(700, 38);
  ctx.fillStyle = '#4a2c14';
  ctx.fillText(`${i.me}  vs  ${i.opponent}`, W / 2, by + bs + 72);
  ctx.font = font(500, 32);
  ctx.fillStyle = '#7a6450';
  ctx.fillText(i.detail, W / 2, by + bs + 120);
  ctx.font = font(600, 28);
  ctx.fillStyle = '#a0825f';
  ctx.fillText(appUrl().replace(/^https?:\/\//, ''), W / 2, H - 70);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'));
}

/** 공유: 'shared' 공유 창을 띄움 / 'saved' 이미지 저장+문구 복사 / 'cancelled' 사용자가 닫음 */
export async function shareResult(i: ShareInfo): Promise<'shared' | 'saved' | 'cancelled'> {
  const blob = await renderShareCard(i);
  const file = new File([blob], `heukbaek-stone-${i.game}.png`, { type: 'image/png' });
  const text = shareText(i);
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  try {
    if (nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], text, title: '흑백스톤' });
      return 'shared';
    }
    if (nav.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
      await nav.share({ text, title: '흑백스톤', url: appUrl() });
      return 'shared';
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return 'cancelled';
  }
  // PC: 이미지 저장 + 문구 복사
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // 복사 못 해도 이미지는 저장됨
  }
  return 'saved';
}
