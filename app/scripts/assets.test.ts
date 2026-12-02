import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { THEME } from "../src/theme";
import { ASSETS } from "./generate-assets";
import { readPixel, readPng } from "./png";

const assets = join(import.meta.dirname, "..", "assets");
const bytes = (name: string) => readFileSync(join(assets, name));
const load = (name: string) => readPng(bytes(name));

const rgba = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).concat(255);
const ACCENT = rgba(THEME.light.accent);
const ON_ACCENT = rgba(THEME.light.onAccent);
const CLEAR = [0, 0, 0, 0];

// 표식의 좌표(1024 기준). 눈 둘은 중심 (284, 469) · (740, 469) 반지름 80 의 고리, 입은 (459, 533) 에서 한 변 106 의 둥근 네모.
// 고리 가운데와 입 가운데는 비어 있어 바탕이 보이고, 반지름 위 · 입 변 위는 선이 지나가 흰색이다.
const HOLLOW: [number, number][] = [[284, 469], [740, 469], [512, 586]];
const STROKE: [number, number][] = [[204, 469], [364, 469], [740, 389], [820, 469], [459, 586], [512, 533]];

// 안드로이드 앞 그림은 같은 표식을 가운데 (512, 512) 기준 0.84배로 줄인다.
const shrink = ([x, y]: [number, number]): [number, number] => [Math.round(512 + (x - 512) * 0.84), Math.round(512 + (y - 512) * 0.84)];

describe("png 읽기", () => {
  it("PNG 가 아니면 던진다 (서명 검사를 지우면 빨개진다)", () => {
    expect(() => readPng(Buffer.from("not a png at all, just text of some length........"))).toThrow();
  });
});

describe("그림 그리는 코드", () => {
  it.each(ASSETS.map((asset) => [asset.file, asset.svg]))("%s 에 글자 · 글꼴 · 효과가 없다 (도형만 그린다)", (_file, svg) => {
    for (const banned of ["<text", "font-family", "<filter", "Gradient", "<image", "opacity"]) expect(svg).not.toContain(banned);
  });
});

describe("icon.png: 포인트 색을 꽉 채운 정사각형 + 흰 얼굴 표식", () => {
  const icon = bytes("icon.png");

  it("1024x1024 이고 투명도가 없다 (iOS 가 투명 아이콘을 거절한다)", () => {
    const info = load("icon.png");
    expect([info.width, info.height]).toEqual([1024, 1024]);
    expect(info.hasTransparency).toBe(false);
  });

  it("네 귀퉁이까지 포인트 색이다 (둥근 모서리는 시스템이 깎는다)", () => {
    for (const [x, y] of [[0, 0], [10, 10], [1023, 0], [0, 1023], [1023, 1023]]) expect(readPixel(icon, x, y)).toEqual(ACCENT);
  });

  it("눈 고리와 입 가운데는 비어 포인트 색, 선 위는 흰색이다", () => {
    for (const [x, y] of HOLLOW) expect(readPixel(icon, x, y), `(${x}, ${y})`).toEqual(ACCENT);
    for (const [x, y] of STROKE) expect(readPixel(icon, x, y), `(${x}, ${y})`).toEqual(ON_ACCENT);
  });
});

describe("adaptive-icon.png: 투명 바탕에 0.84배 표식", () => {
  const fg = bytes("adaptive-icon.png");

  it("1024x1024 이고 배경이 투명한 앞 그림이다", () => {
    const info = load("adaptive-icon.png");
    expect([info.width, info.height]).toEqual([1024, 1024]);
    expect(info.hasTransparency).toBe(true);
    expect(readPixel(fg, 10, 10)).toEqual(CLEAR);
  });

  it("표식은 108dp 층의 가운데 66dp(1024 기준 x · y 199 ~ 825) 안에만 있다 (런처가 바깥을 잘라도 얼굴이 남는다)", () => {
    let outside = 0;
    for (let y = 0; y < 1024; y++) {
      for (let x = 0; x < 1024; x++) {
        if (x >= 199 && x <= 825 && y >= 199 && y <= 825) continue;
        if (readPixel(fg, x, y)[3] !== 0) outside++;
      }
    }
    expect(outside).toBe(0);
  });

  it("줄인 눈 고리와 입 가운데는 투명, 선 위는 흰색이다", () => {
    for (const point of HOLLOW.map(shrink)) expect(readPixel(fg, ...point), `${point}`).toEqual(CLEAR);
    for (const point of STROKE.map(shrink)) expect(readPixel(fg, ...point), `${point}`).toEqual(ON_ACCENT);
  });
});

describe("splash.png: 둥근 포인트 색 타일 + 표식", () => {
  const splash = bytes("splash.png");

  it("1024 정사각형이다", () => {
    const info = load("splash.png");
    expect([info.width, info.height]).toEqual([1024, 1024]);
  });

  it("타일 밖 모서리는 투명하고 변 가운데는 포인트 색이다", () => {
    for (const [x, y] of [[2, 2], [1021, 2], [2, 1021], [1021, 1021]]) expect(readPixel(splash, x, y)).toEqual(CLEAR);
    for (const [x, y] of [[512, 60], [60, 512], [512, 963], [963, 512]]) expect(readPixel(splash, x, y)).toEqual(ACCENT);
  });

  it("모서리 반지름은 224 다: 호 바로 밖 (60, 60) 은 투명, 바로 안 (72, 72) 는 포인트 색 (반지름이 작으면 앞 점, 크면 뒤 점이 빨개진다)", () => {
    expect(readPixel(splash, 60, 60)).toEqual(CLEAR);
    expect(readPixel(splash, 72, 72)).toEqual(ACCENT);
  });

  it("표식은 아이콘과 같은 자리에 있다", () => {
    for (const [x, y] of HOLLOW) expect(readPixel(splash, x, y), `(${x}, ${y})`).toEqual(ACCENT);
    for (const [x, y] of STROKE) expect(readPixel(splash, x, y), `(${x}, ${y})`).toEqual(ON_ACCENT);
  });
});
