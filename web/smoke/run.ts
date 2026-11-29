// 배포한 Worker 에 확인 목록(checks.ts)을 돌린다. CI 의 staging 잡이 올린 뒤에, 실서버 잡이 올린 뒤에 부른다.
// 사용: npx tsx smoke/run.ts --base-file <주소 파일> [--stats-token-file <토큰 파일>] [--admin-token-file <토큰 파일>] [--read-only] [--noindex]
// 주소와 토큰은 파일로만 받는다. 토큰을 명령줄에 두면 CI 로그와 프로세스 목록에 남는다. 주소 · 토큰 모두 출력에 찍지 않는다.
// 관리 토큰을 주면 시험 단어를 넣고 게시했다가 내리는 관리 흐름(adminChecks)까지 돈다.
// --read-only: 쓰는 확인(이벤트 · 통계 · 관리 흐름)을 하나도 돌리지 않는다. 사람이 쓰는 실서버에 시험 기록을 남기지 않으려고 쓴다.
// --noindex: 응답에 X-Robots-Tag: noindex 가 있어야 한다(staging). 주지 않으면 없어야 한다(실서버).
// 줄마다 `SMOKE ok <이름>` 또는 `SMOKE FAIL <이름> <까닭>`, 판정에 쓰지 않는 기록은 `SMOKE info <기록>`.
// 하나라도 실패면 1, 인자가 틀리거나 토큰 파일이 비어 있으면 2 로 끝난다.
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { realClock, runChecks } from "./checks";

const USAGE =
  "사용: smoke/run.ts --base-file <주소 파일> [--stats-token-file <토큰 파일>] [--admin-token-file <토큰 파일>] [--read-only] [--noindex]";

/** 토큰 파일을 읽는다. 주라고 했는데 비어 있으면 그 확인을 조용히 건너뛰지 않는다. 토큰을 만드는 단계가 고장 난 것이다. */
async function readToken(file: string | undefined, option: string): Promise<{ ok: true; token: string | undefined } | { ok: false }> {
  if (file === undefined) return { ok: true, token: undefined };
  const token = (await readFile(file, "utf8")).trim();
  if (token !== "") return { ok: true, token };
  console.error(`${option} 의 파일이 비어 있어요. 그 확인을 건너뛰지 않고 멈춥니다.`);
  return { ok: false };
}

async function main(): Promise<number> {
  let values: { "base-file"?: string; "stats-token-file"?: string; "admin-token-file"?: string; "read-only": boolean; noindex: boolean };
  try {
    ({ values } = parseArgs({
      options: {
        "base-file": { type: "string" },
        "stats-token-file": { type: "string" },
        "admin-token-file": { type: "string" },
        "read-only": { type: "boolean", default: false },
        noindex: { type: "boolean", default: false },
      },
    }));
  } catch (error) {
    console.error(`인자가 틀렸어요: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
  if (values["base-file"] === undefined) {
    console.error(USAGE);
    return 2;
  }
  const base = (await readFile(values["base-file"], "utf8")).trim();
  const stats = await readToken(values["stats-token-file"], "--stats-token-file");
  if (!stats.ok) return 2;
  const admin = await readToken(values["admin-token-file"], "--admin-token-file");
  if (!admin.ok) return 2;

  const results = await runChecks({
    base,
    fetch,
    statsToken: stats.token,
    adminToken: admin.token,
    readOnly: values["read-only"],
    noindex: values.noindex,
    clock: realClock,
  });
  for (const result of results) {
    console.log(result.ok ? `SMOKE ok ${result.name}` : `SMOKE FAIL ${result.name} ${result.error}`);
    if (result.ok && result.info !== undefined) console.log(`SMOKE info ${result.info}`);
  }
  const passed = results.filter((result) => result.ok).length;
  console.log(`SMOKE ${passed}/${results.length} 통과`);
  return passed === results.length ? 0 : 1;
}

process.exitCode = await main();
