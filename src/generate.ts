import { automatic, classic, options, forms, resolveForm } from './crystalForms'
import { bloomForms, bloomOptions, resolveBloom, originalBloom } from './bloomForms'
import { stream, seedId } from './random'
import { engines, base, groups, type Art, type Engine, type Group } from './model'
import { randomColor, isPalette, bloomPalette } from './palette'
import { lighting } from './lighting'
import { names, randomMaterial, material } from './materials'
// Hand-tuned starting points, still evaluated by the same mathematical engines.
const gallery: Partial<Record<Engine, [string, string, string[], number, string]>> = {
  Flow: ['49187032', 'P', ['#02172b', '#014352', '#058b99', '#43d3cf', '#defdea'], 194, '丝绸'],
  Aurora: ['30921764', 'L', ['#100b49', '#5032a2', '#e860a9', '#ffb894', '#ffecd0'], 300, '珠光'],
  Crystal: [
    '16385722',
    '16385745',
    ['#0b0c31', '#3139bb', '#9e77fa', '#8edaff', '#ffdfc7'],
    245,
    '透明玻璃',
  ],
  Field: ['67294805', 'L', ['#160c1c', '#502336', '#cd5b36', '#ffad5b', '#ffedc4'], 26, '抛光金属'],
  Terrain: ['45920471', 'I', ['#25122b', '#843d58', '#df796a', '#ffbc83', '#fff1c9'], 5, '陶瓷'],
}
export const sampleSeed = (e: Engine) => gallery[e]?.[0] ?? base.seed
export function generate(seed: string, engine: Engine): Art {
  if (seed === base.seed && engine === 'Bloom')
    return {
      ...structuredClone(base),
      shape: {
        ...base.shape,
        angle: 5,
        zoom: 55,
        x: 56,
        bend: 68,
        twist: 70,
        detail: 65,
        bloom: automatic,
      },
    }
  const demo = gallery[engine]
  if (demo && demo[0] === seed) {
    const art = generate(demo[1], engine)
    art.seed = seed
    art.color = { mode: '邻近色', colors: demo[2].slice(), hue: demo[3] }
    art.mat = material(demo[4])
    if (engine === 'Crystal') {
      Object.assign(art.shape, { zoom: 36, detail: 43, angle: 18, x: 60, y: 50, bend: 72, twist: 62 })
      art.light = { angle: 116, power: 80, rim: 74, glow: 41, warm: 51, fill: 55 }
    }
    return art
  }
  const r = stream(seed + 'shape'),
    bell = (l: number, h: number) => Math.round(r.bell(l, h))
  return {
    seed,
    engine,
    shape: {
      id: seed,
      ...(engine === 'Crystal'
        ? { crystal: automatic }
        : engine === 'Bloom'
          ? { bloom: automatic }
          : {}),
      bend: bell(20, 92),
      twist: bell(10, 98),
      detail: bell(14, 96),
      zoom: engine === 'Crystal' ? bell(22, 62) : engine === 'Bloom' ? bell(30, 68) : bell(25, 77),
      angle: bell(-27, 27),
      x: bell(39, 70),
      y: engine === 'Crystal' ? bell(43, 57) : bell(34, 66),
    },
    color: engine === 'Bloom' ? bloomPalette(seed) : randomColor(seed, engine === 'Crystal'),
    mat: randomMaterial(seed, engine),
    light: lighting(seed),
  }
}
export function vary(a: Art, seed: string, locks: Group[], randomEngine = false, only?: Group) {
  const engine =
    randomEngine && !locks.includes('shape') && !only ? stream(seed + 'engine').pick(engines) : a.engine
  const b = generate(seed, engine)
  if (engine === 'Crystal' && a.engine === 'Crystal' && a.shape.crystal)
    b.shape.crystal = a.shape.crystal
  if (engine === 'Bloom' && a.engine === 'Bloom' && a.shape.bloom) b.shape.bloom = a.shape.bloom
  for (const g of groups) if (locks.includes(g) || (only && g !== only)) Object.assign(b, { [g]: a[g] })
  return b
}
// Select the seed itself, so a copied seed reproduces the chosen family.
// User-provided seeds bypass this step. Locked or pinned forms are never rerolled.
export function variants(a: Art, locks: Group[], randomEngine: boolean, count: number, only?: Group) {
  const isBloom = a.engine === 'Bloom'
  const selected = isBloom ? a.shape.bloom : a.shape.crystal
  const resolve = isBloom ? resolveBloom : resolveForm
  const total = isBloom ? bloomForms.length : forms.length
  const cycle =
    (isBloom || a.engine === 'Crystal') &&
    (!randomEngine || !!only) &&
    !locks.includes('shape') &&
    (!only || only === 'shape') &&
    (!selected || selected === automatic)
  const seen = new Set<string>()
  let previous = resolve(a.shape)
  return Array.from({ length: count }, () => {
    let next = vary(a, seedId(), locks, randomEngine, only)
    if (cycle) {
      if (seen.size === total) seen.clear()
      for (let tries = 0; tries < 120; tries++) {
        const form = resolve(next.shape)
        if (!seen.has(form) && form !== previous) break
        next = vary(a, seedId(), locks, randomEngine, only)
      }
      previous = resolve(next.shape)
      seen.add(previous)
    }
    return next
  })
}
// Only the decoder knows the removed name. Do not invalidate an entire
// project or lose user colour, light and material settings on upgrade.
const retired = '星轨'
export function migrateForm(a: Art): Art {
  return a.shape.crystal === retired ? { ...a, shape: { ...a.shape, crystal: automatic } } : a
}
export function migrateTitle(title: string, a: Art) {
  if (a.engine === 'Crystal' && title === retired + ' · ' + a.seed)
    return resolveForm(migrateForm(a).shape) + ' · ' + a.seed
  return title
}
// Restored works without a family field use the original mesh and shading.
export function savedArt(a: Art): Art {
  if (a.engine === 'Bloom' && !a.shape.bloom)
    return { ...a, shape: { ...a.shape, bloom: originalBloom } }
  return a.engine === 'Crystal' && !a.shape.crystal
    ? { ...a, shape: { ...a.shape, crystal: classic } }
    : migrateForm(a)
}
export function isArt(o: unknown): o is Art {
  const a = o as Art
  const id = (v: string) => typeof v === 'string' && v.length > 0 && v.length <= 64
  if (
    !a ||
    !engines.includes(a.engine) ||
    !id(a.seed) ||
    !id(a.shape?.id) ||
    !names.includes(a.mat?.name) ||
    !isPalette(a.color)
  )
    return false
  if (a.shape.bloom !== undefined && !bloomOptions.includes(a.shape.bloom)) return false
  if (a.shape.crystal !== undefined && a.shape.crystal !== retired && !options.includes(a.shape.crystal))
    return false
  for (const g of groups) {
    if (g === 'color') continue
    for (const [key, v] of Object.entries(base[g])) {
      if (typeof v !== 'number') continue
      const n = (a[g] as Record<string, unknown>)?.[key]
      const [min, max] = key === 'ior' ? [100, 220] : key === 'angle' ? [-180, 360] : [0, 100]
      if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max) return false
    }
  }
  return true
}
