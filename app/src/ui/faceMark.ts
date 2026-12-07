/**
 * 얼굴 표식 「ㅇㅁㅇ」의 도형. 아이콘(scripts/generate-assets.ts 의 SVG)과 결과 카드(ui/ResultCard.tsx 의 상자 그림)가 같은 숫자를 쓴다.
 * 1024 x 1024 아이콘 기준이다. 눈은 고리 둘(ㅇ), 입은 둥근 네모(ㅁ)이고, 선의 가운데가 원 · 네모의 테두리 위에 놓인다.
 */
export const EYE = { cy: 469, r: 80, stroke: 64, cx: [284, 740] } as const;
export const MOUTH = { x: 459, y: 533, side: 106, radius: 32, stroke: 56 } as const;

/** 상자 하나. 테두리(borderWidth)는 상자 안쪽에 그린다. */
export interface MarkBox {
  left: number;
  top: number;
  size: number;
  borderWidth: number;
  borderRadius: number;
}

const EYE_OUT = EYE.r + EYE.stroke / 2;
const LEFT = EYE.cx[0] - EYE_OUT;
const TOP = EYE.cy - EYE_OUT;
const RIGHT = EYE.cx[1] + EYE_OUT;
const BOTTOM = Math.max(EYE.cy + EYE_OUT, MOUTH.y + MOUTH.side + MOUTH.stroke / 2);

/**
 * 표식을 상자 셋(눈 둘, 입)으로 옮긴다. 표식의 선 바깥 가장자리를 감싸는 틀을 width 폭으로 줄이고, 상자 자리는 그 틀의 왼쪽 위에서 잰다.
 * 상자는 테두리가 안쪽에 그려지므로 바깥 크기 = 지름 + 선 굵기, 바깥 모서리 반지름 = 반지름 + 선 굵기 / 2 다.
 */
export function faceMark(width: number): { width: number; height: number; boxes: MarkBox[] } {
  const s = width / (RIGHT - LEFT);
  const eye = (cx: number): MarkBox => ({
    left: (cx - EYE_OUT - LEFT) * s,
    top: (EYE.cy - EYE_OUT - TOP) * s,
    size: 2 * EYE_OUT * s,
    borderWidth: EYE.stroke * s,
    borderRadius: EYE_OUT * s,
  });
  const mouth: MarkBox = {
    left: (MOUTH.x - MOUTH.stroke / 2 - LEFT) * s,
    top: (MOUTH.y - MOUTH.stroke / 2 - TOP) * s,
    size: (MOUTH.side + MOUTH.stroke) * s,
    borderWidth: MOUTH.stroke * s,
    borderRadius: (MOUTH.radius + MOUTH.stroke / 2) * s,
  };
  return { width: (RIGHT - LEFT) * s, height: (BOTTOM - TOP) * s, boxes: [eye(EYE.cx[0]), eye(EYE.cx[1]), mouth] };
}
