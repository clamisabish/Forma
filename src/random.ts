// Mulberry32 with independent named streams.
export function stream(seed: string) {
  let a = 2166136261
  for (let i = 0; i < seed.length; i++) a = Math.imul(a ^ seed.charCodeAt(i), 16777619)
  const unit = () => {
    let t = (a = (a + 0x6d2b79f5) | 0)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    unit,
    range: (a: number, b: number) => a + (b - a) * unit(),
    bell: (a: number, b: number) => a + ((b - a) * (unit() + unit() + unit())) / 3,
    pick: <T>(xs: readonly T[]) => xs[Math.floor(unit() * xs.length)],
  }
}
export const seedId = () => String((crypto.getRandomValues(new Uint32Array(1))[0] % 90000000) + 10000000)
