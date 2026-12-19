import { registerSW } from 'virtual:pwa-register';

/**
 * 서비스워커 등록 + 자동 업데이트.
 * - 새 버전이 배포되면 받아서 바로 적용하고 화면을 새로고침한다 (registerType: autoUpdate).
 * - 앱을 켜 둔 채로 있어도 반영되게, 다시 화면으로 돌아올 때와 30분마다 새 버전을 확인한다.
 */
export function setupPwa() {
  if (!('serviceWorker' in navigator)) return;
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => {
        if (navigator.onLine) registration.update().catch(() => {});
      };
      setInterval(check, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
    },
  });
}
