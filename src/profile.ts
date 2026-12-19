/** 닉네임 (기기 안 저장) */
const KEY = 'hbs.profile';

export function loadNickname(): string {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { nickname?: string };
    return v.nickname?.trim() || '손님';
  } catch {
    return '손님';
  }
}

export function saveNickname(nickname: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ nickname: nickname.trim().slice(0, 12) }));
  } catch {
    // 무시
  }
}

/** 닉네임을 한 번이라도 정했는지 (처음 실행 안내용) */
export function hasProfile(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return true;
  }
}
