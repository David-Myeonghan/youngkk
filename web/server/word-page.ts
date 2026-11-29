// 단어 페이지(/w/<id>)가 읽는 것: 게시된 단어 하나와 그 페이지의 절대 주소.
import { headers } from "next/headers";
import { cache } from "react";
import { readPublicWord } from "../../api/src/words";
import { LOCALE } from "../../quiz-state/locale";
import { isWordId } from "../../registry/word-rules";
import { getEnv } from "./env";
import { siteOrigin } from "./origin";

export type WordPageWord = NonNullable<Awaited<ReturnType<typeof readPublicWord>>>;

/**
 * 게시된 단어 하나. 아이디 모양이 아니면 DB 를 부르지 않고 null, 초안 · 은퇴 · 없는 단어도 null. DB 가 실패하면 던진다.
 * 메타데이터와 본문이 같은 요청 안에서 한 번만 읽게 React cache 로 묶는다.
 */
export const loadPublicWord = cache(async (id: string): Promise<WordPageWord | null> =>
  isWordId(id) ? readPublicWord(await getEnv(), LOCALE, id) : null,
);

/** 이 단어 페이지의 절대 주소. og:url · canonical · 공유 주소가 같은 값을 쓴다. */
export async function wordPageUrl(id: string): Promise<string> {
  const env = await getEnv();
  return `${siteOrigin(env.SITE_ORIGIN, await headers())}/w/${id}`;
}
