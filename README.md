# 모래

요즘 10~20대 신조어를 퀴즈로 맞히는 앱이다. GitHub 저장소 · 코드 · Worker · DB 이름은 모두 `youngkk`다.
퀴즈는 앱에서만 푼다(2026-12-08, 웹 퀴즈를 내림). Worker 하나가 웹 페이지(앱 소개 · 단어 페이지 · 처리방침 · 지원)와 API를 같이 내준다. 앱(`app/`, Expo)은 한 판(홈 · 문제 · 단어 카드 · 결과)과 단어장 · 틀린 단어 다시 풀기 · 설정을 네이티브 화면으로 그리고, 단어는 앱 꾸러미에 들어 있어 연결 없이도 한 판이 된다. 단어 화면의 출처 · 공유하기까지 네이티브로 그리고 앱에 웹뷰는 없다([ADR 0009](docs/adr/0009-native-core-flow.md), 2026-12-08 덧붙임). 빌드 프로필 · 스토어 빌드 설정 검사 · 개인정보 처리방침 · 스토어 등록 초안은 준비돼 있다. 지금의 네이티브 앱은 iOS 시뮬레이터에서 항목별로 돌려 봤고(`docs/device-checklist.md`), David가 TestFlight 빌드를 진짜 아이폰에서 열어 봤다(2026-12-10에 알려 옴. 항목별 기록은 없다). 안드로이드는 웹뷰 껍데기 때(2026-11-27) 에뮬레이터에서 돌린 것이 마지막이다. iOS 스토어 빌드는 EAS로 만들어 TestFlight에 올렸고(처음은 2026-12-04), 버전 1.0.0(빌드 7)을 2026-12-11에 심사에 냈다. 결과는 아직 없다(`docs/release.md`). 안드로이드 EAS 빌드는 아직이다.

## 아직 없는 것

- 실서버 `https://mwonmal.mydav.dev`는 열려 있다(2026-12-02에 `/api/health`가 `ok`, `/privacy/` · `/support/`가 200인 것을 봤다). 실서버와 staging(`https://mwonmal-staging.mydav.dev`)에 단어가 86개씩 게시돼 있다(2026-12-03 `/words.ko-KR.json`). 단어는 D1의 `words` 표에 둔다(아래 「단어」).
- 자동 수집은 없다. 앱의 광고는 결과 화면 맨 아래 배너 하나이고, 월요일 알림은 설정에서 켠다. 둘 다 iOS 시뮬레이터에서 돌려 봤다. 진짜 폰에서 이 둘을 본 기록은 없다.
- 첫 iOS 스토어 빌드(0.1.0, 빌드 번호 2)를 2026-12-04에 만들어 TestFlight에 올렸다. 그 뒤 버전 1.0.0(빌드 7)을 2026-12-11에 심사에 냈다. 결과는 아직 없다(`docs/release.md`). 앱 식별자는 `dev.mydav.mwonmal`로 정해 `app/eas.json`의 `preview` · `production`에 넣었다. 도메인은 `mwonmal.mydav.dev`, 개인정보 문의처는 `privacy@mydav.dev`다. Expo 프로젝트는 2026-12-04에 만들었다(아이디 `31578e3b-f18b-44ac-96e5-8866295aecd3`, `app/eas.json`). 아이콘과 스플래시는 보라 바탕의 흰 얼굴 표식 「ㅇㅁㅇ」이고, `app/scripts/generate-assets.ts`가 도형으로 그린다. 스토어 빌드는 꾸러미 단어가 80개 이상이어야 한다(`app/src/releaseCheck.ts`의 `MIN_STORE_WORDS`). 실서버의 86개로 꾸러미를 만들면 이 검사를 넘는다(2026-12-03). 남은 순서는 `docs/release.md`.

## 폴더

- `config/` 원격 설정(`remote/ko-KR.json`). 금칙어는 단어 명령과 서버가 같이 쓰도록 `registry/banned.ts`에 둔다.
- `schema/` 단어와 설정의 JSON 스키마. 단어 명령에 주는 JSON 파일도 단어 스키마의 모양이다.
- `registry/` 단어 한 개의 규칙(`word-rules.ts`, 서버와 단어 명령이 같이 쓴다) · 금칙어 · 원격 설정 검사와 묶기(`npm run check` · `npm run build`).
- `quiz-core/` 한 판 구성 · 문제 · 채점 · 실험 배정. 화면 없는 순수 로직.
- `quiz-state/` 한 판의 상태(진행 저장 · 판 시작 · 오늘 날짜 · 단어 파일 읽기). 앱이 쓴다(단어 페이지는 로케일만, 소개 페이지는 공유 링크 열림을 보낼 때 번호 만들기(`ids.ts`) · 로케일). 화면이 없고 저장소와 시계를 주입받는다.
- `telemetry/` 사용 기록 보내기(대기열 · 묶어 보내기 · 익명 아이디 · 이벤트 속성 모양). 앱이 쓰고, 웹 소개 페이지도 공유 링크 열림(`share_open`) 한 건을 보낼 때 `send.ts`를 쓴다. 앱은 홈의 카드나 설정에서 「보내기」를 고른 경우에만 보낸다(`app/src/usage/telemetry.ts`).
- `bridge/` 웹과 앱이 주고받는 메시지 규약. 자세한 것은 `bridge/README.md`.
- `web/` 웹 페이지와 API. Next 16(App Router)을 `@opennextjs/cloudflare`로 Worker에 올린다. 루트(`/`)는 앱 소개 페이지(`web/app/page.tsx`, 글은 `web/server/landing.ts`)이고 퀴즈는 없다. 결과 공유 주소(`/?r=<점수>`)로 오면 친구 점수 한 줄을 더한다. 앱이 한국 App Store에 나와(2026-12-14) `APP_STORE.live`가 켜져 있다. 소개 페이지는 스토어 링크를 걸고, Next 레이아웃이 그리는 페이지(`/`, `/support`, `/w/<id>`, 404)의 `<head>`에 Safari 스마트 앱 배너(`apple-itunes-app`)를 단다(`web/app/layout.tsx`). 정적 처리방침 페이지(`/privacy/`)에는 달지 않는다. `web/src`에는 `platform/`(단어 페이지 공유하기의 공유 순서 · 안내 글, 소개 페이지의 `share_open` 보내기 `shareOpen.ts`)과 색 · 간격 토큰 `styles/theme.css.ts`만 남았다. Worker 진입점은 `web/worker.ts`, 배포 설정은 `web/wrangler.jsonc`다([ADR 0007](docs/adr/0007-next-on-cloudflare-workers.md)).
- `app/` 한 판과 단어장 · 설정을 네이티브 화면으로 그리는 Expo 앱(`eas.json` 빌드 프로필, 아이콘 · 스플래시 포함). 퀴즈 로직과 진행 저장은 `quiz-core/` · `quiz-state/`에 있다. 웹뷰는 없다. iOS 시뮬레이터에서 Maestro 흐름(한 판 `app/e2e/round.yaml`, 단어장 `app/e2e/wordbook.yaml`, 단어 화면 `app/e2e/word-detail.yaml`, 홈 카드 `app/e2e/home.yaml`, 사용 기록 동의 `app/e2e/consent.yaml`, 광고 `app/e2e/ads.yaml`, 월요일 알림 `app/e2e/reminder.yaml` · `app/e2e/reminder-denied.yaml`)을 돌린다. 자세한 것은 `app/README.md`.
- `api/` 서버 처리 코드(`/api/*`: 이벤트 · 제보 · 통계 · 단어 관리, 그리고 `/words.<로케일>.json`의 응답)와 D1 마이그레이션. Next의 `web/app/api/[...path]/route.ts`가 그대로 부른다. `api/wrangler.jsonc`는 workerd 테스트 전용이다.
- `tools/` 린트 룰, JS 소스 금지 테스트, 로컬 PR 리뷰 틀(`tools/review/`), 개인정보 처리방침을 문서와 웹 페이지로 만드는 도구(`tools/privacy/`, `npm run privacy`), 지원 페이지의 글과 문의처(`tools/support/`), 관리 API로 단어를 넣고 게시하는 명령(`tools/words/`, `npm run word`).
- `scripts/` CI용 스크립트.
- `docs/` 과정 기록과 출시 준비(`release.md`, `device-checklist.md`, `store/`, `privacy.md`). 시작은 `docs/README.md`.
- `.github/workflows/` 테스트 · 배포 · D1 만들기.

## 단어

단어는 D1의 `words` 표에 있다. 저장소에는 단어 목록이 없다([ADR 0008](docs/adr/0008-words-live-in-the-database.md)). 관리 API로만 바꾸고, 요청에는 `Authorization: Bearer <ADMIN_TOKEN>`이 있어야 한다.

- `PUT /api/admin/words`에 `{ "word": … }`를 보내면 새 단어는 초안(`draft`)으로 들어간다. 있던 단어는 내용만 바뀌고 상태는 그대로다. 형식과 규칙은 `registry/word-rules.ts`가 본다.
- `POST /api/admin/words/status`에 `{ "locale", "ids", "status" }`를 보내 `active`로 바꾸면 게시되고, `retired`로 바꾸면 내려간다.
- `GET /api/admin/words?locale=ko-KR&status=all`은 목록이다(`draft` · `active` · `retired`로 거를 수 있다).

앱은 `/words.ko-KR.json`에서 게시된(`active`) 단어만 받는다. 이 응답은 표에서 읽으므로 게시에 배포가 필요 없다.
게시된 단어는 한 장짜리 단어 페이지 `/w/<아이디>`(예: `/w/gatsaeng`)로도 보인다. 단어 · 뜻 · 예문 · 유래 · 출처 링크와 공유하기 버튼, 그리고 맨 아래 앱 받기 줄(「App Store에서 받기」, 카카오톡 · 인스타 안 브라우저는 스마트 앱 배너를 띄우지 않아서)이 있고, 초안 · 내린 단어 · 없는 아이디 · 아이디 모양(영문 소문자 · 숫자 · `-`)이 아닌 주소는 404다(404 에도 앱 받기 줄이 있다). 이 페이지는 사용 기록을 보내지 않고 퀴즈로 가는 링크도 두지 않는다(2026-12-08 이전 앱은 이 페이지를 앱 안 웹뷰로 열었다. 그 판이 깔린 기기에서도 퀴즈가 웹으로 열리지 않게. 그 웹뷰는 다른 출처 링크를 기기 브라우저로 넘겨서 앱 받기 줄을 눌러도 웹뷰 안에 스토어가 열리지 않는다). 앱의 단어 화면 「공유하기」가 보내는 주소가 이 페이지다. 지원 페이지는 `/support/`다.
Worker가 단어 응답과 단어 페이지를 데이터 센터마다 60초씩 담아 두므로(`web/server/edge-cache.ts`, DB가 죽으면 하루까지 묵은 것을 준다) 게시하거나 내린 단어가 보이고 사라지기까지 최대 60초가 걸린다. 내린 단어의 404를 아직 받지 못한 데이터 센터는 그 사이 DB가 죽으면 내리기 전의 단어 페이지를 하루까지 묵은 것으로 줄 수 있다.

사람은 `npm run word`로 관리 API를 부른다.

```
npm run word -- add new-words.json        # 초안으로 넣는다. 파일에는 단어 하나 또는 배열
npm run word -- list --status draft       # draft · active · retired · all(기본)
npm run word -- publish gatsaeng jmt      # 게시(active)
npm run word -- retire jmt                # 내림(retired)
```

서버 주소는 `--base` 또는 환경 변수 `YK_BASE`(`https://…`, 로컬은 `http://localhost` · `http://127.0.0.1`)로 준다. 토큰은 `--token-file`로 준 파일, 없으면 환경 변수 `YK_ADMIN_TOKEN`, 그것도 없으면 `~/.config/youngkk/admin-token`에서 읽는다. 둘 다 출력하지 않는다.
파일의 단어는 `schema/word.schema.json` 모양이다. 빠진 `status` · `addedBy` · `addedAt`은 서버에 이미 있는 아이디면 서버의 값을 그대로 쓴다(고쳐 넣은 단어가 새 단어로 보이지 않고, 제보 · 자동 수집 단어가 `human`이 되지 않는다). 새 아이디면 `draft` · `human` · 오늘(서울 날짜)을 채운다. `kind`와 `locale`은 채우지 않는다. 서버의 목록을 받지 못하면 아무것도 보내지 않는다.

`variants`(선택, 1~5개)는 같은 뜻으로 늘여 쓰거나 바꿔 쓰는 꼴이다(늘여 쓴 꼴 · 「-하다」를 붙인 꼴 등). 웹 단어 페이지와 앱 단어 화면의 뜻 아래 「이렇게도 써요」 줄로 보인다(앱은 1.0.0 빌드 10부터). 변형은 그 단어의 말과 같으면 안 되고, 같은 로케일 다른 단어의 말 · 변형과 같으면 서버가 409 `VARIANT_CONFLICT`로 막는다(퀴즈 정답이 둘이 된다). 다른 칸처럼 파일에서 빼고 보내면 서버에서도 지워진다.
보내기 전에 서버와 같은 규칙(`registry/word-rules.ts`), 묶음 안의 중복, 서버에 이미 있는 같은 말을 본다. 하나라도 걸리면 아무것도 보내지 않고 문제를 전부 적은 뒤 1로 끝난다. 사용법 · 설정 오류는 2다. 자세한 것은 `npm run word -- --help`.

## 기능 스위치(feature flag)

flag마다 상태가 셋이다: `all_a`(모두 A, 기본값이자 비상 정지) · `split`(반반 실험) · `all_b`(모두 B). 어떤 flag가 있는지는 `api/src/flags.ts`의 `FLAGS`가 정하고, D1의 `flags` 표는 상태만 든다(줄이 없으면 `all_a`).

- `GET /api/flags`는 누구나 읽는다. `{ "version": 1, "flags": { "funny-wrong": { "state": "split", "experiment": "funny-wrong-2" } } }` 꼴이고 60초 캐시를 허락한다. 앱이 켤 때 · 앞으로 돌아올 때 읽는다.
- `PUT /api/admin/flags`에 `{ "name", "state", "by" }`를 보내 바꾼다(관리 토큰). `split`이 아닌 상태에서 `split`으로 들어갈 때마다 실험 이름의 번호가 오른다. 멈췄다 다시 연 실험은 이름이 달라 앞 숫자와 섞이지 않는다.
- `GET /api/admin/flags`는 flag 목록과 바꾼 기록(최근 50건)이다.
- 응답 모양의 예시는 `api/src/flags.contract.json`이고 시험이 이 파일과 맞춰 본다.

## 로컬에서 돌리기

```
npm ci
npm run check        # 원격 설정(config/remote/*.json) 검사
cd web
npm run preview
```

`npm run preview`(`web/e2e/preview.ts`)는 설정 JSON 만들어 `web/public/`에 넣기(`npm run build`, `cp dist/config.*.json web/public/`) → Next 빌드 → OpenNext 묶기 → 정적 파일에 noindex 규칙 더하기 → 로컬 D1에 표 만들기(`wrangler d1 migrations apply youngkk --local`) → 로컬 Workers 런타임(workerd)으로 띄우기를 한 번에 한다. 화면 테스트(Playwright)도 같은 명령을 자기 포트로 띄운다. staging과 같은 모양이라 `NOINDEX`를 켜고, Worker 응답과 정적 파일 모두 `X-Robots-Tag: noindex, nofollow`를 단다. 통계 토큰은 시험용 값 `e2e-token`, 관리 토큰은 `e2e-admin`으로 준다(`/api/stats` · `/api/admin/*`에 `Authorization: Bearer <토큰>`). 단어 페이지의 절대 주소(`og:url`)가 실서버 도메인 대신 이 미리 보기를 가리키게 `SITE_ORIGIN`도 `http://localhost:4173`으로 바꿔 준다. 브라우저에서 `http://localhost:4173`을 열면 앱 소개 페이지가 뜬다. 단어는 D1의 `words` 표에서 `/words.ko-KR.json` 라우트(`web/app/words.ko-KR.json/route.ts`)가 읽어 준다(Worker가 60초씩 담아 둔다). 관리 API로 단어를 게시하면 1분 안에 `/words.ko-KR.json` 과 단어 페이지에 나온다(`YK_ADMIN_TOKEN=e2e-admin npm run word -- add <파일> --base http://localhost:4173` 뒤에 `publish`). 설정 JSON(`/config.ko-KR.json`)은 예전 웹 퀴즈가 받던 것이다. 지금 웹은 읽지 않지만 배포 확인이 응답을 보므로 그대로 둔다. 복사한 JSON은 git에 올라가지 않는다(`.gitignore`). `web/public/`에 `words.*.json`을 두면 그 정적 파일이 라우트를 가리니 넣지 않는다.

화면을 고치는 동안에는 `npm run dev -w web`(`next dev`, `http://localhost:3000`)이 빠르다. 같은 `web/wrangler.jsonc`의 로컬 D1을 쓴다. 배포와 같은 런타임에서 확인하는 것은 `npm run preview`다.

## 테스트

```
npm test
npm test -w web
npm test -w api
npm run lint
npm run typecheck
npm run typecheck -w web
npm run typecheck -w api
npm run typecheck -w app
npx playwright test -c web
```

화면 테스트(`npx playwright test -c web`)는 `npm run preview`와 같은 명령(`web/e2e/preview.ts`)으로 workerd 미리 보기(`http://localhost:4173`)를 띄우고 돈다. 로컬(`CI` 없음)에서는 4173에 이미 떠 있는 미리 보기를 그대로 쓴다. `next dev`가 아니다. 배포 관문의 확인 목록(`web/smoke/checks.ts`)도 여기서 같이 돈다(`web/e2e/smoke.spec.ts`).

## 배포

`main`에 합쳐지면 `deploy` 워크플로가 돈다. 한 번 빌드한 것을 먼저 staging Worker(`youngkk-staging`, `https://mwonmal-staging.mydav.dev`)에 올리고 확인 목록(`web/smoke/run.ts`)을 돌린다. 확인 목록은 관리 토큰으로 시험 단어(`smoke-fixture`)를 넣고 게시해 단어 목록과 단어 페이지에서 본 뒤 내린다. 전부 통과해야 같은 빌드를 실서버 Worker(`youngkk`, `https://mwonmal.mydav.dev`)에 올리고, 올린 뒤 쓰지 않는 확인만 다시 돌린다(`--read-only`). 실패하면 잡이 빨갛게 끝나지만 새 판은 이미 나가 있다. 되돌리기(`wrangler rollback`)는 사람이 정한다. 두 주소는 `web/wrangler.jsonc`의 커스텀 도메인이고, 배포가 붙인다. 웹과 API는 같은 출처에서 나간다. staging은 검색에 잡히지 않게 모든 응답에 `X-Robots-Tag: noindex, nofollow`를 단다. Worker 응답은 설정 `NOINDEX`로, Worker를 거치지 않는 정적 파일은 staging에 올릴 빌드에만 더하는 `_headers` 규칙으로 단다. 손으로 돌리면(`gh workflow run deploy.yml --ref <브랜치>`) `main`이 아닌 브랜치에서는 staging까지만 간다. `main`에서 손으로 돌리면 staging을 통과한 뒤 실서버까지 간다. 자세한 것은 `docs/release.md` 2단계.

개인정보 처리방침을 고친 뒤에는 `npm run privacy`로 문서와 웹 페이지를 다시 만든다(어긋나면 테스트가 실패한다).

PR 리뷰는 `npm run review -- <PR 번호>` — 자세한 것은 `tools/review/README.md`.
