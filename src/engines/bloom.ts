import { grid } from '../render/grid'
import { stream } from '../random'
import type { Art } from '../model'
import { resolveBloom, bloomControls, originalBloom } from '../bloomForms'
import { bloom as legacy } from './legacyBloom'

const { PI, sin, cos, sqrt, pow, asin } = Math
const tau = 2 * PI
const smooth = (x: number) => x * x * (3 - 2 * x)

export function bloom(art: Art, quality: number) {
  const s = art.shape,
    form = resolveBloom(s)
  if (form === originalBloom) return legacy(art, quality)
  const [min, max] = bloomControls[form].range
  const count = min + Math.round(((max - min) * s.detail) / 100)
  const bend = s.bend / 100,
    twist = s.twist / 100
  const rng = stream(s.id + 'bloom.' + form)
  const p = rng.range(0, tau),
    q = rng.range(0, tau),
    sign = rng.pick([-1, 1])
  const layers = (fn: (k: number, i: number) => ReturnType<typeof grid>) =>
    Array.from({ length: count }, (_, i) => fn(i / Math.max(1, count - 1), i))
  const Q = quality
  switch (form) {
    case '花冠': {
      // Fluted nested cups. Evaluate the broad warps in a shared angular frame
      // so adjacent lips move together instead of cutting across one another.
      const lobes = rng.pick([3, 3, 4, 5]),
        tilt = rng.range(0.33, 1.03),
        aspect = rng.range(1.04, 1.34)
      const rot = rng.range(-PI, PI)
      return layers((k) => {
        const size = 0.2 + 1.08 * pow(k, 1.1)
        const g = grid(
          Q * 6,
          Q,
          (u, v) => {
            const a = tau * u
            const h = -1.16 + v * (1.66 - 0.57 * k)
            const t = a + sign * (0.36 + 1.39 * twist) * h
            const w = lobes * t + p + 0.55 * sin(2 * t + q) + 0.22 * sin(3 * t + p)
            const flutes = sin(w) + 0.18 * sin(2 * w + q)
            const r =
              size *
              (0.024 + 0.976 * pow(v, 1.5)) *
              (1 + 0.123 * sin(2 * a + q) + (0.08 + 0.145 * bend) * flutes)
            const z =
              h +
              r *
                ((0.11 + 0.15 * bend) * cos(lobes * a + p + 0.6 * sin(2 * a + q)) +
                  0.19 * cos(2 * a + p) +
                  0.076 * sin(3 * a + q))
            return [aspect * r * cos(a) + 0.13 * h * cos(p), r * sin(a) + 0.12 * h * sin(q), z]
          },
          true
        )
        return g.rotateX(tilt).rotateZ(rot)
      })
    }
    case '绸缎': {
      // A stack of bowed cross sections swept along a common meandering spine.
      const flow = rng.range(0.95, 1.75),
        slant = sign * rng.range(0.06, 0.37),
        phase = rng.range(-0.65, 0.65)
      return layers((k) =>
        grid(5 * Q, Q, (u, v) => {
          const x = 6.8 * (u - 0.5)
          const f = x * flow + phase
          const a = (0.63 + twist * 1.16) * sin(f) + 0.32 * sin(1.73 * f + p) + 0.27
          const y = slant * x + (0.22 + 0.42 * bend) * sin(x * 1.74 + q) + 0.08 * cos(3.2 * x + p)
          const width = 1.05 + 0.19 * sin(1.5 * f + q)
          const d = (v - 0.65) * width
          const lift = (k - 0.5) * (0.74 + 0.17 * cos(f + p)) + 0.33 * sin(3.7 * d + 1.4 * f + p)
          return [x, y + d * cos(a) - lift * sin(a), 0.22 * cos(f + q) + lift * cos(a) + d * sin(a)]
        })
      )
    }
    case '涡旋': {
      // One continuous spiral wall, with a tapered return at both ends.
      const tilt = rng.range(0.11, 0.48),
        rot = rng.range(-PI, PI),
        waves = rng.pick([2, 3, 3, 4])
      const g = grid(count * Q * 5, Math.round(Q * 1.35), (u, v) => {
        const a = tau * count * u
        const t = a + (1.26 + twist * 2.12) * (1 - v)
        const f = waves * t + p + 0.43 * sin(2 * t + q)
        const end = smooth(Math.min(1, (1 - u) * count * 1.1)) * smooth(Math.min(1, u * count * 1.8))
        const r =
          (0.036 + 1.25 * u) *
          (0.19 + 0.81 * v * v) *
          (0.99 + (0.022 + 0.075 * bend) * cos(f) + 0.09 * sin(2 * t + q))
        const z =
          -1.22 +
          v * (1.72 - 0.39 * u + (0.1 + 0.155 * bend) * sin(f) * (0.19 + 0.81 * u) + 0.1 * cos(t + q)) -
          (1 - end) * v * 0.78
        return [sign * 1.18 * r * cos(a), r * sin(a), z]
      })
      return [g.rotateX(tilt).rotateZ(rot)]
    }
    case '风琴折': {
      // Softened triangular pleats of a fan. Nonuniform angular spacing
      // concentrates folds in the return of the sweep.
      const span = rng.range(2.55, 4.08),
        rot = sign * rng.range(0.24, 1.06),
        tilt = rng.range(-0.52, 0.56)
      const g = grid(count * Math.max(16, Math.round(Q * 0.79)), Q, (u, v) => {
        const t = u - 0.5
        const a = t * span + 0.24 * sin(t * 4 + p) + sign * (0.2 + 1.03 * twist) * (1 - v)
        const w = tau * count * u
        const wave = asin(0.976 * cos(w)) * 0.736
        const r =
          (0.045 + v * 1.56) * (0.94 + 0.135 * cos(4 * t + q) + 0.113 * cos(7 * t + p) + 0.026 * wave)
        const z =
          (0.043 + 0.113 * bend) * wave * v +
          0.37 * v * sin(2.25 * a + q) -
          0.76 * (1 - v) +
          0.26 * cos(a * 2.2 + v * 3.8 + p)
        return [1.12 * r * sin(a), r * cos(a) - 0.57, z]
      })
      return [g.rotateX(tilt).rotateZ(rot)]
    }
    case '层瓣': {
      // Each petal is a separate cupped lamina. Its outer arc is elliptical,
      // and successive inclined planes nest from the back to the front.
      const rot = sign * rng.range(0.04, 0.72),
        tilt = rng.range(-0.13, 0.42)
      const width = rng.range(0.423, 0.65)
      return layers((k, i) => {
        const t = 2 * k - 1
        const a = t * (0.89 + 1.03 * twist) + 0.105 * sin(4 * t + p)
        const length = (1.55 - 0.38 * t * t) * (0.95 + 0.145 * cos(4 * t + q) + 0.054 * sin(2.4 * i + p))
        const g = grid(Q, Math.round(1.5 * Q), (u, v) => {
          const U = 2 * u - 1,
            V = 2 * v - 1
          const across = U * sqrt(1 - 0.5 * V * V),
            along = V * sqrt(1 - 0.5 * U * U)
          const d = (0.5 + 0.5 * along) * (length + 0.29) - 0.29
          const w = width * across * (0.83 + 0.29 * along)
          const x = w * cos(a) + d * sin(a),
            y = d * cos(a) - w * sin(a)
          const z =
            0.58 * t +
            0.07 * t * y +
            (0.22 + 0.3 * bend) * (x * x - 0.82 * y * y) +
            0.19 * sin(x * 2.7 + y * 2 + q) +
            (0.085 + 0.071 * bend) * across * across
          return [x, y - 0.48, z]
        })
        return g.rotateX(tilt).rotateZ(rot)
      })
    }
    case '环带': {
      // Closed ribbon following an undulating elliptical centreline. The
      // cross section rotates by complete turns for matching endpoint normals.
      const turns = rng.pick([1, 1, 2]),
        tilt = rng.range(0.25, 0.93),
        rot = rng.range(-1.45, 1.45)
      const stretch = rng.range(1.08, 1.42)
      return layers((k) => {
        const g = grid(
          7 * Q,
          Q,
          (u, v) => {
            const a = tau * u
            const phi = sign * turns * a + p + (0.2 + twist * 0.89) * sin(2 * a + q)
            const d = (v - 0.5) * (0.52 + 0.58 * bend) * (0.95 + 0.15 * sin(3 * a + p))
            const h = (count === 1 ? 0 : (k - 0.5) * 0.34) + 0.34 * d * d - 0.036 * cos(d * 7 + a * 2)
            const r =
              0.878 + 0.093 * cos(3 * a + p) + 0.06 * sin(a * 2 + q) + d * cos(phi) - h * sin(phi)
            const z = 0.27 * sin(2 * a + q) + 0.085 * cos(3 * a + p) + d * sin(phi) + h * cos(phi)
            return [stretch * r * cos(a), r * sin(a), z]
          },
          true
        )
        return g.rotateX(tilt).rotateZ(rot)
      })
    }
  }
}
