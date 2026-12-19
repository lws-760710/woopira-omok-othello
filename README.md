# 흑백스톤: 오목 & 리버시

우피라 게임개발 첫 프로젝트. 웹(PWA) 먼저 만들고, 이후 Capacitor로 iOS/Android 앱으로 낸다.

- 스택: TypeScript + Vite + React, 보드는 Canvas, AI는 Web Worker
- 오목: 15x15, 국내 일반룰 (정확히 5목 승리, 쌍삼 흑백 모두 금지, 4-4·4-3 허용)
- 리버시: 8x8 표준 규칙
- 사운드: 효과음만 (배경음악 없음)

## 개발

```bash
npm install
npm run dev        # 개발 서버
npm test           # 규칙 엔진 테스트
npm run typecheck  # 타입 검사
npm run build      # 배포용 빌드
```

## 구조

```
src/
  engine/          # 화면과 무관한 순수 규칙 엔진 (AI·UI가 공유)
    common/        # 공통 타입 (돌, 좌표, 방향)
    omok/          # 오목 규칙 + 테스트
    reversi/       # 리버시 규칙 + 테스트
  App.tsx          # 화면 (개발 중)
```
