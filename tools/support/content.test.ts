import { describe, expect, it } from "vitest";
import { REPORT_LABEL } from "../../quiz-core/report";
import { SUPPORT_CONTACT } from "./contact";
import { supportPage, type SupportBlock } from "./content";

const textOf = (block: SupportBlock): string =>
  "p" in block ? block.p : "contact" in block ? block.contact : `${block.link.text} ${block.link.href}`;

describe("지원 페이지 글", () => {
  const page = supportPage(SUPPORT_CONTACT);
  const all = page.sections.flatMap((s) => [s.title, ...s.blocks.map(textOf)]).join("\n");

  it("제목은 「뭔말이야 지원」이고 문의 주소는 support@mydav.dev", () => {
    expect(page.title).toBe("뭔말이야 지원");
    expect(SUPPORT_CONTACT).toBe("support@mydav.dev");
  });

  it("문의 칸에 받은 주소를 그대로 둔다(주소를 글에 박아 두면 빨개진다)", () => {
    const other = supportPage("help@example.com");
    const contacts = other.sections.flatMap((s) => s.blocks).filter((b) => "contact" in b);
    expect(contacts).toEqual([{ contact: "help@example.com" }]);
    expect(JSON.stringify(other)).not.toContain(SUPPORT_CONTACT);
  });

  it("앱 소개 · 문의 · 개인정보 처리방침 링크 · 단어 제안을 차례로 담는다", () => {
    expect(page.sections.map((s) => s.title)).toEqual(["뭔말이야는", "문의", "개인정보", "단어 제안"]);
    expect(page.sections[2].blocks).toContainEqual({ link: { href: "/privacy/", text: "개인정보 처리방침" } });
  });

  it("단어 제안은 결과 화면 입력 칸의 실제 이름으로 안내한다", () => {
    expect(all).toContain(`「${REPORT_LABEL}」`);
  });

  it("문의 주소 말고 다른 메일 주소는 없다", () => {
    expect(all.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g)).toEqual([SUPPORT_CONTACT]);
  });
});
