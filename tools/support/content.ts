// 지원 페이지(/support/)의 글. 지금 웹에 있는 것만 적는다. 페이지(web/app/support/page.tsx)는 이 내용을 그대로 그린다.
import { REPORT_LABEL } from "../../quiz-core/report";

export type SupportBlock = { p: string } | { contact: string } | { link: { href: string; text: string } };
export interface SupportSection {
  title: string;
  blocks: SupportBlock[];
}
export interface SupportDoc {
  title: string;
  sections: SupportSection[];
}

export const supportPage = (contact: string): SupportDoc => ({
  title: "뭔말이야 지원",
  sections: [
    { title: "뭔말이야는", blocks: [{ p: "요즘 쓰는 신조어의 뜻을 퀴즈로 맞혀 보는 서비스예요." }] },
    {
      title: "문의",
      blocks: [{ p: "쓰다가 막힌 점이나 고칠 점은 아래 주소로 메일을 보내 주세요." }, { contact }],
    },
    {
      title: "개인정보",
      blocks: [
        { p: "무엇을 모으고 어떻게 다루는지는 처리방침에 적어 두었어요." },
        { link: { href: "/privacy/", text: "개인정보 처리방침" } },
      ],
    },
    {
      title: "단어 제안",
      blocks: [{ p: `퀴즈 한 판을 끝내면 나오는 결과 화면 아래 「${REPORT_LABEL}」 칸에 한 단어를 적어 보내 주세요.` }],
    },
  ],
});
