import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { unstable_readConfig } from "wrangler";
import { readBaseUrl, wranglerEnvOf, type Target } from "../../web/smoke/base-url";
import { EVENT_NAMES } from "../../quiz-core/events";
import { PRIVACY_CONTACT, PRIVACY_CONTACT_PLACEHOLDER } from "./contact";
import { CONTACT_ERROR, OUTPUTS, build, requireContact } from "./cli";
import { policy } from "./content";
import { tablesFrom } from "./schema";
import { renderHtml, renderMarkdown } from "./render";

const root = join(import.meta.dirname, "..", "..");
const read = (...path: string[]) => readFileSync(join(root, ...path), "utf8");
const storageKeysIn = (src: string): string[] => [...src.matchAll(/["'`](yk\.[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*)["'`]/g)].map((m) => m[1]);
const textOf = (doc: ReturnType<typeof policy>) =>
  doc.sections.flatMap((s) => [s.title, ...s.blocks.flatMap((b) => ("p" in b ? [b.p] : b.ul))]).join("\n");

describe("문서와 웹 페이지가 어긋나지 않는다", () => {
  const built = build(PRIVACY_CONTACT);

  it("docs/privacy.md 가 내용에서 만든 것과 같다 (문서만 손으로 고치면 빨개진다)", () => {
    expect(readFileSync(OUTPUTS.markdown, "utf8")).toBe(built.markdown);
  });

  it("웹 페이지가 내용에서 만든 것과 같다 (페이지만 손으로 고치면 빨개진다)", () => {
    expect(readFileSync(OUTPUTS.html, "utf8")).toBe(built.html);
  });

  it("문의처를 바꾸면 두 출력이 함께 바뀐다 (한쪽에 문의처를 박아 두면 빨개진다)", () => {
    const other = build("privacy@example.com");
    expect(other.markdown).toContain("privacy@example.com");
    expect(other.html).toContain("privacy@example.com");
    expect(other.markdown).not.toContain(PRIVACY_CONTACT_PLACEHOLDER);
    expect(other.html).not.toContain(PRIVACY_CONTACT_PLACEHOLDER);
  });

  it("문의처 자리표시는 한 곳(contact.ts)에서만 온다", () => {
    expect(build(PRIVACY_CONTACT_PLACEHOLDER).markdown.split(PRIVACY_CONTACT_PLACEHOLDER).length - 1).toBe(1);
    expect(renderMarkdown(policy("X"))).not.toContain(PRIVACY_CONTACT_PLACEHOLDER);
  });

  it("웹 페이지는 스크립트 · 외부 파일 · 폼이 없다", () => {
    const html = renderHtml(policy("X"));
    expect(html).not.toMatch(/<script|<link|<form|<iframe|<img|src=/i);
    // 앱은 이 페이지를 기기 브라우저로 연다. 웹 퀴즈로 빠지는 링크를 두지 않는다(2026-12-07 주인 요청)
    expect([...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1])).toEqual([]);
    expect(html).toContain("prefers-color-scheme:dark");
  });

  it("웹 페이지에도 문서 사본에도 「돌아가기」 링크가 없다", () => {
    expect(renderHtml(policy("X"))).not.toContain("돌아가기");
    expect(renderMarkdown(policy("X"))).not.toContain("돌아가기");
  });

  it("HTML 특수문자는 막는다", () => {
    expect(renderHtml(policy("<b>&\"x"))).toContain("&lt;b&gt;&amp;&quot;x");
  });
});

describe("방침이 코드와 맞는다", () => {
  const text = textOf(policy("X"));

  it("서버가 받는 행동 이름을 전부 적었다 (행동을 추가하고 방침을 안 고치면 빨개진다)", () => {
    for (const name of EVENT_NAMES) expect(text).toContain(name);
  });

  it("기기에 저장하는 키를 전부 적었다 (web/src · app/src · quiz-state · telemetry 어디든 yk. 키를 더하고 방침을 안 고치면 빨개진다)", () => {
    const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "web/src", "app/src", "quiz-state", "telemetry"], { cwd: root, encoding: "utf8" })
      .split("\n")
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
    const inCode = new Set(files.flatMap((f) => storageKeysIn(read(f))));
    const inPolicy = new Set(text.match(/yk\.[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*/g) ?? []);
    expect([...inCode].sort()).toEqual([
      "yk.anon.v1",
      "yk.completed.v1",
      "yk.consent.usage-granted-at.v1",
      "yk.consent.usage.v1",
      "yk.devtools.funny-wrong.v1",
      "yk.devtools.result-copy.v1",
      "yk.devtools.share-label.v1",
      "yk.events.v1",
      "yk.flags.v1",
      "yk.history.v1",
      "yk.install.v1",
      "yk.progress.v1",
      "yk.words.v1",
    ]);
    // 2026-12-08 에 내린 웹 퀴즈가 브라우저에 남겼을 수 있는 키. 코드에는 없고 방침에만 「남아 있을 수 있다」로 적는다.
    const legacyWebOnly = ["yk.round-flags.v1"];
    expect([...inPolicy].sort()).toEqual([...inCode, ...legacyWebOnly].sort());
  });

  it("키 찾기는 대문자가 든 키도 잡는다 (camelCase 키가 검사를 빠져나가지 않게)", () => {
    expect(storageKeysIn('const K = "yk.devtools.funnyWrong.v1";')).toEqual(["yk.devtools.funnyWrong.v1"]);
  });

  it("키 찾기는 -, 숫자가 든 키도 잡는다", () => {
    expect(storageKeysIn('const K = "yk.round-flags.v1"; const J = `yk.a2.b-c.v10`; const x = "ykx.no";')).toEqual(["yk.round-flags.v1", "yk.a2.b-c.v10"]);
  });

  it("서버 표의 칸이 방침이 말한 것뿐이다 (IP · User-Agent 칸이 생기면 빨개진다)", () => {
    const dir = join(root, "api", "migrations");
    const sql = readdirSync(dir).sort().map((f) => read("api", "migrations", f));
    expect(tablesFrom(sql)).toEqual({
      // 기능 스위치의 상태와 운영자가 바꾼 기록. by 는 관리 화면에 로그인한 운영자이고, 이용자에 관한 칸은 없다.
      flag_log: ["at", "by", "from_state", "id", "name", "run", "to_state"],
      flags: ["name", "run", "state", "updated_at"],
      events: ["anon_id", "app_version", "day", "host", "id", "locale", "name", "props", "received_at"],
      reports: ["anon_id", "day", "id", "locale", "received_at", "word"],
      // 퀴즈 단어 원본. 사람에 관한 칸이 없다. 출처 주소는 word-rules 가 거른다: 계정 정보(user:pass@)와 /@계정 경로는
      // 어느 사이트든, 유튜브 · 인스타그램 · 틱톡은 콘텐츠 주소가 아니면 막는다. 그 밖의 사이트의 프로필 주소
      // (예: https://x.com/name)는 사이트를 모르면 글 주소와 구별할 수 없어 막지 못한다.
      // variants 는 같은 뜻의 다른 꼴이고, word-rules 가 개인정보(이메일 · @아이디 · 전화번호)를 막는다.
      words: ["added_at", "added_by", "examples", "funny_wrong", "id", "locale", "meaning", "origin", "sources", "status", "updated_at", "variants", "word", "word_key"],
    });
  });

  it("서버는 Origin · Content-Length · Authorization · If-None-Match 말고 요청 머리글을 읽지 않는다", () => {
    const files = execFileSync("git", ["ls-files", "api/src"], { cwd: root, encoding: "utf8" })
      .split("\n")
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && f !== "");
    const read_ = files.flatMap((f) => [...read(f).matchAll(/headers\.get\(\s*["']([^"']+)["']/g)].map((m) => m[1]));
    // If-None-Match 는 브라우저가 받아 둔 단어 응답의 ETag 를 되돌려 보내는 값이라 사람을 가리키지 않는다.
    expect(new Set(read_)).toEqual(new Set(["Authorization", "Origin", "Content-Length", "If-None-Match"]));
    for (const f of files) expect(read(f)).not.toMatch(/CF-Connecting-IP|User-Agent|request\.cf\b|cookie/i);
  });

  it("웹 코드가 쿠키를 만들지 않는다", () => {
    const files = execFileSync("git", ["ls-files", "web/src", "quiz-state", "telemetry", "bridge"], { cwd: root, encoding: "utf8" })
      .split("\n")
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
    for (const f of files) expect(read(f)).not.toMatch(/document\.cookie/);
  });

  it("앱의 사용 기록은 고른 사람에게서만, 끄는 곳은 설정의 스위치다 (app/src/usage · consent)", () => {
    expect(text).toContain("「보내기」를 고른 경우에만 아래 정보를 서버로 보냅니다");
    expect(text).toContain("설정의 「사용 기록 보내기」 스위치");
  });

  it("광고 사업자 Google 과 광고 SDK 가 모으는 것을 적었다 (app/src/ui/ResultBanner.tsx)", () => {
    expect(text).toContain("Google AdMob");
    expect(text).toContain("Google Mobile Ads SDK");
    expect(text).toContain("추적 허용 창");
  });

  it("앱의 단어 화면(출처 줄 · 「공유하기」)과 웹의 단어 페이지는 사용 기록을 보내지 않는다고 적었다 (app/src/ui/WordContent.tsx, web/app/w/[id], web/e2e/word.spec.ts)", () => {
    expect(text).not.toContain("「단어 이야기」");
    expect(text).toMatch(/출처 줄을 누르면 그 사이트가 기기 브라우저로 열립니다/);
    expect(text).toMatch(/단어 화면의 「공유하기」는 사용 기록을 보내지 않습니다/);
    expect(text).toMatch(/웹 페이지\(앱 소개 페이지, 단어 페이지 \/w\/<아이디>, 처리방침, 문의\)는 사용 기록을 보내지 않습니다/);
  });

  it("퀴즈는 앱에서만 풀고, 예전 웹 퀴즈가 남긴 기록 · 브라우저 값을 적었다 (web/app/page.tsx 는 소개만)", () => {
    expect(text).toMatch(/퀴즈는 앱에서만 풀 수 있습니다\. 2026-12-08 전에는 웹에서도 퀴즈를 풀 수 있었고/);
    expect(text).toMatch(/웹 페이지는 브라우저의 웹 저장소\(localStorage\)를 쓰지 않고 쿠키도 만들지 않습니다/);
    expect(text).not.toMatch(/웹에는 아직 끄기 설정이 없다/);
  });

  it("결과 · 단어 카드 그림은 기기 안에서 만들고, 사진 보관함은 「이미지 저장」을 고를 때 쓰기만 한다고 적었다 (app/src/native/share.ts, app/app.config.ts)", () => {
    expect(text).toMatch(/결과 화면의 공유 버튼\(「공유하기」 또는 「친구한테 문제 내기」\)은 점수 카드 그림을 기기 안에서 만들어/);
    expect(text).toMatch(/카드에는 앱 이름, 얼굴 표식, 점수, 등급 문구, 그 판에 푼 단어\(단어만 있고 뜻과 맞힘 여부는 없습니다\), 사이트 주소만 있습니다/);
    expect(text).toMatch(/단어 화면의 「공유하기」도 같은 방식으로 단어 카드 그림을 만듭니다/);
    expect(text).toMatch(/단어 카드에는 앱 이름, 얼굴 표식, 단어, 뜻, 첫 예문, 사이트 주소만 있습니다/);
    expect(text).toMatch(/그림은 서버로 보내지 않습니다/);
    expect(text).toMatch(/「이미지 저장」을 고르면[^.]*사진 보관함에 추가해도 되는지 묻습니다/);
    expect(text).toMatch(/앱은 사진 보관함의 사진을 읽지 않습니다/);
  });

  it("쓰는 곳 · 연령 · 문의처 절이 있다", () => {
    const titles = policy("X").sections.map((s) => s.title);
    for (const t of ["6. 정보를 처리하는 다른 회사", "12. 만 14세 미만 아동", "10. 이용자의 권리와 행사 방법", "13. 개인정보 보호책임자", "8. 보관 기간과 파기", "14. 권익침해 구제 방법"]) expect(titles).toContain(t);
    expect(text).toContain("16세 이상");
    expect(text).toContain("자동 삭제는 하지 않습니다");
  });
});

describe("정적 페이지가 Worker 설정과 부딪히지 않는다", () => {
  const wrangler = read("web", "wrangler.jsonc");

  it("정적 파일보다 Worker 를 먼저 부르는 경로가 없어 /privacy/ 는 정적 파일로 간다 (run_worker_first 를 넣으면 빨개진다)", () => {
    expect(wrangler).toMatch(/"assets"\s*:\s*\{\s*"directory"\s*:\s*"\.open-next\/assets"/);
    expect(wrangler).not.toMatch(/run_worker_first/);
  });

  it("모르는 주소를 앱으로 돌리지 않고, 방침 파일은 web/public 에서 정적 파일로 나간다", () => {
    expect(wrangler).not.toMatch(/not_found_handling/);
    expect(OUTPUTS.html).toBe(join(root, "web", "public", "privacy", "index.html"));
  });
});

describe("배포가 도는 조건 (deploy.yml 의 on.push.paths)", () => {
  // 배포되는 것을 만드는 코드의 출발점: Next 가 묶는 폴더, Worker 진입점과 설정 파일,
  // 그리고 배포 잡이 직접 돌리는 스크립트(설정 검사 · 묶기, 문의처 검사, staging 확인 목록).
  const ENTRIES = [
    "web/app",
    "web/src",
    "web/server",
    "web/worker.ts",
    "web/next.config.ts",
    "web/open-next.config.ts",
    "web/smoke",
    "registry/cli-check.ts",
    "registry/cli-build.ts",
    "tools/privacy/cli.ts",
  ];
  // import 를 따라가서는 보이지 않지만 바뀌면 배포가 달라지는 것.
  const NOT_IMPORTED: Record<string, string> = {
    "config/**": "npm run build 가 파일로 읽어 웹 정적 파일(설정 JSON)로 묶는다",
    "schema/**": "registry/schema.ts 가 파일로 읽어 설정 검사의 기준으로 쓴다",
    "scripts/ci/**": "배포 잡의 run 단계가 wrangler 를 이 스크립트로 부른다",
    "package.json": "작업 공간과 npm 스크립트(check · build)를 정한다",
    "package-lock.json": "npm ci 가 까는 의존성 판을 정한다",
    ".github/workflows/deploy.yml": "배포 절차 자체",
  };

  const pushPaths = (): string[] => {
    const yml = read(".github", "workflows", "deploy.yml");
    const block = yml.slice(yml.indexOf("\n    paths:\n"), yml.indexOf("\n  workflow_dispatch:"));
    const quoted = [...block.matchAll(/^ {6}- "([^"]+)"$/gm)].map((m) => m[1]);
    // 따옴표 모양이 다른 줄은 위 정규식이 못 읽는다. 못 읽은 줄이 있으면 아래 시험들이 그 폴더를 놓치므로 여기서 멈춘다.
    const listed = [...block.matchAll(/^ {6}- /gm)].length;
    if (quoted.length !== listed) throw new Error(`deploy.yml 의 paths ${listed}줄 가운데 ${quoted.length}줄만 읽었어요. 큰따옴표로 적어 주세요.`);
    return quoted;
  };
  const covers = (pattern: string, file: string) => (pattern.endsWith("/**") ? file.startsWith(pattern.slice(0, -2)) : file === pattern);

  // web/tsconfig.json 의 별칭(@yk/…)도 따라간다. 별칭을 바꿔도 이 시험이 따로 고칠 곳이 없게 거기서 읽는다.
  const aliases = Object.entries(JSON.parse(read("web", "tsconfig.json")).compilerOptions.paths as Record<string, string[]>).map(
    ([from, [to]]) => ({ prefix: from.replace(/\*$/, ""), target: join("web", to.replace(/\*$/, "")) }),
  );
  const isFile = (path: string) => existsSync(join(root, path)) && statSync(join(root, path)).isFile();
  const resolveImport = (from: string, spec: string): string | null => {
    const alias = aliases.find((a) => spec.startsWith(a.prefix));
    if (alias === undefined && !spec.startsWith(".")) return null;
    const base = alias ? join(alias.target, spec.slice(alias.prefix.length)) : join(dirname(from), spec);
    const found = [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find(isFile);
    // OpenNext 가 빌드 때 만드는 파일(web/.open-next)은 빌드 전에는 없다. 그 밖에 못 찾으면 시험이 빠뜨린 것이라 던진다.
    if (found === undefined && !base.includes(".open-next")) throw new Error(`${from} 의 import "${spec}" 를 찾지 못했다`);
    return found ?? null;
  };
  const importClosure = (): string[] => {
    const listed = execFileSync("git", ["ls-files", "-co", "--exclude-standard", ...ENTRIES], { cwd: root, encoding: "utf8" })
      .split("\n")
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
    const seen = new Set<string>();
    const queue = [...listed];
    while (queue.length > 0) {
      const file = queue.pop()!;
      if (seen.has(file)) continue;
      seen.add(file);
      if (!/\.tsx?$/.test(file)) continue;
      for (const m of read(file).matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["']([^"']+)["']/g)) {
        const next = resolveImport(file, m[1]);
        if (next !== null) queue.push(next);
      }
    }
    return [...seen].sort();
  };

  it("배포되는 코드가 web/ 밖에서 가져오는 파일은 모두 paths 에 걸린다 (지원 페이지 문구만 바꿔도 배포가 돈다)", () => {
    const paths = pushPaths();
    const closure = importClosure();
    expect(closure).toContain("tools/support/contact.ts");
    expect(closure.filter((f) => !paths.some((p) => covers(p, f)))).toEqual([]);
    for (const p of Object.keys(NOT_IMPORTED)) expect(paths).toContain(p);
  });

  it("paths 에는 배포를 바꾸는 것만 있다 (배포에 안 쓰는 폴더를 넣으면 빨개진다)", () => {
    const closure = importClosure();
    const unused = pushPaths().filter((p) => !(p in NOT_IMPORTED) && !closure.some((f) => covers(p, f)));
    expect(unused).toEqual([]);
  });
});

describe("마이그레이션 읽기", () => {
  const base = "CREATE TABLE events (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL\n);\nCREATE INDEX events_name ON events (name);";

  it("ALTER TABLE ADD COLUMN 으로 더한 칸도 센다 (CREATE TABLE 만 읽으면 빨개진다)", () => {
    const tables = tablesFrom([base, "ALTER TABLE events ADD COLUMN ip TEXT;"]);
    expect(tables.events).toEqual(["id", "ip", "name"]);
  });

  it("모르는 문장 모양은 무시하지 않고 던진다", () => {
    expect(() => tablesFrom([base, "ALTER TABLE events RENAME COLUMN name TO ip;"])).toThrow(/모르는 SQL/);
    expect(() => tablesFrom([base, "DROP TABLE events;"])).toThrow(/모르는 SQL/);
    expect(() => tablesFrom(["ALTER TABLE ghost ADD COLUMN x TEXT;"])).toThrow(/없는 표/);
  });
});

describe("배포 전 문의처 검사", () => {
  it.each([PRIVACY_CONTACT_PLACEHOLDER, "", "  ", ` ${PRIVACY_CONTACT_PLACEHOLDER} `])("자리표시 %j 이면 1 과 ::error:: 한국어 메시지 (검사를 지우면 빨개진다)", (contact) => {
    const lines: string[] = [];
    expect(requireContact(contact, (l) => lines.push(l))).toBe(1);
    expect(lines).toEqual([`::error::${CONTACT_ERROR}`]);
    expect(CONTACT_ERROR).toContain("tools/privacy/contact.ts");
  });

  it("실제 문의처이면 0 이고 아무것도 안 낸다 (저장소의 현재 값에 기대지 않는다)", () => {
    const lines: string[] = [];
    expect(requireContact("privacy@example.com", (l) => lines.push(l))).toBe(0);
    expect(lines).toEqual([]);
  });

  // deploy.yml 은 잡이 둘(staging · production)이다. 글자 위치를 파일 전체에서 비교하면 잡이 바뀌어도 통과하므로 잡 덩어리를 잘라 본다.
  const deployJobs = () => {
    const yml = read(".github", "workflows", "deploy.yml");
    const staging = yml.indexOf("\n  staging:\n");
    const production = yml.indexOf("\n  production:\n");
    expect(staging).toBeGreaterThan(0);
    expect(production).toBeGreaterThan(staging);
    return { staging: yml.slice(staging, production), production: yml.slice(production) };
  };

  it("staging 잡이 npm ci 다음, 검사 · 빌드 · staging 올리기 앞에서 이 검사를 부른다", () => {
    const { staging } = deployJobs();
    const at = (needle: string) => staging.indexOf(needle);
    const contact = at("tools/privacy/cli.ts --require-contact");
    expect(at("npm ci")).toBeGreaterThan(0);
    expect(contact).toBeGreaterThan(at("npm ci"));
    expect(at("npm run check")).toBeGreaterThan(contact);
    expect(at("wrangler-quiet.sh deploy --env staging")).toBeGreaterThan(contact);
  });

  it("실서버 잡은 staging 잡(확인 목록까지)이 통과해야 돌고, 올리기 앞에서 D1 을 확인한다 (관문을 지우면 빨개진다)", () => {
    const { staging, production } = deployJobs();
    expect(production).toMatch(/^ {4}needs: staging$/m);
    expect(staging.indexOf("wrangler-quiet.sh deploy --env staging")).toBeGreaterThan(0);
    expect(staging.indexOf("smoke/run.ts")).toBeGreaterThan(staging.indexOf("wrangler-quiet.sh deploy --env staging"));
    expect(production.indexOf("DB 가 만들어졌는지 확인")).toBeGreaterThan(0);
    expect(production.indexOf("wrangler-quiet.sh deploy")).toBeGreaterThan(production.indexOf("DB 가 만들어졌는지 확인"));
  });

  /** 잡 안에서 smoke/run.ts 를 부르는 줄(인자까지). 줄마다 하나씩. */
  const smokeRuns = (job: string) => job.split("\n").filter((line) => line.includes("smoke/run.ts"));

  it("staging 잡은 올린 뒤 설정에서 읽은 주소로 전체 목록(관리 흐름 · 쓰는 확인까지)을 돌린다 (읽기만으로 줄이면 빨개진다)", () => {
    const { staging } = deployJobs();
    const deploy = staging.indexOf("wrangler-quiet.sh deploy --env staging");
    const base = staging.indexOf("smoke/base-url.ts staging");
    expect(base).toBeGreaterThan(deploy);
    // 이번 실행의 토큰으로 /api/stats 가 200 을 줄 때까지(새 판만 그 토큰을 안다) 기다린 뒤에 확인한다.
    const wait = staging.indexOf('scripts/ci/wait-until.sh 180 "$base/api/stats?from=$day&to=$day" --header-file "$header"');
    expect(wait).toBeGreaterThan(base);
    const runs = smokeRuns(staging);
    expect(runs).toHaveLength(1);
    expect(staging.indexOf(runs[0])).toBeGreaterThan(wait);
    expect(runs[0]).toContain("--admin-token-file");
    expect(runs[0]).toContain("--stats-token-file");
    expect(runs[0]).not.toContain("--read-only");
  });

  it("실서버 잡은 올린 뒤에 / 가 이번 빌드의 아이디를 줄 때까지 기다리고, 그다음 읽기만 목록을 돌린다 (확인을 빼거나 올리기 앞으로 옮기면 빨개진다)", () => {
    const { production } = deployJobs();
    const deploy = production.lastIndexOf("wrangler-quiet.sh deploy");
    const base = production.indexOf("smoke/base-url.ts production");
    expect(deploy).toBeGreaterThan(0);
    expect(base).toBeGreaterThan(deploy);
    const buildId = production.indexOf('build_id="$(cat .open-next/assets/BUILD_ID)"');
    expect(buildId).toBeGreaterThan(base);
    const wait = production.indexOf('../scripts/ci/wait-until.sh 300 "$base/" --body-contains "$build_id"');
    expect(wait).toBeGreaterThan(buildId);
    const runs = smokeRuns(production);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toContain("--read-only");
    expect(production.indexOf(runs[0])).toBeGreaterThan(wait);
    // 실서버에 쓰는 확인에 필요한 토큰을 넘기지 않는다.
    expect(runs[0]).not.toMatch(/--(stats|admin)-token-file/);
  });

  it("noindex 는 설정에서 NOINDEX 를 켠 staging 만 기대하고, 실서버 확인은 noindex 가 없어야 통과한다", () => {
    const { staging, production } = deployJobs();
    expect(workerConfig(wranglerEnvOf("staging")).vars.NOINDEX).toBe("1");
    expect(workerConfig(wranglerEnvOf("production")).vars.NOINDEX).toBeUndefined();
    expect(smokeRuns(staging)[0]).toContain("--noindex");
    expect(smokeRuns(production)[0]).not.toContain("--noindex");
  });

  it("정적 파일의 noindex 규칙은 실서버로 넘길 빌드를 올린 뒤, staging 에 올리기 전에만 더한다 (순서를 바꾸면 실서버에 noindex 가 실린다)", () => {
    const { staging, production } = deployJobs();
    const upload = staging.indexOf("actions/upload-artifact");
    const rule = staging.indexOf("smoke/noindex-assets.ts");
    expect(upload).toBeGreaterThan(0);
    expect(rule).toBeGreaterThan(upload);
    expect(staging.indexOf("wrangler-quiet.sh deploy --env staging")).toBeGreaterThan(rule);
    expect(production).not.toContain("noindex-assets");
  });

  it("워크플로는 도메인을 적지 않고 설정(web/wrangler.jsonc)에서 읽는다", () => {
    const yml = read(".github", "workflows", "deploy.yml");
    for (const target of TARGETS) expect(yml).not.toContain(hostOf(target));
    expect(yml).not.toMatch(/workers\.dev/);
  });
});

/** web/wrangler.jsonc 를 wrangler 가 읽는 대로 읽는다. env 가 없으면 맨 위(실서버) 설정. */
const workerConfig = (env: string | undefined) => unstable_readConfig({ config: join(root, "web", "wrangler.jsonc"), env }, { hideWarnings: true });
const TARGETS: Target[] = ["production", "staging"];
/** 확인 단계가 쓰는 그 환경의 도메인. 커스텀 도메인이 하나가 아니면 readBaseUrl 이 던진다. */
const hostOf = (target: Target) => new URL(readBaseUrl(target)).host;

describe("Worker 주소 (web/wrangler.jsonc)", () => {
  it.each(TARGETS)("%s 는 커스텀 도메인이 꼭 하나이고(아니면 readBaseUrl 이 던진다) workers.dev 주소는 꺼져 있다", (target) => {
    expect(hostOf(target)).not.toBe("");
    expect(workerConfig(wranglerEnvOf(target)).workers_dev).toBe(false);
  });

  it("두 환경의 도메인이 서로 다르고, 단어 페이지의 절대 주소(SITE_ORIGIN)는 그 환경의 도메인이다", () => {
    expect(hostOf("production")).not.toBe(hostOf("staging"));
    for (const target of TARGETS) expect(workerConfig(wranglerEnvOf(target)).vars.SITE_ORIGIN).toBe(`https://${hostOf(target)}`);
  });
});
