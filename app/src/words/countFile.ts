import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// 빌드 설정(app.config.ts)과 단어 꾸러미 스크립트에서만 쓴다. node:fs 를 쓰므로 앱 코드는 이 파일을 부르지 않는다.
// 자리는 이 파일 기준으로 잡는다(Expo 설정 로더는 이 파일을 ES 모듈로 읽어 __dirname 이 없다).
export const BUNDLED_WORDS_PATH = fileURLToPath(new URL("../../assets/words.ko-KR.json", import.meta.url));

/**
 * 꾸러미 파일의 단어 수. 없거나 · 못 읽거나 · `{ count, words }` 의 두 수가 다르면 null.
 * quiz-state 의 parseWords 를 여기서 부르지 않는다: Expo 설정 로더는 Node 의 ESM 규칙으로 저장소 루트의
 * 파일을 읽어 확장자 없는 import(quiz-state/words.ts → ./guards)를 찾지 못한다. 대신 이 파일을 쓰는
 * `npm run words` 가 parseWords 로 걸러 count 를 적으므로, count 가 words 길이와 맞는지만 본다.
 */
export function readBundledWordCount(path: string = BUNDLED_WORDS_PATH): number | null {
  let body: unknown;
  try {
    body = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const { count, words } = body as { count?: unknown; words?: unknown };
  if (!Array.isArray(words) || count !== words.length) return null;
  return count;
}
