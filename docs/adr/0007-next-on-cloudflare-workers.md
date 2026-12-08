# 0007 웹을 Next로 바꾸고 OpenNext로 같은 Worker에 올린다

> 2026-12-08: 웹 퀴즈를 내렸다(웹 루트는 앱 소개 페이지). 이 기록이 가리키는 `web/src` 퀴즈 파일은 지웠다.

> 결론: 웹(`web/`)은 Next 16(App Router)이고, `@opennextjs/cloudflare` 어댑터로 지금의 Cloudflare Worker 하나에 올린다. DB는 D1 그대로다.
> 퀴즈 화면은 브라우저에서만 도는 클라이언트 화면 하나로 옮겼고, 서버 처리 코드(`api/src`)는 Next의 라우트가 그대로 감싼다. 값은 첫 화면 JavaScript가 두 배가 되는 것과 Workers 유료 요금제다.

상태: 채택 · 정한 날 2026-11-29 · AI가 씀(David 확인 전) · 확신: 중간. [0004](0004-one-worker-hosting.md)의 「Worker 하나」는 그대로이고, 그 Worker의 진입점과 웹 틀이 이 ADR로 바뀐다.

## 배경

앞으로 지을 것은 서버에서 그리는 페이지다. DB를 읽어 그리는 단어 페이지, 지원 · 방침 페이지, 단어 관리 응답이다.
지금 구조(Vite + React SPA, Worker가 정적 파일과 `/api/*`를 내줌)에서는 이것을 손으로 지어야 한다. 손으로 짓고 나중에 옮기면 두 번 짓는다.
제약은 셋이다. Cloudflare 계정 · 도메인 · D1 · 배포 워크플로를 그대로 쓴다. 저장소 규칙(TypeScript만, 추적되는 `.js` 금지)을 지킨다. 앱이 기대는 주소(단어 응답, 이벤트 받기, 방침 페이지)를 깨지 않는다.

## 결정 기준

- 진짜 Next인가. 다른 호스트(Node 서버 · Docker)로 코드가 그대로 옮겨지는가.
- 지금 Cloudflare 계정과 D1을 그대로 쓰는가.
- 지금 코드(웹 화면, 서버 처리 코드)를 고치지 않고 옮겨지는가.
- 지금 있는 테스트(단위, 화면)가 Workers 런타임(workerd)에서 통과하는가.

## 후보

1. Cloudflare Workers에 Next(OpenNext 어댑터). 골랐다.
2. 지금 구조 유지(Vite + Worker). 버렸다. 서버에서 그리는 페이지를 손으로 짓는다. 2차 시험이 떨어지면 돌아갈 길이었다.
3. Cloudflare Workers에 vinext. 버렸다. 베타다. 시험에서 공유 미리 보기 정보가 `<head>`가 아니라 `<body>`에 들어가는 등 진짜 Next와 다르게 움직였다.
4. Vercel에 Next. 버렸다. 2026-04에 공개된 침해 사고 뒤 쓰지 않기로 했다.
5. Node 서버 · Docker에 Next. 뒷길로 남겼다. Next 공식 문서가 「모든 기능」이라고 적은 길이지만 서버 · DB · 보안 패치를 따로 챙겨야 하고 Cloudflare를 떠난다.

## 결정

1번.

- `web/`가 Next 프로젝트다. 루트의 `app/`은 Expo 앱이라 Next는 루트가 아니라 `web/` 안에 둔다. 잠금 파일이 루트에 하나라 Next가 저장소 루트를 프로젝트 루트로 잡고, `web/`에서 `../bridge` · `../quiz-core` · `../api/src`를 따로 설정 없이 부른다.
- 퀴즈 화면은 `web/app/ClientApp.tsx`가 `ssr: false`로 불러오는 클라이언트 화면 하나다(`web/src`를 그대로 쓴다). 모든 주소를 받는 화면은 두지 않는다. 모르는 주소는 404 페이지로 답한다.
- `/api/*`는 `web/app/api/[...path]/route.ts`가 `api/src`의 `createHandler(routes)`에 그대로 넘긴다.
- Worker 진입점은 OpenNext가 만든 것을 얇게 감싼 `web/worker.ts`다. 앞에서 퍼센트 인코딩이 깨진 주소를 400으로 끊고, 뒤에서 미리 만든 HTML의 `s-maxage`를 `public, max-age=0, must-revalidate`로 바꾼다.
- 배포 설정은 `web/wrangler.jsonc` 하나다. `api/wrangler.jsonc`는 서버 처리 코드의 workerd 테스트 전용이다.
- 판을 고정한다: `next` 16.4.6, `@opennextjs/cloudflare` 1.20.19, `wrangler` 4.169.0. 새 판은 어댑터가 지원한다고 적은 범위(`>=15.5.29 <16 || >=16.4.5`) 안에서만 올린다.
- 쓰지 않는 것: 미들웨어(`proxy.ts`), `next/image`의 최적화, `use cache` · PPR, `revalidate`. 미리 만든 화면은 읽기 전용 정적 파일 캐시(`static-assets-incremental-cache`)에서 준다.
- Cloudflare 전용 코드는 `web/worker.ts`, `web/server/`, `api/src/`에만 둔다. 화면과 라우트는 `web/server/env.ts`를 거쳐 바인딩을 받는다. 막히면 Node 서버 · Docker로 옮길 때 고칠 곳을 좁히려는 것이다.

## 결과

좋음

- 진짜 Next다. 서버에서 그리는 페이지와 응답을 Next의 방식으로 짓는다.
- 계정 · 도메인 · D1 · 배포 한 번 · 주소 하나가 그대로다.
- 옮기면서 고친 코드는 웹 쪽 한 곳(`web/src/main.tsx`가 화면을 직접 그리던 것을 `App`을 내보내게 바꿈)과 서버 쪽 한 곳(`/api/`가 아닌 요청을 404로)이다.
- 시험(2026-11-29): 로컬 workerd에서 화면 테스트 16개 전부, 단위 테스트(웹 291 · 서버 83) 전부 통과. 동시 요청 500개, 단어 1,000개 응답, 3시간 연속 요청(208,184건)에서 오류 0. 진짜 Cloudflare(무료 요금제)에 시험용 Worker를 올려 보낸 3,480건에서 오류 0.

나쁨 (잃는 것)

- 첫 화면에 내려받는 JavaScript가 두 배가 된다(압축 후 100KB에서 209KB). 퀴즈 화면만 보면 Next가 주는 것이 없다.
- Workers 유료 요금제(월 5달러)가 필요하다. 진짜 Cloudflare에서 서버에서 그리는 페이지의 CPU 시간이 가운데값 14ms로 무료 한도(요청당 10ms)를 꾸준히 넘었다(`wrangler tail` 530건 중 26%가 10ms 초과). 지금 구조는 서버에서 그리는 페이지가 없어 무료 한도 안에 든다.
- 첫 화면이 정적 파일이 아니라 방문마다 Worker가 돈다. 정적 파일 요청은 무료이고 무제한이지만, 첫 화면은 이제 Worker 요청으로 센다.
- 빌드 결과가 크다. 로컬 시험에서 Worker 묶음이 4,672 KiB(압축 990 KiB)였다. 한도(압축 전 64 MiB)에는 멀다.
- 도구가 둘이다. 빌드는 Next(Turbopack), 단위 테스트는 Vitest(Vite)다. vanilla-extract는 Next 쪽에서 「unstable」 표시가 붙은 Turbopack 옵션을 켜야 빌드된다.
- Next는 Cloudflare를 검증한 배포처 목록에 넣지 않았고, Cloudflare는 OpenNext를 「기존 앱 유지용」으로 본다. 어댑터가 Next 새 판을 늦게 따라온다. 시험에서 어댑터 지원 범위 밖의 Next 16.5.0-rc.0은 실행 중에 깨졌다.
- 한국의 시험 회선에서는 요청이 로스앤젤레스로 가서 정적 파일 0.16초, DB를 쓰는 응답 0.35초가 걸렸다. Next 탓이 아니라 지금 구조도 같다.

## 확인 방법

- `web/server/edge.test.ts`: 깨진 주소는 400 `BAD_URL`, 미리 만든 HTML의 `s-maxage`를 지우고 다른 응답은 건드리지 않는다.
- `web/e2e/edge.spec.ts`(workerd 미리 보기에서): `/`의 `Cache-Control`, 모르는 주소 · 없는 파일의 404, `/%ff`의 400, `/api/*` 연결, `/_next/static/`의 1년 캐시.
- `web/e2e/privacy.spec.ts`: `/privacy/`는 스크립트 없는 정적 파일 그대로다.
- `api/src/index.test.ts`: `/api/`가 아닌 요청은 404다.
- `npm ci`가 플래그 없이 성공한다(CI의 `test` 잡).
- 실서버의 CPU 시간 · 캐시 동작: 아직 없음. staging Worker에서 잰다.

## 다시 볼 조건

- 어댑터가 쓰려는 Next 판을 지원하지 않을 때, 또는 Next 보안 공지에 맞춰 판을 올릴 수 없을 때(Node 서버 · Docker를 다시 비교).
- 첫 화면 JavaScript가 체감 속도를 해칠 때.
- 서버에서 그리는 페이지를 짓지 않기로 할 때(그러면 Next를 쓸 이유가 없다).
- Cloudflare가 OpenNext 지원을 멈출 때.

## 근거

- `docs/decisions.md` 11-29 줄(웹 틀)
- 결정 문서와 시험 결과: 계획 폴더의 `2026-11-29-yeongkk-next-on-cloudflare-decision.md`(저장소 밖)
- Next 16 문서(설치본의 `node_modules/next/dist/docs/`): Turbopack 루트(`turbopack.md` 「Root directory」), `next-env.d.ts`는 커밋하지 않음, `not-found`는 404
- OpenNext Cloudflare 문서(opennext.js.org/cloudflare): 직접 만든 Worker로 감싸기, 정적 파일 캐시는 다시 만들기를 지원하지 않음, `public/_headers`로 정적 파일 머리말
- 관련 결정: [0004](0004-one-worker-hosting.md)
