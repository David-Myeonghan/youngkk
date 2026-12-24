import type { Metadata } from "next";
import { landing } from "../server/landing";
import { ShareOpen } from "./ShareOpen";
import { StoreLink } from "./StoreLink";
import * as t from "./textPage.css";

// 웹 루트는 앱 소개만 보인다. 퀴즈는 앱에서만 푼다(2026-12-08). 글은 server/landing.ts 에 있다.
export const metadata: Metadata = { description: "요즘 말 퀴즈 앱 「모래」. 퀴즈는 앱에서 풀어요." };

export default async function Page(props: PageProps<"/">) {
  const { r } = await props.searchParams;
  const page = landing(r);
  return (
    <main className={t.page}>
      <ShareOpen />
      <h1 className={t.title}>{page.title}</h1>
      <p className={t.section}>{page.lead}</p>
      {page.friend !== null && (
        <p className={t.section} data-testid="landing-friend">
          {page.friend}
        </p>
      )}
      <p className={t.section}>{page.body}</p>
      <p className={t.section}>
        <StoreLink store={page.store} />
      </p>
      <ul className={`${t.section} ${t.list}`}>
        {page.links.map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.text}</a>
          </li>
        ))}
      </ul>
    </main>
  );
}
