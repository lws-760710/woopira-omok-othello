import { useEffect, useRef } from 'react';
import type { Cell, Point } from '../engine/common/types';

export interface BoardCanvasProps {
  size: number;
  board: readonly Cell[];
  /** 오목: 선 위에 둔다 / 리버시: 칸 안에 둔다 */
  mode: 'intersection' | 'square';
  lastMove?: Point | null;
  /** 둘 수 있는 자리 표시 (리버시 힌트) */
  hints?: readonly Point[];
  /** 금수 자리 표시 (오목 쌍삼) */
  forbidden?: readonly Point[];
  /** 승리 줄 강조 */
  highlight?: readonly Point[];
  disabled?: boolean;
  onPlay: (p: Point) => void;
}

const COLORS = {
  wood: '#e3b873',
  woodDark: '#c99a55',
  line: '#5a3d1e',
  felt: '#2f7d4f',
  feltLine: '#1d5434',
};

/** 화면 크기에 맞춰 그리는 Canvas 보드. 클릭/터치를 칸 좌표로 바꿔 onPlay를 부른다. */
export function BoardCanvas(props: BoardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const draw = () => {
      // 가로 폭과 화면 높이(제목·버튼 자리 제외) 중 작은 쪽에 맞춰 최대한 크게
      const css = Math.max(240, Math.min(wrap.clientWidth, 760, window.innerHeight - (window.innerWidth >= 900 ? 200 : 250)));
      const dpr = window.devicePixelRatio || 1;
      canvas.style.width = `${css}px`;
      canvas.style.height = `${css}px`;
      canvas.width = Math.round(css * dpr);
      canvas.height = Math.round(css * dpr);
      const ctx = canvas.getContext('2d')!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBoard(ctx, css, props);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(wrap);
    return () => ro.disconnect();
  });

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (props.disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const p = toCell(props.size, props.mode, rect.width, e.clientX - rect.left, e.clientY - rect.top);
    if (p) props.onPlay(p);
  };

  return (
    <div ref={wrapRef} className="board-wrap" style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
      <canvas
        ref={canvasRef}
        onPointerUp={handlePointer}
        style={{ touchAction: 'manipulation', borderRadius: 12, boxShadow: '0 6px 18px rgba(0,0,0,.25)', cursor: props.disabled ? 'default' : 'pointer' }}
        aria-label="게임판"
      />
    </div>
  );
}

function layout(size: number, mode: 'intersection' | 'square', css: number) {
  // 오목: 바깥 여백을 한 칸의 0.7배로 줄여 칸을 키운다 / 리버시: 얇은 테두리
  const pad = mode === 'intersection' ? (css / (size - 1 + 1.4)) * 0.7 : css * 0.03;
  const step = mode === 'intersection' ? (css - pad * 2) / (size - 1) : (css - pad * 2) / size;
  /** 칸 중심 좌표 */
  const center = (i: number) => (mode === 'intersection' ? pad + i * step : pad + (i + 0.5) * step);
  return { pad, step, center };
}

function toCell(size: number, mode: 'intersection' | 'square', css: number, px: number, py: number): Point | null {
  const { pad, step } = layout(size, mode, css);
  const f = (v: number) => (mode === 'intersection' ? Math.round((v - pad) / step) : Math.floor((v - pad) / step));
  const x = f(px);
  const y = f(py);
  return x >= 0 && y >= 0 && x < size && y < size ? { x, y } : null;
}

function drawBoard(ctx: CanvasRenderingContext2D, css: number, p: BoardCanvasProps) {
  const { size, mode, board } = p;
  const { pad, step, center } = layout(size, mode, css);

  // 바탕 (오목: 원목, 리버시: 초록 판)
  if (mode === 'intersection') {
    const g = ctx.createLinearGradient(0, 0, css, css);
    g.addColorStop(0, COLORS.wood);
    g.addColorStop(1, COLORS.woodDark);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = COLORS.felt;
  }
  ctx.fillRect(0, 0, css, css);

  // 선
  ctx.strokeStyle = mode === 'intersection' ? COLORS.line : COLORS.feltLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (mode === 'intersection') {
    for (let i = 0; i < size; i++) {
      const c = center(i);
      ctx.moveTo(pad, c);
      ctx.lineTo(css - pad, c);
      ctx.moveTo(c, pad);
      ctx.lineTo(c, css - pad);
    }
  } else {
    for (let i = 0; i <= size; i++) {
      const c = pad + i * step;
      ctx.moveTo(pad, c);
      ctx.lineTo(css - pad, c);
      ctx.moveTo(c, pad);
      ctx.lineTo(c, css - pad);
    }
  }
  ctx.stroke();

  // 화점 / 점
  ctx.fillStyle = ctx.strokeStyle;
  const dots =
    mode === 'intersection' && size === 15
      ? [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]] // 렌주 표준 화점 5개
      : mode === 'intersection' && size === 19
        ? [3, 9, 15].flatMap((x) => [3, 9, 15].map((y) => [x, y])) // 바둑판 화점 9개
        : mode === 'square' && size === 8
        ? [[2, 2], [6, 2], [2, 6], [6, 6]].map(([x, y]) => [x - 0.5, y - 0.5])
        : [];
  for (const [x, y] of dots) {
    ctx.beginPath();
    ctx.arc(center(x), center(y), Math.max(2, step * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }

  const r = step * (mode === 'intersection' ? 0.45 : 0.42);

  // 힌트 (둘 수 있는 곳)
  for (const h of p.hints ?? []) {
    ctx.beginPath();
    ctx.arc(center(h.x), center(h.y), r * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.fill();
  }

  // 금수 표시 (빨간 X)
  ctx.strokeStyle = '#d33';
  ctx.lineWidth = Math.max(1.5, step * 0.08);
  for (const f of p.forbidden ?? []) {
    const cx = center(f.x);
    const cy = center(f.y);
    const k = r * 0.4;
    ctx.beginPath();
    ctx.moveTo(cx - k, cy - k);
    ctx.lineTo(cx + k, cy + k);
    ctx.moveTo(cx + k, cy - k);
    ctx.lineTo(cx - k, cy + k);
    ctx.stroke();
  }

  // 돌 (약간의 입체감: 방사형 그라데이션 + 그림자)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = board[y * size + x];
      if (!c) continue;
      const cx = center(x);
      const cy = center(y);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.35)';
      ctx.shadowBlur = r * 0.3;
      ctx.shadowOffsetY = r * 0.12;
      const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
      if (c === 'black') {
        g.addColorStop(0, '#666');
        g.addColorStop(1, '#111');
      } else {
        g.addColorStop(0, '#fff');
        g.addColorStop(1, '#cfcfcf');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 승리 줄 강조
  if (p.highlight?.length) {
    ctx.strokeStyle = '#ff4d4d';
    ctx.lineWidth = Math.max(2, step * 0.1);
    for (const h of p.highlight) {
      ctx.beginPath();
      ctx.arc(center(h.x), center(h.y), r * 0.9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 마지막 수 표시
  if (p.lastMove) {
    const c = board[p.lastMove.y * size + p.lastMove.x];
    ctx.fillStyle = c === 'black' ? '#ff6b6b' : '#e03131';
    ctx.beginPath();
    ctx.arc(center(p.lastMove.x), center(p.lastMove.y), r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
}
