import type { Metadata } from "next";
import { match, P } from "ts-pattern";
import { SUPPORT_CONTACT } from "../../../tools/support/contact";
import { supportPage, type SupportBlock } from "../../../tools/support/content";
import * as t from "../textPage.css";

// 빌드 때 미리 만든다(요청마다 읽는 것이 없다). 글은 tools/support/content.ts 에 있다.
const doc = supportPage(SUPPORT_CONTACT);

export const metadata: Metadata = { title: doc.title };

const Block = ({ block }: { block: SupportBlock }) =>
  match(block)
    .with({ p: P.string }, ({ p }) => <p>{p}</p>)
    .with({ contact: P.string }, ({ contact }) => (
      <p>
        <span>{contact}</span> · <a href={`mailto:${contact}`}>메일 쓰기</a>
      </p>
    ))
    .with({ link: P.select() }, (link) => (
      <p>
        <a href={link.href}>{link.text}</a>
      </p>
    ))
    .exhaustive();

export default function SupportPage() {
  return (
    <main className={t.page}>
      <h1 className={t.title}>{doc.title}</h1>
      {doc.sections.map((section) => (
        <section key={section.title} className={t.section}>
          <h2 className={t.label}>{section.title}</h2>
          {section.blocks.map((block, i) => (
            <Block key={i} block={block} />
          ))}
        </section>
      ))}
    </main>
  );
}
