import { describe, expect, it } from "vitest";
import { EYE, MOUTH, faceMark } from "./faceMark";

// 아이콘(scripts/generate-assets.ts 의 SVG)은 선의 가운데가 원 · 네모의 테두리 위에 놓인다. 상자 그림은 테두리가 상자 안쪽에 그려지므로
// 바깥 크기 = 지름(한 변) + 선 굵기, 바깥 모서리 반지름 = 반지름 + 선 굵기 / 2 여야 아이콘과 같은 모양이 된다.
const EYE_OUT = EYE.r + EYE.stroke / 2;
const MOUTH_OUT = MOUTH.side + MOUTH.stroke;
const LEFT = EYE.cx[0] - EYE_OUT;
const TOP = EYE.cy - EYE_OUT;

describe("faceMark", () => {
  it("아이콘과 같은 숫자(EYE · MOUTH)", () => {
    expect(EYE).toEqual({ cy: 469, r: 80, stroke: 64, cx: [284, 740] });
    expect(MOUTH).toEqual({ x: 459, y: 533, side: 106, radius: 32, stroke: 56 });
  });

  it("1024 기준 크기 그대로면 상자는 아이콘의 선 바깥 가장자리를 표식의 왼쪽 위에서 잰 자리다", () => {
    const mark = faceMark(EYE.cx[1] + EYE_OUT - LEFT);
    expect(mark.width).toBe(680);
    expect(mark.height).toBe(MOUTH.y + MOUTH.side + MOUTH.stroke / 2 - TOP);
    expect(mark.boxes).toEqual([
      { left: 0, top: 0, size: 2 * EYE_OUT, borderWidth: EYE.stroke, borderRadius: EYE_OUT },
      { left: EYE.cx[1] - EYE_OUT - LEFT, top: 0, size: 2 * EYE_OUT, borderWidth: EYE.stroke, borderRadius: EYE_OUT },
      {
        left: MOUTH.x - MOUTH.stroke / 2 - LEFT,
        top: MOUTH.y - MOUTH.stroke / 2 - TOP,
        size: MOUTH_OUT,
        borderWidth: MOUTH.stroke,
        borderRadius: MOUTH.radius + MOUTH.stroke / 2,
      },
    ]);
  });

  it("폭을 주면 모든 값을 같은 배율로 줄인다", () => {
    const mark = faceMark(170);
    const s = 170 / 680;
    expect(mark.width).toBeCloseTo(170);
    expect(mark.height).toBeCloseTo(310 * s);
    expect(mark.boxes[0]).toEqual({ left: 0, top: 0, size: 224 * s, borderWidth: 64 * s, borderRadius: 112 * s });
    expect(mark.boxes[2]?.borderRadius).toBeCloseTo(60 * s);
  });
});
