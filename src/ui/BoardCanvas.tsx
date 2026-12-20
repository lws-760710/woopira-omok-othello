import { useEffect, useRef, useState } from 'react';
import { playSound } from './sound';
import type { Cell, Point, Stone } from '../engine/common/types';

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
  /** 착수 확인: 첫 탭은 미리 놓아 보기, 같은 자리를 한 번 더 누르면 확정 */
  confirmMove?: boolean;
  /** 미리보기 돌 색 (지금 둘 사람) */
  ghostColor?: Stone;
  /** 힌트로 추천하는 자리 */
  suggest?: Point | null;
  /** 결정적 한 수: 실제로 둔 자리 (빨간 점선 고리) */
  mistake?: Point | null;
}

const COLORS = {
  wood: '#e3b873',
  woodDark: '#c99a55',
  line: '#5a3d1e',
  felt: '#2f7d4f',
  feltLine: '#1d5434',
};

/** 돌 움직임: 새로 놓인 돌은 살짝 내려앉고, 리버시에서 색이 바뀐 돌은 뒤집힌다 */
interface BoardAnim {
  start: number;
  /** 새로 놓인 칸 */
  placed: Set<number>;
  /** 뒤집히는 칸 → 시작 지연(ms). 놓은 돌에서 가까운 것부터 차례로 */
  flips: Map<number, number>;
  /** 뒤집히기 전 색 */
  from: Map<number, Cell>;
}

export const DROP_MS = 220;
export const FLIP_MS = 420;
export const FLIP_STAGGER_MS = 60;
/** 5목 완성 연출 길이 */
export const WIN_FX_MS = 1800;

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** 이전 판과 새 판을 비교해 움직임을 만든다. 돌이 사라졌으면(무르기·새 게임) 움직임 없이 바로 그린다 */
export function diffBoards(size: number, prev: readonly Cell[] | null, next: readonly Cell[]): Omit<BoardAnim, 'start'> | null {
  if (!prev || prev.length !== next.length) return null;
  const placed = new Set<number>();
  const flipped: number[] = [];
  const from = new Map<number, Cell>();
  for (let i = 0; i < next.length; i++) {
    if (prev[i] === next[i]) continue;
    if (!next[i]) return null; // 무르기
    if (!prev[i]) placed.add(i);
    else {
      flipped.push(i);
      from.set(i, prev[i]);
    }
  }
  if (!placed.size && !flipped.length) return null;
  const origin = [...placed][0];
  const ox = origin === undefined ? 0 : origin % size;
  const oy = origin === undefined ? 0 : Math.floor(origin / size);
  const flips = new Map<number, number>();
  for (const i of flipped) {
    const d = Math.max(Math.abs((i % size) - ox), Math.abs(Math.floor(i / size) - oy));
    flips.set(i, 80 + (d - 1) * FLIP_STAGGER_MS);
  }
  return { placed, flips, from };
}

/** 화면 크기에 맞춰 그리는 Canvas 보드. 클릭/터치를 칸 좌표로 바꿔 onPlay를 부른다. */
export function BoardCanvas(props: BoardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const prevBoard = useRef<readonly Cell[] | null>(null);
  const anim = useRef<BoardAnim | null>(null);
  const raf = useRef(0);
  const [pending, setPending] = useState<Point | null>(null);
  const [hover, setHover] = useState<Point | null>(null);
  // 5목 완성 연출: 승리 줄이 처음 생긴 시각
  const hlKey = props.highlight?.map((h) => h.y * props.size + h.x).join(',') ?? '';
  const hlRef = useRef<{ key: string; start: number }>({ key: '', start: 0 });
  if (hlRef.current.key !== hlKey) hlRef.current = { key: hlKey, start: hlKey && !reduceMotion() ? performance.now() : 0 };

  // 판이 바뀌었을 때만 움직임을 새로 시작한다 (초읽기로 다시 그려질 때는 이어서)
  if (prevBoard.current !== props.board && pending) setPending(null);
  if (props.disabled && pending) setPending(null);
  if (prevBoard.current !== props.board) {
    const d = reduceMotion() ? null : diffBoards(props.size, prevBoard.current, props.board);
    anim.current = d ? { ...d, start: performance.now() } : null;
    prevBoard.current = props.board;
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const draw = () => {
      // 판 자리(board-wrap)의 가로·세로 중 작은 쪽에 꽉 맞춘다. 창 크기가 바뀌면 바로 따라 바뀜
      const css = Math.floor(Math.max(200, Math.min(wrap.clientWidth, wrap.clientHeight || wrap.clientWidth)));
      // 넓은 배치에서 오른쪽 정보란 높이를 판 높이에 맞추도록 알려 준다
      (wrap.closest('.game-main') as HTMLElement | null)?.style.setProperty('--board-px', `${css}px`);
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(css * dpr)) {
        canvas.style.width = `${css}px`;
        canvas.style.height = `${css}px`;
        canvas.width = Math.round(css * dpr);
        canvas.height = Math.round(css * dpr);
      }
      const ctx = canvas.getContext('2d')!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const a = anim.current;
      const elapsed = a ? performance.now() - a.start : 0;
      const hl = hlRef.current;
      const hlElapsed = hl.start ? performance.now() - hl.start : WIN_FX_MS;
      drawBoard(ctx, css, { ...props, ghost: props.disabled ? null : (pending ?? hover), ghostPending: !!pending }, a, elapsed, hlElapsed);
      const longest = a ? Math.max(DROP_MS, ...[...a.flips.values()].map((d) => d + FLIP_MS)) : 0;
      if (a && elapsed >= longest) anim.current = null;
      if ((a && elapsed < longest) || hlElapsed < WIN_FX_MS) raf.current = requestAnimationFrame(draw);
    };
    draw();
    const ro = new ResizeObserver(() => draw());
    ro.observe(wrap);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf.current);
    };
  });

  const cellAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const p = toCell(props.size, props.mode, rect.width, e.clientX - rect.left, e.clientY - rect.top);
    return p && !props.board[p.y * props.size + p.x] ? p : null;
  };
  const same = (a: Point | null, b: Point | null) => !!a && !!b && a.x === b.x && a.y === b.y;

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (props.disabled) return;
    const p = cellAt(e);
    if (!p) return;
    if (!props.confirmMove || same(p, pending)) {
      setPending(null);
      props.onPlay(p);
    } else {
      setPending(p);
      playSound('tick');
    }
  };
  // 마우스: 올려 둔 자리에 반투명 돌 미리보기
  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== 'mouse' || props.disabled || !props.ghostColor) return;
    let p = cellAt(e);
    // 리버시: 둘 수 있는 자리에서만 미리보기
    if (p && props.hints && !props.hints.some((h) => same(h, p))) p = null;
    if (!same(p, hover)) setHover(p);
  };

  return (
    <div ref={wrapRef} className="board-wrap">
      <canvas
        ref={canvasRef}
        onPointerUp={handlePointer}
        onPointerMove={handleMove}
        onPointerLeave={() => setHover(null)}
        style={{ touchAction: 'manipulation', borderRadius: 12, boxShadow: '0 6px 18px rgba(0,0,0,.25)', cursor: props.disabled ? 'default' : 'pointer' }}
        aria-label="게임판"
      />
      {pending && !props.disabled && (
        <div className={`confirm-pill ${pending.y < props.size / 2 ? 'bottom' : 'top'}`} role="status">
          <span>같은 자리를 한 번 더 누르면 둬요</span>
          <button
            className="btn primary"
            onClick={() => {
              const p = pending;
              setPending(null);
              props.onPlay(p);
            }}
          >
            여기 두기
          </button>
        </div>
      )}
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

export function drawBoard(ctx: CanvasRenderingContext2D, css: number, p: BoardCanvasProps & { ghost?: Point | null; ghostPending?: boolean }, anim: BoardAnim | null, elapsed: number, hlElapsed = WIN_FX_MS) {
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
    // 리버시 판 점은 아주 작게 (둘 수 있는 곳 표시와 헷갈리지 않게)
    ctx.arc(center(x), center(y), mode === 'square' ? Math.max(1.5, step * 0.035) : Math.max(2, step * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }

  const r = step * (mode === 'intersection' ? 0.45 : 0.42);

  // 힌트 (둘 수 있는 곳)
  // 지금 둘 사람 색의 옅은 돌 + 점선 테두리로, 판의 점과 확실히 다르게
  const hintWhite = p.ghostColor === 'white';
  for (const h of p.hints ?? []) {
    ctx.beginPath();
    ctx.arc(center(h.x), center(h.y), r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = hintWhite ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.22)';
    ctx.fill();
    ctx.setLineDash([Math.max(2, step * 0.06), Math.max(2, step * 0.05)]);
    ctx.lineWidth = Math.max(1.5, step * 0.035);
    ctx.strokeStyle = hintWhite ? 'rgba(255,255,255,.85)' : 'rgba(20,20,20,.6)';
    ctx.stroke();
    ctx.setLineDash([]);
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

  // 돌
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const c = board[i];
      if (!c) continue;
      const cx = center(x);
      const cy = center(y);
      if (mode === 'square') {
        // 리버시: 흑백 양면 디스크. 뒤집히는 중이면 가로로 좁아졌다가 반대 면으로 펴진다
        const delay = anim?.flips.get(i);
        if (delay !== undefined) {
          const t = Math.min(1, Math.max(0, (elapsed - delay) / FLIP_MS));
          const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2; // ease-in-out
          const angle = e * Math.PI;
          const face = angle < Math.PI / 2 ? (anim!.from.get(i) as Stone) : c;
          const lift = Math.sin(angle) * r * 0.35; // 뒤집힐 때 살짝 들림
          drawDisc(ctx, cx, cy - lift, r, face, Math.abs(Math.cos(angle)), lift);
        } else {
          const drop = anim?.placed.has(i) ? dropScale(elapsed) : 1;
          drawDisc(ctx, cx, cy, r * drop, c, 1, 0);
        }
      } else {
        const drop = anim?.placed.has(i) ? dropScale(elapsed) : 1;
        drawStone(ctx, cx, cy, r * drop, c, drop > 1);
      }
    }
  }

  // 착수 미리보기: 반투명 돌, 확인 대기 중이면 십자선으로 자리를 짚어 준다
  if (p.ghost && p.ghostColor && !board[p.ghost.y * size + p.ghost.x]) {
    const gx = center(p.ghost.x);
    const gy = center(p.ghost.y);
    if (p.ghostPending) {
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 49, 49, .75)';
      ctx.lineWidth = Math.max(1.5, step * 0.06);
      ctx.setLineDash([step * 0.25, step * 0.15]);
      ctx.beginPath();
      ctx.moveTo(pad * 0.5, gy);
      ctx.lineTo(css - pad * 0.5, gy);
      ctx.moveTo(gx, pad * 0.5);
      ctx.lineTo(gx, css - pad * 0.5);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = p.ghostPending ? 0.75 : 0.45;
    if (mode === 'square') drawDisc(ctx, gx, gy, r, p.ghostColor, 1, 0);
    else drawStone(ctx, gx, gy, r, p.ghostColor, false);
    ctx.restore();
    if (p.ghostPending) {
      ctx.strokeStyle = '#e03131';
      ctx.lineWidth = Math.max(2, step * 0.08);
      ctx.beginPath();
      ctx.arc(gx, gy, r * 1.12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 힌트 추천 자리: 초록 고리 + 반투명 돌
  if (p.suggest && !board[p.suggest.y * size + p.suggest.x]) {
    const sx = center(p.suggest.x);
    const sy = center(p.suggest.y);
    if (p.ghostColor) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      if (mode === 'square') drawDisc(ctx, sx, sy, r, p.ghostColor, 1, 0);
      else drawStone(ctx, sx, sy, r, p.ghostColor, false);
      ctx.restore();
    }
    ctx.strokeStyle = '#2f9e44';
    ctx.lineWidth = Math.max(2.5, step * 0.1);
    ctx.beginPath();
    ctx.arc(sx, sy, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 결정적 한 수: 실제로 둔 자리를 빨간 점선 고리로
  if (p.mistake) {
    ctx.save();
    ctx.strokeStyle = '#e03131';
    ctx.lineWidth = Math.max(2.5, step * 0.1);
    ctx.setLineDash([step * 0.16, step * 0.1]);
    ctx.beginPath();
    ctx.arc(center(p.mistake.x), center(p.mistake.y), r * 1.05, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 승리 줄 강조: 금빛 줄이 첫 돌부터 끝 돌까지 그어지고, 돌이 차례로 반짝인 뒤 은은하게 남는다
  if (p.highlight?.length) drawWinLine(ctx, p.highlight, center, r, hlElapsed);

  // 마지막 수 표시: 돌 위 큰 빨간 점 + 테두리 (작은 화면에서도 상대 수가 바로 보이게)
  if (p.lastMove && !(anim?.placed.has(p.lastMove.y * size + p.lastMove.x) && elapsed < DROP_MS)) {
    const lx = center(p.lastMove.x);
    const ly = center(p.lastMove.y);
    ctx.fillStyle = '#e03131';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = Math.max(1.5, r * 0.08);
    ctx.beginPath();
    ctx.arc(lx, ly, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/** 새로 놓인 돌: 조금 크게 나타났다가 판에 내려앉는다 */
function dropScale(elapsed: number): number {
  const t = Math.min(1, elapsed / DROP_MS);
  return 1 + 0.25 * (1 - t) * (1 - t);
}

/** 오목 돌 (방사형 그라데이션 + 그림자). 내려앉는 중이면 그림자가 더 멀리 */
function drawStone(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, c: Stone, lifted: boolean) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = r * (lifted ? 0.6 : 0.3);
  ctx.shadowOffsetY = r * (lifted ? 0.3 : 0.12);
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

/**
 * 리버시 디스크: 한쪽은 흑, 반대쪽은 백인 납작한 원판.
 * 아래로 반대 면 색의 두께가 살짝 보여 양면 돌이라는 게 드러난다.
 * sx는 가로 비율(1이면 정면, 0이면 옆면): 뒤집힐 때 0까지 좁아졌다가 다시 1로.
 */
function drawDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, face: Stone, sx: number, lift: number) {
  const back: Stone = face === 'black' ? 'white' : 'black';
  const thick = r * 0.16;
  const w = Math.max(r * 0.06, r * sx);
  ctx.save();
  // 판 위 그림자
  ctx.fillStyle = `rgba(0,0,0,${0.28 - Math.min(0.15, lift / r / 3)})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy + lift + thick * 1.1, w * 1.02, r * 0.98, 0, 0, Math.PI * 2);
  ctx.fill();
  // 아래쪽 면(두께) — 반대 색
  ctx.fillStyle = back === 'black' ? '#1b1b1b' : '#e9e9e9';
  ctx.beginPath();
  ctx.ellipse(cx, cy + thick, w, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // 윗면
  const g = ctx.createLinearGradient(cx - w, cy - r, cx + w, cy + r);
  if (face === 'black') {
    g.addColorStop(0, '#4a4a4a');
    g.addColorStop(0.45, '#202020');
    g.addColorStop(1, '#0b0b0b');
  } else {
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#f1f1f1');
    g.addColorStop(1, '#cdcdcd');
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, w, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = face === 'black' ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.18)';
  ctx.stroke();
  // 가운데 살짝 오목한 테 (실제 디스크 느낌)
  if (sx > 0.35) {
    ctx.strokeStyle = face === 'black' ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.07)';
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.72, r * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** 5목 완성 연출 (hlElapsed ≥ WIN_FX_MS면 끝난 모습) */
function drawWinLine(ctx: CanvasRenderingContext2D, line: readonly Point[], center: (i: number) => number, r: number, t: number) {
  const pts = [...line].sort((a, b) => a.x - b.x || a.y - b.y).map((q) => ({ x: center(q.x), y: center(q.y) }));
  const first = pts[0];
  const last = pts[pts.length - 1];
  const ease = (v: number) => 1 - (1 - Math.min(1, Math.max(0, v))) ** 3;
  const draw = ease(t / 450); // 줄이 그어지는 정도
  const ex = first.x + (last.x - first.x) * draw;
  const ey = first.y + (last.y - first.y) * draw;
  const pulse = t < WIN_FX_MS ? 0.5 + 0.5 * Math.sin((t / 1000) * Math.PI * 4) : 0.6;

  ctx.save();
  ctx.lineCap = 'round';
  // 바깥 빛
  ctx.shadowColor = 'rgba(255, 200, 40, 0.9)';
  ctx.shadowBlur = r * (0.8 + 0.8 * pulse);
  ctx.strokeStyle = 'rgba(255, 214, 80, 0.55)';
  ctx.lineWidth = r * 0.9;
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  // 가운데 밝은 심
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 250, 220, 0.9)';
  ctx.lineWidth = Math.max(2, r * 0.18);
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  // 돌마다 금빛 고리: 줄이 지나가면 차례로 '톡' 커졌다가 자리 잡음
  pts.forEach((q, i) => {
    const at = 120 + i * 90;
    const k = t - at;
    if (k < 0) return;
    const pop = k < 260 ? 1 + 0.35 * Math.sin((k / 260) * Math.PI) : 1;
    ctx.strokeStyle = '#ffc928';
    ctx.shadowColor = 'rgba(255, 190, 0, 0.9)';
    ctx.shadowBlur = r * 0.6;
    ctx.lineWidth = Math.max(2.5, r * 0.16);
    ctx.beginPath();
    ctx.arc(q.x, q.y, r * 0.98 * pop, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.shadowBlur = 0;

  // 반짝이 별: 줄을 따라 튀어 나왔다 사라짐
  if (t < WIN_FX_MS) {
    for (let i = 0; i < 14; i++) {
      const born = 250 + (i % 7) * 80;
      const life = 900;
      const k = (t - born) / life;
      if (k <= 0 || k >= 1) continue;
      const seg = (i * 0.37) % 1;
      const bx = first.x + (last.x - first.x) * seg;
      const by = first.y + (last.y - first.y) * seg;
      const ang = i * 2.39996;
      const dist = r * (0.6 + 2.2 * ease(k));
      const sx = bx + Math.cos(ang) * dist;
      const sy = by + Math.sin(ang) * dist;
      const size = r * 0.28 * (1 - k);
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = i % 2 ? '#fff6c2' : '#ffd43b';
      ctx.beginPath();
      for (let j = 0; j < 8; j++) {
        const rr = j % 2 ? size * 0.4 : size;
        const a = (j / 8) * Math.PI * 2 + k * 3;
        const px = sx + Math.cos(a) * rr;
        const py = sy + Math.sin(a) * rr;
        if (j) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
