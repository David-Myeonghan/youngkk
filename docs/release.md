# 출시 순서 (남은 일)

> TL;DR: 코드와 설정은 준비됐다. 앱 식별자 `dev.mydav.mwonmal`은 `app/eas.json`에 들어 있다. 남은 것은 주인의 계정이 필요한 일이다. 아래 순서대로 가면 된다. 「사람」은 손으로 하는 일, 「명령」은 터미널에서 돌리는 일, 「확인」은 이미 된 것을 보기만 하는 일이다. 스토어 빌드는 자리표시 값이 남거나 꾸러미 단어가 80개보다 적으면 설정을 읽는 단계에서 멈춘다.

상태: 초안(2026-11-25, AI가 씀). David 확인 전.

## 누가 무엇을 확인했나 (먼저 읽는다)

확인한 것(이 맥, 2026-11-25): 단위 테스트, 타입 검사, `expo config` 네 가지 모드, `expo export`(두 OS), `expo prebuild`(저장소 밖 복사본, 두 OS), `expo-doctor`, 웹 빌드, 로컬 Worker(`wrangler dev`)에서 `/privacy/`가 정적 파일로 가고 앱과 `/api/*`가 그대로인 것, Playwright e2e.

아무도 확인하지 않은 것:

- David가 이전 TestFlight 빌드들을 진짜 아이폰에서 열어 봤다(2026-12-10에 알려 옴). 항목별 기록은 `docs/device-checklist.md`에 아직 옮기지 않았다. 지금의 네이티브 앱은 iOS 시뮬레이터(`yk-agent`, iPhone 17 · iOS 27.2)에서 릴리스 빌드로 돌려 봤다(2026-11-30 ~ 12-02, AI가 화면을 조작했다). `docs/device-checklist.md`가 그 결과다. 안드로이드는 웹뷰 껍데기 때(2026-11-27) 에뮬레이터에서 돌린 것이 마지막이고, 네이티브 앱은 안드로이드에서 돌려 보지 않았다. 시뮬레이터는 진동 · 알림이 실제로 오는 것 · 망 변화 · 메일 · 전화 넘기기 · 회전 · 실제 서명 · 광고 채우기를 보여 주지 못한다.
- 그 뒤 스토어 빌드(2026-12-08 ~ 12-10): 빌드 번호 3 · 4 · 5 · 6을 TestFlight에 올렸다(6은 맞힌 단어 빼기, 결과 화면 알림 줄 빼기, 단어 91개). 여기까지는 버전 0.1.0이다. 2026-12-10에 앱 버전을 1.0.0으로 올렸다. App Store Connect의 심사용 버전 칸과 빌드 버전이 같아야 그 빌드를 고를 수 있고, 0.x 번호는 베타로 읽힐 수 있어서다(지침 2.2). 심사에는 1.0.0의 가장 최근 빌드를 고른다. 빌드 7(1.0.0)은 2026-12-10에 `main`의 `5ef455f`(이름을 「모래」로 바꾼 PR #67을 합친 커밋)에서 만들어 TestFlight에 올렸고, 심사에 낸 것이 이 빌드다. David가 이 빌드를 본인 폰에서 돌려 봤는지는 기록이 없다.
- 첫 iOS 스토어 빌드와 제출(2026-12-04): `eas build --profile production --platform ios`가 클라우드에서 끝났다(버전 0.1.0, 빌드 번호 2). 광고 아이디는 Expo의 `production` 환경 변수에서 합쳐졌고 검사를 통과했다. 인증서와 프로비저닝 프로필은 그 빌드가 만들었다. `eas submit`으로 App Store Connect 앱(`ascAppId` 6842565038)의 TestFlight에 올렸다. Google Play 계정으로는 로그인한 적이 없고, EAS 안드로이드 빌드는 돌려 본 적이 없다. 안드로이드는 이 맥에서 Gradle로 디버그와 릴리스(디버그 키 서명) 빌드를 했다(2026-11-27). iOS 시뮬레이터 빌드는 이 맥에서 `expo prebuild` · CocoaPods · `xcodebuild`로 만든다.
- 웹 배포는 2026-11-29에 처음 성공했다(원격 마이그레이션과 Worker 올리기까지, `docs/adr/0004-one-worker-hosting.md`). staging Worker는 배포가 붙인 커스텀 도메인 `https://mwonmal-staging.mydav.dev`로 열린다(2026-11-30). 실서버도 `main` 배포가 붙인 `https://mwonmal.mydav.dev`로 열린다. 2026-12-02에 `/api/health`가 `ok`, `/privacy/` · `/support/`가 200인 것을 봤다(아래 2단계 7 · 8번). `STATS_TOKEN`은 저장소 비밀값으로 넣었다(2026-11-28). D1은 만들었고 `database_id`도 넣었다(2026-11-29).
- 스토어 양식(`docs/store/`)의 이름 · 부제 · 홍보 문구 · 설명 · 키워드 · URL · 카테고리 · 연령 등급 답 · 스크린샷은 2026-12-10에 `eas metadata:push`로 App Store Connect에 넣었다(EAS에 저장된 App Store Connect API 키를 쓴다). 그 설정 파일과 스크린샷은 단어 내용이 보여서 이 저장소 밖에 둔다. 개인정보 답(`app-privacy.md`)은 David가 2026-12-11에 App Store Connect 화면에서 넣고 게시했다(API 키로는 넣을 수 없는 칸이다). 같은 날 빌드 선택(1.0.0의 7), 가격(무료), 판매 국가(한국), 콘텐츠 권한, 심사 메모(`review-notes.md`) · 연락처, 저작권을 App Store Connect API로 넣었다(같은 API 키). 연락처의 이름 · 전화번호와 저작권의 이름은 이 저장소에 적지 않는다.
- 심사 제출(2026-12-11 00:55, 한국 시각): 버전 1.0.0(빌드 7)을 App Review에 냈다. David 지시로 AI가 App Store Connect API로 보냈고, 승인되면 자동으로 출시된다(`AFTER_APPROVAL`). 2026-12-11에 지침 2.1로 거절됐다(심사관이 추적 허용 요청을 찾지 못함, `docs/decisions.md` 12-12 줄). 빌드 8(창 없이 끝난 요청을 다시 묻는다)과 실기기 녹화로 다시 내기로 했고, 이유 문장을 고친 빌드 9를 거쳐 「이렇게도 써요」를 더한 빌드 10(2026-12-13, 커밋 802a650)으로 다시 냈다. 2026-12-13 20:10(한국 시각) David가 실기기(아이폰)로 TestFlight 설치부터 찍은 녹화(86초)를 심사 첨부로 올리고, 메모를 새 문단으로 바꾸고, 빌드를 10으로 바꾼 뒤 App Store Connect API로 다시 냈다(거절된 항목에 `resolved: true` → 같은 제출 묶음에 `submitted: true`, 상태 `WAITING_FOR_REVIEW`). 거절 메시지에 답장하라는 요청은 지키지 못했다: Apple 도움말대로 답장은 다시 제출할 때까지만 되는데 API로 먼저 다시 냈다. 그래서 심사 메모 첫 문단에 2.1 요청에 대한 답과 녹화 첨부를 적었다(`docs/store/review-notes.md`).
- 출시(2026-12-14 21:08, 한국 시각): 1.0.0(빌드 10)이 승인돼 자동으로 나왔다(App Store Connect 상태 `READY_FOR_SALE`, 제출 `COMPLETE`). 판매 국가는 한국뿐이라 다른 나라 스토어 조회에는 나오지 않는다. 그 뒤 웹 소개 페이지의 스토어 링크와 Safari 스마트 앱 배너를 켰다(`web/server/landing.ts`의 `APP_STORE.live`). AdMob의 `app-ads.txt`는 스토어의 마케팅 URL(`https://mydav.dev/`) 루트에 있고 게시자 번호가 맞는 것을 봤다(2026-12-16). AdMob 화면에서 앱을 App Store에 잇는 일은 「사람」이 한다.
- 1.0.1 제출(2026-12-24 20:39, 한국 시각): `main`의 `73e9962`(#86)에서 빌드 12를 만들어 App Review에 냈다(`WAITING_FOR_REVIEW`, 승인되면 자동 출시). 실험 여럿을 한 판에 싣고(#83 · #84 · #85), 결과 화면 버튼 글 · 등급 문구 실험(`share-label` · `result-copy`)을 담은 버전이다. 두 flag는 출시 때까지 모두 A다. 그달 Expo 무료 iOS 클라우드 빌드를 다 써서(「This account has used its iOS builds from the Free plan this month」) 이 맥에서 `eas build --local`로 만들었다(아래 8단계 3번). 심사 메모는 새 첫 문단(VERSION 1.0.1)으로 바꿨고(읽어 확인 3,928바이트, 같음), 1.0.0의 녹화는 새 버전으로 넘어오지 않아 다시 첨부했다. 새 소식은 `docs/store/listing.ko.md`의 1.0.1 글이다.
- 1.0.1 출시(2026-12-25 15:48, 한국 시각): App Review를 통과해 `READY_FOR_SALE`이 됐다(14:48에 `IN_REVIEW`). 15:49에 관리 API(`PUT /api/admin/flags`)로 `share-label` · `result-copy`를 반반(split)으로 바꿨다. `/api/flags`가 세 실험 모두 split을 돌려주는 것을 봤다(`funny-wrong-2` · `share-label-1` · `result-copy-1`).
- 1.0.2 제출(2026-12-30 12:02, 한국 시각): `main`의 `17352d5`(#92)에서 빌드 13을 만들어 App Review에 냈다(`WAITING_FOR_REVIEW`, 승인되면 자동 출시). 맞음 · 틀림 표시와 꺾쇠를 같은 굵기로 그리고, 목록이 아래 버튼 밑으로 이어질 때 경계선을 긋는 #90을 담은 버전이다. 그달 무료 iOS 클라우드 빌드가 아직 없어 이 맥에서 `eas build --local`로 만들었다(8단계 3번). 올리기 전에 ipa의 `Info.plist`에서 버전 1.0.2 · 빌드 13 · 식별자, 광고 앱 아이디가 시험용이 아닌 것을 봤다. 심사 연락처는 1.0.1에서 그대로 넘어왔다. 심사 메모는 새 첫 문단(VERSION 1.0.2)으로 바꿨고(읽어 확인 3,946바이트, 같음), 1.0.0 빌드 10의 녹화는 새 버전으로 넘어오지 않아 다시 첨부했다. 새 소식은 `docs/store/listing.ko.md`의 1.0.2 글이다.
- 실서버와 staging에 단어가 86개씩 게시돼 있다(2026-12-03 `/words.ko-KR.json`). 스토어 빌드는 꾸러미 단어 80개가 필요하다(3단계).

이 문서의 명령 가운데 돌려 본 것은 `gh secret set STATS_TOKEN`(2026-11-28), `gh workflow run d1-create`(2026-11-29), 그리고 2026-12-04의 `eas init` · `eas env:set` · `eas build --profile production --platform ios` · `eas submit --platform ios`, 2026-12-24의 `eas build --local --profile production --platform ios`(빌드 12, 이 맥) · `eas submit --path`다. 나머지(`eas device:create`, 안드로이드 빌드 · 제출 등)는 돌려 보지 않았다. 그 밖에 이 맥에서 돌린 것은 `expo config`, `expo prebuild`, `expo export`, 테스트다.

명령이 보는 환경(eas-cli 27.11.0 소스를 읽은 것이고 돌려 보지는 않았다): `eas build`는 프로필의 `env`를 설정 읽기에 합치고 빌드 서버에도 준다. `eas submit`은 프로필의 `env` 없이 `app.config.ts`를 읽는다. `eas device:create`와 `eas env:*`도 프로필의 `env` 없이 설정을 읽는다(`env:*`는 2026-12-04에 실제로 「EAS project not configured」로 멈췄다). 그래서 이 명령들 앞에는 필요한 변수를 직접 붙인다(6단계 1번, 7단계 2번, 8단계 3번, 9단계 2번). `eas init`, `expo config`, `expo prebuild`도 프로필 `env`를 읽는다고 보지 않는다. `eas init`은 프로젝트 아이디를 만드는 명령이라 그 값이 없어도 된다. 나머지는 변수를 앞에 붙여 적었다.

읽은 공식 문서(2026-11-25, 내용은 바뀔 수 있다):

- EAS 설정 파일: https://docs.expo.dev/eas/json/ · 앱 버전: https://docs.expo.dev/build-reference/app-versions/ · 환경 변수: https://docs.expo.dev/eas/environment-variables/usage/
- 내부 배포: https://docs.expo.dev/build/internal-distribution/ · iOS 제출: https://docs.expo.dev/submit/ios/ · 안드로이드 제출: https://docs.expo.dev/submit/android/
- Play 신규 개인 계정 비공개 테스트: https://support.google.com/googleplay/android-developer/answer/14151465

## 1. 앱 식별자와 도메인을 정한다

- 식별자는 정해졌다: `dev.mydav.mwonmal`(2026-12-01). `app/eas.json`의 `preview`와 `production` `env`에 `APP_IDENTIFIER`로 들어 있다. 두 스토어에 올린 뒤에는 바꿀 수 없다. 스토어 빌드가 이 값의 모양을 검사한다(영문 소문자와 숫자로 된 마디를 점으로 이은 두 마디 이상). `development`와 시뮬레이터 빌드는 자리표시 `app.example.youngkk`를 그대로 쓴다.
- 도메인은 정해졌다: `mwonmal.mydav.dev`(도메인 `mydav.dev`는 Cloudflare에 등록돼 있고 DNS도 Cloudflare에 있다). 웹 주소는 `https://mwonmal.mydav.dev`다. 스토어 빌드는 `*.workers.dev`, `localhost`, IP 주소를 열지 않는다. 설치된 앱 안의 주소는 바꿀 수 없기 때문이다. 한글 도메인이면 punycode(`xn--…`)로 적는다. 앱이 주소를 읽는 함수(`originOf`)는 영문 소문자 · 숫자 · `-` · `.`만 받고, `모래.kr`이나 `my_quiz.example.com`은 읽지 못해 앱이 켜지자마자 죽기 때문이다(`xn--bj0bj22bn7n.kr` 모양은 읽는 것을 확인했다). 스토어 빌드 검사도 같은 함수로 막는다.
- 「사람」 앱 이름 상표(KIPRIS)를 확인한다(`docs/decisions.md`의 「아직 안 정한 것」).

이 단계에서 남은 것은 상표 확인뿐이다. 식별자와 도메인은 정해졌다.

## 2. 웹을 배포한다

순서는 `.github/workflows/deploy.yml`이 정한다. 잡이 둘이다.

- `staging`(어느 브랜치든): `npm ci` → 문의처 확인 → `npm run check` → 빌드(한 번) → 빌드 결과를 워크플로 아티팩트로 넘김 → staging에 올릴 작업 폴더의 정적 파일 규칙(`.open-next/assets/_headers`)에만 `X-Robots-Tag: noindex, nofollow` 더하기(`web/smoke/noindex-assets.ts`) → staging D1(`youngkk-staging`) 찾기, 없으면 만들기(`--location apac`) → 마이그레이션 → staging Worker(`youngkk-staging`)에 올리기(도메인 `mwonmal-staging.mydav.dev`도 이때 붙는다. 통계 토큰은 실행마다 새로 만든다. 관리 토큰은 저장소 비밀값 `STAGING_ADMIN_TOKEN`이 있으면 그것, 없으면 실행마다 새로 만든다) → 이번 실행의 토큰으로 `/api/stats`가 200을 줄 때까지(새로 올린 판만 그 토큰을 안다) 모두 합쳐 최대 180초 → 확인 목록(`web/smoke/run.ts --noindex`). 확인 목록은 관리 토큰으로 시험 단어 `smoke-fixture`를 넣고 게시해 `/words.ko-KR.json`(캐시 때문에 최대 75초 기다린다)과 `/w/smoke-fixture`에서 본 뒤, 같은 말이 `409 DUPLICATE`로 막히는지 보고 내린다. 단어 페이지를 두 번 불러 받은 `x-yk-cache` 값을 `SMOKE info edge-cache <첫째>/<둘째>`로 적는다(판정에는 쓰지 않는다). `--noindex`이므로 `/`, 정적 파일 `/config.ko-KR.json`, 단어 페이지의 두 응답에 `X-Robots-Tag: noindex, nofollow`가 있어야 통과한다.
- `production`(`main`에서만, `staging`이 통과해야): `npm ci` → D1 확인 → `staging`이 넘긴 빌드 받기 → 마이그레이션 → 올리기(도메인 `mwonmal.mydav.dev`도 이때 붙는다) → 실서버 `/`의 응답에 받은 빌드의 빌드 아이디(`.open-next/assets/BUILD_ID`, Next가 빌드마다 새로 만들어 화면 HTML에 싣는다)가 나올 때까지 기다리기(`scripts/ci/wait-until.sh`, 요청마다 5초, 모두 합쳐 최대 300초. 옛 판도 200을 주므로 200만으로는 새 판인지 모른다. 도메인을 처음 붙일 때는 DNS와 인증서가 생기는 시간도 여기 든다) → 읽기만 하는 확인 목록(`web/smoke/run.ts --read-only`). 다시 빌드하지 않는다. 읽기만 하는 확인 목록은 쓰는 확인(이벤트 보내기, 그것을 세는 통계, 관리 흐름 전부)을 돌리지 않고 나머지(health, `/`와 캐시 머리말, 설정, 단어 응답 모양, 개인정보 · 지원 페이지, 없는 주소 · 없는 정적 파일 · 없는 API · 없는 단어의 404, 깨진 주소의 400)를 본다. `/`와 정적 파일에 `noindex`가 없는 것도 본다.

두 Worker의 주소는 `web/wrangler.jsonc`의 `routes`에 적은 커스텀 도메인(`custom_domain: true`) 하나씩이다. 워크플로는 주소를 따로 적지 않고 `web/smoke/base-url.ts`로 거기서 읽는다. 두 Worker 모두 `workers.dev` 주소를 꺼 두었다. 그래도 wrangler 출력에 `workers.dev` 주소가 나오면 `scripts/ci/wrangler-quiet.sh`가 하위 도메인 칸을 가린다. staging은 검색에 잡히지 않게 `NOINDEX: "1"`(`env.staging.vars`)로 Worker의 모든 응답에, 위의 `_headers` 규칙으로 정적 파일에 `X-Robots-Tag: noindex, nofollow`를 단다. 실서버로 넘기는 빌드는 그 규칙을 더하기 전에 아티팩트로 올리므로 실서버에는 실리지 않는다.

실서버 확인(기다리기 또는 읽기만 하는 확인 목록)이 실패하면 잡이 빨갛게 끝난다. 이때 새 판은 이미 올라가 있다. 로그의 `::error::` 줄과 `SMOKE FAIL` 줄이 무엇이 틀렸는지 말한다. 되돌릴지는 사람이 정한다. 되돌리려면 `web/`에서 `npx wrangler rollback`을 돌린다(바로 앞 판으로 돌아간다). D1 마이그레이션은 되돌리지 않는다. staging의 DB 아이디는 저장소에 넣지 않는다(`web/wrangler.jsonc`의 `env.staging`은 자리 표시이고 실행 때만 바꾼다). 웹과 앱은 따로 배포된다. 방침 페이지는 웹에 들어 있으므로 문의처를 먼저 채운다. 문의처가 자리표시이거나 비어 있으면 배포가 `::error::`로 멈춘다.

1. 개인정보 문의처는 `privacy@mydav.dev`로 정해져 `tools/privacy/contact.ts`의 `PRIVACY_CONTACT`에 들어 있다. `docs/privacy.md`와 `web/public/privacy/index.html`도 이 값으로 다시 만들었다(`npm run privacy`). 값을 바꿀 때는 `contact.ts`를 고치고 `npm run privacy`, `npm test`를 돌린 뒤 PR로 합친다. 둘이 어긋나면 `tools/privacy/privacy.test.ts`가 실패한다. 개인 이메일이나 전화번호를 넣지 않는다.
   「사람」 이 주소는 도메인에 Email Routing을 켜야 메일을 받는다(2026-12-11에 읽은 설정: 켜져 있고, 두 주소가 확인된 받을 곳으로 전달되게 되어 있다. 보통 메일함에서 보낸 메일이 닿는 것은 아직 보지 못했다. `docs/store/listing.ko.md`의 지원 URL 줄). Cloudflare 대시보드의 `mydav.dev` > Email > Email Routing에서 `privacy@mydav.dev`와 `support@mydav.dev`(지원 페이지 `/support/`가 안내하는 문의처) 두 주소와 받을 곳(destination)을 추가한다. 코드로 할 수 없어서 직접 한다. 켜기 전에는 두 주소로 온 메일이 닿지 않는다.
2. 「사람」 Cloudflare 계정 이름을 한 번 본다. 이제 배포 로그는 `*.workers.dev` 주소의 하위 도메인 칸을 가리고(`scripts/ci/wrangler-quiet.sh`), 실서버 Worker의 `workers.dev` 주소는 꺼 두었다(`web/wrangler.jsonc`의 `workers_dev: false`, `preview_urls: false`). staging Worker(`youngkk-staging`)도 `workers.dev` 주소를 끄고 커스텀 도메인만 쓴다. 확인 단계도 그 도메인을 쓴다. 그래서 이 확인은 더는 배포를 막는 일이 아니다. 그래도 대시보드에서 계정 이름이나 `workers.dev` 하위 도메인에 실제 이름이나 이메일이 들어 있지 않은지 한 번 보는 것이 좋다.
3. 「사람」 저장소 비밀값을 확인한다: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`(배포와 D1 만들기가 쓴다).
   ```
   gh secret list
   ```
   성공하면: 두 이름이 목록에 있다.
4. 「명령」 통계 비밀값 `STATS_TOKEN`을 만든다. 긴 무작위 값이어야 한다.
   ```
   openssl rand -base64 32 | gh secret set STATS_TOKEN
   ```
   성공하면: `gh secret list`에 `STATS_TOKEN`이 보인다. 값은 화면에 나오지 않는다. 안 만들면 `/api/stats`는 401이다.
5. 「명령」 D1을 만든다(한 번만).
   ```
   gh workflow run d1-create
   gh run watch
   ```
   성공하면: 로그에 데이터베이스 UUID가 나온다. 이미 있으면 실패한다(정상).
   2026-11-29에 돌렸다. 데이터베이스 `yeongkk`가 APAC 지역에 만들어졌고, 로그에 계정 정보는 없었다. 다시 돌리면 「이미 있음」으로 실패한다.
   2026-12-02에 이름을 `youngkk`로 맞추면서 데이터베이스 `youngkk`(실서버)와 `youngkk-staging`(staging)을 새로 만들고 옛 데이터베이스들의 내용을 옮겼다. 이 워크플로가 만드는 이름도 `youngkk`라서 지금 돌리면 「이미 있음」으로 실패한다.
6. 「사람」 그 UUID를 `web/wrangler.jsonc`의 `database_id`에 넣고 PR로 합친다(자리표시 `00000000-0000-0000-0000-000000000000` 대신).
   성공하면: `deploy`가 합친 직후 자동으로 돌고 끝까지 초록이다(`web/**`가 바뀌면 돈다).
   2026-11-29에 넣었다. 2026-12-02에 새 데이터베이스 `youngkk`의 UUID로 바꿨다. 이 단계는 끝났다.
7. 도메인은 배포가 붙인다. 대시보드에서 손으로 붙이지 않는다. `web/wrangler.jsonc`의 `routes`에 커스텀 도메인(`custom_domain: true`)을 적어 두었고, `wrangler deploy`가 그것을 Worker에 붙이고 DNS 레코드와 인증서를 만든다. 배포용 API 토큰으로 붙일 수 있는 것은 2026-11-30에 staging(`mwonmal-staging.mydav.dev`)으로 확인했다. 올리기 출력에 `(custom domain)` 줄이 나왔고, DNS와 인증서는 몇 초 만에 준비됐다. 실서버 도메인은 이 설정이 `main`에서 처음 돌 때 붙는다. 그 실행의 「실서버에 새 판이 뜰 때까지 기다리기」가 최대 300초 기다린다.
   성공하면: 그 실행의 `production` 잡이 끝까지 초록이다. 대시보드의 `youngkk` → Settings → Domains & Routes에 `mwonmal.mydav.dev`가 보인다.
8. 「명령」 배포가 됐는지 본다.
   ```
   curl -s https://mwonmal.mydav.dev/api/health
   curl -sI https://mwonmal.mydav.dev/privacy/ | head -1
   ```
   성공하면: 첫 줄이 `ok`, 둘째가 `HTTP/2 200`이다. `https://mwonmal.mydav.dev/`이 퀴즈를 연다.

## 3. 단어를 채운다

게시된 단어가 0개이면 앱은 「아직 단어가 없어요」만 보여 준다. 이 상태로 심사에 내면 지침 4.2로 거절될 가능성이 매우 높다(`docs/store/review-notes.md`).

- 「사람」 단어를 `npm run word -- add <파일>`로 초안으로 넣고 `npm run word -- publish <아이디…>`로 게시한다(`README.md`의 「단어」). 서버 주소는 `YK_BASE=https://mwonmal.mydav.dev`, 토큰은 배포 비밀값 `ADMIN_TOKEN`과 같은 값을 `~/.config/youngkk/admin-token`에 둔다. 한 판은 10문제라 최소 10개가 필요하다. 스토어 빌드는 꾸러미 단어가 80개 이상이어야 한다(`app/src/releaseCheck.ts`의 `MIN_STORE_WORDS`). 2026-12-03에 실서버에 86개가 게시돼 있어 이 검사를 넘는다(`--min 80`으로 꾸러미 파일을 만들면 86개가 들어간다). 86에 딱 맞추지 않은 것은 단어 하나만 내려도 스토어 빌드가 막히지 않게 하려는 것이다. 지금은 여섯 개까지 내려도 된다(`docs/decisions.md` 12-03). 단어마다 서로 다른 사이트의 https 출처 주소 둘이 있어야 한다(`docs/word-criteria.md`).
  성공하면: `https://mwonmal.mydav.dev/words.ko-KR.json`과 `/w/<아이디>`에 단어가 60초 안에 보인다. Worker가 데이터 센터마다 60초씩 담아 두기 때문이다. 배포는 필요 없다.

## 4. 아이콘을 확인한다

1. 「사람」 아이콘은 `app/scripts/generate-assets.ts`가 도형으로 그린다(보라 바탕의 흰 얼굴 표식 「ㅇㅁㅇ」). 바꾸려면 스크립트를 고치고 `npm run assets -w app`으로 다시 뽑는다. 세 파일 `app/assets/icon.png`(1024x1024, 투명 없음), `app/assets/adaptive-icon.png`(투명 배경 앞 그림, 108dp 층의 가운데 66dp인 1024 기준 199 ~ 825 안), `app/assets/splash.png`(둥근 타일)를 덮어쓴다.
   성공하면: `npm test`의 `app/scripts/assets.test.ts`가 통과한다(크기 · 투명도와, 눈 · 입 자리의 픽셀 색).

## 5. Expo를 준비한다

1. 「사람」 Expo 계정을 만든다.
2. 「명령」
   ```
   cd app
   npx eas-cli login
   npx eas-cli init
   ```
   `eas init`은 프로젝트를 만들고 아이디를 알려 준다. 이 앱의 설정은 코드(`app.config.ts`)라서 파일에 자동으로 못 쓴다(`expo install`에서 같은 안내가 나왔다: 「Cannot automatically write to dynamic config」). 아이디만 받아 적는다.
   2026-12-04에 돌렸다. 프로젝트 아이디는 `31578e3b-f18b-44ac-96e5-8866295aecd3`이고 `app/eas.json`의 `preview` · `production`에 들어 있다. 이때 나오는 「Cannot automatically write to dynamic config … project:init command failed」는 아이디를 파일에 못 썼다는 뜻일 뿐, 프로젝트는 만들어졌다.
   성공하면: 프로젝트 UUID가 나온다.
3. 「확인」 `app/eas.json`의 `preview`와 `production` 프로필 `env`에는 필요한 값이 모두 들어 있다(아래). 손댈 것은 없다.
   ```json
   "production": {
     "distribution": "store",
     "autoIncrement": true,
     "env": {
       "APP_PROFILE": "production",
       "APP_IDENTIFIER": "dev.mydav.mwonmal",
       "EXPO_PUBLIC_WEB_URL": "https://mwonmal.mydav.dev",
       "EAS_PROJECT_ID": "31578e3b-f18b-44ac-96e5-8866295aecd3"
     }
   }
   ```
   `app/eas.json`의 `preview`와 `production`에는 `EXPO_PUBLIC_WEB_URL`이 이미 `https://mwonmal.mydav.dev`로 들어 있다. `preview`에는 같은 식별자와 `EAS_PROJECT_ID`도 이미 들어 있다. 검사는 `preview`에서 `workers.dev` 주소를 막지 않지만, Worker의 `workers.dev` 주소를 꺼 두었으니 쓸 수 있는 주소는 커스텀 도메인뿐이다. `APP_PROFILE`은 지우지 않는다. 지우면 `eas build`가 내 컴퓨터에서 설정을 읽을 때 검사가 안 돈다. (`EAS_BUILD_PROFILE`은 클라우드 빌드 서버에서만 생긴다. `eas build`가 내 컴퓨터에서 설정을 읽을 때는 프로필의 `env`가 합쳐진다. `eas submit`은 합치지 않는다. 출처: Expo 환경 변수 문서가 「빌트인 변수는 app.config.js를 로컬에서 평가할 때 없다」고 적는다. eas-cli 27.11.0 소스에서 `eas build`의 합치기와 `eas submit`의 합치지 않음을 읽었다. 돌려 보지는 않았다.)
4. 「명령」 내 컴퓨터에서 먼저 검사한다.
   ```
   cd app
   EAS_BUILD_PROFILE=production APP_IDENTIFIER=dev.mydav.mwonmal EXPO_PUBLIC_WEB_URL=https://mwonmal.mydav.dev EAS_PROJECT_ID=31578e3b-f18b-44ac-96e5-8866295aecd3 \
     npx expo config --type public
   ```
   성공하면: 설정이 출력된다. 실패하면 아래 「멈췄을 때」 표를 본다. 꾸러미 단어 파일을 아직 만들지 않았으면 단어 문제가 같이 나온다. 6단계 첫 줄의 `npm run words`를 먼저 돌린다. 광고 아이디는 Expo의 환경 변수에 있어서 이 명령에는 없다. 내 컴퓨터에서 광고 아이디 둘이 다 비어 있으면 검사는 그 줄만 클라우드 빌드 서버로 미룬다(`app/src/releaseCheck.ts`의 `adsCheckDeferred`).
5. 「사람」 Apple Developer 계정(유료)과 Google Play Console 계정이 필요하다. 첫 `eas build`가 인증서를 만들어 주겠다고 물을 때 Apple 계정으로 로그인한다.

## 6. preview 빌드 → 실기기 점검

1. 「명령」
   ```
   EXPO_PUBLIC_WEB_URL=https://mwonmal.mydav.dev npm run words -w app -- --min 80   # 저장소 루트에서. 꾸러미 단어 파일을 새로 만든다
   cd app
   EAS_PROJECT_ID=31578e3b-f18b-44ac-96e5-8866295aecd3 npx eas-cli device:create        # iPhone 등록(iOS 내부 배포는 기기를 등록해야 한다). 프로필의 env를 읽지 않아 아이디를 직접 붙인다
   npx eas-cli build --profile preview --platform all
   ```
   첫 줄은 `https://mwonmal.mydav.dev/words.ko-KR.json`을 받아 `app/assets/words.ko-KR.json`에 쓰고(파일의 `source`에 `https://mwonmal.mydav.dev`를 적는다) 단어 수와 SHA-256을 찍는다. 이 파일은 저장소에 넣지 않는다(`.gitignore`). 저장소 루트의 `.easignore`가 이 파일만 다시 넣어 `eas build`가 빌드 서버로 올린다. 파일이 없으면 번들 만들기가 `Unable to resolve "../../assets/words.ko-KR.json"`로 실패한다. `preview` 검사는 단어 수를 보지 않지만 출시와 같은 단어로 점검하려고 같은 명령을 쓴다. 단어가 80개가 안 되면 이 명령이 1로 끝나고 파일을 쓰지 않는다(3단계). 공개 단어 응답에 출처(`sources`)가 실린 서버(2026-12-08 이후 배포)에서 받아야 앱의 단어 화면에 「출처」 줄이 나온다. 그 전에 만든 꾸러미에는 출처가 없어 칸째 빠지므로, 스토어 빌드 전에 이 명령으로 다시 만든다.
   Expo 문서: iOS 내부 배포는 유료 Apple 계정과 기기 등록이 필요하고, 새 계정은 등록한 기기가 설치 가능해지기까지 24~72시간이 걸릴 수 있다. 안드로이드는 APK다.
   성공하면: 두 빌드가 끝나고 설치 주소와 QR이 나온다.
2. 「사람」 실제 iPhone 한 대와 안드로이드 폰 한 대에 설치한다.
3. 「사람」 `docs/device-checklist.md`의 표를 위에서 아래로 채운다. 광고 줄(D26~D31)은 시험용 광고 아이디 그대로인 `preview` 빌드로 본다(7단계).
   성공하면: 모든 줄에 결과가 적혀 있고, 「실패」가 없다.
   지금 표의 iOS 칸은 2026-12-02 `yk-agent` 시뮬레이터 점검의 결과이고, 안드로이드 칸은 모두 「미실시」다(네이티브 앱은 안드로이드에서 돌리지 않았다). 웹뷰 껍데기 때의 에뮬레이터(2026-11-27) · 시뮬레이터(2026-11-28) 결과는 커밋 `9a37e60`의 `docs/device-checklist.md`에 있다. 진짜 폰에서 꼭 다시 봐야 하는 줄은 진동(D13), 연결 끊김(D51, 시뮬레이터에서는 서버를 꺼서 갈음했다), 알림이 실제로 몇 시에 오는지(D34), iPad 호환 모드(D60), 제조사 알림 정책이다. iOS는 진짜 기기 한 대에서 같은 표를 다시 본다. 알림은 「월요일 오전 9시쯤, 안드로이드는 한 시간까지 늦을 수 있다」로 적는다. 정확한 알람 권한(`SCHEDULE_EXACT_ALARM` · `USE_EXACT_ALARM`)은 일부러 쓰지 않는다.

## 7. 광고 아이디

광고(결과 화면 배너 하나)는 늘 빌드에 들어 있다(`app/README.md`의 「광고」). 아이디를 비우면 Google 시험용 아이디로 빌드되고, 스토어 빌드(`production`)는 시험용 아이디가 남으면 멈춘다. 그래서 `preview`까지는 아이디 없이 돌려 보고, `production` 앞에 진짜 아이디를 넣는다.

1. 「사람」 AdMob에서 iOS 앱과 배너 단위를 만든다. 계정에 결제 정보를 넣어 확인을 끝내고, 개인정보 및 메시지에서 GDPR 메시지를 켠다(추적 창 앞의 IDFA 설명 화면은 켜지 않는다). 2026-12-02에 진짜 아이디로 만든 시뮬레이터 빌드에서는 그 설명 화면 없이 시스템 추적 창만 떴다(`docs/device-checklist.md` D61).
2. 「명령」 광고 아이디 둘을 Expo의 `production` 환경 변수로 넣는다(저장소에는 넣지 않는다). 1번에서 받은 아이디는 먼저 내 컴퓨터의 `~/.config/youngkk/admob-ios-app-id` · `~/.config/youngkk/admob-ios-banner-id`에 한 줄씩 적어 둔다(권한 600). 공개(plain text)로 둔다. Expo 문서는 앱 안에 들어가는 값을 공개로 보라고 하고, 숨김 설정도 앱에 들어가는 값은 지켜 주지 못한다고 적는다.
   ```
   cd app
   EAS_PROJECT_ID=31578e3b-f18b-44ac-96e5-8866295aecd3 npx eas-cli env:set production --name ADMOB_IOS_APP_ID --value "$(cat ~/.config/youngkk/admob-ios-app-id)" --visibility plaintext
   EAS_PROJECT_ID=31578e3b-f18b-44ac-96e5-8866295aecd3 npx eas-cli env:set production --name EXPO_PUBLIC_ADMOB_IOS_BANNER_ID --value "$(cat ~/.config/youngkk/admob-ios-banner-id)" --visibility plaintext
   EAS_PROJECT_ID=31578e3b-f18b-44ac-96e5-8866295aecd3 npx eas-cli env:list production
   ```
   `eas env:*` 명령은 프로필의 `env`를 읽지 않아서 프로젝트 아이디를 앞에 붙인다. 안 붙이면 「EAS project not configured」로 멈춘다(2026-12-04에 겪었다). `eas init`을 다시 돌리지 않는다.
   `eas build --profile production`은 `distribution: store`라서 Expo의 `production` 환경을 읽는다(eas-cli 27.11.0 `build/evaluateConfigWithEnvVarsAsync.js`). 다만 내 컴퓨터에서 설정을 처음 읽을 때는 그 변수가 아직 합쳐지지 않아, 검사가 광고 줄만 미루고 두 번째 읽기와 빌드 서버(`EAS_BUILD=true`)에서 본다. 안드로이드를 낼 때는 `ADMOB_ANDROID_APP_ID` · `EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID`도 같은 방법으로 넣는다.
3. 진짜 아이디로 만든 빌드를 우리가 돌려 볼 때는 그 기기를 AdMob의 시험 기기로 등록한다. 자기 광고를 누르면 계정이 무효 활동으로 걸린다.
4. `docs/store/app-privacy.md`의 표로 양식을 낸다.

`Info.plist`의 `SKAdNetworkItems`에는 Google이 공개한 목록 전체(`app/src/ads/skAdNetworks.ts`)가 들어간다. 목록이 바뀌었는지 제출 전에 그 파일의 출처 페이지와 맞춰 본다.
안드로이드: 광고가 빌드 선택 사항이던 때 에뮬레이터의 첫 광고 빌드가 「RNGoogleMobileAdsModule could not be found」를 냈고 새로 만든 빌드에서는 재현하지 못했다(원인 모름). 광고가 늘 들어간 지금의 안드로이드 빌드는 만들어 보지 않았다. 안드로이드를 낼 때 배너가 실제로 뜨는지 먼저 본다(`docs/device-checklist.md` D29 · D31).

## 8. production 빌드와 App Store

1. 「사람」 App Store Connect에서 앱을 만든다(식별자는 `dev.mydav.mwonmal`). 2026-12-04에 만들었다. 앱 번호(`ascAppId`)는 `6842565038`이다.
2. 「확인」 `app/eas.json`의 `submit.production`에 `{ "ios": { "ascAppId": "6842565038" } }`가 들어 있다.
3. 「명령」
   ```
   EXPO_PUBLIC_WEB_URL=https://mwonmal.mydav.dev npm run words -w app -- --min 80   # 저장소 루트에서. 꾸러미 단어 파일을 새로 만든다
   cd app
   npx eas-cli build --profile production --platform ios
   APP_PROFILE=production APP_IDENTIFIER=dev.mydav.mwonmal EXPO_PUBLIC_WEB_URL=https://mwonmal.mydav.dev EAS_PROJECT_ID=31578e3b-f18b-44ac-96e5-8866295aecd3 \
     npx eas-cli submit --platform ios --profile production
   ```
   그달 무료 iOS 클라우드 빌드를 다 썼으면(무료 계정은 다음 달 1일까지 새 빌드가 안 된다) 같은 자리에서 `npx eas-cli build --local --profile production --platform ios --non-interactive --output <저장소 밖 경로>/mwonmal.ipa`로 이 맥에서 만들고, 위 submit 명령에 `--path <같은 경로>`를 붙인다. `*.ipa`는 `.gitignore` · `.easignore` 어느 쪽도 거르지 않으므로 저장소 안에 만들지 않는다. Expo 도움말이 이 방법을 적는다: 「To keep building without waiting for the reset, upgrade to the Starter plan or run builds locally.」(https://docs.expo.dev/billing/faq/). fastlane과 CocoaPods가 있어야 하고, EAS 환경 변수 가운데 「Secret」인 것은 로컬 빌드에 오지 않는다(https://docs.expo.dev/build-reference/local-builds/). 광고 아이디 두 변수는 Secret이 아니라 그대로 들어간다(2026-12-24 빌드 12 기록 「loaded from the "production" environment on EAS: ADMOB_IOS_APP_ID, EXPO_PUBLIC_ADMOB_IOS_BANNER_ID」).
   `eas submit`은 프로필의 `env`를 읽지 않아서 변수를 앞에 직접 붙인다. 안 붙이면 식별자가 자리표시로, 프로젝트 아이디가 없는 것으로 읽혀 검사가 멈춘다. 광고 아이디는 붙이지 않는다(비어 있으면 내 컴퓨터에서는 미룬다. 앱 안의 아이디는 빌드 때 이미 정해졌다).
   성공하면: 처리 10~15분 뒤 TestFlight에 빌드가 보인다(Expo 문서).
4. App Store Connect에 넣는다. 된 것(2026-12-10, `eas metadata:push`): `docs/store/listing.ko.md`(이름, 부제, 설명, 키워드, URL, 카테고리), `docs/store/age-rating.md`(연령 등급), 스크린샷(1206x2622와 1320x2868, 5장씩). 2026-12-11에 나머지를 넣었다: `docs/store/app-privacy.md`(개인정보 답, David가 웹 화면에서 게시), 빌드 선택 · 가격 · 판매 국가 · 콘텐츠 권한 · `docs/store/review-notes.md`(심사 메모) · 심사 연락처 · 저작권(App Store Connect API). 심사 연락처를 API로 고친 뒤에는 메모 칸을 다시 읽어 본다. 이번에 연락처만 고치는 요청이 메모를 비워서 다시 넣었다.
5. 「사람」 TestFlight로 본인 폰에서 한 번 더 돌려 본다.
6. 「사람」 심사에 제출한다. 거절되면 사유 원문을 `docs/decisions.md`에 적는다. 1.0.0(빌드 7)은 2026-12-11에 냈다(위 「아무도 확인하지 않은 것」의 심사 제출 줄).
   - 제출 전에 알아 둘 것: Apple 지침 5.1.1(i)은 앱 안에서도 처리방침 링크를 요구한다. 앱 안에서는 홈 오른쪽 위 톱니 → 설정 → 「개인정보 처리방침」과, 홈의 사용 기록 카드(아직 고르지 않았을 때)의 「개인정보 처리방침」으로 닿는다. 둘 다 기기 브라우저로 `https://mwonmal.mydav.dev/privacy/`를 연다(`app/src/settings/model.ts`). 실기기에서 확인한다(`docs/device-checklist.md` D57).

## 9. Google Play

1. 「사람」 Play Console에서 앱을 만들고, 서비스 계정 키를 Expo에 올린다(Expo 문서: `eas submit`에 필요).
2. 「명령」
   ```
   EXPO_PUBLIC_WEB_URL=https://mwonmal.mydav.dev npm run words -w app -- --min 80   # 저장소 루트에서. 꾸러미 단어 파일을 새로 만든다
   cd app
   npx eas-cli build --profile production --platform android
   EAS_BUILD_PLATFORM=android APP_PROFILE=production APP_IDENTIFIER=dev.mydav.mwonmal EXPO_PUBLIC_WEB_URL=https://mwonmal.mydav.dev EAS_PROJECT_ID=31578e3b-f18b-44ac-96e5-8866295aecd3 \
     npx eas-cli submit --platform android --profile production
   ```
   (`eas submit`은 프로필의 `env`를 읽지 않는다. 위와 같다.) 내 컴퓨터에는 `EAS_BUILD_PLATFORM`이 없어서 붙이지 않으면 검사가 iOS 광고 아이디를 본다. `EAS_BUILD_PLATFORM=android`를 붙여 내는 OS(안드로이드)를 보게 한다.
   성공하면: 첫 출시가 내부 테스트 트랙에 만들어진다(Expo 문서).
3. 「사람」 데이터 보안 양식(`docs/store/app-privacy.md`), 콘텐츠 등급, 대상 연령(16세 이상), 처리방침 URL을 Play Console에 넣는다.
4. 「사람」 개인 계정을 2023-11-13 이후에 만들었다면 production 전에 비공개 테스트를 한다. 테스터 12명 이상이 14일 연속 참여해야 한다(Google 도움말). 12명을 모으고 14일을 센다.
   성공하면: 14일 뒤 Play Console이 production 신청을 열어 준다. 계정을 그 전에 만들었다면 이 요구가 없을 수 있다. Console 화면의 안내를 따른다.

## iOS 시뮬레이터 점검에서 일부러 그대로 둔 것

릴리스 전에 알아 둘 것이다. 고치지 않았고, 고칠지는 그때 정한다. 2026-12-02 `yk-agent` 시뮬레이터의 릴리스 빌드에서 다시 봤다.

- 릴리스 `Info.plist`에 `NSAllowsLocalNetworking`(로컬 주소 http 허용)과 URL 스킴 `exp+youngkk`(개발 클라이언트가 더한다)가 남아 있다. `NSAllowsArbitraryLoads`는 꺼져 있다. 스토어 빌드에서 이 둘을 빼는지는 아직 정하지 않았다.
- iOS 단어 공유는 글과 링크를 두 항목으로 보낸다(`app/src/share.ts`의 `shareContentFor`). 공유창의 「복사」는 글만 복사하고 링크는 들어가지 않았다(2026-11-28 확인). 안드로이드는 한 덩어리 글이다. iOS 결과 공유는 2026-12-08부터 카드 그림 파일과 「글 주소」 한 덩어리 글을 보낸다(`cardShareContent`). 공유 창 머리의 파일 이름은 찍기 모듈이 지은 UUID다(예: `B21D4D9A-…`).
- 기기 설정에서 이 앱의 알림을 끄면 iOS가 예약된 요청을 지운다. 그 뒤 설정을 열면 알림 스위치가 꺼져 있고, 켜면 권한 창 없이 「기기 설정에서 알림이 꺼져 있어요. 설정에서 켜 주세요.」가 나오며 스위치는 꺼진 채 누를 수 없다(`app/e2e/reminder-denied.yaml`).
- 권한 창(알림 · 추적)의 문구는 시뮬레이터에서 영어였다(2026-12-12 전 빌드). 그때 앱 번들의 `CFBundleDevelopmentRegion`은 `en`이고 `CFBundleLocalizations`와 `.lproj` 폴더가 없으며, 시뮬레이터의 언어 목록은 `en-KR`이 먼저였다. 한국어가 첫 언어인 시뮬레이터(2026-12-12, 빌드 8과 같은 코드)에서는 추적 창의 제목 · 버튼이 한국어였다(「'모래'이(가) 다른 회사의 앱 및 웹사이트에 걸친 사용자의 활동을 추적하도록 허용하겠습니까?」, 「앱에 추적 금지 요청」, 「허용」). 앱이 정하는 것은 이유 문장뿐이고, 2026-12-12부터 기기 언어에 따라 한국어 · 영어로 나뉜다(`app/app.config.ts`의 `locales`).
- 알림 예약이 실패한 적이 두 번 있다(2026-11-28, `UNErrorDomain` 2003 「Source is not authorized」). 처음 설치해 「허용」을 누른 직후였고, 지우고 다시 깔자 정상으로 예약됐다. 두 번 다 SpringBoard가 「Dropping records because local client does not exist」를 남겼다. 원인은 확인하지 못했다. 2026-11-30 이후의 점검에서는 다시 나지 않았다. 실패하면 알림 줄의 스위치가 꺼진 채 「지금은 알림을 켜지 못했어요. 잠시 뒤에 다시 눌러 주세요.」가 붙고, 스위치를 다시 켤 수 있다. 진짜 기기에서 나는지는 모른다.

## 멈췄을 때 (설정을 읽을 때 나오는 오류)

`production`(또는 이름이 `development`, `preview`가 아닌 모든 프로필)은 아래를 모두 모아 한 번에 알려 준다. `preview`는 식별자가 자리표시인지와 주소가 https인지만 본다. `development`와 프로필 없음은 검사하지 않는다.

| 오류가 말하는 것 | 왜 막나 | 고치는 법 |
| --- | --- | --- |
| `APP_IDENTIFIER 가 자리표시 값 … 그대로예요` | 두 스토어 모두 식별자는 올린 뒤 못 바꾼다 | `eas.json`의 `preview` · `production` `env`에는 `dev.mydav.mwonmal`이 있다. 다른 이름의 프로필이면 같은 줄을 적는다. `eas submit`이 이 오류를 내면 이 표의 「`eas submit`이나 `eas device:create`가 … 식별자가 `app.example.youngkk`라고 함」 줄 |
| `APP_IDENTIFIER 모양이 틀려요` | 대문자 · `_` · `-` · 한 마디짜리 · 숫자로 시작하는 마디는 두 OS에서 문제가 된다 | 소문자와 숫자 마디를 점으로 이은 두 마디 이상으로 바꾼다 |
| `EXPO_PUBLIC_WEB_URL 가 비어 있어요` | 값이 없으면 앱이 `http://localhost:8787`을 연다 | 도메인 주소를 `env`에 적는다 |
| `EXPO_PUBLIC_WEB_URL 는 https:// 로 시작하고 앱이 읽을 수 있는 주소여야 해요` | 평문 http는 OS가 막고, 한글 도메인 · `_`는 앱이 못 읽어 켜자마자 죽는다 | `https://`로 시작하는 영문 소문자 · 숫자 · `-` · `.` 주소로. 한글 도메인은 `xn--` |
| `… 주인의 도메인이 아니에요(localhost / IP / workers.dev / 도메인이 아니에요)` | 설치된 앱 안의 주소는 바꿀 수 없다. 내 도메인이어야 서버를 옮길 수 있다 | `https://mwonmal.mydav.dev`를 쓴다(배포가 붙인다, 2단계 7번). `preview` 검사는 workers.dev를 막지 않지만 Worker의 workers.dev 주소는 꺼 두었다 |
| `EAS_PROJECT_ID 가 없어요` | EAS가 이 빌드를 어느 프로젝트에 넣을지 모른다 | 5단계 2번의 UUID를 `env`에 적는다 |
| `개인정보 문의처가 자리표시 … 그대로예요` | 방침에 문의처가 없으면 스토어가 거절한다 | 2단계 1번 |
| `꾸러미 단어 파일(app/assets/words.ko-KR.json)이 없거나 읽을 수 없어요` 또는 `꾸러미 단어가 …개뿐이에요` | 연결 없이 처음 켠 앱은 꾸러미 단어만 쓴다. 80개가 안 되면 몇 판 만에 같은 단어가 되풀이된다 | 저장소 루트에서 `EXPO_PUBLIC_WEB_URL=https://mwonmal.mydav.dev npm run words -w app -- --min 80`. 게시된 단어가 80개가 안 되면 먼저 3단계. 클라우드 빌드만 이렇게 멈추면 루트의 `.easignore` 끝 줄 `!app/assets/words.*.json`이 있는지 본다 |
| `꾸러미 단어 파일의 출처가 …예요` 또는 `꾸러미 단어 파일에 출처(source)가 적혀 있지 않아요` | 꾸러미가 시험용 가짜 단어(`--fixture`), 다른 서버의 단어, 출처를 적기 전에 만든 옛 파일이다. 개수만 맞으면 그런 단어가 스토어 빌드에 들어간다 | 오류에 나온 명령(저장소 루트에서 `EXPO_PUBLIC_WEB_URL=https://mwonmal.mydav.dev npm run words -w app -- --min 80`)으로 다시 만든다 |
| `ADMOB_IOS_APP_ID 가 없거나 Google 시험용 아이디예요` (배너 · 안드로이드도 같은 모양) | 시험용 아이디로 낸 앱은 진짜 광고를 받지 못한다 | 7단계 2번. 빌드 서버에서 이 줄이 나오면 Expo의 `production` 환경 변수에 두 값이 없다(`EAS_PROJECT_ID=31578e3b-f18b-44ac-96e5-8866295aecd3 npx eas-cli env:list production`) |
| `ADMOB_… 모양이 틀려요` | 앱 아이디(`~`)와 배너 단위 아이디(`/`)를 바꿔 붙였거나 잘렸다 | AdMob에서 다시 복사한다 |
| 내 컴퓨터에서는 통과하는데 클라우드 빌드만 실패 | 클라우드는 `EAS_BUILD_PROFILE`을 직접 준다. `env`의 값이 그 프로필에 없을 수 있다 | `eas.json`의 해당 프로필 `env`를 확인한다 |
| `eas submit` · `eas device:create` · `eas env:*`가 「EAS project not configured」나 프로젝트 아이디가 없다고 하거나, 식별자가 `app.example.youngkk`라고 함 | 이 명령들은 프로필의 `env`를 읽지 않는다 | 명령 앞에 `EAS_PROJECT_ID=…`(제출은 `APP_IDENTIFIER=…`도)를 붙인다(6단계 1번, 7단계 2번, 8단계 3번, 9단계 2번). `eas init`을 다시 돌리지 않는다 |
| `eas submit`이 `ADMOB_… 가 없거나 Google 시험용 아이디예요`라고 함 | 명령 앞에 광고 아이디 하나만 붙였거나 시험용 아이디를 붙였다(둘 다 비우면 미룬다) | 명령 앞의 광고 아이디를 지운다 |
| 웹 배포(`deploy`)의 `production` 잡이 `올리기는 끝났지만 …`으로 빨갛게 끝남 | 올린 뒤의 확인(새 판의 빌드 아이디가 `/`에 나오기를 기다리기 또는 읽기만 하는 확인 목록)이 실패했다. 새 판은 이미 나가 있을 수 있다 | 위 `SMOKE FAIL` 줄을 읽는다. 사람이 되돌리기로 정하면 `web/`에서 `npx wrangler rollback`. 도메인을 처음 붙인 실행이면 DNS · 인증서가 300초를 넘겼을 수 있으니 `curl -s https://mwonmal.mydav.dev/api/health`로 다시 본다 |
| 웹 배포(`deploy`)가 `개인정보 문의처가 자리표시 … 그대로예요`로 멈춤 | 공개 방침 페이지에 자리표시가 보이는 것을 막는다 | 2단계 1번: `tools/privacy/contact.ts`가 자리표시나 빈 값이 됐다. 실제 문의처로 고치고 `npm run privacy`, 합친다 |
