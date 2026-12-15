import { stream } from './random'
import type { Art } from './model'
export type ColorSet = Art['color']

export const modes = [
  '单色系',
  '邻近色',
  '互补色',
  '分裂互补色',
  '三角色',
  '低饱和度',
  '高对比度',
  '莫兰迪',
  '深色科技',
  '浅色通透',
]

export function isPalette(value: unknown): value is ColorSet {
  const p = value as ColorSet
  return (
    modes.includes(p?.mode) &&
    Number.isFinite(p.hue) &&
    p.hue >= 0 &&
    p.hue <= 360 &&
    Array.isArray(p.colors) &&
    p.colors.length === 5 &&
    p.colors.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))
  )
}

export function paletteKey(p: ColorSet) {
  return [p.mode, p.hue, ...p.colors].join(':').toLowerCase()
}

// OKLCH to linear sRGB. Reduce chroma along constant hue before encoding.
export function oklch(l: number, c: number, h: number) {
  const theta = (h * Math.PI) / 180
  function rgb(chroma: number) {
    const a = Math.cos(theta) * chroma,
      b = Math.sin(theta) * chroma
    const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
    return [
      4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
      -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
      -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
    ]
  }
  let lo = 0,
    hi = c
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2
    if (rgb(mid).every((v) => v >= 0 && v <= 1)) lo = mid
    else hi = mid
  }
  return (
    '#' +
    rgb(lo)
      .map((x) =>
        Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055))
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  )
}
export function palette(seed: string, mode: string, hue: number) {
  const r = stream(seed + 'scheme'),
    i = modes.indexOf(mode)
  const delta = r.pick([1, -1]) * r.range(26, 54)
  const shifts = [
    [0, 0, 0, 0, 0],
    [-0.3, 0, 0.62, 1.15, 1.65],
    [5, 0, 14, 180, 161],
    [-20, 0, 20, 150, 210],
    [0, 0, 120, 240, 250],
    [-16, 0, 29, 56, 76],
    [-20, 0, 45, 170, 178],
    [8, 0, 22, 80, 130],
    [6, 0, -31, -51, -76],
    [15, 0, 35, 76, 96],
  ][i]
  const levels = [
    [0.18, 0.405, 0.6, 0.795, 0.945],
    [0.17, 0.43, 0.62, 0.795, 0.943],
    [0.19, 0.39, 0.59, 0.78, 0.92],
    [0.2, 0.42, 0.62, 0.8, 0.94],
    [0.2, 0.44, 0.64, 0.78, 0.93],
    [0.26, 0.48, 0.65, 0.815, 0.948],
    [0.125, 0.36, 0.585, 0.8, 0.96],
    [0.32, 0.5, 0.68, 0.81, 0.925],
    [0.098, 0.29, 0.5, 0.735, 0.91],
    [0.59, 0.72, 0.82, 0.91, 0.98],
  ][i]
  const chroma = r.bell(0.14, 0.255) * (i === 5 ? 0.42 : i === 7 ? 0.33 : i === 9 ? 0.55 : 1)
  const colors = levels.map((l, j) =>
    oklch(
      l,
      chroma * [0.34, 0.9, 1, 0.78, 0.38][j],
      hue + shifts[j] * (i === 1 ? delta : Math.sign(delta))
    )
  )
  return { mode, hue, colors }
}
// Keep strong hue changes near the rim. Avoid grey midtones inside deep folds.
export function bloomPalette(seed: string) {
  const r = stream(seed + 'bloom.color')
  const mode = r.pick([
    '邻近色',
    '邻近色',
    '邻近色',
    '单色系',
    '深色科技',
    '邻近色',
    '莫兰迪',
    '浅色通透',
    '单色系',
    '低饱和度',
    '深色科技',
    '邻近色',
  ])
  const hue =
    Math.round(
      mode === '深色科技'
        ? r.range(206, 292)
        : r.pick([r.range(180, 323), r.range(228, 291), r.range(325, 416), r.range(12, 193)])
    ) % 360
  return palette(seed, mode, hue)
}

export function randomColor(seed: string, glass = false) {
  const r = stream(seed + 'color')
  if (glass) {
    const mode = r.pick([
      '邻近色',
      '邻近色',
      '深色科技',
      '单色系',
      '莫兰迪',
      '邻近色',
      '低饱和度',
      '高对比度',
    ])
    const hue = Math.round(
      r.pick([r.range(191, 273), r.range(201, 322), r.range(13, 48), r.range(154, 226)])
    )
    return palette(seed, mode, hue)
  }
  const mode = r.pick([...modes, '邻近色', '邻近色', '单色系', '深色科技'])
  const hue =
    Math.round(
      mode === '深色科技'
        ? r.range(210, 290)
        : r.pick([r.range(0, 360), r.range(185, 330), r.range(-32, 62) + 360])
    ) % 360
  return palette(seed, mode, hue)
}
