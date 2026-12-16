import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadPublicWord, wordPageUrl, type WordPageWord } from "../../../server/word-page";
import * as t from "../../textPage.css";
import { ShareButton } from "./ShareButton";
import { StoreLine } from "./StoreLine";
import * as s from "./word.css";

// 요청마다 DB 에서 읽는다. 앞에서 Worker 의 가장자리 캐시(web/server/edge-cache.ts)가 1분씩 담아 둔다.
export const dynamic = "force-dynamic";

/** 게시된 단어. 아이디 모양이 아니거나 초안 · 은퇴 · 없는 단어면 404 페이지로 간다. */
async function wordOrNotFound(props: PageProps<"/w/[id]">): Promise<WordPageWord> {
  const { id } = await props.params;
  const word = await loadPublicWord(id);
  if (word === null) notFound();
  return word;
}

const titleOf = (word: WordPageWord) => `${word.word} 뜻 — 모래`;

export async function generateMetadata(props: PageProps<"/w/[id]">): Promise<Metadata> {
  const word = await wordOrNotFound(props);
  const url = await wordPageUrl(word.id);
  const title = titleOf(word);
  return {
    title,
    description: word.meaning,
    alternates: { canonical: url },
    openGraph: { title, description: word.meaning, url, type: "article" },
  };
}

// 퀴즈(/)로 가는 링크 · 버튼은 두지 않는다. 앱 안 웹뷰에서 열리면 그 길로 웹 퀴즈에 새어 나간다.
export default async function WordPage(props: PageProps<"/w/[id]">) {
  const word = await wordOrNotFound(props);
  const url = await wordPageUrl(word.id);
  return (
    <main className={t.page}>
      <h1 className={s.word}>{word.word}</h1>
      <section className={t.section} aria-labelledby="meaning">
        <h2 id="meaning" className={t.label}>뜻</h2>
        <p className={s.meaning}>{word.meaning}</p>
      </section>
      {word.variants !== undefined && (
        <section className={t.section} aria-labelledby="variants">
          <h2 id="variants" className={t.label}>이렇게도 써요</h2>
          <p>{word.variants.join(" · ")}</p>
        </section>
      )}
      <section className={t.section} aria-labelledby="examples">
        <h2 id="examples" className={t.label}>예문</h2>
        <ul className={t.list}>
          {word.examples.map((example, i) => (
            <li key={i}>{example}</li>
          ))}
        </ul>
      </section>
      {word.origin !== undefined && (
        <section className={t.section} aria-labelledby="origin">
          <h2 id="origin" className={t.label}>유래</h2>
          <p>{word.origin}</p>
        </section>
      )}
      <section className={t.section} aria-labelledby="sources">
        <h2 id="sources" className={t.label}>출처</h2>
        <ul className={t.list}>
          {word.sources.map((source) => (
            <li key={source}>
              <a href={source} target="_blank" rel="noopener noreferrer nofollow">
                {new URL(source).hostname}
              </a>
            </li>
          ))}
        </ul>
      </section>
      <ShareButton data={{ title: word.word, text: `${word.word}: ${word.meaning}`, url }} />
      <StoreLine />
    </main>
  );
}
