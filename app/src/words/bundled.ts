import type { Word } from "../../../quiz-core/types";
import { parseWords } from "../../../quiz-state/words";

// 꾸러미 단어 파일은 `npm run words -w app` 이 만들고 저장소에는 넣지 않는다(.gitignore).
// CI 의 타입 검사는 그 파일 없이 돌므로 import 대신 require 로 읽는다: tsc 는 .ts 안의 require 경로를 찾지 않고,
// Metro 는 찾는다. 그래서 파일이 없으면 타입 검사가 아니라 번들이 실패하고, 단어 없는 앱은 만들어지지 않는다.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- 위 이유로 일부러 require 를 쓴다
const raw: unknown = require("../../assets/words.ko-KR.json");

/**
 * 앱에 든 단어. 파일 모양이 틀리면 빈 목록이고, 모양이 틀린 낱개 단어는 빠진다.
 * 스토어 빌드에서 releaseCheck 가 보장하는 것은 파일이 있고 count 가 words 배열 길이와 같으며 MIN_STORE_WORDS 이상이고,
 * 파일의 source 가 스토어 웹 주소의 출처와 같다는 것뿐이다. 앱은 source 칸을 읽지 않는다(없는 옛 파일도 그대로 읽는다).
 * 낱개 단어 모양은 그 파일을 쓰는 `npm run words` 가 parseWords 로 거른다.
 */
export const bundledWords: Word[] = parseWords(raw) ?? [];
