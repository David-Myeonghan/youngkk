import { P, type LoadedWord, type Problem, type Word } from "./types";
import { bannedFor } from "./banned";
import { bannedProblems, normKey, parseWord, piiProblems, quizProblems, sourceProblems, type RuleProblem } from "./word-rules";

// 단어 한 개의 규칙은 word-rules.ts 한 곳에 있다(서버도 같은 것을 쓴다). 여기는 파일 · 여러 단어에 걸친 검사만 한다.
export { normKey, normText, platformOf } from "./word-rules";

export function checkFormat(w: LoadedWord): Problem[] {
  const out: Problem[] = [];
  const d = w.data as any;
  if (d && d.__parseError) return [P(w.path, "형식", `JSON 아님: ${d.__parseError}`)];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*\.json$/.test(w.fileName)) out.push(P(w.path, "형식", "파일 이름은 영문 소문자·숫자·- 만"));
  const r = parseWord(d);
  if (!r.ok) { out.push(...at(w.path, r.problems)); return out; }
  if (r.word.locale !== w.folderLocale) out.push(P(w.path, "형식", `폴더 로케일 ${w.folderLocale} ≠ 파일 locale ${r.word.locale}`));
  if (`${r.word.id}.json` !== w.fileName) out.push(P(w.path, "형식", `파일 이름 ≠ id(${r.word.id})`));
  return out;
}

const at = (path: string, ps: RuleProblem[]): Problem[] => ps.map(p => P(path, p.rule, p.message));

export interface Valid { path: string; word: Word }
export function checkDuplicates(ws: Valid[], changedFiles: string[]): Problem[] {
  const changed = new Set(changedFiles);
  const rank = (v: Valid) => [Number(changed.has(v.path)), Number(v.word.status === "retired")];
  const seen = new Map<string, string>(); const out: Problem[] = [];
  const sorted = [...ws].sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    return ra[0] - rb[0] || ra[1] - rb[1] || a.path.localeCompare(b.path);
  });
  for (const { path, word } of sorted) {
    const k = `${word.locale}\u0000${normKey(word.word)}`;
    const first = seen.get(k);
    if (first) out.push(P(path, "중복", `「${word.word}」 이미 있음: ${first}`)); else seen.set(k, path);
  }
  return out;
}

export const checkSources = (ws: Valid[]): Problem[] => ws.flatMap(({ path, word }) => at(path, sourceProblems(word)));
export const checkBanned = (ws: Valid[], banned: Record<string, readonly string[]>): Problem[] =>
  ws.flatMap(({ path, word }) => at(path, bannedProblems(word, bannedFor(word.locale, banned))));
export const checkQuiz = (ws: Valid[]): Problem[] => ws.flatMap(({ path, word }) => at(path, quizProblems(word)));
export const checkPII = (ws: Valid[]): Problem[] => ws.flatMap(({ path, word }) => at(path, piiProblems(word)));

const BOT_FILE = /^words\/[a-z]{2}-[A-Z]{2}\/[a-z0-9]+(-[a-z0-9]+)*\.json$/;
export function checkScope(changed: string[], deleted: string[], isBot: boolean): Problem[] {
  if (!isBot) return [];
  return [
    ...changed.filter(f => !BOT_FILE.test(f)).map(f => P(f, "변경 범위", "봇 PR 은 words/<로케일>/<id>.json 만 바꿀 수 있음")),
    ...deleted.map(f => P(f, "변경 범위", "봇 PR 은 파일을 지울 수 없음")),
  ];
}
