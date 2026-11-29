import type { Word } from "../quiz-core/types";
import { isRecord, isString } from "./guards";

/** 단어 파일을 받는 시간 제한. 웹의 첫 화면과 앱의 뒤에서 받기가 같이 쓴다. */
export const WORDS_TIMEOUT_MS = 8_000;

function toWord(raw: unknown): Word | null {
  if (!isRecord(raw)) return null;
  const { id, word, meaning, examples, origin, funnyWrong, addedAt } = raw;
  if (!isString(id) || !isString(word) || !isString(meaning) || !isString(addedAt)) return null;
  if (!Array.isArray(examples) || !examples.every(isString)) return null;
  const result: Word = { id, word, meaning, examples: [...examples], addedAt };
  if (isString(origin)) result.origin = origin;
  if (Array.isArray(funnyWrong)) result.funnyWrong = funnyWrong.filter(isString);
  return result;
}

/**
 * 단어 파일 본문을 단어 목록으로 읽는다. 파일 모양 자체가 틀리면 null 이고,
 * 낱개 단어가 틀리면 그 단어만 건너뛴다(한 단어 때문에 나머지를 못 쓰게 하지 않는다).
 * 0개일 때 어떻게 할지는 부르는 쪽이 정한다(웹의 loadWords 는 "empty" 를 낸다).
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
