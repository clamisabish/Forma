import { stream } from './random'
import type { Art } from './model'

export const forms = ['扭转光环', '六棱晶簇', '液态玻璃', '棱镜扇', '切面宝石'] as const
export const classic = '经典叠片'
export const automatic = '自动'
export const options = [automatic, ...forms, classic]
type Form = (typeof forms)[number] | typeof classic
export const detailLimits: Record<Form, [number, number]> = {
  扭转光环: [2, 5],
  六棱晶簇: [3, 8],
  液态玻璃: [4, 10],
  棱镜扇: [4, 10],
  切面宝石: [1, 6],
  经典叠片: [3, 8],
}
export const formControls: Record<Form, string[]> = {
  扭转光环: ['环带宽度', '扭转幅度', '折叠次数'],
  六棱晶簇: ['展开幅度', '晶柱倾角', '晶柱数量'],
  液态玻璃: ['融合程度', '曲线弧度', '水滴数量'],
  棱镜扇: ['展开间距', '扇面角度', '棱镜数量'],
  切面宝石: ['棱角切削', '切面旋转', '晶体数量'],
  经典叠片: ['错位程度', '旋转幅度', '几何数量'],
}
export function resolveForm(s: Art['shape']): Form {
  if (s.crystal && s.crystal !== automatic && options.includes(s.crystal)) return s.crystal as Form
  // The third of the original six buckets was retired. Reroll only that
  // bucket so all other automatic seeds retain their existing geometry.
  const rng = stream(s.id + 'crystal.form')
  const slot = Math.floor(rng.unit() * 6)
  return slot === 2 ? rng.pick(forms) : forms[slot > 2 ? slot - 1 : slot]
}

// Precompute rigid local frames once per job. xyz = centre, w = primitive size.
// Each body gets a 2D rotation in XY followed by one in YZ.
export function arrangement(s: Art['shape'], form: Form) {
  const rng = stream(s.id + 'crystal.layout'),
    { cos, sin, PI } = Math
  const bend = s.bend / 100,
    twist = s.twist / 100,
    detail = s.detail / 100
  const positions = new Float32Array(40),
    frames = new Float32Array(40)
  let count = 0
  function body(x: number, y: number, z: number, r: number, roll = 0, tilt = 0) {
    positions.set([x, y, z, r], count * 4)
    frames.set([cos(roll), sin(roll), cos(tilt), sin(tilt)], count * 4)
    count++
  }
  const a = rng.range(-PI, PI),
    sign = rng.pick([-1, 1])
  if (form === '六棱晶簇') {
    const n = 3 + Math.round(5 * detail)
    body(0, 0.015, 0, 0.53, sign * (twist - 0.5) * 0.7, rng.range(-0.4, 0.4))
    for (let i = 1; i < n; i++) {
      const dir = i % 2 ? 1 : -1,
        side = (dir * Math.ceil(i / 2)) / Math.floor(n / 2)
      const rotation = side * (0.3 + bend * 0.98) + rng.range(-0.13, 0.13)
      body(
        0.39 * sin(rotation),
        -0.34 + 0.32 * cos(rotation),
        0.18 * sin(a + i * 2.7),
        rng.range(0.26, 0.47),
        rotation,
        twist * sin(i * 2.7 + a) * 0.94
      )
    }
  }
  if (form === '液态玻璃') {
    const n = 4 + Math.round(6 * detail)
    body(0.05 * cos(a), 0, 0, 0.31)
    for (let i = 1; i < n; i++) {
      const t = ((i % 2 ? 1 : -1) * Math.ceil(i / 2)) / Math.floor(n / 2)
      const k = t * (0.66 + 0.08 * cos(a)),
        delta = (0.12 + 0.25 * twist) * sin(a + t * 3.6)
      body(
        k,
        delta - 0.08 * sin(a),
        0.14 * sin(t * 5 + a),
        rng.range(0.105, 0.21) * (1 - 0.34 * Math.abs(t))
      )
    }
  }
  if (form === '棱镜扇') {
    const n = 4 + Math.round(6 * detail)
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5,
        roll = t * (0.32 + 1.64 * twist)
      body(
        t * (0.72 + bend * 0.4),
        0.085 * cos(a + 5 * t) - 0.13 * t * t,
        0.08 * sin(4 * t + a) + t * sign * 0.49,
        0.39 + 0.085 * cos(a + 4 * t),
        roll,
        0.24 * sin(a + 4 * t)
      )
    }
  }
  if (form === '切面宝石') {
    const n = 1 + Math.round(5 * detail)
    body(0.05, 0, 0, 0.535, a + twist * 2, 0.41 + 0.36 * sin(a))
    for (let i = 1; i < n; i++) {
      const t = (i % 2 ? 0 : PI) + sign * (0.52 * Math.ceil(i / 2) - 0.86) + 0.19 * sin(a)
      body(
        0.68 * cos(t),
        0.66 * sin(t),
        rng.range(-0.23, 0.29),
        i === 1 ? 0.216 : rng.range(0.082, 0.174),
        t + twist * 4,
        rng.range(-0.75, 0.75)
      )
    }
  }
  const framing: Record<Form, number> = {
    六棱晶簇: 0.92,
    棱镜扇: 1.14,
    液态玻璃: 1.08,
    扭转光环: 1.065,
    切面宝石: 1.02,
    经典叠片: 1,
  }
  return {
    frameScale: { value: framing[form] },
    centres: { value: positions },
    rotations: { value: frames },
    bodyCount: { value: count },
  }
}
