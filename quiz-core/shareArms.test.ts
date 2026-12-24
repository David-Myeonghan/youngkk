import { describe, expect, it } from "vitest";
import { MAX_PROP_STRING } from "./events";
import { armsFromParam, armsParam, armsText, MAX_ARMS_TEXT } from "./shareArms";

const two = [
  { exp: "funny-wrong-2", variant: "on" },
  { exp: "share-label-1", variant: "quiz" },
];

describe("armsText · armsParam", () => {
  it("묶음을 순서대로 이어 쓴다", () => {
    expect(armsText(two)).toBe("funny-wrong-2=on;share-label-1=quiz");
    expect(armsParam(two)).toBe("funny-wrong-2.on~share-label-1.quiz");
  });

  it("묶음이 없거나 전부 꼴이 틀리면 null", () => {
    expect(armsText([])).toBeNull();
    expect(armsParam([{ exp: "a;b", variant: "on" }, { exp: "e1", variant: "A" }, { exp: "e=1", variant: "on" }, { exp: "e~1", variant: "on" }])).toBeNull();
  });

  it("꼴이 틀린 묶음만 빼고 나머지는 담는다", () => {
    expect(armsText([{ exp: "x.y", variant: "on" }, ...two])).toBe("funny-wrong-2=on;share-label-1=quiz");
  });

  it("한도는 사용 기록 속성의 글자 한도와 같다(넘으면 앱 · 서버가 그 칸을 버린다)", () => {
    expect(MAX_ARMS_TEXT).toBe(MAX_PROP_STRING);
    expect(MAX_PROP_STRING).toBe(200);
  });

  it("200자를 넘으면 뒤의 실험부터 뺀다", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ exp: `experiment-${i}`, variant: "on" }));
    const text = armsText(many) ?? "";
    expect(text.length).toBeLessThanOrEqual(MAX_ARMS_TEXT);
    expect(text.startsWith("experiment-0=on;experiment-1=on")).toBe(true);
    expect(text.endsWith("=on")).toBe(true);
    expect(armsParam(many)?.split("~").length).toBe(text.split(";").length);
  });
});

describe("armsFromParam", () => {
  it("공유 주소 값을 arms 글로 되돌린다", () => {
    expect(armsFromParam(armsParam(two))).toBe(armsText(two));
    expect(armsFromParam("result-copy-1.new")).toBe("result-copy-1=new");
    expect(armsFromParam("e-1.v2")).toBe("e-1=v2");
  });

  it("꼴이 하나라도 틀리면 null", () => {
    for (const x of [undefined, null, 5, ["a.b"], "", "share-label-1", ".on", "share-label-1.", "share-label-1.on~", "share-label-1.ON",
      "share label-1.on", "share-label-1.on;x", "a=b", "-x.on", "x.-on", "x.on~~y.on", "x.y.on", "x".repeat(MAX_ARMS_TEXT) + ".on"]) {
      expect(armsFromParam(x), String(x)).toBeNull();
    }
  });

  it("이름은 모두 맞아도 전체가 200자를 넘으면 null(앞쪽만 세지 않는다)", () => {
    const long = Array.from({ length: 20 }, (_, i) => `experiment-${i}.on`).join("~");
    expect(long.length).toBeGreaterThan(MAX_ARMS_TEXT);
    expect(armsFromParam(long)).toBeNull();
    expect(armsFromParam(long.slice(0, long.lastIndexOf("~", MAX_ARMS_TEXT)))).not.toBeNull();
  });
});
