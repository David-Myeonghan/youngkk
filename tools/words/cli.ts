// `npm run word -- <명령>` 의 진입점. node 에 기대는 것(파일 · 환경 · 집 폴더)만 여기서 이어 주고, 일은 run.ts 가 한다.
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { runCli } from "./run";

// npm run 은 저장소 루트에서 돌므로, 상대 경로는 명령을 친 폴더(INIT_CWD) 기준으로 푼다. tsx 로 바로 부르면 INIT_CWD 가 없다.
const cwd = process.env.INIT_CWD ?? process.cwd();

process.exitCode = await runCli(process.argv.slice(2), {
  fetch: globalThis.fetch,
  env: process.env,
  home: homedir(),
  readText: (path) => readFile(resolve(cwd, path), "utf8"),
  now: Date.now,
  out: (line) => console.log(line),
  err: (line) => console.error(line),
});
