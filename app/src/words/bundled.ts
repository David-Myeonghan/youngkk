import type { Word } from "../../../quiz-core/types";
import { parseWords } from "../../../quiz-state/words";

// 꾸러미 단어 파일은 `npm run words -w app` 이 만들고 저장소에는 넣지 않는다(.gitignore).
// CI 의 타입 검사는 그 파일 없이 돌므로 import 대신 require 로 읽는다: tsc 는 .ts 안의 require 경로를 찾지 않고,
// Metro 는 찾는다. 그래서 파일이 없으면 타입 검사가 아니라 번들이 실패하고, 단어 없는 앱은 만들어지지 않는다.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- 위 이유로 일부러 require 를 쓴다
const raw: unknown = require("../../assets/words.ko-KR.json");

/** 앱에 든 단어. 모양이 틀린 파일이면 빈 목록이고, 스토어 빌드는 releaseCheck 가 단어 수로 막는다. */
export const bundledWords: Word[] = parseWords(raw) ?? [];
