import { useEffect, useState } from 'react';

/**
 * 화면 모양에 따라 대국 화면 배치를 고른다 (창 크기를 바꾸면 바로 따라감)
 * - wide: 가로로 넉넉한 화면 → 판 왼쪽, 정보란 오른쪽
 * - stack: 폰이나 세로로 긴 창 → 판을 위에 크게, 버튼은 아래, 정보는 눌러서 펼침
 */
export type LayoutMode = 'wide' | 'stack';

const pick = (): LayoutMode => {
  if (typeof window === 'undefined') return 'stack';
  const w = window.innerWidth;
  const h = window.innerHeight;
  // 정보란(약 300px)을 옆에 두고도 판이 화면 높이만큼 커질 수 있을 때만 옆으로
  return w >= 900 && w - 340 >= h * 0.82 ? 'wide' : 'stack';
};

export function useLayoutMode(): LayoutMode {
  const [mode, setMode] = useState<LayoutMode>(pick);
  useEffect(() => {
    const on = () => setMode(pick());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return mode;
}
