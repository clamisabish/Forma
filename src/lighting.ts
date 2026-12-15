import { stream } from './random'
export function lighting(seed: string) {
  const r = stream(seed + 'lighting'),
    bell = (l: number, h: number) => Math.round(r.bell(l, h))
  const power = bell(52, 96)
  return {
    angle: Math.round(r.range(12, 170)),
    power,
    fill: bell(32, 67) - Math.round((power - 70) * 0.33),
    rim: bell(32, 94),
    warm: bell(14, 89),
    glow: bell(10, 65),
  }
}
