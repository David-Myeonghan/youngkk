import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { THEME } from "../src/theme";

const ACCENT = THEME.light.accent;
const ON_ACCENT = THEME.light.onAccent;
const SIZE = 1024;
const CENTER = SIZE / 2;

/**
 * 얼굴 표식 「ㅇㅁㅇ」: 모르는 말을 들었을 때의 얼굴. 눈은 고리 둘(ㅇ), 입은 둥근 네모(ㅁ)다.
 * 선만 긋고 채우지 않는다. 글자 · 글꼴 · 그림자 · 흐림 · 그라디언트는 쓰지 않는다(Apple 「App icons」: 도형 몇 개, 또렷한 가장자리).
 */
export const EYE = { cy: 469, r: 80, stroke: 64, cx: [284, 740] } as const;
export const MOUTH = { x: 459, y: 533, side: 106, radius: 32, stroke: 56 } as const;

const MARK = [
  ...EYE.cx.map((cx) => `<circle cx="${cx}" cy="${EYE.cy}" r="${EYE.r}" stroke-width="${EYE.stroke}"/>`),
  `<rect x="${MOUTH.x}" y="${MOUTH.y}" width="${MOUTH.side}" height="${MOUTH.side}" rx="${MOUTH.radius}" stroke-width="${MOUTH.stroke}"/>`,
].join("");

/** 표식을 가운데 (512, 512) 기준으로 scale 배 한다. */
const mark = (scale: number): string =>
  `<g transform="translate(${CENTER} ${CENTER}) scale(${scale}) translate(${-CENTER} ${-CENTER})" fill="none" stroke="${ON_ACCENT}">${MARK}</g>`;

/** 안드로이드 적응형 아이콘은 108dp 층의 가운데 66dp(1024 기준 x · y 199 ~ 825)만 늘 보인다. 0.84배면 표식이 그 안에 든다. */
export const ADAPTIVE_SCALE = 0.84;
/** 스플래시 타일의 모서리 반지름. 타일 밖은 투명하다. */
const SPLASH_RADIUS = 224;

const svg = (body: string): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${body}</svg>`;

export interface Asset {
  file: string;
  svg: string;
  transparent: boolean;
}

// iOS 아이콘은 투명 없이 꽉 채운 정사각형이다(모서리는 시스템이 깎는다). 앞 그림과 스플래시는 바탕이 투명하다.
export const ASSETS: readonly Asset[] = [
  { file: "icon.png", svg: svg(`<rect width="${SIZE}" height="${SIZE}" fill="${ACCENT}"/>${mark(1)}`), transparent: false },
  { file: "adaptive-icon.png", svg: svg(mark(ADAPTIVE_SCALE)), transparent: true },
  { file: "splash.png", svg: svg(`<rect width="${SIZE}" height="${SIZE}" rx="${SPLASH_RADIUS}" fill="${ACCENT}"/>${mark(1)}`), transparent: true },
];

export async function generate(outDir: string): Promise<string[]> {
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
    const written: string[] = [];
    for (const asset of ASSETS) {
      await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${asset.svg}</body></html>`);
      const png = await page.screenshot({ type: "png", omitBackground: asset.transparent, clip: { x: 0, y: 0, width: SIZE, height: SIZE } });
      const path = join(outDir, asset.file);
      writeFileSync(path, png);
      written.push(path);
    }
    return written;
  } finally {
    await browser.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), "..", "assets");
  generate(out).then((files) => console.log(files.join("\n")));
}
