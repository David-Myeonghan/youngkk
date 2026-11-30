// 로컬 미리 보기를 띄우는 명령. npm run preview 와 Playwright 의 webServer 가 이 한 곳을 쓴다.
// 배포 워크플로의 staging 과 같은 순서 · 같은 모양이다: 설정 JSON 을 만들어 public/ 에 넣고 → Next 빌드 + OpenNext 묶기 →
// 정적 파일에 noindex 규칙(smoke/noindex-assets.ts) → 로컬 D1 에 표 → workerd 로 띄우기(NOINDEX 를 켜고, 통계 · 관리 토큰은 시험용 값).
// SITE_ORIGIN 은 실서버 도메인 대신 이 미리 보기 주소로 바꿔, 단어 페이지의 절대 주소가 여기를 가리키게 한다.
// 사용: npx tsx e2e/preview.ts [--port <번호>]   (web/ 에서. npm run preview 가 이것을 부른다)
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

/** 미리 보기의 통계 토큰. 배포용 값이 아니다. */
export const PREVIEW_STATS_TOKEN = "e2e-token";
/** 미리 보기의 관리 토큰. 배포용 값이 아니다. */
export const PREVIEW_ADMIN_TOKEN = "e2e-admin";
/** npm run preview 가 띄우는 포트. Playwright 는 자기 포트를 따로 준다. */
const DEFAULT_PORT = 4173;

/** web/ 에서 셸로 돌릴 명령 한 줄. 단계가 하나라도 실패하면 거기서 멈춘다. */
export function previewCommand(port: number): string {
  return [
    "npm --prefix .. run build",
    "cp ../dist/config.*.json public/",
    "npm run cf:build",
    "npx tsx smoke/noindex-assets.ts .open-next/assets/_headers",
    "npx wrangler d1 migrations apply yeongkk --local",
    `npx opennextjs-cloudflare preview --port ${port} --var STATS_TOKEN:${PREVIEW_STATS_TOKEN} --var ADMIN_TOKEN:${PREVIEW_ADMIN_TOKEN} --var SITE_ORIGIN:http://localhost:${port} --var NOINDEX:1`,
  ].join(" && ");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { port: { type: "string" } } });
  const port = values.port === undefined ? DEFAULT_PORT : Number(values.port);
  if (!Number.isInteger(port) || port <= 0) {
    console.error("사용: e2e/preview.ts [--port <번호>]");
    process.exit(2);
  }
  const child = spawn("sh", ["-c", previewCommand(port)], { cwd: fileURLToPath(new URL("..", import.meta.url)), stdio: "inherit" });
  child.on("exit", (code, signal) => process.exit(code ?? (signal === null ? 1 : 128)));
}
