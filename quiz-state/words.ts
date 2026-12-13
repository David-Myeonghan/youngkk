import type { Word } from "../quiz-core/types";
import { isRecord, isString } from "./guards";

/** 단어 파일을 받는 시간 제한. 앱의 뒤에서 받기가 쓴다. */
export const WORDS_TIMEOUT_MS = 8_000;

/**
 * 출처로 받는 주소: https:// 뒤에 호스트(글자 · 숫자 · 점 · 붙임표)와 포트가 오고, 그 뒤는 공백 없는 경로 · 쿼리 · 해시뿐이다.
 * 호스트 앞에 사용자 정보(`이름@`)가 든 주소는 받지 않는다 — 화면에 보이는 사이트 이름과 실제로 열리는 곳이 달라진다(경로 안의 @ 는 된다).
 */
const SOURCE_URL = /^https:\/\/[a-z0-9.-]+(?::\d{1,5})?(?:[/?#]\S*)?$/i;
const isSourceUrl = (value: unknown): value is string => isString(value) && value.startsWith("https://") && SOURCE_URL.test(value);

/** 출처 목록. https 주소만 든 배열일 때만 쓰고, 하나라도 틀리면(또는 비었으면) 없는 것으로 본다. 단어 자체는 버리지 않는다. */
const sourcesOf = (value: unknown): string[] | undefined =>
  Array.isArray(value) && value.length > 0 && value.every(isSourceUrl) ? [...value] : undefined;

function toWord(raw: unknown): Word | null {
  if (!isRecord(raw)) return null;
  const { id, word, meaning, examples, origin, funnyWrong, addedAt } = raw;
  if (!isString(id) || !isString(word) || !isString(meaning) || !isString(addedAt)) return null;
  if (!Array.isArray(examples) || !examples.every(isString)) return null;
  const result: Word = { id, word, meaning, examples: [...examples], addedAt };
  if (isString(origin)) result.origin = origin;
  if (Array.isArray(funnyWrong)) result.funnyWrong = funnyWrong.filter(isString);
  const sources = sourcesOf(raw.sources);
  if (sources !== undefined) result.sources = sources;
  const variants = Array.isArray(raw.variants) ? raw.variants.filter(isString) : [];
  if (variants.length > 0) result.variants = variants;
  return result;
}

/**
 * 단어 파일 본문을 단어 목록으로 읽는다. 파일 모양 자체가 틀리면 null 이고,
 * 낱개 단어가 틀리면 그 단어만 건너뛴다(한 단어 때문에 나머지를 못 쓰게 하지 않는다).
 * 0개일 때 어떻게 할지는 부르는 쪽이 정한다.
 */
export function parseWords(body: unknown): Word[] | null {
  if (!isRecord(body) || !Array.isArray(body.words)) return null;
  return body.words.map(toWord).filter((w): w is Word => w !== null);
}

/**
 * 단어 파일이 잘리지 않았는지: 적힌 count 가 words 배열 길이와 같다. 낱개 단어의 모양은 보지 않는다(그건 parseWords).
 * 받다 끊긴 파일이나 일부만 담긴 파일을 「단어가 줄었다」로 잘못 읽지 않으려고 쓴다.
 */
export function isWholeWordFile(body: unknown): boolean {
  return isRecord(body) && Array.isArray(body.words) && body.count === body.words.length;
}
