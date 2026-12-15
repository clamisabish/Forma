import type { Art } from './model'
import { stream } from './random'

export const bloomForms = ['花冠', '绸缎', '涡旋', '风琴折', '层瓣', '环带'] as const
export const originalBloom = '经典花簇'
export const bloomOptions = ['自动', ...bloomForms, originalBloom]
export type BloomForm = (typeof bloomForms)[number]
export const bloomControls: Record<BloomForm, { labels: string[]; range: [number, number] }> = {
  花冠: { labels: ['瓣缘起伏', '花心扭转', '花冠层数'], range: [3, 7] },
  绸缎: { labels: ['波幅', '翻卷幅度', '绸缎层数'], range: [2, 6] },
  涡旋: { labels: ['波纹起伏', '卷曲程度', '旋绕圈数'], range: [2, 6] },
  风琴折: { labels: ['折痕深度', '扇面扭转', '折痕数量'], range: [7, 23] },
  层瓣: { labels: ['花瓣弧度', '展开角度', '花瓣数量'], range: [5, 13] },
  环带: { labels: ['环带宽度', '扭转幅度', '环带层数'], range: [1, 5] },
}
export function resolveBloom(s: Art['shape']): BloomForm | typeof originalBloom {
  if (!s.bloom || s.bloom === originalBloom) return originalBloom
  if (bloomForms.some((f) => f === s.bloom)) return s.bloom as BloomForm
  if (s.id === '80591602') return '花冠'
  return stream(s.id + 'bloom.form').pick(bloomForms)
}
