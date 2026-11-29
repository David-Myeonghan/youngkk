import type { Word } from "../quiz-core/types";
import { isRecord, isString } from "./guards";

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
