# 앱

「모래」 퀴즈의 Expo(React Native) 앱이다.
한 판(홈 → 문제 → 단어 카드 → 결과), 단어장, 틀린 단어 다시 풀기, 설정을 React Native 화면으로 그린다. 단어는 앱 꾸러미에 들어 있어서 연결이 없어도 한 판이 끝까지 된다.
앱에는 웹뷰가 없다. 단어 카드 · 단어 상세가 출처 줄(누르면 기기 브라우저)과 「공유하기」(웹 단어 페이지 `/w/<아이디>`의 주소)까지 네이티브로 그린다. 2026-12-08 까지는 「더 보기」가 그 웹 페이지를 앱 안 웹뷰로 열었다(「단어 이야기」, `../docs/adr/0009-native-core-flow.md` 덧붙임). `react-native-webview` 의존도 뺐다. `expo` 패키지가 늘 같이 들고 오는 `@expo/dom-webview`(iOS pod `ExpoDomWebView`)는 자동 링크로 들어가지만 앱 코드는 부르지 않는다.
퀴즈 로직(판 고르기 · 문제 만들기 · 채점)과 진행 저장은 웹과 같은 공용 폴더(`../quiz-core`, `../quiz-state`)를 쓴다.

광고는 결과 화면 맨 아래의 배너 하나다(아래 「광고」 절). 월요일 알림은 설정의 알림 줄이 기기 모듈을 직접 부른다(아래 「월요일 알림」 절). 앱은 웹 브릿지에 답하지 않는다(웹뷰가 없다). 브릿지 규약과 웹 쪽 코드는 `../bridge/README.md`에 그대로 있다.

## 켤 때

`App.tsx`가 화면을 그리기 전에 기기에 있는 것만 읽는다. 단어는 `currentWords`(기기에 보관한 것이 쓸 만하면 그것, 아니면 꾸러미)이고, 저장된 판은 `checkResume`으로 이어 풀 판인지, 다 풀었지만 결과를 못 본 판인지 본다. 판의 단어가 지금 목록에 없으면 그 판을 지우고 홈에 「단어가 바뀌어서 새로 시작해요.」를 보인다.
첫 화면을 그린 뒤 `refreshWords`가 뒤에서 `EXPO_PUBLIC_WEB_URL` 출처의 `/words.ko-KR.json`을 받아 쓸 만하면 보관한다. 이번 실행의 단어 목록은 바꾸지 않고 다음 실행부터 쓴다. 받기가 실패해도 화면에는 아무것도 나오지 않는다. 망 응답이 첫 화면을 기다리게 하는 곳은 없다.

## 화면과 이동

React Navigation의 native stack이 맨 아래에 아래 탭 둘(「퀴즈」 · 「단어장」, bottom tabs)을 두고, 나머지 화면(문제 · 단어 카드 · 결과 · 단어 상세 · 설정)은 그 위에 쌓여 탭 막대를 덮는다(React Navigation 문서의 「탭 위에 쌓기」 구조). 머리줄은 쓰지 않고 화면마다 `src/ui/Screen.tsx`가 안전 영역과 위쪽 막대(판 화면은 「닫기」, 단어 상세 · 설정은 「뒤로」)를 그린다. 탭 안의 화면은 탭 막대가 홈 표시줄 자리를 차지하므로 아래 안전 영역을 더하지 않는다.

- 홈(퀴즈 탭): 오른쪽 위 설정 톱니, 제목, 말풍선 「요즘 말, 얼마나 알아요?」, 사용 기록을 아직 묻지 않았으면 동의 카드(아래 「사용 기록」 절. 한 번만 묻는 것이라 작은 화면 · 큰 글자에서도 스크롤 없이 보이게 두 카드보다 위에 둔다), 「오늘의 단어」 카드, 푼 단어가 있으면 「최근 푼 단어」 카드, 기록이 있으면 「내 기록」 카드, 알림 한 줄(있을 때), 그 아래 빈 칸, 맨 아래 버튼 자리에 주 버튼(「시작」, 「이어 풀기 (n/N)」, 또는 다 풀었지만 결과를 못 본 판이면 「결과 보기」), 그 둘일 때 「새로 시작」, 마지막에 틀린 단어가 있으면 「틀린 단어 다시 풀기 (n)」. 내용이 화면보다 길면(작은 화면 · 큰 글자) 내용만 스크롤되고 버튼 자리는 그대로다(`src/ui/Screen.tsx`).
  - 「오늘의 단어」: 지금 단어 목록을 아이디 순으로 늘어놓고, 기기 현지 날짜(YYYY-MM-DD)를 씨앗으로 하나 고른다(`todayWord`, `quiz-core`의 `seededRng`). 같은 날에는 늘 같은 단어고 날이 바뀌면 대체로 다른 단어다. 단어 목록이 바뀌면 같은 날이라도 다른 단어가 될 수 있다. 단어 · 뜻 · 첫 예문을 보이고, 카드 전체가 버튼 하나라 누르면 단어 상세가 열린다(화면 읽기: 「오늘의 단어, 단어, 뜻」, 힌트 「단어를 열어요」). 날짜는 홈을 그릴 때마다 다시 재므로 자정을 넘겨 켜 둔 앱도 홈에 다시 오면 새 날의 단어다. 홈에 머문 채로 자정을 넘기면 다음에 홈에 올 때까지 그대로다. 단어 목록이 비면 카드가 없다.
  - 「최근 푼 단어」: 기록(`yk.history.v1`)에서 지금 목록에 있는 단어만 골라, 마지막으로 푼 때가 늦은 것부터 셋(`RECENT_COUNT`)을 보인다(같은 때면 아이디 순). 줄은 단어장 · 결과와 같은 단어 줄(`WordRow`: 단어 · 뜻 · 맞힘/틀림)이고 누르면 단어 상세가 열린다. 판 도중에 닫아도 그때까지 푼 단어가 나온다. 지금 목록에 있는 단어를 하나도 안 풀었으면 카드가 없다.
  - 「내 기록」: 칸 넷(푼 판, 아는 말, 최고 점수 `n / 10`, 연속으로 푼 날 `n일`)을 두 줄로 놓는다. 칸마다 숫자와 이름을 한 덩어리로 읽는다(「푼 판 3」, 「최고 점수 10문제 중 7개」). 최고 점수는 열 문제 판에서 가장 많이 맞힌 수다. 열 문제보다 작은 복습 판은 넣지 않는다(열 문제 복습 판은 넣는다). 연속으로 푼 날은 판을 끝낸 날이 오늘(오늘 아직 안 풀었으면 어제)부터 거꾸로 며칠 이어졌는지다(`streak`). 아무 문제도 풀지 않았으면 카드가 없다. 판을 끝내기 전이라도 답한 단어가 있으면 카드가 있다. 틀린 단어 다시 풀기 판도 끝까지 풀면 푼 판 수에 하나로 센다(끝낸 판이다).
- 판 고르기(`beginRound`): 마지막에 맞힌 단어는 새 판에 넣지 않는다. 틀린 단어와 안 푼 단어에서 이번 주 새 단어 3개를 먼저 넣고 나머지를 무작위로 채운다. 그것으로 열 개가 안 되면 오래전에 맞힌 단어부터 채운다(`quiz-core/round.ts`의 `solvedAt`). 틀린 단어를 다시 맞히면 그 뒤로는 빠진다.
- 문제: 왼쪽 위 「닫기」, 가운데 「n / N」, 진행 막대, 묻는 글, 말풍선, 보기 넷. 고르면 진동(맞음 · 틀림)과 정답 표시를 보이고 650ms 뒤 단어 카드로 바뀐다.
- 단어 카드: 「맞았어요」 · 「아쉬워요」, 「정답: …」, 틀렸으면 「고른 답: …」, 단어 · 뜻 · 예문 · 유래 · 출처 · 「공유하기」(단어 상세와 같다), 「다음」 또는 마지막에 「결과 보기」.
- 결과: 점수, 등급 문구(`result-copy` 실험: 지금 문구 · 새 문구), 그 바로 아래 버튼들 「공유하기」 또는 「친구한테 문제 내기」(`share-label` 실험. 기기 공유 창에 점수 카드 그림과 「{점수}점 — {문구} {웹 출처}/?r={점수}」 글. 실험 중에 만든 판이면 주소 끝에 `&x=<실험.변형~…>`가 붙는다. 아래 「결과 카드 공유」. 점수는 열 문제 판의 점수라서 열 문제가 아닌 작은 복습 판에는 「공유하기」가 없고 「한 판 더」가 첫 버튼이다), 「한 판 더」, 「처음으로」, 틀린 단어가 있으면 「틀린 단어 다시 풀기 (n)」, 이번 판의 단어와 맞힘 · 틀림(누르면 단어 상세). 맨 아래 붙박이 자리에 광고 배너(아래 「광고」 절). 버튼은 화면 위쪽에 있어서 배너가 뜨고 사라져도 움직이지 않는다.
- 단어장(단어장 탭): 풀어 본 단어만 가나다순으로, 단어 · 뜻 · 마지막 결과(결과 화면과 같은 줄) · 별(즐겨찾기). 거르기 「전체」 · 「틀린 것」 · 「즐겨찾기」. 「즐겨찾기」에서 별을 끄면 별이 먼저 꺼지고 0.15초 뒤 줄이 0.2초 동안 오른쪽으로 밀려 나가며 사라지고, 아래 줄들이 0.2초 동안 올라온다(`src/ui/SlideAway.tsx`, 기기의 「동작 줄이기」가 켜져 있으면 밀지 않고 흐려지기만 하고 아래 줄도 움직이지 않는다). 밀려 나가는 중에 별을 다시 켜면 제자리로 돌아온다. 아직 아무것도 풀지 않았으면 「한 판을 풀면 여기에 모여요」와 「시작」, 거르기에 맞는 단어가 없으면 「여기에 해당하는 단어가 아직 없어요」. 「틀린 것」에 줄이 있으면 「다시 풀기」(홈 · 결과의 버튼과 같은 `reviewEntry` 의 단어). 줄을 누르면 단어 상세. 목록은 `FlatList` 라 보이는 줄만 그린다. 기록은 답한 단어에만 생겨서 즐겨찾기도 풀어 본 단어에만 단다.
- 단어 상세: 단어 · 뜻 · 예문 전부 · 유래 · 출처 · 「공유하기」(단어 카드와 같은 조각 `src/ui/WordContent.tsx`, 카드는 예문을 둘까지).
  - 「출처」: 단어의 출처 주소마다 한 줄. 줄의 글은 사이트 이름(주소의 호스트에서 맨 앞 `www.`를 뺀 것)이고, 누르면 기기 브라우저로 그 주소를 연다(화면 읽기: 사이트 이름, 링크, 힌트 「브라우저에서 열어요」). 줄 높이는 설정의 줄과 같은 56pt 이상이다. 출처가 없는 단어(출처를 싣기 전의 옛 꾸러미 · 옛 보관 단어)는 「출처」 칸이 없다.
  - 「공유하기」: 기기 공유 창에 단어 카드 그림(아래 「카드 공유」)과 제목 = 단어, 글 = 「단어: 뜻」, 주소 = `{웹 출처}/w/<아이디>`(웹 단어 페이지의 「공유하기」와 같은 모양, `src/quiz/wordContentModel.ts`의 `wordShare`). 창이 떠 있는 동안 버튼은 눌리지 않는다. 사용 기록은 보내지 않는다(결과 화면의 공유만 보낸다).
- 설정(홈의 톱니): 「개인정보 처리방침」(기기 브라우저로 `{웹 출처}/privacy/`), 「문의」(문의처 주소를 고를 수 있는 글로 보이고, 누르면 메일 앱. 메일 앱이 없으면 아무 일도 없고 주소는 그대로 보인다), 「사용 기록 보내기」 스위치, 앱 버전(`package.json`의 `version`. `app.config.ts`의 `version`도 이 값이다).

틀린 단어 다시 풀기는 지금 단어 목록에 있는, 마지막에 틀린 단어로 판을 만든다(`beginReview`. 열 개가 넘으면 그중 열 개). 판이 열 문제보다 작아도 위쪽 「n / N」, 진행 막대, 결과의 점수와 등급 문구(맞힌 비율)는 판 크기를 따른다. 풀던 판이 있어도 묻지 않고 새 판으로 바꾼다(「새로 시작」과 같다).

문제와 단어 카드는 서로를 바꿔(replace) 가며 탭 위에 한 장만 쌓인다. 이 둘에서는 가장자리 밀기로 뒤로 가지 않고, 「닫기」가 묻지 않고 홈으로 간다(판은 답할 때마다 저장돼 있다). 단어장 탭에서 시작한 판도 닫거나 「처음으로」를 누르면 퀴즈 탭의 홈이다(`src/navigation/actions.ts`의 `goHome`). 마지막 카드에서 닫거나 그때 앱이 꺼져도 홈의 「결과 보기」가 그 판의 결과로 보내고, 결과 화면에 들어갈 때 푼 판 수를 한 번 세고, 그때 판을 끝낸 날(기기 현지 날짜)과 최고 점수도 적는다(`finish`). 결과에서 밀면 판을 시작한 탭이다. 단어 상세 · 설정은 밀거나 「뒤로」를 누르면 연 화면으로 돌아간다. 출처를 연 브라우저에서 앱으로 돌아오면 그 화면 그대로다.
웃긴 오답 · 결과 공유 버튼 글 · 등급 문구는 서버의 기능 스위치 `funny-wrong` · `share-label` · `result-copy`를 따른다(`src/flags/experiments.ts`). 앱은 켤 때와 앞으로 돌아올 때 `/api/flags`를 받아 보관하고, 판을 만들 때 보관한 값을 판에 적는다(바뀐 값은 다음 판부터, 이어 푸는 판은 처음 값 그대로). 받은 값이 없으면 모두 A(웃긴 오답 켬 · 「공유하기」 · 지금 문구)다. 반반(split)이면 기기 안의 무작위 값(`yk.install.v1`, 서버로 보내지 않음)과 실험 이름으로 변형을 고정해 나눈다. 실험 이름이 달라 실험끼리의 배정은 서로 따로다. 글자 크기 설정을 따르되 1.6배에서 멈추고, 이미 큰 제목 · 점수 · 단어는 1.2배에서 멈춘다. 누르는 곳은 48pt 이상, 색은 웹의 토큰 13개(밝은 · 어두운)다.

## 시뮬레이터에서 돌려 보기 (Release 빌드)

Metro 없이 JS 번들을 앱에 넣는 Release 구성으로 만든다. 꾸러미 단어는 저장소의 시험용 가짜 단어 12개다.

```
npm run words -w app -- --fixture
cd app
APP_PROFILE=development EXPO_PUBLIC_WEB_URL=http://localhost:9 npx expo prebuild --platform ios
cd ios
APP_PROFILE=development EXPO_PUBLIC_WEB_URL=http://localhost:9 xcodebuild -workspace app.xcworkspace -scheme app \
  -configuration Release -sdk iphonesimulator -destination 'id=<시뮬레이터 UDID>' -derivedDataPath <빌드 폴더> build
xcrun simctl boot <시뮬레이터 UDID>
xcrun simctl install <시뮬레이터 UDID> <빌드 폴더>/Build/Products/Release-iphonesimulator/app.app
xcrun simctl launch <시뮬레이터 UDID> app.example.youngkk
```

`expo prebuild`가 `pod install`까지 한다. `app/ios`와 빌드 폴더는 저장소에 넣지 않는다. 번들 단계가 `EXPO_PUBLIC_WEB_URL`을 읽으므로 `xcodebuild`에도 같은 값을 준다.

광고 · 추적 허용 모듈은 네이티브 코드라, 이 둘이 처음 들어가는 빌드나 플러그인 설정을 바꾼 뒤에는 `expo prebuild --clean`으로 다시 만든다. 추적 허용 창을 다시 보려면 앱을 지우는 것만으로는 모자란다(2026-12-12 시뮬레이터: 「Allow」 뒤 지우고 다시 깔자 상태가 「허용됨」으로 남아 창이 뜨지 않았다. 진짜 기기에서는 다시 묻는다고 Expo 문서가 적지만 이 저장소에서 보지 않았다). `xcrun simctl privacy <UDID> reset all app.example.youngkk`로 그 앱의 권한 기록도 지운다. Maestro의 `launchApp`은 따로 적지 않으면 추적 허용까지 모든 권한을 미리 허용한다. 그래서 흐름들은 처음 켤 때 `permissions: { userTracking: unset }`으로 그 값을 비워 새로 깐 앱처럼 추적 창이 뜨게 한다.

한 판 흐름(시작 → 열 문제 → 마지막 카드에서 닫기 → 홈에 「결과 보기」(껐다 켜도 남는다) → 결과 → 「공유하기」를 누르면 머리에 PNG 그림이 붙은 공유 창 → 닫으면 버튼이 다시 눌림 → 「한 판 더」 → 한 문제 → 닫기 → 홈에 「이어 풀기 (1/10)」)과 단어장 흐름(처음 켠 단어장은 빈 안내 → 「시작」으로 한 판 → 결과의 단어를 열고 돌아오기 → 홈에 「틀린 단어 다시 풀기 (n)」 → 단어장에 그 판의 단어 → 별 → 「즐겨찾기」 → 「틀린 것」의 「다시 풀기」는 n문제 판 → 끝내면 홈 → 설정의 문의 주소), 홈 카드 흐름(새로 깐 앱의 홈에 「오늘의 단어」만 있고 「최근 푼 단어」 · 「내 기록」은 없음 → 한 판 → 홈에 「최근 푼 단어」 세 줄(첫 줄을 누르면 그 단어의 상세)과 「내 기록」(푼 판 1, 최고 점수, 연속으로 푼 날 1일) → 오늘의 단어를 누르면 같은 단어의 상세), 단어 화면 흐름(판 도중의 단어 카드에 출처 줄 · 「공유하기」가 있고 「더 보기」는 없음 → 판을 끝까지 → 결과의 단어 상세에 「출처」와 줄 → 「공유하기」는 기기 공유 창 → 출처 줄은 사파리 → 앱으로 돌아오면 같은 단어)은 Maestro로 돌린다. 단어 화면 흐름은 꾸러미 단어에 출처가 있어야 한다. 가짜 단어(`--fixture`)에는 `example.com` · `example.org` 출처가 들어 있다.

서버의 단어(출처가 실린 공개 응답)로 돌려 보려면 이 저장소의 웹을 로컬 미리 보기로 띄우고, 관리 API로 단어를 넣고 게시한 뒤, 그 서버의 단어로 꾸러미를 만든다. 시뮬레이터는 맥의 `localhost`에 닿는다. iOS 빌드의 `Info.plist`는 `NSAllowsLocalNetworking: true`(Expo 템플릿 기본값)라서 Release 빌드도 `http://localhost`를 연다.

```
npm run build && cp dist/config.*.json web/public/
cd web && npm run cf:build && npx wrangler d1 migrations apply youngkk --local
npx opennextjs-cloudflare preview --port <포트> --var STATS_TOKEN:e2e-token --var ADMIN_TOKEN:e2e-admin --var SITE_ORIGIN:http://localhost:<포트> &
cd ..
YK_BASE=http://localhost:<포트> YK_ADMIN_TOKEN=e2e-admin npm run word -- add <단어 JSON…>
YK_BASE=http://localhost:<포트> YK_ADMIN_TOKEN=e2e-admin npm run word -- publish <아이디…>
EXPO_PUBLIC_WEB_URL=http://localhost:<포트> npm run words -w app -- --min 12
```

그다음 위 빌드 명령을 `EXPO_PUBLIC_WEB_URL=http://localhost:<포트>`로 돌린다. 한 판 · 단어장 · 동의 흐름도 이 빌드에서 그대로 돈다. 홈의 카드에서 「보내기」를 고르면 이 서버의 로컬 D1(`events` 표)에 앱의 사용 기록이 쌓인다.

```
maestro --device <시뮬레이터 UDID> test app/e2e/round.yaml
maestro --device <시뮬레이터 UDID> test app/e2e/wordbook.yaml
maestro --device <시뮬레이터 UDID> test app/e2e/word-detail.yaml
maestro --device <시뮬레이터 UDID> test app/e2e/consent.yaml
maestro --device <시뮬레이터 UDID> test app/e2e/ads.yaml
maestro --device <시뮬레이터 UDID> test app/e2e/reminder.yaml
maestro --device <시뮬레이터 UDID> test app/e2e/reminder-denied.yaml
maestro --device <시뮬레이터 UDID> test app/e2e/home.yaml
```

설정의 「테스트 도구」(실험마다 자동 · A · B: 웃긴 오답 켬 · 끔, 공유 버튼 글 「공유하기」 · 「문제 내기」, 결과 문구 지금 · 새 문구)는 개발 빌드, 또는 `EXPO_PUBLIC_DEV_TOOLS=testflight`로 만든 빌드가 sandbox(TestFlight · Xcode로 깐 빌드 · 시뮬레이터)에 깔렸을 때만 보인다. 스토어에 내는 `production` 프로필에는 이 값이 없고, TestFlight로 돌려 볼 빌드는 `testflight` 프로필로 만든다. 하나라도 고르면 그 판의 실험 칸 전부에 `forced: true`가 붙어 노출 · 완주 · 공유에서 빠지고, 결과 공유 주소에 실험 묶음(`x=`)을 붙이지 않아 링크 열림에서도 빠진다. 이 흐름은 위 Release 빌드 명령의 `expo prebuild` · `xcodebuild` 앞에 `EXPO_PUBLIC_DEV_TOOLS=testflight`를 붙여 만든 앱으로 돌린다(2026-12-24 yk-agent에서 `funny-wrong.yaml` · `result-variants.yaml` 둘 다 통과).

```
maestro --device <시뮬레이터 UDID> test app/e2e/funny-wrong.yaml
maestro --device <시뮬레이터 UDID> test app/e2e/result-variants.yaml
```

꾸러미가 시험용 가짜 단어(`--fixture`)이면 `EXPO_PUBLIC_WEB_URL`을 아무도 듣지 않는 주소(예 `http://localhost:9`)로 둔다. 운영 주소로 만들면 처음 켤 때 운영 단어를 받아, 가짜 단어로 만든 판을 다시 켤 때 「단어가 바뀌어서 새로 시작해요.」로 지운다(2026-12-24 `round.yaml`이 그렇게 실패했다).

### 저절로 도는 때

`.github/workflows/e2e-app.yml`이 GitHub의 맥 실행기에서 위와 같은 Release 앱으로 흐름을 돌린다. 흐름의 태그가 때를 정한다.

- `smoke`(한 판 · 단어장 · 동의 · 홈): 앱에 영향을 주는 파일이 바뀐 PR마다.
- `full`: `main`에 합친 뒤와 손으로 부른 때, `smoke`에 더해서.
- `external`(광고 · 단어 화면): Google 광고와 사파리에 기대므로 저절로 돌리지 않는다. 스토어에 내기 전에 손으로 돌린다.

태그가 없는 흐름은 조용히 빠지므로 `app/scripts/e2eTags.test.ts`가 막는다. 네이티브 지문(`@expo/fingerprint`)이 그대로면 저장해 둔 앱에 JS만 갈아 끼우고(`app/scripts/e2e-app.sh`), 바뀌면 새로 빌드한다. 실패하면 실행 화면의 `maestro` 묶음에 그때의 화면 그림과 로그가 있다(3일).

## 폰 · 시뮬레이터에서 돌려 보기

앱은 Expo Go에서 돌지 않는다. 켜자마자 광고 라이브러리를 불러오고, 라이브러리는 불러올 때 네이티브 모듈(`RNGoogleMobileAdsModule`)을 강제로 찾는다. 그래서 광고 · 추적 허용 네이티브 모듈이 든 빌드로 연다.

이 저장소에서 실제로 돌려 본 길은 위 「시뮬레이터에서 돌려 보기 (Release 빌드)」 하나다(iOS 시뮬레이터, 2026-11-30). 진짜 폰에 까는 개발 빌드(`expo run:ios --device`, EAS `development` · `preview` 프로필)는 돌려 보지 않았다. 폰에서 보는 순서는 `../docs/release.md` 6단계의 `preview` 빌드이고, 그것도 아직 돌려 보지 않았다.

`EXPO_PUBLIC_WEB_URL`은 결과 공유 주소와 새 단어를 받을 곳의 출처다. 비우면 `http://localhost:8787`이다(받기는 조용히 실패하고 꾸러미 단어로 돈다).
주소가 `http://` 또는 `https://`로 시작하지 않으면 앱이 시작할 때 오류를 낸다.

## 광고

결과 화면 맨 아래에 Google AdMob의 붙박이 적응형 배너(`LARGE_ANCHORED_ADAPTIVE_BANNER`) 하나가 있다(`src/ui/ResultBanner.tsx`). 다른 화면에는 광고가 없다. 전면 광고 · 앱 열기 광고는 없고, 원격 설정으로 켜고 끄지 않는다. 광고 SDK(`react-native-google-mobile-ads`)와 추적 허용 라이브러리(`expo-tracking-transparency`)는 늘 빌드에 들어간다(`app.config.ts`가 두 플러그인을 늘 넣는다).

켤 때의 순서(`src/ads/launch.ts`의 `createAdsLaunch`, 이어 붙인 곳은 `src/nativeAds.ts`):

1. 홈 화면이 처음 그려질 때까지 광고 쪽은 아무것도 돌지 않는다(`HomeScreen`이 `markHomeShown`을 부른다). 측정도 SDK 초기화 전에는 시작하지 않는다(플러그인의 `delayAppMeasurementInit: true`).
2. 동의 정보: `AdsConsent.gatherConsent()`로 켤 때마다 새로 받고, 필요한 지역이면 Google의 동의 창이 뜬다. 받기가 실패하면 라이브러리 문서대로 지난 실행의 동의 상태(`getConsentInfo().canRequestAds`)로 판단한다. 광고를 요청할 수 없으면 여기서 끝(배너 없음).
3. iOS 추적 허용 창: 상태가 아직 정해지지 않았을 때만, 앱이 앞에 있을 때(`AppState`가 `active`) 시스템 창을 청한다. 사전 안내 화면은 없다. iOS가 창을 띄우지 않고 요청을 끝내면(상태가 그대로 `notDetermined`) 앱이 앞에 있을 때 0.6 · 1.5 · 3 · 5 · 8초 간격으로 다시 청한다(`src/ads/tracking.ts`의 `askTrackingUntilAnswered`). Apple 문서는 그때 다시 부르라고 한다. 간격은 문서에 없고, 같은 심사 거절(지침 2.1, 추적 창을 못 찾음)을 넘긴 개발자의 보고를 따랐다. 끝까지 답이 없으면 맞춤 아닌 광고만 요청한다. 그동안 사용 기록 카드와 결과 화면 배너는 늦게(최대 약 18초) 보인다(둘 다 이 단계가 끝나기를 기다린다). GDPR 대상인데 목적 1(기기에 저장 · 접근)에 동의하지 않은 사람에게는 묻지 않는다(라이브러리 문서의 예시와 같다).
4. 광고 SDK 초기화(`mobileAds().initialize()`).

이 순서는 실행마다 한 번이다(`src/ads/launch.ts`의 `createAdsLaunch`가 홈이 뜬 뒤 동의 흐름을 한 번만 부르고 그 결과를 계속 돌려준다). 결과 화면은 그 결과(`ready()`)를 기다린다. 「요청 불가」면 배너 자리가 없다. 추적을 허용하지 않았거나, GDPR 지역에서 맞춤을 고르지 않았으면 맞춤이 아닌 광고만 요청한다(`requestNonPersonalizedAdsOnly`). 배너를 못 받으면(연결 없음 포함) 자리를 접는다(높이 0, 빈 상자 · 오류 글 없음). iOS는 앱이 앞으로 돌아오면 배너를 새로 받는다(라이브러리 배너 문서의 권고).

사용 기록 동의 카드는 추적 허용 창에 답했거나 물을 수 없다고 정해진 뒤(`trackingAnswered()`)에만 홈에 보인다. 추적 창이 떠 있는 동안 카드가 그 밑에 깔리지 않고, 카드가 추적 창 앞의 사전 안내처럼 읽히지 않게 한다.

아이디는 빌드 때 환경 변수로 준다. 비운 자리는 Google이 공개한 시험용 아이디로 채운다(`src/adsConfig.ts`의 `GOOGLE_TEST_IDS`, 출처 주소는 그 옆 주석). 그래서 개발 · 시뮬레이터 빌드는 아무것도 주지 않아도 시험 광고가 뜬다. 스토어 빌드(`production` 등)에 시험용 아이디가 남으면 `src/releaseCheck.ts`가 빌드를 멈춘다(스토어 대상인 iOS 두 아이디. 클라우드 빌드가 `EAS_BUILD_PLATFORM=android`이면 안드로이드 두 아이디). 모양이 틀린 값은 어느 빌드에서든 멈춘다. 진짜 아이디는 저장소가 아니라 Expo의 `production` 환경 변수에 둔다(`../docs/release.md` 7단계 2번). `eas build`가 내 컴퓨터에서 설정을 처음 읽을 때는 그 변수가 아직 없어서, 둘 다 비어 있으면 광고 검사만 빌드 서버(`EAS_BUILD=true`)로 미룬다(`adsCheckDeferred`).

- `ADMOB_IOS_APP_ID`, `ADMOB_ANDROID_APP_ID` 앱 아이디(`ca-app-pub-숫자16~숫자10`).
- `EXPO_PUBLIC_ADMOB_IOS_BANNER_ID`, `EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID` 배너 단위 아이디(`ca-app-pub-숫자16/숫자10`).

iOS `Info.plist`에는 `GADApplicationIdentifier`, `GADDelayAppMeasurementInit`, 추적 문구(`NSUserTrackingUsageDescription`, `src/adsConfig.ts`의 `ADS_TRACKING_TEXT`. 기기 언어가 한국어가 아니면 `ADS_TRACKING_TEXT_EN`. `app.config.ts`의 `locales`가 `ko.lproj` · `en.lproj`의 `InfoPlist.strings`에 넣는다), Google이 공개한 SKAdNetwork 식별자 전체(`src/ads/skAdNetworks.ts`, 50개)가 들어간다. 목록이 바뀌면 그 파일을 Google 페이지와 같게 고친다.

광고 모듈은 네이티브 코드라 Expo Go에서는 앱이 돌지 않는다. 네이티브 모듈이 든 빌드로 돌린다(위 「폰 · 시뮬레이터에서 돌려 보기」).

AdMob 계정에서 할 것(주인): 앱과 배너 단위를 만들고, 개인정보 및 메시지에서 GDPR 메시지를 켠다. 추적 허용 창 앞에 Google의 IDFA 설명 화면을 붙이는 메시지는 켜지 않는다(사전 안내 화면을 두지 않기로 했다). Google의 시험용 앱 아이디에는 그 설명 화면(「Continue」)이 붙어 있어 시뮬레이터에서는 추적 창 앞에 뜬다. 주인의 진짜 아이디로 만든 빌드(2026-12-02, 시뮬레이터 한 번)에서는 그 화면 없이 시스템 추적 창만 떴고, 결과 화면에는 「Test mode」가 붙은 시험 광고가 떴다(`../docs/device-checklist.md` D61).

스토어 심사 때 볼 것: iOS 개인정보 영양 표시와 추적 문구(`../docs/store/app-privacy.md`), 심사 메모에 배너 자리와 추적 창이 뜨는 때, 안드로이드 데이터 보안 양식과 `AD_ID` 권한(플러그인이 더한다), 광고 식별자 사용 신고.

## 월요일 알림

설정의 「월요일마다 새 단어로 한 판 하자고 알려 줄게요」 스위치를 켜면, 앱은 매주 월요일 오전 9시쯤(기기 현지 시각. 안드로이드는 한 시간까지 늦을 수 있다)에 「모래 / 이번 주 요즘 말 한 판 어때요?」를 알리는 알림을 하나 건다. 정확한 알람 권한(`SCHEDULE_EXACT_ALARM` · `USE_EXACT_ALARM`)은 일부러 요청하지 않는다. 주간 알림에는 과하고, 안드로이드 14부터 앱 설치 직후에는 기본으로 거부되며, `USE_EXACT_ALARM`은 알람 · 일정 앱용이라 스토어 정책 부담이 있다. 알림은 새 단어가 있든 없든 매주 온다. 그래서 스위치 이름은 「새 단어가 생기면」 같은 약속을 하지 않는다(`src/reminder/model.ts`의 `REMINDER_COPY`). 알림 문구와 시각은 `src/notify.ts` 한 곳에 있다. 알림을 누르면 앱만 열린다.

이것은 기기 안에서 예약하는 로컬 알림이다. 서버 푸시가 아니고, 푸시 토큰을 받거나 보내지 않는다. 그래서 `app.config.ts`는 `expo-notifications` 플러그인을 `enableRemoteNotifications: false`로 건다. 이 값이 기본(`true`)이면 플러그인이 iOS 푸시 권한(`aps-environment`)을 더하고, 스토어 설정에 푸시가 들어간다. 안드로이드 쪽은 라이브러리가 `POST_NOTIFICATIONS`(안드로이드 13 이상)와 `RECEIVE_BOOT_COMPLETED`를 매니페스트에 더한다.

앱을 켤 때는 알림 권한을 묻지 않는다. 권한 창과 안드로이드 알림 채널은 사람이 스위치를 켤 때만 만든다(`src/reminder/model.ts`의 `turnOn`). 끄면 `turnOff`가 예약을 지운다. 설정이 열릴 때는 지금 권한과 예약 목록을 읽기만 한다. 네이티브 모듈은 처음 부를 때 늦게 불러온다.

알림 줄은 이름 한 줄과 스위치다(설정의 「사용 기록 보내기」 줄과 같은 모양). 설정에만 있다(`src/reminder/ReminderControl.tsx`). 결과 화면에는 2026-12-08부터 두지 않는다. 줄의 모양(`ReminderView`)은 다섯이다. 스위치는 예약이 실제로 걸려 있을 때만 켜져 있다. 기기의 답을 기다리는 동안에는 누른 쪽으로 보이고 누를 수 없다(`reminderSwitch`). 권한을 거절하면 스위치는 꺼진 채 누를 수 없고, 그 아래에 「기기 설정에서 알림이 꺼져 있어요. 설정에서 켜 주세요.」 한 줄이 붙는다. 다시 묻지 않는다(설정으로 보내는 버튼은 없다). 스위치를 숨기지 않는 것은 화면 읽기 프로그램이 줄 이름 · 꺼짐 · 누를 수 없음을 읽은 뒤 안내를 읽게 하려는 것이다. 예약이 실패하면 스위치는 꺼진 채 「지금은 알림을 켜지 못했어요. 잠시 뒤에 다시 눌러 주세요.」가 붙고, 다시 켜면 다시 시도한다. 처음 상태 읽기가 실패하면 줄을 그리지 않는다. 켜고 끈 뒤에는 화면 읽기 프로그램에 「알림을 켰어요」 · 「알림을 껐어요」나 안내 · 실패 글을 알린다(`spokenAfter`). 켜기는 있던 예약을 지우고 하나만 건 뒤, 기기의 예약 목록을 다시 읽어 「켜짐」을 정한다. 화면에 돌아올 때와 앱이 뒤에서 앞으로 올 때 다시 읽으므로, 기기 설정에서 알림을 켜고 돌아오면 안내 글이 사라지고 스위치를 다시 누를 수 있다(`src/reminder/useReminder.ts`).

Expo Go: 앱은 광고 네이티브 모듈 때문에 Expo Go에서 돌지 않는다(알림만의 문제는 아니다). 원격 푸시는 쓰지 않는다. 지금의 알림 줄(설정)은 iOS 시뮬레이터에서 권한 창 · 예약 · 끄기 · 거절 · 기기 설정에서 켜고 돌아오기를 봤다(시각과 실제로 오는 것은 못 봤다). 안드로이드 에뮬레이터에서는 웹뷰 껍데기 때(2026-11-27) 그때의 예약 코드로 권한 창 · 예약 · 시각 · 누르기 · 재부팅을 봤고, 지금의 알림 줄은 안드로이드에서 돌려 보지 않았다. 진짜 폰에서는 아직이다.

## 사용 기록

앱은 웹과 같은 사용 기록(익명 번호와 행동 기록)을 고른 사람에게서만 보낸다.

- 홈에 카드 하나로 묻는다: 「사용 기록을 보내서 문제를 고르는 데 써도 될까요?」, 무엇을 보내는지 한 줄, 「개인정보 처리방침」(기기 브라우저), 같은 모양의 「보내기」 · 「안 보내기」. 창이 아니라 홈 안에 놓이고, 하나를 고르면 사라져 다시 나오지 않는다. 광고의 추적 허용 창에 답했거나 물을 수 없다고 정해진 뒤에만 보인다(`App.tsx`가 `adsLaunch.trackingAnswered()`를 기다린다).
- 설정의 「사용 기록 보내기」 스위치가 같은 값을 켜고 끈다.
- 고르기 전과 「안 보내기」 뒤에는 `track`이 아무것도 하지 않는다: 대기열에 넣지 않고, 익명 번호를 만들지 않고, 요청도 타이머도 없다. 끄면 쌓여 있던 대기열(`yk.events.v1`)과 익명 번호(`yk.anon.v1`)를 지우고 걸린 보내기를 멈춘다. 「보내기」로 바꿀 때도 남은 대기열 · 익명 번호를 먼저 지워 빈 대기열과 새 익명 번호로 시작한다. 고르기 전에 일어난 일은 나중에도 나가지 않는다.
- 판에 묶인 이벤트(`round_start` · `question_answered` · `round_complete` · `share_click` · `share_done`)는 `trackRound(판의 startedAt, …)`로 부른다. 「보내기」를 고른 시각(`yk.consent.usage-granted-at.v1`) 이후에 시작한 판만 나간다(`roundTrackable`). 고르기 전에 시작한 판은 고른 뒤에 끝내거나 결과에서 공유해도 한 건도 나가지 않는다. 끄고 다시 켜면 새로 고른 시각부터다.
- 보내는 것은 웹과 같은 대기열 · 보내기(`telemetry/events.ts`)이고, 주소는 `{웹 출처}/api/events`, 본문은 `host: "app"`과 앱 버전을 싣는다. 이벤트는 `app_open`(`fromShare: false`), `round_start`, `question_answered`, `round_complete`(판마다 한 번), `share_click`, `share_done`(`via: "native"`)이고 속성은 웹과 같은 함수(`telemetry/props.ts`)로 만든다. 실험 중에 만든 판이면 판 시작에 `experiment_exposure`를 보내고, `round_complete` · `share_done`에 실험 묶음을 싣는다(1.0.1부터 `arms` 글, 그 전 코드는 `exp` · `variant`).
- 앱이 뒤로 가면(`AppState`가 `active`가 아니게 되면) 웹이 페이지를 가릴 때처럼 쌓인 것을 바로 보낸다.
- `app_open`은 앱을 새로 켤 때(콜드 스타트) 한 번만 보내고, 뒤에 있다가 돌아올 때는 보내지 않는다. 그래서 서버 통계에서 앱의 날마다 「연 수」는 앱을 켠 횟수다.
- 익명 번호의 무작위 값은 `expo-crypto`의 `randomUUID`다. 이 Hermes에는 `globalThis.crypto`가 없다(2026-11-30 시뮬레이터 Release 빌드에서 확인).

## 코드 지도

- `App.tsx` 켤 때 단어와 저장된 판을 읽고, 단어 뒤 받기를 걸고, 사용 기록과 화면 쌓기를 띄운다.
- `src/navigation/RootNavigator.tsx` 아래 탭(퀴즈 · 단어장)과 그 위의 화면 쌓기(문제 · 단어 카드 · 결과 · 단어 상세 · 설정), 밀기 설정. `src/navigation/types.ts` 화면 이름과 인자. `src/navigation/actions.ts` 홈으로 가기(`goHome`)와 탭 화면에서 판을 여는 훅(`useRoundStarter`, 두 번 눌러도 판 하나). `src/navigation/QuizSession.tsx` 이번 실행의 단어 목록 · 풀던 판 · 홈 알림 한 줄을 화면들이 함께 본다.
- `src/screens/` 화면 일곱(홈 · 문제 · 단어 카드 · 결과 · 단어장 · 단어 상세 · 설정). 그리기만 하고 판단은 아래 `src/quiz/` · `src/wordbook/` · `src/settings/`의 순수 함수에 맡긴다.
- `src/quiz/roundFlow.ts` 한 판의 동작: `beginRound` · `beginReview`(판을 만들어 저장), `checkResume`(저장된 판이 이어 풀 판 · 결과를 못 본 판 · 없음인지, 단어가 사라진 판은 지운다) · `roundState`(메모리의 판으로 같은 판정), `questionFor`(판에 적힌 웃긴 오답 여부를 따른 문제. 값이 없는 옛 판은 켬), `pick`(답을 판과 단어 기록에 남긴다), `finish`(완주를 적고 처음 끝낸 판만 판 수를 센다. 점수는 `resultModel`이 계산한다).
- `src/quiz/homeModel.ts` · `questionModel.ts` · `resultModel.ts` 화면이 그릴 글과 상태(주 버튼 글, 홈의 오늘의 단어(`todayWord`) · 최근 푼 단어 · 내 기록 카드 글, 보기마다의 상태와 읽어 줄 글, 단어 카드의 다음 화면, 점수 · 공유 글 · 단어 목록, 단어 줄의 맞힘 · 틀림 표시 `markOf`). `src/quiz/wordContentModel.ts` 단어 화면의 출처 줄(`sourceLinks`: 주소와 사이트 이름)과 공유 내용(`wordShare`), 그 글(`WORD_COPY`). `src/quiz/shareCard.ts` 공유 카드에 실을 것(`resultCard`: 점수 · 등급 문구 · 사이트 이름, `wordCard`: 단어 · 뜻 · 첫 예문 · 사이트 이름)과 그림 크기(`CARD_IMAGE` 1080 x 1350, `captureSize`). `src/quiz/review.ts` 「틀린 단어 다시 풀기 (n)」과 그 단어들(`reviewEntry`. 홈 · 결과 · 단어장의 「다시 풀기」가 모두 이것을 쓴다).
- `src/wordbook/model.ts` 단어장의 줄(`wordbookRows`: 풀어 본 단어만, 지금 목록에 있는 것만, 가나다순, 거르기 셋), 빈 이유(`emptyReason`), 글. `src/settings/model.ts` 설정의 글, 개인정보 처리방침 주소, 문의 메일 주소.
- `src/ui/` 공용 조각: `tokens.ts`(간격 · 글자 크기 · 글자 크기 상한 · 색 훅), `Text`, `Bubble`, `Button`, `ChoiceButton`, `Segments`, `Screen`(안전 영역 · 위쪽 막대 · 오른쪽 위 자리 · 아래 버튼 자리. 몸통은 스크롤되는 내용 또는 스스로 스크롤되는 목록), `WordRow`(단어 한 줄, 결과 · 단어장 · 홈의 최근 푼 단어), `WordContent`(단어 · 뜻 · 예문 · 유래 · 출처 줄 · 「공유하기」, 단어 카드 · 단어 상세), `SegmentedControl`(단어장 거르기), `Marks`(톱니 · 탭 · 맞음 · 틀림(닫기) · 꺾쇠(뒤로 · 열기) 표시를 상자로 그린 것. 즐겨찾기 별만 글꼴의 ★ · ☆), `VerdictTag`(맞음 · 틀림 표시와 글 한 줄, 보기 · 단어 줄), `ShareCard`(공유 그림: `ResultCard` · `WordCard`와 같은 틀, 화면 밖에 두는 `Offscreen`), `faceMark.ts`(얼굴 표식의 숫자 `EYE` · `MOUTH`와 그것을 상자 셋으로 옮기는 `faceMark`. 아이콘 스크립트도 이 숫자를 쓴다).
- `src/theme.ts` 색 13개(웹의 `theme.css.ts`와 같은 값, `theme.test.ts`가 비교한다).
- `src/native/haptics.ts` 진동(`expo-haptics`). `src/native/share.ts` 기기 공유 창과 공유 카드 찍기(`captureCard`, `react-native-view-shot`) · 카드 공유(`shareCard`, 결과 화면과 단어 화면이 같이 쓴다). `src/native/links.ts` 브라우저 · 메일 앱으로 열기(열 앱이 없으면 아무 일도 없고 앱은 멈추지 않는다). 플랫폼별 공유 내용과 「보냈다」 판정은 `src/share.ts`의 `shareContentFor` · `shareCompleted` 한 곳에서 만든다(Android는 주소를 글 끝에 붙인다). 결과 화면과 단어 화면이 같이 쓴다. 글만 공유하는 길(`shareText`: 창을 열고 「보냈다」를 판정하고, 못 열면 false)과 카드 그림을 붙이는 길(`cardShareContent` · `shareWithCard`, 글만으로 돌아갈 때 `shareText`를 부른다)도 같은 파일에 있다. 기기 공유 창(`Share.share` · `Platform.OS`)은 `src/native/share.ts`가 한 번만 엮어 `shareCard`에 넘긴다.
- `src/config.ts` 웹 주소(`WEB_URL`)와 출처(`WEB_ORIGIN`). 결과 · 단어 공유 주소, 단어 받을 곳, 처리방침 주소의 출처다.
- `src/navigation.ts` 주소의 출처(`originOf`). 사용자 정보가 든 주소 · 깨진 주소는 출처가 없다.
- `src/notify.ts` 알림 문구 · 시각과 상태 읽기 · 예약 · 지우기 함수. `src/nativeNotify.ts` 그 기기 호출을 `expo-notifications`에 늦게 불러 잇는다. `src/reminder/model.ts` 알림 줄의 모양과 켜기 · 끄기, `src/reminder/useReminder.ts` 그 상태를 화면에 잇고 다시 읽는 때, `src/reminder/ReminderControl.tsx` 설정의 알림 줄.
- `src/adsConfig.ts` 환경 변수를 광고 아이디로(비우면 Google 시험용), 추적 문구. `src/adsConsent.ts` 동의 순서(동의 정보 → 추적 허용 → 초기화, 실행마다 한 번). `src/ads/launch.ts` 홈이 뜬 뒤에 그 순서를 돌리고, 결과(`ready`)와 추적 창이 끝났다는 신호(`trackingAnswered`)를 준다. `src/ads/tracking.ts` 추적 허용 창에 답을 받기(이미 답했으면 묻지 않고, 창 없이 끝나면 간격을 두고 다시 묻는다). `src/ads/skAdNetworks.ts` SKAdNetwork 식별자. `src/nativeAds.ts` 그것을 광고 SDK · 추적 허용 모듈 · `AppState`에 잇는다. `src/ui/ResultBanner.tsx` 결과 화면의 배너 자리.
- `src/releaseCheck.ts` 스토어 빌드 설정 검사. `scripts/` 아이콘 만들기와 PNG 읽기.
- `src/native/storage.ts` 기기 저장소 `deviceStore`. `expo-sqlite/kv-store`의 동기 API를 공용 `../quiz-state/fallbackStore.ts`(던지면 그 키만 메모리에 둔다. 웹의 localStorage도 같은 것을 쓴다)에 잇는다.
- `src/words/source.ts` 쓸 단어 고르기(`currentWords`: 보관한 것이 쓸 만하면 그것, 아니면 꾸러미), 받은 파일 판정(`acceptable`: 잘리지 않았고 꾸러미의 절반 이상, 4개 이상), 단어 파일 주소(`wordsUrlFor`). `src/words/refresh.ts` 뒤에서 받아 보관(8초 제한, 지금 쓰는 목록은 안 바꾼다). `src/words/bundled.ts` 꾸러미 단어. `src/words/countFile.ts` 빌드 설정이 꾸러미 파일의 단어 수를 읽는다(node 전용).
- `src/history/history.ts` 푼 판 수, 단어별 마지막 결과 · 즐겨찾기, 열 문제 판의 최고 점수(`best`), 판을 끝낸 날(`days`, 중복 없이 날짜 순. 오늘이나 마지막으로 푼 날까지 하루씩 이어진 구간은 전부, 그 앞은 60개까지만 둔다. 이어진 구간을 자르면 연속으로 푼 날이 거기서 멈춘다)과 연속으로 푼 날(`streak`). 저장 키는 그대로 `yk.history.v1`이고, `best` · `days`가 없는 옛 기록은 그대로 읽고 0 · 빈 목록으로 본다. `src/consent/usage.ts` 사용 기록 동의(`unasked` · `granted` · `denied`)와 「보내기」를 고른 시각, 판을 기록해도 되는지(`roundTrackable`).
- `src/usage/telemetry.ts` 동의로 감싼 사용 기록(`createUsage`). `src/usage/UsageContext.tsx` 그것을 화면들에 나눠 주고 앱을 켤 때 · 뒤로 갈 때를 잇는다. `src/native/usage.ts` 기기 저장소 · `fetch` · `expo-crypto`에 잇는다. `src/ui/ConsentCard.tsx` 홈의 동의 카드.
- `scripts/words.ts` 꾸러미 단어 파일 만들기(`npm run words -w app -- [--fixture] [--min <n>]`). 기본은 `EXPO_PUBLIC_WEB_URL` 출처의 `/words.ko-KR.json`, `--fixture`는 `../web/e2e/fixtures/words.ko-KR.json`(개발 · 시뮬레이터용 가짜 단어). 파일의 `source`에 받은 서버의 출처(가짜 단어면 `fixture`)를 적는다. 앱은 이 칸을 읽지 않는다. 만든 `assets/words.ko-KR.json`은 저장소에 넣지 않고, 루트 `.easignore`가 EAS 빌드에만 다시 넣는다. 이 파일이 없으면 Metro 번들이 실패한다(타입 검사는 통과한다).
- `e2e/round.yaml` · `e2e/wordbook.yaml` · `e2e/word-detail.yaml` · `e2e/consent.yaml` · `e2e/ads.yaml` · `e2e/reminder.yaml` · `e2e/reminder-denied.yaml` · `e2e/home.yaml` 시뮬레이터의 한 판 흐름, 단어장 흐름, 단어 화면 흐름, 사용 기록 동의 흐름, 광고 흐름, 월요일 알림 켜기 · 끄기 흐름과 거절 흐름, 홈 카드 흐름(Maestro). `e2e/funny-wrong.yaml` · `e2e/result-variants.yaml`은 테스트 도구로 실험을 강제해 보는 흐름이라 테스트 도구가 켜진 빌드에서만 돈다. 모두 처음에 추적 허용 창(과 시험용 앱 아이디에 붙은 Google 설명 화면)이 뜨면 답하고, 뜨지 않으면 그냥 지나간다. 앞의 셋은 새로 깐 앱의 동의 카드를 「안 보내기」로 닫고 시작한다.

순수 모듈(`config`, `navigation`, `share`, `notify`, `reminder/model`, `adsConfig`, `adsConsent`, `ads/launch`, `ads/tracking`, `releaseCheck`, `theme`, `quiz/*`, `wordbook/model`, `settings/model`, `words/source`, `words/refresh`, `words/countFile`, `history/history`, `consent/usage`, `usage/telemetry`)과 `scripts/words.ts`, `app.config.ts`, `eas.json` 모양, `.easignore`가 `.gitignore`와 맞는지, 아이콘 파일만 루트 `npm test`가 시험한다. 이 시험은 `react-native`를 가져오지 않는다. 저장소 시험은 가짜 저장소(`src/testing/memoryStore.ts`), 알림 시험은 가짜 기기 알림(`src/testing/fakeNotify.ts`)으로 한다.
화면(`screens/`, `ui/`, `navigation/`, `reminder/useReminder.ts` · `reminder/ReminderControl.tsx`), `nativeNotify.ts`, `nativeAds.ts`, `native/*`, `words/bundled.ts`는 단위 시험이 없다. 화면은 시뮬레이터에서 Maestro 흐름(`e2e/round.yaml` · `e2e/wordbook.yaml` · `e2e/word-detail.yaml` · `e2e/consent.yaml` · `e2e/ads.yaml` · `e2e/reminder.yaml` · `e2e/reminder-denied.yaml` · `e2e/home.yaml`)과 스크린샷으로 확인한다.

## 빌드 프로필과 출시 설정

`eas.json`에 프로필 셋이 있다. iOS `production` 빌드는 2026-12-04에 처음 돌렸고(0.1.0, 빌드 번호 2, TestFlight에 올림), 1.0.0(빌드 7)을 2026-12-11에 심사에 냈다. `preview`와 안드로이드는 아직 돌리지 않았다. 순서는 `../docs/release.md`.

`eas.json`에는 빌드 전에 명령을 돌리는 칸이 없다. 꾸러미 단어 파일은 `eas build` 앞에 내 컴퓨터에서 `npm run words -w app -- --min 80`으로 만든다(`../docs/release.md` 6 · 8 · 9단계). 파일이 없거나 80개가 안 되면 `eas build`가 설정을 읽는 단계에서 아래 검사가 멈춘다.

- `development` 개발 클라이언트(`expo-dev-client`), 내부 배포. 검사 없음.
- `preview` 내부 배포(출시와 같은 모양, 진짜 폰에 깔아 보는 빌드). 식별자가 자리표시가 아니어야 하고 웹 주소가 `https://`여야 한다. 식별자는 `production`과 같은 `dev.mydav.mwonmal`이다. iOS는 식별자가 같으면 같은 앱으로 보므로 한 폰에 `preview`와 TestFlight 판을 나란히 둘 수 없다. `preview`는 출시 전에 주인의 폰 한 대에서 출시와 같은 모양을 보는 빌드라서 같은 식별자를 쓴다. 검사는 `workers.dev` 주소를 막지 않지만, Worker의 `workers.dev` 주소는 꺼 두어서(`../web/wrangler.jsonc`) 실제로 쓸 주소는 커스텀 도메인 `https://mwonmal.mydav.dev`뿐이다. `eas.json`의 `preview`와 `production`에 이 주소가 들어 있다.
- `production` 스토어용(`autoIncrement`, 빌드 번호는 Expo 서버가 올린다: `appVersionSource: remote`).

설정(`app.config.ts`)이 읽는 값은 환경 변수다. 값은 프로필의 `env`(`eas.json`, 비밀이 아니다)에 적는다.

- `APP_IDENTIFIER` iOS 번들 아이디와 안드로이드 패키지 이름. 이 한 곳에서만 정한다. `eas.json`의 `preview`와 `production`에 `dev.mydav.mwonmal`(2026-12-01 정함)이 들어 있다. `development`와 프로필 없음은 비워 두어 자리표시 `app.example.youngkk`다. 시뮬레이터 빌드와 Maestro 흐름(`appId`)이 이 자리표시를 쓴다.
- `EXPO_PUBLIC_WEB_URL` 앱이 여는 웹 주소. `eas.json`의 `preview`와 `production`에 `https://mwonmal.mydav.dev`가 적혀 있다.
- `EAS_PROJECT_ID` `eas init`이 알려 주는 UUID. 있으면 `extra.eas.projectId`로 들어간다. 앱 설정이 코드라서 `eas init`은 파일에 자동으로 못 쓴다.
- `APP_PROFILE` 프로필 이름. `eas.json`이 프로필마다 준다. 클라우드 빌드 서버는 `EAS_BUILD_PROFILE`을 직접 준다. `eas build`가 내 컴퓨터에서 설정을 읽을 때는 프로필 `env`가 합쳐지므로 이 값으로 같은 검사가 돈다. `eas submit`은 프로필 `env`를 읽지 않는다(eas-cli 27.11.0 소스를 읽었고 돌려 보지는 않았다). 제출할 때는 명령 앞에 변수를 직접 붙인다(`../docs/release.md` 8단계 3번). 이 README의 명령 중 `eas`를 돌려 본 것은 하나도 없다.

`src/releaseCheck.ts`가 검사한다. 순수 모듈이고 `app.config.ts`가 부른다. `production`(그리고 `development`, `preview`가 아닌 모든 이름)에서는 아래를 모두 모아 오류 하나로 낸다.

- 식별자가 자리표시이거나 영문 소문자와 숫자 마디 두 개 이상이 아니다.
- 웹 주소가 없다, `https://`가 아니다, `localhost`, IP 주소, 점 없는 이름, `*.workers.dev`다. 설치된 앱 안의 주소는 바꿀 수 없어서, 스토어 빌드는 주인의 도메인만 연다.
- `EAS_PROJECT_ID`가 없다.
- 개인정보 문의처(`../tools/privacy/contact.ts`)가 자리표시 `PRIVACY_CONTACT_PLACEHOLDER`이거나 비어 있다. 지금 저장소의 값은 `privacy@mydav.dev`라서 이 검사는 통과한다.
- 꾸러미 단어 파일(`assets/words.ko-KR.json`)이 없거나, 읽을 수 없거나, `count`가 `words` 길이와 다르거나, 80개 미만이다. 또는 파일의 `source`가 `EXPO_PUBLIC_WEB_URL`의 출처와 다르다(가짜 단어 `fixture`, 다른 서버, `source`가 없는 옛 파일). 빌드 전에 `EXPO_PUBLIC_WEB_URL=https://mwonmal.mydav.dev npm run words -w app -- --min 80`으로 만든다(`../docs/release.md` 6 · 8 · 9단계). 이 검사는 낱개 단어 모양은 보지 않는다. 그건 파일을 쓰는 스크립트가 `parseWords`로 거른다.

`development`와 프로필 없음(시뮬레이터용 `expo prebuild` · `xcodebuild`)은 검사하지 않는다. 오류 표는 `../docs/release.md`.

`ios.config.usesNonExemptEncryption: false`로 수출 규정 질문을 바이너리에서 답한다. 이 앱이 쓰는 암호화는 OS의 HTTPS뿐이다. 코드에 직접 만든 암호는 없다(웹의 `crypto.randomUUID`는 무작위 번호 만들기이고, 서버의 SHA-256은 Worker 안에서만 돈다). `ios.supportsTablet`은 `false`다.

아이콘과 스플래시: 보라(`THEME.light.accent`) 바탕에 흰(`THEME.light.onAccent`) 얼굴 표식 「ㅇㅁㅇ」(눈 고리 둘 · 둥근 네모 입)이다. 글자 · 글꼴 · 효과 없이 도형만 쓴다. `scripts/generate-assets.ts`가 그림의 원본이고, `npm run assets -w app`이 Playwright로 세 파일을 뽑는다. `assets/icon.png`는 1024x1024 꽉 찬 정사각형(투명 · 둥근 모서리 없음, 모서리는 iOS가 깎는다), `assets/adaptive-icon.png`는 투명 바탕에 0.84배 표식(안드로이드가 잘라도 남는 108dp 층의 가운데 66dp, 1024 기준 199 ~ 825 안), `assets/splash.png`는 모서리 반지름 224의 둥근 타일(타일 밖 투명)이다. 그림을 바꾸려면 스크립트를 고치고 다시 뽑는다. `scripts/assets.test.ts`가 올린 파일의 픽셀이 그 도형 자리와 맞는지 본다. 스플래시는 `expo-splash-screen` 플러그인으로 건다(라이트 `#f5f4fa`, 다크 `#15131d`).

## 카드 공유 (결과 · 단어)

결과 화면의 「공유하기」는 점수 카드 그림(1080 x 1350 PNG, 인스타 피드 4:5)과 글을 기기 공유 창에 넘긴다. 카드에는 앱 이름 「모래」, 얼굴 표식 「ㅇㅁㅇ」, 점수(`n / 10`), 등급 문구, 사이트 이름(`mwonmal.mydav.dev`), 오른쪽 열에 그 판에 푼 단어(푼 순서로 세로로, 오른쪽 정렬, 2026-12-08)만 있다. 단어의 뜻과 맞힘 · 틀림은 싣지 않는다(받는 사람에게 답을 미리 보이지 않으려고). 왼쪽 칸이 좁아 점수는 한 줄, 등급 문구는 세 줄에 들도록 글자를 줄인다. 긴 단어도 한 줄에 들도록 줄인다. 열 문제가 아닌 작은 복습 판에는 공유가 없으니 카드도 없다.

단어 화면(판의 단어 카드 · 단어 상세)의 「공유하기」도 같은 틀의 단어 카드 그림을 붙인다(2026-12-08). 카드에는 앱 이름, 얼굴 표식, 단어(크게, 길면 한 줄에 들게 글자를 줄인다), 뜻(흰 말풍선, 세 줄까지), 첫 예문(있을 때만, 두 줄까지), 사이트 이름만 있다(`src/quiz/shareCard.ts`의 `wordCard`). 글과 주소는 예전과 같은 「단어: 뜻」 + `{웹 출처}/w/<아이디>`이고, 단어 공유는 사용 기록을 보내지 않는다.

- 카드(`src/ui/ShareCard.tsx`의 `ResultCard` · `WordCard`, 같은 틀)는 그 화면 왼쪽 바깥에 그려 두고 누를 때 `react-native-view-shot`으로 찍는다. 보이지 않고 화면 읽기에도 읽히지 않는다. 360 x 450pt 틀이고, 찍을 때 픽셀 1080 x 1350을 기기 배율로 나눈 pt를 주어 기기와 상관없이 같은 크기가 된다. 색은 아이콘과 같은 보라 바탕 · 흰 표식으로 고정했고 글은 기기 글자 크기를 따르지 않는다. 그래서 어두운 모양 · 가장 큰 글자에서도 같은 그림이다. 표식은 그림 파일이나 글꼴이 아니라 상자 셋이다(`src/ui/faceMark.ts`의 숫자는 아이콘 스크립트와 같다).
- iOS: 공유 창의 url 자리를 그림 파일이 쓰므로 웹 주소는 글 끝에 붙인다(`cardShareContent`). 공유가 끝나면(닫아도) 찍은 임시 파일을 지운다.
- 그림을 못 만들면(찍기 실패, 3초 넘김) 예전처럼 글만 공유한다. 그림을 넣은 창이 열리지 못하면 글만으로 한 번 더 연다. 어느 길이든 끝나면 버튼이 다시 눌린다(`shareWithCard`). 3초를 넘겨 늦게 온 파일도 지운다.
- 안드로이드: React Native의 `Share`가 파일을 받지 않아 찍지 않고 예전처럼 글만 공유한다. 그림 공유는 안드로이드를 낼 때 다시 본다.
- 결과 공유의 사용 기록은 예전 그대로 `share_click` · `share_done`(`completed`는 같은 규칙)만 보낸다. 그림을 붙였는지는 싣지 않는다.
- 공유 창의 「이미지 저장」은 앱 `Info.plist`에 사진 보관함 쓰기 문구(`NSPhotoLibraryAddUsageDescription`, `src/share.ts`의 `PHOTO_ADD_TEXT`, 기기 언어가 한국어가 아니면 `PHOTO_ADD_TEXT_EN`)가 있어야 나온다. 문구가 없던 빌드에서는 그 칸이 아예 없었다(2026-12-08 시뮬레이터). 누르면 iOS가 한 번 「사진 보관함에 추가」를 묻고, 허용하면 그 PNG가 사진에 들어간다. 앱은 사진을 읽지 않는다(읽기 문구 없음).
- 왜 이 모듈인가: Expo SDK 58 문서가 `react-native-view-shot`(6.1.1)을 화면 찍기로 안내한다. `expo-sharing`은 파일 하나만 넘기고 글 · 주소를 같이 넘길 수 없으며, 닫았는지(`completed`)도 알려 주지 않아 쓰지 않았다. iOS의 React Native `Share`는 `file://` 주소를 그대로 공유 항목으로 넘긴다.

## 안드로이드 뒤로 가기

화면 쌓기(native stack)와 탭의 기본 동작이다. 문제 · 단어 카드에서 뒤로 가기를 누르면 판을 시작한 탭으로 돌아간다(판은 저장돼 있다. 「닫기」는 늘 퀴즈 탭의 홈이다). 단어장 탭에서 누르면 퀴즈 탭, 퀴즈 탭에서 누르면 앱을 떠난다. 안드로이드에서는 아직 돌려 보지 않았다.

## 안드로이드 권한

`app.config.ts`가 `android.blockedPermissions`(`src/androidPermissions.ts`의 `BLOCKED_PERMISSIONS`)로 앱이 쓰지 않는 권한을 합친 매니페스트에서 뺀다. 2026-11-27 빌드에서 확인한 출처:

- `com.google.android.gms.permission.AD_ID`: 막지 않는다. 광고가 늘 들어가고 광고 SDK가 이 권한으로 광고 ID를 읽는다(광고 플러그인이 더한다). 광고가 늘 들어간 뒤의 안드로이드 빌드는 아직 만들어 보지 않았다.
- `READ_EXTERNAL_STORAGE` · `WRITE_EXTERNAL_STORAGE` · `SYSTEM_ALERT_WINDOW`: `expo prebuild` 템플릿의 앱 매니페스트. `SYSTEM_ALERT_WINDOW`는 릴리스에서 빠지지만 디버그 빌드에는 React Native의 디버그 매니페스트가 다시 넣는다.
- `com.google.android.c2dm.permission.RECEIVE`(와 `WAKE_LOCK` 일부): `expo-notifications` → `firebase-messaging:25.0.1`. `WAKE_LOCK`은 남긴다.
- `BIND_GET_INSTALL_REFERRER_SERVICE`: `expo-notifications`의 의존 `expo-application` → `installreferrer:2.2`.
- 런처 배지 권한 열여섯 개(`READ_APP_BADGE`, 삼성 · HTC · 소니 · 화웨이 · OPPO 등): `expo-notifications` → `ShortcutBadger:1.1.22`.
- 디버그에만 있는 `ACCESS_LOCAL_NETWORK` · `CHANGE_WIFI_MULTICAST_STATE`는 건드리지 않는다.

광고가 기본으로 빠져 있던 때(2026-11-27)의 릴리스 합친 매니페스트 권한: 전 29개 → 후 7개(`INTERNET`, `ACCESS_NETWORK_STATE`, `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `VIBRATE`, `WAKE_LOCK`, 앱 내부 수신기 권한). 디버그: 31개 → 10개.
푸시: 코드는 푸시 토큰을 요청하지 않는다. `FirebaseMessagingService` · `FirebaseInstanceIdReceiver` · `FirebaseInitProvider`는 라이브러리 때문에 매니페스트에 남지만, 앱을 켜면 「FirebaseApp initialization unsuccessful」(설정 파일 없음)로 시작하지 못한다. 앱을 켰을 때 구글 · 파이어베이스로 가는 네트워크 요청이 있는지는 목적지까지 확인하지 못했다(앱 UID가 와이파이로 보낸 양이 설치 뒤 556바이트 · 4패킷이었고 열린 소켓은 모두 로컬 주소였다. 에뮬레이터 `-tcpdump` 파일이 쓸 만하지 않았다).

## 광고 (안드로이드 확인, 웹이 배너를 켜던 때)

광고가 아직 빌드 선택 사항이고 웹이 브릿지로 배너를 켜던 때(2026-11-27)의 기록이다. 광고가 늘 들어간 지금의 안드로이드 빌드는 아직 만들어 보지 않았다. 시험용 앱 아이디와 `expo.autolinking.exclude`를 비운 빌드에서 구글 시험 배너가 웹뷰 아래에 떴고, 오프라인 화면에서 사라졌다가 돌아오면 다시 떴고, 동의 창은 뜨지 않았다(한국 같은 곳 기대와 같다). 다만 첫 빌드는 「`RNGoogleMobileAdsModule` could not be found」로 광고가 안 켜졌다. 라이브러리 17.4.0은 안드로이드 모듈을 옛 모듈(`isTurboModule=false`)로 등록하고 React Native 0.88은 `useTurboModuleInterop`을 기본으로 끄므로 이것이 원인이라고 짐작했지만, `reactNativeReleaseLevel`을 `canary` · `stable` · 없음으로 바꿔 새로 빌드해도 모두 뜨고 앱 안에서 읽은 그 플래그도 모두 참이어서 짐작이 틀렸다. 같은 설정의 새 빌드에서 재현하지 못했고 원인은 모른다(처음 빌드의 부분 증분 빌드 상태일 수 있다. 증거 없음). 그래서 빌드 설정은 바꾸지 않았다. 그때는 광고 라이브러리를 가져오기 전에 네이티브 모듈이 등록돼 있는지 보고 없으면 광고를 껐다. 광고가 늘 들어가는 지금은 그 검사를 두지 않는다(모듈은 늘 링크된다). 안드로이드에서 같은 오류가 다시 나면 앱이 시작할 때 죽을 수 있으니, 안드로이드를 낼 때 먼저 확인한다.

## 광고 (iOS 확인)

결과 화면 배너의 확인은 이 작업의 시뮬레이터 기록(`../docs/device-checklist.md`의 D27 · D28 · D29 · D30)에 있다. 아래는 웹이 배너를 켜던 때(2026-11-28)의 기록이다. 구글 시험용 앱 아이디와 시험 배너 단위 아이디로 만든 iOS 릴리스 빌드(시뮬레이터, 2026-11-28)에서 홈이 뜬 뒤 영어 동의 안내 창(「Our app wants to stay free for you」 · 「Continue」)이 먼저 떴고, 「Continue」를 누르자 추적 허용 시스템 창이 떴다(앱이 정한 한국어 이유 문장이 붙는다). 「Allow」 뒤 구글 시험 배너(「AdMob Adaptive Banner」 · 「Test mode」)가 웹뷰 아래, 홈 표시줄 위에 떴다. 앞 창은 구글 동의 도구가 띄우는 것으로 보이며 이 저장소 코드가 만든 창이 아니다. 광고 빌드의 `Info.plist`에는 `GADApplicationIdentifier`, 추적 문구, `SKAdNetworkItems`(구글 식별자 하나)가 들어 있고 AdSupport · AppTrackingTransparency를 링크한다. 기본 빌드의 바이너리에는 이 둘이 없다. 「Ask App Not to Track」 뒤에도 배너가 떴다(이전 점검, 디버그 빌드). 비맞춤 요청으로 갔는지는 네이티브 로그로 보지 못했다.

## 확인하지 못한 것

David가 TestFlight 빌드를 진짜 아이폰에서 열어 봤다(2026-12-10에 알려 옴. 항목별 기록은 없다). 안드로이드 에뮬레이터(안드로이드 13)에서는 광고 없는 기본 빌드와 광고 빌드를 디버그로 돌려 봤다(2026-11-27). 기본 빌드의 릴리스 APK에는 광고 SDK 클래스가 없었다. iOS는 iPhone 18 Pro 시뮬레이터(iOS 27.2, Xcode 27.2)에서 기본 빌드를 디버그와 릴리스로, 광고 빌드를 디버그와 릴리스로 돌려 봤다(2026-11-28, AI가 화면을 조작했다). 그때의 결과는 커밋 `9a37e60`의 `../docs/device-checklist.md`에 있다. 지금의 네이티브 앱은 `yk-agent` 시뮬레이터(iPhone 17 · iOS 27.2)에서 돌렸고(2026-12-02), 그 결과가 지금의 `../docs/device-checklist.md`다. 광고를 넣은 첫 빌드는 스토어에 내기 전에 반드시 진짜 폰에서 먼저 돌려 본다.

확인한 것은 타입 검사, 순수 모듈 시험, Metro 번들 만들기(`npx expo export`), `expo-doctor`, 저장소 밖 복사본에서의 `expo prebuild`, 그리고 안드로이드 에뮬레이터와 iOS 시뮬레이터에서의 빌드 실행이다. 아래와 `../docs/device-checklist.md`의 표가 같은 목록이다.
아래는 모두 사람이 폰에서 봐야 한다.

- 한 판 흐름이 진짜 폰에서 도는지, 첫 화면까지 걸리는 시간. 시뮬레이터(`yk-agent`, iPhone 17 · iOS 27.2)에서는 `e2e/round.yaml` · `e2e/wordbook.yaml` · `e2e/consent.yaml`이 돈다.
- 결과 카드 공유: iOS 시뮬레이터에서 공유 창 머리에 PNG 그림이 붙고, 「이미지 저장」 → 권한 창(한국어 이유 문장) → 허용 → 사진 보관함에 1080 x 1350 PNG가 들어가고 앱은 결과 화면 그대로인 것까지 봤다(2026-12-08). 진짜 폰 · 안드로이드 · 받는 쪽 앱(카카오톡 · 인스타그램)에서 어떻게 보이는지는 아직이다.
- 단어 화면의 출처 줄 · 「공유하기」: iOS 시뮬레이터에서 출처 줄이 사파리를 열고 「공유하기」가 공유 창(글 「단어: 뜻」과 웹 단어 페이지 주소)을 여는 것까지 봤다(2026-12-08). 진짜 폰 · 안드로이드는 아직이다.
- 알림: 권한 창이 뜨는지, 월요일 9시쯤에 실제로 오는지(안드로이드는 정확한 시각이 아니라 한 시간까지 늦을 수 있다), 다시 눌러도 하나뿐인지, 끄면 안 오는지, 기기 설정에서 껐을 때 알림 줄이 안내 글로 바뀌는지, 안드로이드 13 이상에서 권한 창이 채널을 만든 뒤 뜨는지, 알림을 누르면 앱이 열리는지, 없는 예약을 `cancel`해도 오류가 없는지.
- 공유 창, 진동. 안드로이드는 공유 창을 닫아도 `completed: true`가 온다(RN이 닫음을 알려 주지 않는다).
- 광고: 배너가 뜨는지(SDK 초기화 뒤), 동의창과 추적창 순서, 거부 뒤 비맞춤 요청, 숨길 때 자리가 사라지는지, 안전 영역. 안드로이드 에뮬레이터와 iOS 시뮬레이터에서 시험용 아이디로 배너가 뜨는 것, iOS 시뮬레이터에서 진짜 아이디 빌드가 시험 광고를 받는 것까지만 봤다.
- 노치와 홈 표시줄 아래로 내용이 들어가지 않는지(시뮬레이터 스크린샷으로는 봤다).

## 일부러 아직 안 한 것

- 알림 누르면 특정 화면 열기(딥링크), 알림 문구 바꾸기, 요일 · 시각 고르기. 서버 푸시.
- OTA 업데이트. (EAS 빌드와 TestFlight 제출은 iOS `production`만 돌렸다. 처음은 2026-12-04이고, 1.0.0(빌드 7)을 2026-12-11에 심사에 냈다. 결과는 아직 없다(`docs/release.md`). `preview` · 안드로이드는 아직이다.)
- 배포 빌드에서 `http://` 주소 열기. iOS와 안드로이드는 기본으로 평문 http를 막는다. 개발 · 시뮬레이터 빌드는 `http://localhost`만 연다(iOS 템플릿의 `NSAllowsLocalNetworking`. 시뮬레이터 Release 빌드에서 로컬 서버를 연 것을 확인했다).
