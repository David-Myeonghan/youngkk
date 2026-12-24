# 개인정보 신고 답 초안 (Apple App Privacy · Google Data safety)

> TL;DR: 앱에는 늘 결과 화면 배너 광고(AdMob)가 들어 있다. 그래서 우리 서버가 받는 것(「보내기」를 고른 사람의 익명 번호 · 행동 기록)에 광고 SDK가 모으는 것(기기 ID, 광고 데이터, 대략적 위치, 진단 등)을 더해 답한다. 「추적에 사용: 예」는 기기 ID 하나다(광고 SDK의 개인정보 매니페스트 기준). Apple 쪽 답은 David가 2026-12-11에 App Store Connect 화면에서 넣고 게시했다. Google 쪽은 「제안」이다.

상태: 초안(2026-11-25, AI가 씀. 2026-11-30 사용 기록 동의와 늘 들어가는 광고에 맞춰 고침. 2026-12-02 광고 SDK 13.10.0의 매니페스트와 Google · Apple 페이지를 다시 읽고 Apple 표를 고침). 2026-12-11에 David가 App Store Connect의 「앱 개인정보 보호」에 넣고 게시했다. 게시된 것은 Apple의 제출 검사가 통과한 것으로 확인했다(같은 날 버전 1.0.0을 심사에 냈다). 넣은 값은 API 키로 읽을 수 없어서, 아래 Apple 표와 같은지는 그 화면에서만 볼 수 있다. Google 양식에는 내지 않았다.

근거는 코드다. 방침(`docs/privacy.md`)과 같은 사실을 쓴다. 코드가 바뀌면 이 문서도 고친다.

읽은 공식 페이지(2026-12-02에 읽음):

- Google 「App store data disclosure | iOS | Google for Developers」 https://developers.google.com/admob/ios/privacy/data-disclosure (페이지의 「Last updated 2026-12-01 UTC」. 페이지는 SDK 13.12.0 기준이라고 적는다)
- Apple 「App privacy details on the App Store」 https://developer.apple.com/app-store/app-privacy-details/

2026-11-25에 읽은 페이지(Google Play 쪽, 다시 읽지 않았다):

- Google Play 데이터 보안 양식 안내: https://support.google.com/googleplay/android-developer/answer/10787469
- AdMob Android 데이터 공개 안내: https://developers.google.com/admob/android/privacy/play-data-disclosure

## 코드가 실제로 보내는 것 (우리 서버)

앱은 퀴즈를 앱 화면으로 그리고, 서버에서 단어 목록을 받는다(`app/src/words/refresh.ts`). 단어 목록 요청에는 사람에 관한 값이 없다.

사용 기록(익명 번호와 행동 기록)은 홈 화면의 카드에서 「보내기」를 고른 경우에만 보낸다(`app/src/usage/telemetry.ts`, `app/src/consent/usage.ts`). 고르기 전과 「안 보내기」 뒤에는 보내지도 기기에 쌓지도 않는다. 고르기 전에 시작한 판은 고른 뒤에 끝내도 그 판의 기록을 보내지 않는다. 설정의 「사용 기록 보내기」 스위치로 끄면 쌓인 것과 익명 번호를 지운다.

- 익명 번호(기기에서 만든 무작위 값), 언어(ko-KR), 열린 곳(앱), 앱 버전, 받은 시각.
- 행동: `app_open` · `round_start` · `question_answered` · `round_complete` · `share_click` · `share_done`과 딸린 값(`quiz-core/events.ts`, 값은 `docs/privacy.md`에 모두 적었다). 실험 중에 만든 판이면 `experiment_exposure`와 실험 묶음(실험 이름 · 묶음 이름)을 싣는다. `round_complete` · `share_done`의 묶음은 1.0.1부터 `arms` 글 하나(실험 여럿)로 싣고, 그 전 코드는 `exp` · `variant` 한 쌍이다. 이미 「제품 상호작용 · 분석」으로 신고한 범위 안이다.
- 「요즘 들은 말 알려 주기」 칸은 지금 어디에도 없다. 웹 퀴즈의 결과 화면에만 있었고, 웹 퀴즈를 내릴 때(2026-12-08) 같이 없어졌다. 앱에는 처음부터 없다. 서버의 받는 길(`/api/reports`)과 처리방침 4번은 남아 있고, 실서버에 받은 글은 0건이다(2026-12-11).
- 앱에는 웹뷰가 없다(2026-12-08에 「단어 이야기」 화면을 걷었다). 단어 카드 · 단어 상세의 출처 줄은 기기 브라우저로 그 사이트를 열고, 「공유하기」는 기기 공유 창에 단어 · 뜻 · 웹 단어 페이지 주소(`/w/<아이디>`)를 넘길 뿐 사용 기록을 보내지 않는다(`app/src/ui/WordContent.tsx`. 결과 화면의 공유만 `share_click` · `share_done`을 보낸다). 공유받은 사람이 여는 웹 단어 페이지도 사용 기록을 보내지 않는다(`web/app/w/[id]/ShareButton.tsx`, `web/e2e/word.spec.ts`의 「/api/events 요청은 한 건도 없다」). 결과 공유 링크에 실험 묶음(`x=`)이 붙어 있으면 웹 소개 페이지가 `share_open` 한 건을 보낸다(`web/app/ShareOpen.tsx`). 앱이 공유 주소에 `x=`를 붙이는 것은 1.0.1부터다. 앱이 아니라 링크를 받은 사람의 브라우저가 보내는 웹 기록이라 앱의 영양 표시와는 상관없다.
- 결과 화면의 「공유하기」는 점수 카드 그림(점수 · 등급 문구 · 그 판에 푼 단어, 뜻 없음, 2026-12-08)을, 단어 화면의 「공유하기」는 단어 카드 그림(단어 · 뜻 · 첫 예문, 2026-12-08)을 1080 x 1350 PNG로 기기 안에서 찍어 공유 창에 넘기고, 끝나면 그 임시 파일을 지운다(`app/src/native/share.ts`). 서버로 보내지 않는다. iOS 공유 창의 「이미지 저장」을 쓰려면 앱에 사진 보관함 쓰기(추가) 문구 `NSPhotoLibraryAddUsageDescription`이 있어야 해서 넣었다(2026-12-08, `app/app.config.ts`. 없으면 그 칸이 공유 창에 나오지 않았다). 앱은 사진 읽기 문구(`NSPhotoLibraryUsageDescription`)를 넣지 않고 사진을 읽지 않는다. 사진 보관함에 넣는 것은 수집이 아니어서 영양 표시 답은 바뀌지 않는다.
- 위치, 연락처, 사진, 이름, 이메일, 전화번호, IP, User-Agent는 서버가 받지 않는다(`tools/privacy/privacy.test.ts`가 서버가 읽는 머리글과 표 칸을 지킨다).
- 보낼 때는 HTTPS다(스토어 빌드는 https 주소만 연다. `app/src/releaseCheck.ts`).

## 광고

앱은 결과 화면 맨 아래에 붙박이 적응형 배너 하나를 보인다(`app/src/ui/ResultBanner.tsx`). 다른 화면과 웹에는 광고가 없다. 광고 SDK(`react-native-google-mobile-ads` 17.4.0, iOS SDK `Google-Mobile-Ads-SDK` 13.10.0)와 동의 SDK(`GoogleUserMessagingPlatform` 3.1.0), 추적 허용 라이브러리(`expo-tracking-transparency`)는 늘 빌드에 들어간다. 판 번호는 `expo prebuild`가 만든 `app/ios/Podfile.lock`(저장소에 넣지 않는다)과 `react-native-google-mobile-ads`의 `package.json` `sdkVersions`에서 읽었다. 앱을 켜면 홈이 뜬 뒤 동의 정보 → iOS 추적 허용 창 → 광고 SDK 초기화 순서로 한 번 돈다(`app/src/ads/launch.ts`). 추적 허용 창은 상태가 아직 정해지지 않았을 때만 뜬다. 허용하지 않으면 맞춤이 아닌 광고만 요청한다(`requestNonPersonalizedAdsOnly`). 앱은 똑같이 쓸 수 있다. 사용자는 iOS 설정 > 모래 > 추적 허용에서 바꾼다. 앱은 위치 권한을 묻지 않는다.

### SDK가 스스로 밝힌 것 (개인정보 매니페스트)

Apple은 SDK의 개인정보 매니페스트(`PrivacyInfo.xcprivacy`)를 둔다. 이 저장소가 까는 판의 매니페스트를 2026-12-02에 `expo prebuild` · `pod install` 뒤의 폴더에서 직접 읽었다(`app/ios/Pods/…/GoogleMobileAds.framework/PrivacyInfo.xcprivacy`, `…/UserMessagingPlatform.framework/PrivacyInfo.xcprivacy`, 시뮬레이터 · 기기 두 판 중 `ios-arm64`).

| SDK | 데이터 종류 | 사용자와 연결 | 추적 | 목적 |
| --- | --- | --- | --- | --- |
| Google Mobile Ads 13.10.0 | Device ID | 예 | 예 | 제3자 광고, 개발자 광고, 분석 |
| Google Mobile Ads 13.10.0 | Product Interaction | 예 | 아니오 | 제3자 광고, 개발자 광고, 분석 |
| Google Mobile Ads 13.10.0 | Advertising Data | 예 | 아니오 | 제3자 광고, 개발자 광고, 분석 |
| Google Mobile Ads 13.10.0 | Coarse Location | 예 | 아니오 | 제3자 광고, 개발자 광고, 분석 |
| Google Mobile Ads 13.10.0 | Performance Data | 아니오 | 아니오 | 제3자 광고, 개발자 광고, 분석 |
| Google Mobile Ads 13.10.0 | Crash Data | 아니오 | 아니오 | 분석 |
| Google Mobile Ads 13.10.0 | Other Diagnostic Data | 아니오 | 아니오 | 제3자 광고, 개발자 광고, 분석 |
| User Messaging Platform 3.1.0 | Coarse Location | 아니오 | 아니오 | 앱 기능 |
| User Messaging Platform 3.1.0 | Performance Data | 아니오 | 아니오 | 앱 기능 |
| User Messaging Platform 3.1.0 | Product Interaction | 아니오 | 아니오 | 앱 기능 |

Google 페이지가 다르게 말하는 곳:

- 성능 데이터: 매니페스트는 「연결 아니오」인데, 페이지는 「User-associated performance data such as app launch time, hang rate, or energy usage」라고 적는다. 아래 답은 페이지 쪽(연결 예)을 골랐다.
- 페이지에는 「Other Diagnostic Data」 줄이 따로 없다. 「Diagnostic information may also be used for advertising and analytics purposes」라는 문장만 있다. 매니페스트를 따라 답에 넣었다.
- 대략적 위치: 페이지는 「Coarse location, including location derived from IP address or collected from the Approximate Location Services API, if allowed by users」라고 적는다. 이 앱은 위치 권한을 묻지 않으므로 IP에서 짐작한 위치뿐이다.
- 페이지는 SDK 13.12.0 기준이고, 이 앱은 13.10.0이다. 페이지는 「make sure to check back and update your disclosures」라고 적는다. SDK를 올리면 매니페스트를 다시 읽는다.

### Apple App Privacy 질문 (제안)

Apple의 「수집」 정의: 「“Collect” refers to transmitting data off the device in a way that allows you and/or your third-party partners to access it for a period longer than what is necessary to service the transmitted request in real time.」 서버가 저장하는 것과 광고 SDK가 Google로 보내는 것 모두 수집이다. Apple은 넣은 SDK(「third-party partners」)가 모으는 것도 답하라고 한다.

Apple의 「추적」 정의: 「“Tracking” refers to linking data collected from your app about a particular end-user or device, such as a user ID, device ID, or profile, with Third-Party Data for targeted advertising or advertising measurement purposes, or sharing data collected from your app about a particular end-user or device with a data broker.」 맞춤 광고가 이것이라 기기 ID는 「추적: 예」로 답하고, App Tracking Transparency 창을 띄운다.

Apple의 「연결」: 수집 전에 직접 식별자를 떼거나 다시 이을 수 없게 만들지 않으면 「often linked」로 본다. 익명 번호는 같은 기기의 기록을 이어 주므로 우리 쪽도 보수적으로 「연결 예」로 둔다.

데이터 종류마다 한 번 답한다. 우리 서버와 SDK 둘 다 모으는 종류는 목적을 합친다.
표의 데이터 종류와 목적 이름은 Apple 한글 화면의 표기다(출처: https://developer.apple.com/kr/app-store/app-privacy-details/ , 2026-12-11에 읽음). 영문 이름과 다르게 옮겨진 것이 있다. 「실적 데이터」는 Performance Data이고(화면의 예시: 「실행 시간, 무반응률 또는 에너지 사용」), 「타사 광고」는 Third-Party Advertising이다. 이 문서의 다른 곳은 Performance Data를 「성능 데이터」라고 부른다.
첫 화면에서는 연결 여부와 상관없이 표의 일곱 종류를 모두 고른다. 연결과 추적은 그다음에 종류마다 따로 묻는다.

| 데이터 종류 | 누가 | 사용자와 연결? | 추적에 사용? | 쓰는 목적 | 이유 |
| --- | --- | --- | --- | --- | --- |
| 식별자 > 기기 ID | 우리 서버 · AdMob | 예 | 예 | 타사 광고, 개발자의 광고 또는 마케팅, 분석 | 익명 번호(「보내기」를 고른 경우만, 분석). AdMob 매니페스트의 Device ID(연결 · 추적 예). 광고 식별자(IDFA)는 추적을 허용한 기기에서만 읽힌다 |
| 사용 데이터 > 제품 상호작용 | 우리 서버 · AdMob · UMP | 예 | 아니오 | 타사 광고, 개발자의 광고 또는 마케팅, 분석, 앱 기능 | 우리: 판 시작 · 답 · 판 끝 · 공유(분석). AdMob: 연결 예 · 추적 아니오. UMP: 앱 기능 |
| 사용 데이터 > 광고 데이터 | AdMob | 예 | 아니오 | 타사 광고, 개발자의 광고 또는 마케팅, 분석 | 본 광고 |
| 위치 > 대략적인 위치 | AdMob · UMP | 예 | 아니오 | 타사 광고, 개발자의 광고 또는 마케팅, 분석, 앱 기능 | IP에서 짐작한 위치. 앱은 위치 권한을 묻지 않는다 |
| 진단 > 실적 데이터 | AdMob · UMP | 예(보수적, 위 「다르게 말하는 곳」) | 아니오 | 타사 광고, 개발자의 광고 또는 마케팅, 분석, 앱 기능 | 시작 시간 · 멈춤 비율 · 전력 사용 |
| 진단 > 충돌 데이터 | AdMob | 아니오 | 아니오 | 분석 | 「Non-user related crash logs」 |
| 진단 > 기타 진단 데이터 | AdMob | 아니오 | 아니오 | 타사 광고, 개발자의 광고 또는 마케팅, 분석 | 매니페스트의 Other Diagnostic Data |
| 사용자 콘텐츠 > 기타 사용자 콘텐츠 | | 해당 없음(수집 안 함) | | | 앱에는 글을 적는 칸이 없다 |
| 그 밖의 모든 종류(연락처 정보, 정확한 위치, 구매, 건강, 금융, 검색 기록, 탐색 기록, 민감 정보 등) | | 해당 없음(수집 안 함) | | | 코드가 모으지 않고, 두 매니페스트와 Google 페이지에도 없다 |

- 추적 허용 창 문구는 `app/src/adsConfig.ts`의 `ADS_TRACKING_TEXT`다: 「앱이 광고 식별자를 사용하여 결과 화면의 배너에 맞춤형 광고를 보여 줍니다.」(광고 · 추적 두 플러그인이 같은 글을 쓴다). 기기 언어가 한국어가 아니면 영어 문장(`ADS_TRACKING_TEXT_EN`)이 보인다: "The app uses your device's advertising identifier to show personalized ads in the banner on the results screen." 2026-12-12에 Apple 지침 5.1.1(ii) 참고 문서(마침표로 끝나는 능동태 문장 하나, 현지화한 앱은 현지화)에 맞춰 바꿨다. 그 전 문장은 두 문장이었다.
- 개인정보 처리방침 URL은 필수다: `https://mwonmal.mydav.dev/privacy/`.
- 「추적 예」는 기기 ID 하나다. 두 매니페스트에서 추적이 예인 종류는 Google Mobile Ads의 Device ID뿐이다.

### Google Play 데이터 보안 양식 (제안, 안드로이드는 아직 내지 않는다)

이 절은 2026-11-25 · 11-30에 쓴 것이고 이번에 다시 맞춰 보지 않았다. 네이티브 앱은 안드로이드에서 돌려 보지 않았다. 양식은 앱 하나에 하나이고 모든 버전에 걸린다(Google 안내).

| 데이터 | 수집 | 공유(AdMob/Google) | 목적 | 이유 |
| --- | --- | --- | --- | --- |
| 기기 또는 기타 ID | 예 | 예(광고 ID · 앱 세트 ID) | 분석(익명 번호), 광고 · 분석 · 사기 방지(AdMob) | 익명 번호와 AdMob |
| 앱 활동 > 앱 상호작용 | 예 | 예 | 분석, 광고 | 행동 기록과 AdMob |
| 대략적 위치(IP에서) | 예 | 예 | 광고, 분석, 사기 방지 | AdMob |
| 앱 정보 및 성능(진단) | 예 | 예 | 광고, 분석, 사기 방지 | AdMob |
| 앱 활동 > 기타 사용자 생성 콘텐츠 | 수집 안 함 | | | 앱에는 글을 적는 칸이 없다 |
| 전송 중 암호화 | 예 | | | HTTPS |
| 삭제 요청 방법 | 예 | | | 방침에 적은 이메일 요청. Google 안내: 요청 절차를 두거나 90일 안에 자동 삭제해야 「있음」으로 답할 수 있다. 이 서비스에는 자동 삭제가 없으므로 요청 절차(문의처)가 그 근거다. 문의처 `privacy@mydav.dev`는 Email Routing을 켜서 메일을 받을 수 있게 된 뒤에 이 답을 낸다 |
| 개인정보 처리방침 | URL 필수 | | | `https://mwonmal.mydav.dev/privacy/` |
| 필수 · 선택 | 우리 서버로 가는 것은 선택 | | | 홈의 카드에서 「보내기」를 고른 경우에만 보내고, 설정의 「사용 기록 보내기」 스위치로 끌 수 있다(`docs/privacy.md`). AdMob 쪽은 광고가 늘 있으므로 필수 |

- 광고 SDK가 광고 ID를 쓰므로 Play Console의 「광고 ID」 선언은 「예」, 사용 목적은 광고다. 플러그인이 `AD_ID` 권한을 더하고, 앱은 이 권한을 막지 않는다(`app/src/androidPermissions.ts`).
- Play Console의 「광고 포함」 표시는 「예」다.
- Cloudflare는 우리를 위해 처리하는 서비스 제공자다(Google 안내: 서비스 제공자 전송은 「공유」가 아니다).
- 유럽 등 동의가 필요한 지역: AdMob 콘솔의 개인정보 및 메시지 메뉴에서 GDPR 동의 메시지를 켜야 한다. 이것은 David의 AdMob 계정에서만 할 수 있다(`app/README.md`의 「광고」).

## 안드로이드 빌드에서 확인한 것 (2026-11-27, 에뮬레이터 + 매니페스트, 웹뷰 껍데기 때)

양식 답을 정할 때 쓰는 사실이다. 합친 매니페스트와 APK를 직접 읽었다. 진짜 폰 · 스토어 서명 빌드에서 다시 확인하지는 않았고, 네이티브 앱으로 바뀐 뒤의 안드로이드 빌드는 만들지 않았다.

- 그때(광고가 기본으로 빠져 있던 때)의 기본 빌드 릴리스 권한은 일곱 개였다: `INTERNET`, `ACCESS_NETWORK_STATE`, `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `VIBRATE`, `WAKE_LOCK`, 앱 내부 수신기 권한. 외부 저장소 읽기 · 쓰기, 다른 앱 위에 그리기, 푸시(`c2dm`), 설치 경로, 런처 배지 권한은 `app/src/androidPermissions.ts`의 `BLOCKED_PERMISSIONS`로 뺀다.
- 지금은 광고가 늘 들어가므로 `AD_ID`를 막지 않는다. 광고 플러그인이 앱 매니페스트에 `AD_ID`를 넣는 것은 그때 광고 빌드의 소스 매니페스트에서 확인했다(합친 매니페스트에서 다시 보지는 않았다).
- 푸시: 코드는 푸시 토큰을 요청하지 않는다. 알림 라이브러리가 Firebase Messaging 부품(서비스 · 수신기 · 시작 제공자)을 매니페스트에 넣지만, 설정 파일이 없어서 앱을 켜면 「FirebaseApp initialization unsuccessful」로 시작하지 못한다(에뮬레이터 로그). 앱을 켰을 때 구글 · 파이어베이스로 가는 요청이 있는지는 목적지까지 확인하지 못했다. 그래서 「푸시 서비스에 연결하지 않는다」고는 쓰지 않는다. 알림은 기기 안에서 예약하는 로컬 알림이다.
- 알림 시각은 「월요일 오전 9시쯤, 안드로이드는 한 시간까지 늦을 수 있다」다(정확한 알람 권한을 쓰지 않는다).

## 알림

설정의 「월요일마다 새 단어로 한 판 하자고 알려 줄게요」 스위치를 켤 때만 알림 권한을 묻고, 기기 안에 월요일 알림 하나를 예약한다(`app/src/reminder/model.ts`, `app/src/notify.ts`). 푸시 토큰을 받지 않고 서버로 아무것도 보내지 않는다. 그래서 알림은 어떤 데이터 종류에도 들어가지 않는다.

## David가 적는다

- 연결 「예」 vs 「아니오」, 성능 데이터의 연결 여부 최종 판단(위에 보수적 답을 적었다). David가 2026-12-11에 위 표를 보고 넣어 게시했다. 화면의 값을 표와 다시 대조하지는 않았다.
- 삭제 요청 처리 방식.
