// 배포한 Worker 에 확인 목록(checks.ts)을 돌린다. CI 의 staging 단계가 부른다.
// 사용: npx tsx smoke/run.ts --base-file <주소 파일> [--stats-token-file <토큰 파일>]
// 주소와 토큰은 파일로만 받는다. 명령줄에 두면 CI 로그와 프로세스 목록에 남는다. 출력에도 찍지 않는다.
// 줄마다 `SMOKE ok <이름>` 또는 `SMOKE FAIL <이름> <까닭>`. 하나라도 실패면 1, 인자가 틀리거나 토큰 파일이 비어 있으면 2 로 끝난다.
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { runChecks } from "./checks";

async function main(): Promise<number> {
  let values: { "base-file"?: string; "stats-token-file"?: string };
  try {
    ({ values } = parseArgs({ options: { "base-file": { type: "string" }, "stats-token-file": { type: "string" } } }));
  } catch (error) {
    console.error(`인자가 틀렸어요: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
  if (values["base-file"] === undefined) {
    console.error("사용: smoke/run.ts --base-file <주소 파일> [--stats-token-file <토큰 파일>]");
    return 2;
  }
  const base = (await readFile(values["base-file"], "utf8")).trim();
  const tokenFile = values["stats-token-file"];
  let statsToken: string | undefined;
  if (tokenFile !== undefined) {
    statsToken = (await readFile(tokenFile, "utf8")).trim();
    // 토큰을 주라고 했는데 비어 있으면 통계 확인을 조용히 건너뛰지 않는다. 토큰을 만드는 단계가 고장 난 것이다.
    if (statsToken === "") {
      console.error("--stats-token-file 의 파일이 비어 있어요. 통계 확인을 건너뛰지 않고 멈춥니다.");
      return 2;
    }
  }

  const results = await runChecks({ base, fetch, statsToken });
  for (const result of results) {
    console.log(result.ok ? `SMOKE ok ${result.name}` : `SMOKE FAIL ${result.name} ${result.error}`);
  }
  const passed = results.filter((result) => result.ok).length;
  console.log(`SMOKE ${passed}/${results.length} 통과`);
  return passed === results.length ? 0 : 1;
}

process.exitCode = await main();
