import { registerSW } from 'virtual:pwa-register';

/**
 * 서비스워커 등록 + 안전한 자동 업데이트.
 * - 새 버전은 백그라운드에서 받아 두기만 한다.
 * - 대국 중이 아닐 때(로비·내 정보·설정 화면)에만 적용하고 새로고침한다. 두던 판이 날아가지 않게.
 * - 앱을 켜 둔 채로 있어도 반영되게, 화면으로 돌아올 때와 30분마다 새 버전을 확인한다.
 */
let applyUpdate: ((reload?: boolean) => Promise<void>) | null = null;
let updateReady = false;
let safe = true;

function tryApply() {
  if (updateReady && safe && applyUpdate) {
    updateReady = false;
    void applyUpdate(true);
  }
}

/** 지금 새로고침해도 되는 화면인지 알려 준다 (대국 화면이면 false) */
export function setSafeToUpdate(isSafe: boolean) {
  safe = isSafe;
  tryApply();
}

export function setupPwa() {
  if (!('serviceWorker' in navigator)) return;
  // 안드로이드·iOS 앱(Capacitor) 안에서는 파일이 앱에 들어 있어 서비스워커가 필요 없다. 업데이트는 스토어로.
  if ((window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()) return;
  applyUpdate = registerSW({
    immediate: true,
    onNeedRefresh() {
      updateReady = true;
      tryApply();
    },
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
