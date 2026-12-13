import type { Word } from "../../../quiz-core/types";
import type { SharePieces } from "../share";

/** 단어 화면(단어 카드 · 단어 상세)의 「출처」 칸 이름, 「공유하기」 버튼 글, 출처 줄을 누르면 일어날 일. */
export const WORD_COPY = { sources: "출처", share: "공유하기", sourceHint: "브라우저에서 열어요", variants: "이렇게도 써요" } as const;

/** 「이렇게도 써요」 줄의 글: 변형을 적힌 순서대로 「 · 」로 이은 것. 변형이 없으면 null(줄이 없다). 웹 단어 페이지와 같은 모양이다. */
export const variantLine = (word: Word): string | null => (word.variants !== undefined && word.variants.length > 0 ? word.variants.join(" · ") : null);

/** 출처 한 줄: 누르면 여는 주소와 줄에 보이는 사이트 이름. */
export interface SourceLink {
  url: string;
  site: string;
}

/** 주소의 호스트를 소문자로, 맨 앞의 `www.` 와 포트는 빼고. 주소 모양은 parseWords 가 이미 보았다(https · 사용자 정보 없음). */
const siteOf = (url: string): string => (/^https:\/\/([^/?#:]+)/i.exec(url)?.[1] ?? url).toLowerCase().replace(/^www\./, "");

/** 출처 줄들. 적힌 순서 그대로이고, 출처가 없으면 빈 목록(화면에 「출처」 칸이 없다). */
export const sourceLinks = (word: Word): SourceLink[] => (word.sources ?? []).map((url) => ({ url, site: siteOf(url) }));

/** 기기 공유 창에 넘길 것. 웹 단어 페이지의 「공유하기」와 같은 제목 · 글 · 주소다. origin 은 EXPO_PUBLIC_WEB_URL 의 출처. */
export const wordShare = (word: Word, origin: string): SharePieces & { text: string; url: string } => ({
  title: word.word,
  text: `${word.word}: ${word.meaning}`,
  url: `${origin}/w/${word.id}`,
});
