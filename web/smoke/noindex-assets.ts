// staging 에 올릴 정적 파일에도 X-Robots-Tag: noindex 를 단다. 정적 파일은 Worker 를 거치지 않아 Worker 의 NOINDEX 설정이 닿지 않는다.
// 사용: npx tsx smoke/noindex-assets.ts <_headers 파일>   (web/ 에서, OpenNext 빌드 뒤. 보통 .open-next/assets/_headers)
// _headers 는 두 환경이 같은 빌드를 나눠 쓴다. 그래서 web/public/_headers 에 적지 않는다. 배포 워크플로는 실서버 잡에 넘길 빌드를
// 먼저 올려 둔 뒤에 staging 작업 폴더에서만 이것을 부르고, Playwright 미리 보기는 staging 과 같은 모양을 보려고 부른다.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { NOINDEX_ROBOTS_TAG } from "../server/noindex";

/** _headers 글 끝에 모든 경로(/*)의 X-Robots-Tag 규칙을 덧붙인 글. 이미 있으면 두 번 부른 것이라 던진다. */
export function withNoindexRule(headers: string): string {
  if (/x-robots-tag/i.test(headers)) throw new Error("_headers 에 이미 X-Robots-Tag 가 있어요. 같은 빌드에 두 번 더하지 않아요.");
  const body = headers.trimEnd();
  return `${body === "" ? "" : `${body}\n`}\n/*\n  X-Robots-Tag: ${NOINDEX_ROBOTS_TAG}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length !== 1) {
    console.error("사용: smoke/noindex-assets.ts <_headers 파일>");
    process.exitCode = 2;
  } else {
    // 파일이 없으면 readFileSync 가 던져 멈춘다. 빌드가 _headers 를 옮기지 않았다면 새로 만들지 않고 그 사실을 드러낸다.
    writeFileSync(args[0], withNoindexRule(readFileSync(args[0], "utf8")));
    console.log("정적 파일에 X-Robots-Tag: noindex 규칙을 더했어요.");
  }
}
