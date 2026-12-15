import type { Art } from '../model'
import { stream } from '../random'
// CPU fallback: continuous waves, in global image coordinates for tiled export.
export function fallback(a: Art, w: number, h: number) {
  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d')!
  const s = a.shape
  return {
    tile(x = 0, y = 0, tw = w, th = h) {
      canvas.width = tw
      canvas.height = th
      const r = stream(s.id + a.engine),
        colors = a.color.colors
      const gradient = c.createLinearGradient(0, -y, 0, h - y)
      colors.forEach((v, i) => gradient.addColorStop(i / 4, v))
      c.fillStyle = gradient
      c.fillRect(0, 0, tw, th)
      c.translate(w * (s.x / 100) - x, (h * s.y) / 100 - y)
      c.rotate((s.angle * Math.PI) / 180)
      const z = 0.55 + s.zoom * 0.009
      c.scale(z, z)
      for (let i = 0; i < 5 + s.detail / 9; i++) {
        const u = r.range(0, 6.28),
          v = r.range(0, 6.28),
          base = h * (i / (5 + s.detail / 9) - 0.42)
        const g = c.createLinearGradient(0, base - 0.25 * h, 0, base + 0.31 * h)
        g.addColorStop(0, colors[4])
        g.addColorStop(0.38, colors[1 + (i % 3)])
        g.addColorStop(1, colors[0])
        c.beginPath()
        for (let j = -2 * (w + h); j <= 2 * (w + h); j += Math.max(1, w / 900)) {
          c.lineTo(
            j,
            base +
              h *
                (Math.sin((j / w) * 5 + u) * (0.05 + s.bend * 0.002) +
                  Math.cos((j / w) * 10 + v) * s.twist * 0.00065)
          )
        }
        c.lineTo(2 * (w + h), 2 * (w + h))
        c.lineTo(-2 * (w + h), 2 * (w + h))
        c.closePath()
        c.globalAlpha = 0.86 - a.mat.trans * 0.004
        c.fillStyle = g
        c.shadowColor = colors[0]
        c.shadowBlur = 15 + a.light.fill * 0.2
        c.fill()
      }
      return canvas
    },
    dispose() {
      canvas.width = 0
    },
  }
}
