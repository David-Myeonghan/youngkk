import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { THEME } from "../src/theme";
import { ADAPTIVE_SCALE, ASSETS, EYE, MOUTH } from "./generate-assets";
import { readPixel, readPng } from "./png";

const assets = join(import.meta.dirname, "..", "assets");
const bytes = (name: string) => readFileSync(join(assets, name));
const load = (name: string) => readPng(bytes(name));

const rgba = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).concat(255);
const ACCENT = rgba(THEME.light.accent);
const ON_ACCENT = rgba(THEME.light.onAccent);
const CLEAR = [0, 0, 0, 0];

// 볼 점은 그리는 코드의 상수(EYE · MOUTH)에서 계산한다. 눈은 고리의 위 · 아래 · 왼쪽 · 오른쪽 가장자리와 가운데,
// 입은 네 변의 가장자리와 구멍 · 왼쪽 위 모서리 호를 본다. 점은 선 가장자리에서 M(3px) 떨어져 있어 흐린(안티에일리어싱)
// 픽셀을 밟지 않는다(반올림 · 픽셀 가운데 어긋남을 더해도 0.84배 그림에서 가장자리까지 0.7px 넘게 남는다).
// 그래서 잡는 것은 이만큼이다: EYE 의 cx 둘 · cy · r · stroke, MOUTH 의 x · y · side · radius · stroke 가운데 하나를 바꿔
// 어느 선 가장자리가 M 보다 많이 움직이면, 그림을 다시 뽑지 않은 시험이 빨개진다. 가장자리가 M 이하로 움직이는 작은 변화
// (예: cy 를 3 옮기기)는 잡지 않는다. 모서리 반지름은 바꾼 값의 약 0.41배(√2 − 1)만 호를 옮기므로 약 8 이상 바뀌어야 잡힌다.
type Point = [number, number];
const M = 3;
const RING_IN = EYE.r - EYE.stroke / 2;
const RING_OUT = EYE.r + EYE.stroke / 2;
const MOUTH_CX = MOUTH.x + MOUTH.side / 2;
const MOUTH_CY = MOUTH.y + MOUTH.side / 2;
/** 입 선의 바깥 가장자리(왼쪽 · 오른쪽 · 위 · 아래). */
const MOUTH_LEFT = MOUTH.x - MOUTH.stroke / 2;
const MOUTH_RIGHT = MOUTH.x + MOUTH.side + MOUTH.stroke / 2;
const MOUTH_TOP = MOUTH.y - MOUTH.stroke / 2;
const MOUTH_BOTTOM = MOUTH.y + MOUTH.side + MOUTH.stroke / 2;
/** 입 바깥 모서리 호의 반지름. 왼쪽 위 호의 중심은 (x + radius, y + radius) 다. */
const ARC = MOUTH.radius + MOUTH.stroke / 2;
/** 왼쪽 위 호의 중심에서 대각선 바깥쪽으로 d 만큼 나간 점. */
const diag = (d: number): Point => [Math.round(MOUTH.x + MOUTH.radius - d / Math.SQRT2), Math.round(MOUTH.y + MOUTH.radius - d / Math.SQRT2)];

/**
 * 바탕이 보여야 하는 점. 눈: 고리 가운데 · 안쪽 가장자리 바로 안 · 왼쪽 · 오른쪽 · 위 · 아래 바깥 바로 밖.
 * 입: 가운데 · 구멍 가장자리 바로 안 · 왼쪽 · 오른쪽 · 위 · 아래 바깥 바로 밖 · 왼쪽 위 호 바로 밖.
 */
const BACKGROUND: Point[] = [
  ...EYE.cx.flatMap((cx): Point[] => [
    [cx, EYE.cy],
    [cx - RING_IN + M, EYE.cy],
    [cx - RING_OUT - M, EYE.cy],
    [cx + RING_OUT + M, EYE.cy],
    [cx, EYE.cy - RING_OUT - M],
    [cx, EYE.cy + RING_OUT + M],
  ]),
  [MOUTH_CX, MOUTH_CY],
  [MOUTH.x + MOUTH.stroke / 2 + M, MOUTH_CY],
  [MOUTH_LEFT - M, MOUTH_CY],
  [MOUTH_RIGHT + M, MOUTH_CY],
  [MOUTH_CX, MOUTH_TOP - M],
  [MOUTH_CX, MOUTH_BOTTOM + M],
  diag(ARC + M),
];

/**
 * 흰 선이어야 하는 점. 눈: 고리의 왼쪽 · 오른쪽 · 위 가운데 줄 · 안쪽 가장자리 바로 밖 · 왼쪽 · 위 · 아래 바깥 가장자리 바로 안.
 * 입: 왼쪽 · 위 변의 가운데 줄 · 왼쪽 선의 양쪽 가장자리 바로 안 · 오른쪽 · 위 · 아래 바깥 가장자리 바로 안 · 왼쪽 위 호 바로 안.
 */
const MARK: Point[] = [
  ...EYE.cx.flatMap((cx): Point[] => [
    [cx - EYE.r, EYE.cy],
    [cx + EYE.r, EYE.cy],
    [cx, EYE.cy - EYE.r],
    [cx - RING_IN - M, EYE.cy],
    [cx - RING_OUT + M, EYE.cy],
    [cx, EYE.cy - RING_OUT + M],
    [cx, EYE.cy + RING_OUT - M],
  ]),
  [MOUTH.x, MOUTH_CY],
  [MOUTH_CX, MOUTH.y],
  [MOUTH.x + MOUTH.stroke / 2 - M, MOUTH_CY],
  [MOUTH_LEFT + M, MOUTH_CY],
  [MOUTH_RIGHT - M, MOUTH_CY],
  [MOUTH_CX, MOUTH_TOP + M],
  [MOUTH_CX, MOUTH_BOTTOM - M],
  diag(ARC - M),
];

// 안드로이드 앞 그림은 같은 표식을 가운데 (512, 512) 기준 ADAPTIVE_SCALE 배로 줄인다.
const shrink = ([x, y]: Point): Point => [Math.round(512 + (x - 512) * ADAPTIVE_SCALE), Math.round(512 + (y - 512) * ADAPTIVE_SCALE)];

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

  it("눈 고리와 입의 안 · 밖은 포인트 색, 선 위는 흰색이다", () => {
    for (const [x, y] of BACKGROUND) expect(readPixel(icon, x, y), `(${x}, ${y})`).toEqual(ACCENT);
    for (const [x, y] of MARK) expect(readPixel(icon, x, y), `(${x}, ${y})`).toEqual(ON_ACCENT);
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

  it("줄인 눈 고리와 입의 안 · 밖은 투명, 선 위는 흰색이다", () => {
    for (const point of BACKGROUND.map(shrink)) expect(readPixel(fg, ...point), `${point}`).toEqual(CLEAR);
    for (const point of MARK.map(shrink)) expect(readPixel(fg, ...point), `${point}`).toEqual(ON_ACCENT);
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
    for (const [x, y] of BACKGROUND) expect(readPixel(splash, x, y), `(${x}, ${y})`).toEqual(ACCENT);
    for (const [x, y] of MARK) expect(readPixel(splash, x, y), `(${x}, ${y})`).toEqual(ON_ACCENT);
  });
});
