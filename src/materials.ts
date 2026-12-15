import { stream } from './random'
import type { Engine } from './model'
export const names = ['丝绸', '磨砂玻璃', '透明玻璃', '抛光金属', '拉丝金属', '陶瓷', '液态塑料', '珠光']
export function material(name: string) {
  const [rough, metal, trans, ior, grain] = [
    [36, 6, 0, 146, 16],
    [52, 2, 68, 148, 27],
    [7, 3, 90, 152, 5],
    [12, 97, 0, 164, 6],
    [38, 86, 0, 157, 38],
    [23, 4, 0, 151, 10],
    [17, 1, 23, 143, 7],
    [27, 28, 11, 154, 11],
  ][names.indexOf(name)]
  return { name, rough, metal, trans, ior, grain }
}
export function randomMaterial(seed: string, engine: Engine) {
  const r = stream(seed + 'material')
  const m = material(
    r.pick(
      engine === 'Crystal'
        ? ['透明玻璃', '透明玻璃', '透明玻璃', '磨砂玻璃', '抛光金属', '珠光', '透明玻璃', '透明玻璃']
        : engine === 'Bloom'
          ? ['丝绸', '丝绸', '丝绸', '丝绸', '珠光', '珠光', '陶瓷', '磨砂玻璃', '液态塑料', '拉丝金属']
          : [...names, '丝绸', '丝绸', '珠光', '陶瓷']
    )
  )
  m.rough += Math.round(r.bell(-6, 15))
  m.ior += Math.round(r.bell(-9, 14))
  return m
}
