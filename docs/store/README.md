# 스토어 출시 준비 (구글 플레이 먼저, 애플은 나중)

## 만들어 둔 것
| 항목 | 위치 |
|---|---|
| 안드로이드 앱 포장 (Capacitor 9) | `android/`, `capacitor.config.ts` |
| 앱 아이콘·시작 화면 (임시 아이콘 기반) | `assets/` → `android/app/src/main/res` |
| 앱 파일 자동 빌드 | `.github/workflows/android.yml` (Actions → Android build → 결과물에서 .apk/.aab 받기) |
| 개인정보처리방침 | `public/privacy.html` → https://lws-760710.github.io/woopira-omok-othello/privacy.html |
| 스토어 등록 문구 | `listing-ko.md` |
| 데이터 보안 설문 답 | `data-safety.md` |
| 콘텐츠 등급(IARC) 설문 답 | `content-rating.md` |

## 정해야 할 것 (첫 업로드 전)
- **앱 ID** `com.woopira.heukbaekstone`: 스토어에 한 번 올리면 못 바꾼다.
- **문의 이메일**: `public/privacy.html`의 `CONTACT_EMAIL`을 바꾼다.

## 업로드 키 (서명)
플레이 스토어에 올리는 .aab는 업로드 키로 서명해야 한다. 키를 만들고 저장소 Secrets에 넣으면 CI가 서명된 .aab를 만든다.

```sh
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
base64 -i upload.jks | pbcopy   # 맥: 클립보드로 복사
```
Secrets(Settings → Secrets and variables → Actions): `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`(upload), `ANDROID_KEY_PASSWORD`.
`upload.jks`와 비밀번호는 저장소에 올리지 말고 따로 안전하게 보관한다. (Play App Signing을 쓰면 잃어버려도 재발급 요청 가능)

## 로컬에서 안드로이드 빌드
Node 24 이상, JDK 21, Android Studio 필요.
```sh
npm run android:sync   # 웹 빌드 후 android/에 복사
npm run android:open   # Android Studio로 열기
```

## 광고·결제 (다음 단계)
- 보상형 광고: AdMob 앱 ID가 나오면 `@capacitor-community/admob` 연결. 그때 개인정보처리방침 3항과 데이터 보안 답을 고친다.
- 광고 제거권: Google Play 결제(인앱 상품) 연결.
