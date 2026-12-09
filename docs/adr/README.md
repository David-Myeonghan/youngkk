# 결정 문서(ADR)

> 결론: 되돌리기 비싼 결정은 한 줄 장부(`../decisions.md`)에서 한 파일로 펼쳐 이유 · 후보 · 잃는 것을 길게 적는다.
> 지금 아홉 개가 있다. 0001 ~ 0006은 결정한 뒤에 적은 사후 기록이다. 모두 David 확인 전이다.

상태: 초안(2026-11-24, AI가 씀). David 확인 전.

ADR은 결정 하나를 길게 적는 문서다(Architecture Decision Record).
Nygard(2011)가 처음 제안한 틀에 MADR 4의 칸을 줄여 쓰고, Azure Well-Architected 「Maintain an ADR」의 「확신 정도」 칸을 더했다.

| 번호 | 제목 | 상태 | 확신 |
| --- | --- | --- | --- |
| [0001](0001-webview-shell-app.md) | 앱은 웹뷰 껍데기로 만든다 | 대체됨 → [0009](0009-native-core-flow.md) | 낮음 |
| [0002](0002-words-by-pr-merge-publishes.md) | 단어는 PR로만 들어오고, 합치는 순간이 게시다 | 대체됨 → [0008](0008-words-live-in-the-database.md) | 중간 |
| [0003](0003-gate-runs-from-main.md) | 검사 문지기는 언제나 main의 것을 쓴다 | 대체됨 → [0008](0008-words-live-in-the-database.md) | 높음 |
| [0004](0004-one-worker-hosting.md) | 웹 파일과 서버를 Cloudflare Worker 하나에 둔다 | 채택 | 중간 |
| [0005](0005-capability-asking-bridge.md) | 웹과 앱은 「기능을 묻고 쓰는」 규약으로 잇는다 | 채택 | 중간 |
| [0006](0006-first-party-events.md) | 이벤트는 직접 받는다 (Firebase를 쓰지 않는다) | 채택 | 중간 |
| [0007](0007-next-on-cloudflare-workers.md) | 웹을 Next로 바꾸고 OpenNext로 같은 Worker에 올린다 | 채택 | 중간 |
| [0008](0008-words-live-in-the-database.md) | 단어는 DB에 두고, 관리 API로 초안을 넣고 게시한다 | 채택 | 중간 |
| [0009](0009-native-core-flow.md) | 앱의 한 판과 단어장은 네이티브 화면으로 그린다 | 채택 | 중간 |

## 언제 쓰나

둘 중 하나면 ADR로 쓴다. 아니면 장부 한 줄로 끝낸다.

- 뒤집으면 PR 하나로 안 끝난다.
- 웹 · 앱 · 서버 중 둘 이상을 건드린다.

## 칸

파일 이름은 `NNNN-짧은-영어-이름.md`다. 맨 위에 결론 두 줄을 두고, 그 아래에 이 순서로 쓴다.

- 상태: 제안 / 채택 / 대체됨 → 번호. 정한 날, 사후 기록이면 적은 날, 확신(높음 / 중간 / 낮음)
- 배경: 무엇이 필요했고 어떤 제약이 있었나
- 결정 기준: 후보를 무엇으로 비교했나
- 후보: 둘 이상. 후보마다 한 줄로 버린 이유
- 결정: 고른 후보
- 결과: 좋음 / 나쁨. 잃는 것을 숨기지 않는다
- 확인 방법: 이 결정이 지켜지는지 무엇이 검사하나(테스트 파일, 검사, 「사람」, 「아직 없음」)
- 다시 볼 조건: 어떤 일이 생기면 다시 정하나
- 근거: PR · 커밋 · 문서

기록에 없는 칸은 지어내지 않고 「David가 적는다」로 둔다.

## 고칠 때

옛 ADR은 지우지 않는다. 결정을 뒤집으면 옛 ADR의 상태를 「대체됨 → 번호」로 바꾸고 새 번호로 새 ADR을 쓴다.
확신과 사실이 바뀌면(예: 실기기에서 확인했을 때) 해당 칸만 고치고 날짜를 남긴다.

## 아직 ADR이 없는 결정

결정 기록에 「이유」가 비어 있는 것은 David가 이유를 적기 전에는 ADR로 만들지 않는다.
Stackflow와 vanilla-extract, GraphQL을 넣지 않는 것, 앱 이름(처음 「뭔말이야」, 2026-12-10부터 「모래」)이 그렇다. 「Vite + React SPA(Next.js 대신)」는 2026-11-29에 Next로 뒤집었고 이유는 [0007](0007-next-on-cloudflare-workers.md)에 적었다.
