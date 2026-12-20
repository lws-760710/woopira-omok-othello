import type { CapacitorConfig } from '@capacitor/cli';

/**
 * 안드로이드(나중에 iOS) 앱 포장 설정.
 * appId는 스토어에 처음 올린 뒤에는 바꿀 수 없다. 첫 업로드 전에 최종 확인할 것.
 */
const config: CapacitorConfig = {
  appId: 'com.woopira.heukbaekstone',
  appName: '흑백스톤',
  webDir: 'dist',
  backgroundColor: '#f6efe4',
  android: {
    // 웹 화면을 그대로 쓰고, 디버그 빌드에서만 크롬 원격 디버깅 허용
    webContentsDebuggingEnabled: false,
  },
};

export default config;
