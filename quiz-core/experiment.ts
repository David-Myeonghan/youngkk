import { fnv1a32 } from "./rng";

export interface Experiment {
  id: string;
  variants: { name: string; weight: number }[];
  enabled: boolean;
}

/**
 * 32비트 해시의 비트를 고루 섞는다(MurmurHash3 의 마무리 단계 fmix32). FNV-1a 만 쓰면 끝 글자 차이가 위쪽 비트로 거의 안 퍼져서,
 * 실험 이름의 끝 숫자만 다른 두 실험(funny-wrong-1 · -2)이 거의 같은 무리로 갈렸다(200개 중 6개만 바뀜, 2026-12-21).
 * 다시 연 실험은 새로 갈려야 앞 실험의 영향이 한쪽에 몰리지 않는다. 배정은 이 위쪽 비트로 정한다.
 */
export function mix32(hash: number): number {
  let h = hash >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

function effectiveWeight(weight: number): number {
  return Number.isFinite(weight) && weight > 0 ? weight : 0;
}

export function assignVariant(anonId: string, exp: Experiment): string | null {
  if (!exp.enabled) return null;
  const total = exp.variants.reduce((sum, v) => sum + effectiveWeight(v.weight), 0);
  if (total <= 0) return null;

  const point = (mix32(fnv1a32(anonId + ":" + exp.id)) / 4294967296) * total;
  let upper = 0;
  let last: string | null = null;
  for (const variant of exp.variants) {
    const weight = effectiveWeight(variant.weight);
    if (weight === 0) continue;
    upper += weight;
    last = variant.name;
    if (point < upper) return variant.name;
  }
  return last;
}
