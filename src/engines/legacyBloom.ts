import { grid } from '../render/grid'
import { stream } from '../random'
import type { Art } from '../model'

export function bloom({ shape: s }: Art, quality: number) {
  const random = stream(s.id),
    p = random.range(0, 6.28),
    q = random.range(0, 6.28)
  const m = random.pick([2, 3, 3, 4, 5]),
    n = 3 + Math.round(s.detail / 23)
  const tilt = random.range(0.08, 1.32),
    rot = random.range(-3, 3),
    stretch = random.range(1, 1.4)
  const { cos, sin, pow } = Math
  const twist = s.twist * 0.014
  const dx = 0.19 * cos(q + 2),
    dy = 0.165 * sin(p + 1)
  const angular = Array.from({ length: quality * 6 }, (_, i) => {
    const t = (i * 2 * Math.PI) / (quality * 6)
    const f = m * t + p + 0.75 * sin(2 * t + q) + 0.28 * sin(3 * t + p)
    const ruffle = sin(f) + 0.21 * cos(f * 2 + q) + 0.125 * sin(t * (m + 3) + p)
    return {
      t,
      scale: 1 + (0.065 + 0.002 * s.bend) * ruffle + 0.21 * sin(2 * t + p),
      phase: 3 * t + q,
      wave: 0.21 * sin(2 * t + p) + (0.12 + s.bend * 0.0025) * ruffle,
    }
  })
  return Array.from({ length: n }, (_, i) => {
    const k = i / (n - 1)
    const radius = 0.13 + 1.24 * pow(k, 1.15)
    const geo = grid(
      quality * 6,
      quality,
      (u, v) => {
        // The only layer-dependent step. At fixed radius the outer cups
        // have smaller v AND a lower base, leaving at least .68/(n-1) in z.
        const d = radius * (0.018 + 0.982 * pow(v, 1.27))
        const base = -0.74 + v * 1.45 - k * 0.68
        // Shared invertible warps preserve this ordering. Scale the radius
        // by a positive angular profile, then displace height at fixed (d,t).
        const { t, scale, phase, wave } = angular[Math.round(u * angular.length) % angular.length]
        const r = d * scale
        const h = 0.42 * cos(phase + 1.58 * d) + wave
        const z = base + h * (0.613 * d + (0.19 * d) / (d + 0.062))
        // The rotation must only depend on the resulting radius and height,
        // never on layer index. Ease off the twist on the wide outer lobes.
        const roll = (r - 0.115) / (0.84 + 0.305 * r)
        const a = t - twist * roll + (0.135 + 0.098 * twist) * (z - 0.71 + 0.68 * roll)
        // The lateral offset grows more slowly than the circle radius,
        // so the shifted circles stay strictly nested.
        return [r * (cos(a) * stretch + dx), r * (sin(a) + dy), z]
      },
      true
    )
    geo.rotateX(tilt)
    geo.rotateZ(rot)
    return geo
  })
}
