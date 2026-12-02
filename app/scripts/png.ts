import { inflateSync } from "node:zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export interface PngInfo {
  width: number;
  height: number;
  colorType: number;
  hasTransparency: boolean;
}

const ALPHA_COLOR_TYPES = [4, 6];

interface Chunk {
  type: string;
  data: Buffer;
}

/** 서명 뒤의 조각을 차례로 내준다. IEND 를 내준 뒤 멈춘다. */
function* chunks(buf: Buffer): Generator<Chunk> {
  for (let at = 8; at + 8 <= buf.length; ) {
    const length = buf.readUInt32BE(at);
    const type = buf.toString("latin1", at + 4, at + 8);
    yield { type, data: buf.subarray(at + 8, at + 8 + length) };
    if (type === "IEND") return;
    at += 12 + length;
  }
}

export function readPng(bytes: Uint8Array): PngInfo {
  const buf = Buffer.from(bytes);
  if (buf.length < 33 || !buf.subarray(0, 8).equals(SIGNATURE)) throw new Error("PNG 파일이 아니에요");
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf[25];
  const hasTrns = [...chunks(buf)].some((chunk) => chunk.type === "tRNS");
  return { width, height, colorType, hasTransparency: ALPHA_COLOR_TYPES.includes(colorType) || hasTrns };
}

interface Pixels {
  width: number;
  height: number;
  channels: number;
  data: Uint8Array;
}

/** 색 형식별 한 픽셀의 바이트 수. 8비트 RGB(2) · RGBA(6)만 읽는다. */
const CHANNELS: Record<number, number> = { 2: 3, 6: 4 };

const paeth = (a: number, b: number, c: number): number => {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
};

/** 줄 첫 바이트의 거르개 번호(0 없음 · 1 왼쪽 · 2 위 · 3 평균 · 4 Paeth)로 고른 예측값. a 왼쪽 · b 위 · c 왼쪽 위. */
const PREDICT: readonly ((a: number, b: number, c: number) => number)[] = [() => 0, (a) => a, (_a, b) => b, (a, b) => (a + b) >> 1, paeth];

function decode(bytes: Uint8Array): Pixels {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const { width, height, colorType } = readPng(buf);
  const bitDepth = buf[24];
  const interlace = buf[28];
  const channels = CHANNELS[colorType];
  if (bitDepth !== 8 || channels === undefined || interlace !== 0) {
    throw new Error(`8비트 RGB · RGBA, 인터레이스 없는 PNG 만 읽어요(비트 ${bitDepth} · 색 형식 ${colorType} · 인터레이스 ${interlace})`);
  }
  const idat = [...chunks(buf)].filter((chunk) => chunk.type === "IDAT").map((chunk) => chunk.data);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  if (raw.length < height * (stride + 1)) throw new Error("PNG 그림 데이터가 모자라요");
  const data = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const predict = PREDICT[raw[y * (stride + 1)]];
    if (predict === undefined) throw new Error(`모르는 거르개 ${raw[y * (stride + 1)]} (줄 ${y})`);
    const src = y * (stride + 1) + 1;
    const row = y * stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? data[row + i - channels] : 0;
      const b = y > 0 ? data[row - stride + i] : 0;
      const c = y > 0 && i >= channels ? data[row - stride + i - channels] : 0;
      data[row + i] = (raw[src + i] + predict(a, b, c)) & 0xff;
    }
  }
  return { width, height, channels, data };
}

const decoded = new WeakMap<Uint8Array, Pixels>();

/** (x, y) 픽셀의 [r, g, b, a]. RGB 는 a 를 255 로 준다. 같은 바이트 배열은 한 번만 푼다. */
export function readPixel(bytes: Uint8Array, x: number, y: number): [number, number, number, number] {
  let image = decoded.get(bytes);
  if (image === undefined) {
    image = decode(bytes);
    decoded.set(bytes, image);
  }
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= image.width || y >= image.height) {
    throw new Error(`(${x}, ${y}) 는 ${image.width}x${image.height} 그림 밖이에요`);
  }
  const at = (y * image.width + x) * image.channels;
  const d = image.data;
  return [d[at], d[at + 1], d[at + 2], image.channels === 4 ? d[at + 3] : 255];
}
