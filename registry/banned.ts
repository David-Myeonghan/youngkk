// 로케일별 금지어. 단어 명령(tools/words)과 서버(Worker)가 같은 목록을 쓴다. Worker 는 파일을 못 읽어 TypeScript 모듈로 둔다.
// 한 줄에 하나. 칸마다 normText(전각 · 보이지 않는 글자 · 대소문자를 맞춘 글)로 비교한다.
export const BANNED: Record<string, readonly string[]> = {
  "ko-KR": [],
};

/** 그 로케일의 금지어. 목록을 두지 않은 로케일은 막을 말을 아직 정하지 않은 것이라 빈 목록이다. */
export function bannedFor(locale: string, table: Record<string, readonly string[]> = BANNED): readonly string[] {
  return Object.hasOwn(table, locale) ? table[locale] : [];
}
