import { crc32, deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readPixel } from "./png";

// 시험용 PNG 를 손으로 만든다. 줄마다 거르개(0 없음 · 1 왼쪽 · 2 위 · 3 평균 · 4 Paeth)를 다르게 써서 풀기를 모두 거친다.
const paeth = (a: number, b: number, c: number): number => {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
};

const PREDICT: readonly ((a: number, b: number, c: number) => number)[] = [() => 0, (a) => a, (_a, b) => b, (a, b) => (a + b) >> 1, paeth];

function filterRow(filter: number, raw: number[], prev: number[], bpp: number): number[] {
  return raw.map((value, i) => {
    const a = i >= bpp ? raw[i - bpp] : 0;
    const c = i >= bpp ? prev[i - bpp] : 0;
    return (value - PREDICT[filter](a, prev[i], c)) & 0xff;
  });
}

function chunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

interface Spec {
  width: number;
  rows: number[][];
  filters: number[];
  colorType?: number;
  bitDepth?: number;
  interlace?: number;
}

function encode({ width, rows, filters, colorType = 6, bitDepth = 8, interlace = 0 }: Spec): Buffer {
  const bpp = colorType === 6 ? 4 : 3;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(rows.length, 4);
  ihdr[8] = bitDepth;
  ihdr[9] = colorType;
  ihdr[12] = interlace;
  const body = rows.flatMap((raw, y) => [filters[y], ...filterRow(filters[y], raw, y === 0 ? raw.map(() => 0) : rows[y - 1], bpp)]);
  const idat = deflateSync(Buffer.from(body));
  // IDAT 를 둘로 나눠 넣어 이어 붙이기도 거친다.
  const half = idat.length >> 1;
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([signature, chunk("IHDR", ihdr), chunk("IDAT", idat.subarray(0, half)), chunk("IDAT", idat.subarray(half)), chunk("IEND", new Uint8Array())]);
}

// 3x5 RGBA. 값을 줄마다 · 칸마다 다르게 해서 거르개를 하나라도 틀리게 풀면 다른 값이 나온다.
const RGBA_ROWS = [0, 1, 2, 3, 4].map((y) => [0, 1, 2].flatMap((x) => [(37 * x + 91 * y + 11) & 0xff, (200 - 53 * x + 17 * y) & 0xff, (13 * x * y + 250) & 0xff, (255 - 40 * x - 7 * y) & 0xff]));
const pixelOf = (rows: number[][], x: number, y: number, bpp: number) => rows[y].slice(x * bpp, x * bpp + bpp);

describe("readPixel", () => {
  it("다섯 거르개로 거른 RGBA 줄을 모두 되푼다 (거르개 하나라도 틀리면 빨개진다)", () => {
    const png = encode({ width: 3, rows: RGBA_ROWS, filters: [0, 1, 2, 3, 4] });
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) expect(readPixel(png, x, y)).toEqual(pixelOf(RGBA_ROWS, x, y, 4));
  });

  it("거르개 순서를 바꿔도 같다 (첫 줄이 위 줄 없이 Paeth · 평균 · 위를 쓰는 경우)", () => {
    const png = encode({ width: 3, rows: RGBA_ROWS, filters: [4, 3, 2, 1, 0] });
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) expect(readPixel(png, x, y)).toEqual(pixelOf(RGBA_ROWS, x, y, 4));
  });

  it("RGB 는 알파를 255 로 돌려준다", () => {
    const rows = RGBA_ROWS.map((row) => row.filter((_, i) => i % 4 !== 3));
    const png = encode({ width: 3, rows, filters: [1, 4, 3, 2, 0], colorType: 2 });
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) expect(readPixel(png, x, y)).toEqual([...pixelOf(rows, x, y, 3), 255]);
  });

  it.each([
    ["팔레트(색 형식 3)", { colorType: 3 }],
    ["회색(색 형식 0)", { colorType: 0 }],
    ["16비트", { bitDepth: 16 }],
    ["인터레이스", { interlace: 1 }],
  ])("모르는 형식이면 던진다: %s", (_name, spec) => {
    const png = encode({ width: 3, rows: RGBA_ROWS, filters: [0, 0, 0, 0, 0], ...spec });
    expect(() => readPixel(png, 0, 0)).toThrow();
  });

  it("PNG 가 아니거나 좌표가 그림 밖이면 던진다", () => {
    expect(() => readPixel(Buffer.from("not a png at all, just text of some length........"), 0, 0)).toThrow();
    const png = encode({ width: 3, rows: RGBA_ROWS, filters: [0, 0, 0, 0, 0] });
    expect(() => readPixel(png, 3, 0)).toThrow();
    expect(() => readPixel(png, 0, 5)).toThrow();
    expect(() => readPixel(png, -1, 0)).toThrow();
  });
});
