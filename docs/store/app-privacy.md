# 개인정보 신고 답 초안 (Apple App Privacy · Google Data safety)

> TL;DR: 앱에는 늘 결과 화면 배너 광고(AdMob)가 들어 있다. 그래서 「익명 번호 · 행동 기록」에 AdMob이 모으는 것(광고 식별자, 광고 데이터, 대략적 위치 등)을 더해 답하고, 광고 SDK의 식별자 · 광고 데이터는 「추적에 사용: 예」로 답한다(허용한 사람에 한해). 전부 「제안」이고, 최종 답은 David가 스토어 화면에서 정한다. 앱은 홈의 카드에서 「보내기」를 고른 사람에게서만 익명 번호와 행동 기록을 보내고, 「알려 주기」 글은 앱에 없다.

상태: 초안(2026-11-25, AI가 씀. 2026-11-30 앱의 사용 기록 동의에 맞춰 고침. 같은 날 광고가 늘 들어가는 빌드에 맞춰 고침). David 확인 전. 어느 양식에도 아직 제출하지 않았다.

근거는 코드다. 방침(`docs/privacy.md`)과 같은 사실을 쓴다. 코드가 바뀌면 이 문서도 고친다.
읽은 공식 페이지(2026-11-25):
- Apple App Privacy 안내: https://developer.apple.com/app-store/app-privacy-details/
- Google Play 데이터 보안 양식 안내: https://support.google.com/googleplay/android-developer/answer/10787469
- AdMob iOS 개인정보 공개 안내: https://developers.google.com/admob/ios/privacy/data-disclosure
- AdMob Android 데이터 공개 안내: https://developers.google.com/admob/android/privacy/play-data-disclosure

## 코드가 실제로 보내는 것 (우리 서버)

앱은 퀴즈를 앱 화면으로 그리고, 서버에서 단어 목록을 받는다(`app/src/words/refresh.ts`). 사용 기록(익명 번호와 행동 기록)은 홈 화면의 카드에서 「보내기」를 고른 경우에만 보낸다. 고르기 전과 「안 보내기」 뒤에는 보내지도 기기에 쌓지도 않고, 고르기 전에 시작한 판은 고른 뒤에 끝내도 그 판의 기록을 보내지 않는다. 설정의 스위치로 끄면 쌓인 것과 익명 번호를 지운다(`app/src/usage/telemetry.ts`, `docs/privacy.md`의 「앱의 사용 기록」). 앱이 보내는 행동은 `app_open` · `round_start` · `question_answered` · `round_complete` · `share_click` · `share_done`이고 실험 묶음은 싣지 않는다. 앱이 기기에 두는 값은 `docs/privacy.md`의 「기기에 저장하는 것」에 있다.

- 익명 번호(기기에서 만든 무작위 값), 언어(ko-KR), 열린 곳(앱/브라우저), 앱 버전, 받은 시각.
- 행동 이름 여덟 가지와 딸린 값(`quiz-core/events.ts`, 값은 `docs/privacy.md`에 모두 적었다).
- 「요즘 들은 말 알려 주기」 글(1~20자). 웹에만 있다.
- 위치, 연락처, 사진, 이름, 이메일, 전화번호, IP, User-Agent는 서버가 받지 않는다(`tools/privacy/privacy.test.ts`가 서버가 읽는 머리글과 표 칸을 지킨다).
- 위 값을 앱이 따로 암호화하지는 않는다. 보낼 때는 HTTPS다(스토어 빌드는 https 주소만 연다. `app/src/releaseCheck.ts`).

## 광고

앱은 결과 화면 맨 아래에 붙박이 적응형 배너 하나를 보인다(`app/src/ui/ResultBanner.tsx`). 다른 화면과 웹에는 광고가 없다. 광고 SDK(`react-native-google-mobile-ads`)와 추적 허용 라이브러리(`expo-tracking-transparency`)는 늘 빌드에 들어간다. 앱을 처음 켜면 홈이 뜬 뒤 동의 정보 → iOS 추적 허용 창 → 광고 SDK 초기화 순서로 한 번 돈다(`app/src/ads/launch.ts`). 허용하지 않으면 맞춤이 아닌 광고만 요청하고, 앱은 똑같이 쓸 수 있다. 사용자는 iOS 설정 > 뭔말이야 > 추적 허용에서 바꾼다.

### Apple App Privacy 질문 (제안)

Apple의 「수집」 정의는 「기기에서 보내서 요청을 처리하는 시간보다 오래 우리(또는 제3자 파트너)가 접근할 수 있는 것」이다. 서버가 저장하는 것과 광고 SDK가 Google로 보내는 것 모두 수집이다.

| 데이터 종류 | 누가 | 수집? | 사용자와 연결? | 추적에 사용? | 쓰는 목적 | 이유 |
| --- | --- | --- | --- | --- | --- | --- |
| 식별자 > 기기 ID | 우리 서버 | 예 | 예(보수적) | 아니오 | 분석 | 익명 번호(「보내기」를 고른 경우만). 사람 이름과는 이어지지 않지만 같은 기기의 기록을 이어 준다. Apple 안내가 「기기 등으로 연결되면 연결로 본다」고 해서 연결 「예」로 둔다 |
| 식별자 > 기기 ID | AdMob | 예 | 예(보수적) | 예(추적을 허용한 사람의 광고 식별자) | 제3자 광고, 분석 | Google 안내: 「A Device ID, such as the device's advertising identifier or other app- or developer-bounded device identifiers」 |
| 사용 데이터 > 제품 상호작용 | 우리 서버 · AdMob | 예 | 예(보수적) | 예(AdMob 쪽) | 분석, 앱 기능(우리), 제3자 광고(AdMob) | 행동 기록(문제에 답함, 판을 끝냄, 공유함). AdMob은 앱 실행 · 탭 같은 상호작용 |
| 사용 데이터 > 광고 데이터 | AdMob | 예 | 예(보수적) | 예 | 제3자 광고, 분석 | 본 광고 |
| 위치 > 대략적 위치 | AdMob | 예 | 예(보수적) | 아니오 | 제3자 광고, 분석 | IP 주소로 짐작한 위치. 앱은 위치 권한을 묻지 않는다 |
| 진단 > 성능 데이터 | AdMob | 예 | 예 | 아니오 | 분석, 제3자 광고 | Google 안내가 「User-associated performance data」라고 적었다(시작 시간, 멈춤 비율, 전력 사용) |
| 진단 > 충돌 데이터 | AdMob | 예 | 아니오 | 아니오 | 분석 | Google 안내: 「Non-user related crash logs」 |
| 사용자 콘텐츠 > 기타 사용자 콘텐츠 | | 아니오(앱) | | | | 「알려 주기」 글은 웹에만 있다. 앱은 보내지 않는다 |
| 그 밖의 모든 종류(연락처 정보, 정확한 위치, 구매, 건강, 금융, 검색 기록, 탐색 기록, 민감 정보 등) | | 아니오 | | | | 코드가 모으지 않고, Google 안내에도 없다 |

- 「추적」은 앱이 모은 데이터를 제3자 데이터와 합쳐 타깃 광고나 광고 측정에 쓰거나 데이터 중개인에게 넘기는 것이다(Apple 정의). 맞춤 광고가 그것이므로 「추적: 예」로 답하고, App Tracking Transparency 창을 띄운다. 거절한 사람에게는 맞춤이 아닌 광고만 요청한다.
- iOS 추적 허용 창 문구는 `app/src/adsConfig.ts`의 `ADS_TRACKING_TEXT`다(광고 · 추적 두 플러그인이 같은 글을 쓴다). 주인이 검토한다.
- AdMob 안내는 「사용자와 연결」 여부를 칸마다 적지 않는다. 성능 데이터만 「User-associated」, 충돌 기록만 「Non-user related」라고 적었다. 나머지는 보수적으로 「연결」로 답한다.
- 개인정보 처리방침 URL은 필수다(Apple 안내).

### Google Play 데이터 보안 양식 (제안, 안드로이드는 아직 내지 않는다)

양식은 앱 하나에 하나이고 모든 버전에 걸린다(Google 안내).

| 데이터 | 수집 | 공유(AdMob/Google) | 목적 | 이유 |
| --- | --- | --- | --- | --- |
| 기기 또는 기타 ID | 예 | 예(광고 ID · 앱 세트 ID) | 분석(익명 번호), 광고 · 분석 · 사기 방지(AdMob) | 익명 번호와 AdMob |
| 앱 활동 > 앱 상호작용 | 예 | 예 | 분석, 광고 | 행동 기록과 AdMob |
| 대략적 위치(IP에서) | 예 | 예 | 광고, 분석, 사기 방지 | AdMob |
| 앱 정보 및 성능(진단) | 예 | 예 | 광고, 분석, 사기 방지 | AdMob |
| 앱 활동 > 기타 사용자 생성 콘텐츠 | 수집 안 함 | | | 「알려 주기」 글은 웹에만 있다 |
| 전송 중 암호화 | 예 | | | HTTPS |
| 삭제 요청 방법 | 예 | | | 방침에 적은 이메일 요청. Google 안내: 요청 절차를 두거나 90일 안에 자동 삭제해야 「있음」으로 답할 수 있다. 이 서비스에는 자동 삭제가 없으므로 요청 절차(문의처)가 그 근거다. 문의처 `privacy@mydav.dev`는 Email Routing을 켜서 메일을 받을 수 있게 된 뒤에 이 답을 낸다 |
| 개인정보 처리방침 | URL 필수 | | | `https://mwonmal.mydav.dev/privacy/` |
| 필수 · 선택 | 우리 서버로 가는 것은 선택 | | | 홈의 카드에서 「보내기」를 고른 경우에만 보내고, 설정의 「사용 기록 보내기」 스위치로 끌 수 있다(`docs/privacy.md`). AdMob 쪽은 광고가 늘 있으므로 필수 |

- 광고 SDK가 광고 ID를 쓰므로 Play Console의 「광고 ID」 선언은 「예」, 사용 목적은 광고다. 플러그인이 `AD_ID` 권한을 더하고, 앱은 이 권한을 막지 않는다(`app/src/androidPermissions.ts`).
- Play Console의 「광고 포함」 표시는 「예」다.
- Cloudflare는 우리를 위해 처리하는 서비스 제공자다(Google 안내: 서비스 제공자 전송은 「공유」가 아니다).
- 유럽 등 동의가 필요한 지역: AdMob 콘솔의 개인정보 및 메시지 메뉴에서 GDPR 동의 메시지를 켜야 한다. 이것은 David의 AdMob 계정에서만 할 수 있다(`app/README.md`의 「광고」).

## 안드로이드 빌드에서 확인한 것 (2026-11-27, 에뮬레이터 + 매니페스트)

양식 답을 정할 때 쓰는 사실이다. 합친 매니페스트와 APK를 직접 읽었다. 진짜 폰 · 스토어 서명 빌드에서 다시 확인하지는 않았다.

- 그때(광고가 기본으로 빠져 있던 때)의 기본 빌드 릴리스 권한은 일곱 개였다: `INTERNET`, `ACCESS_NETWORK_STATE`, `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `VIBRATE`, `WAKE_LOCK`, 앱 내부 수신기 권한. 외부 저장소 읽기 · 쓰기, 다른 앱 위에 그리기, 푸시(`c2dm`), 설치 경로, 런처 배지 권한은 `app/src/androidPermissions.ts`의 `BLOCKED_PERMISSIONS`로 뺀다.
- 지금은 광고가 늘 들어가므로 `AD_ID`를 막지 않는다. 광고 플러그인이 앱 매니페스트에 `AD_ID`를 넣는 것은 그때 광고 빌드의 소스 매니페스트에서 확인했다(합친 매니페스트에서 다시 보지는 않았다). 광고가 늘 들어간 뒤의 안드로이드 빌드는 아직 만들어 보지 않았다.
- 푸시: 코드는 푸시 토큰을 요청하지 않는다. 알림 라이브러리가 Firebase Messaging 부품(서비스 · 수신기 · 시작 제공자)을 매니페스트에 넣지만, 설정 파일이 없어서 앱을 켜면 「FirebaseApp initialization unsuccessful」로 시작하지 못한다(에뮬레이터 로그). 앱을 켰을 때 구글 · 파이어베이스로 가는 요청이 있는지는 목적지까지 확인하지 못했다. 그래서 「푸시 서비스에 연결하지 않는다」고는 쓰지 않는다. 알림은 기기 안에서 예약하는 로컬 알림이다.
- 알림 시각은 「월요일 오전 9시쯤, 안드로이드는 한 시간까지 늦을 수 있다」다(정확한 알람 권한을 쓰지 않는다).

## David가 적는다

- 연결 「예」 vs 「아니오」, 성능 데이터 포함 여부의 최종 판단(위에 보수적 답을 적었다).
- 삭제 요청 처리 방식.
