export const engines = ['Bloom', 'Flow', 'Aurora', 'Crystal', 'Field', 'Terrain'] as const
export type Engine = (typeof engines)[number]
export const base = {
  engine: 'Bloom' as Engine,
  seed: '80591602',
  shape: { id: '80591602', bend: 62, twist: 68, detail: 80, zoom: 61, angle: 148, x: 50, y: 50 },
  color: { mode: '邻近色', colors: ['#070b2b', '#203cdf', '#7656fc', '#f498db', '#ffe3ce'], hue: 265 },
  mat: { name: '丝绸', rough: 36, metal: 6, trans: 0, ior: 146, grain: 16 },
  light: { angle: 125, power: 72, fill: 44, rim: 65, warm: 50, glow: 38 },
}
export type Art = Omit<typeof base, 'shape'> & {
  shape: typeof base.shape & { crystal?: string; bloom?: string }
}
export const groups = ['shape', 'color', 'mat', 'light'] as const
export type Group = (typeof groups)[number]
