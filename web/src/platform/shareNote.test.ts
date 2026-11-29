import { describe, expect, it } from "vitest";
import { COPIED, MANUAL_HINT, MANUAL_TEXT_HINT, noteFor } from "./shareNote";

const data = { title: "갓생", text: "갓생: 부지런한 삶", url: "https://a.test/w/gatsaeng" };

describe("noteFor — 공유가 끝난 뒤 화면에 남기는 말", () => {
  it("복사로 끝났으면 「복사했어요」", () => {
    expect(noteFor({ via: "clipboard", completed: true }, data)).toEqual({ kind: "copied" });
    expect(COPIED).toBe("복사했어요");
  });

  it("공유창(앱 · 웹)으로 갔으면 남기는 말이 없다", () => {
    expect(noteFor({ via: "native", completed: true }, data)).toBeNull();
    expect(noteFor({ via: "web-share", completed: false }, data)).toBeNull();
  });

  it("아무 길도 없었으면 손으로 복사할 주소(없으면 글)를 보인다", () => {
    expect(noteFor({ via: "none", completed: false }, data)).toEqual({ kind: "manual", hint: MANUAL_HINT, copyable: data.url });
    expect(noteFor({ via: "none", completed: false }, { text: data.text })).toEqual({ kind: "manual", hint: MANUAL_TEXT_HINT, copyable: data.text });
  });
});
