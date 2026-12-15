import { createGPU } from './gpu'
import { fallback } from './fallback'
import type { Art } from '../model'
let gpu: ReturnType<typeof createGPU> | undefined
try {
  gpu = createGPU()
} catch (e) {
  console.warn('WebGL 2 不可用，启用简化波浪绘制', e)
}
export const reduced = !gpu
export function draw(a: Art, c: HTMLCanvasElement, width: number, fast = false, aspect = 16 / 9) {
  const w = Math.round(width),
    h = Math.max(1, Math.round(w / aspect))
  const job = gpu
    ? gpu.prepare(a, w, h, fast ? 26 : Math.min(112, Math.max(62, Math.ceil(w / 17))))
    : fallback(a, w, h)
  try {
    const src = job.tile()
    if (c.width !== w || c.height !== h) {
      c.width = w
      c.height = h
    }
    c.getContext('2d')!.drawImage(src, 0, 0)
  } finally {
    job.dispose()
  }
}
export const sizes = [
  [1920, 1080],
  [2560, 1440],
  [3840, 2160],
  [5120, 2880],
  [7680, 4320],
  [3440, 1440],
  [2560, 1600],
  [1440, 3200],
  [2160, 2160],
]
export const formats = ['PNG', 'JPEG', 'WebP']
export const validSize = (w: number, h: number) =>
  [w, h].every((n) => Number.isInteger(n) && n >= 64 && n <= 16383) && w * h <= 48e6
export function download(blob: Blob, filename: string) {
  const link = document.createElement('a'),
    url = URL.createObjectURL(blob)
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export async function encode(
  a: Art,
  w: number,
  h: number,
  format: string,
  quality: number,
  progress: (v: number) => void,
  signal: AbortSignal
) {
  if (!validSize(w, h)) throw Error('请检查分辨率')
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw Error('无法分配画布，请降低分辨率')
  const job = gpu
    ? gpu.prepare(a, w, h, Math.min(216, Math.max(110, Math.ceil(Math.max(w, h) / 27))))
    : fallback(a, w, h)
  const side = 1280,
    total = Math.ceil(w / side) * Math.ceil(h / side)
  let i = 0
  try {
    for (let y = 0; y < h; y += side)
      for (let x = 0; x < w; x += side) {
        await new Promise((r) => setTimeout(r, 4))
        signal.throwIfAborted()
        const tw = Math.min(side, w - x),
          th = Math.min(side, h - y)
        // Overscan for neighboring samples in the post pass.
        const pad = gpu ? Math.ceil(h * 0.017) + 3 : 48
        const tile = job.tile(x - pad, y - pad, tw + pad * 2, th + pad * 2)
        ctx.drawImage(tile, pad, pad, tw, th, x, y, tw, th)
        progress(Math.round((++i / total) * 95))
      }
    const mime = 'image/' + format.toLowerCase()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality / 100))
    signal.throwIfAborted()
    if (!blob || blob.type !== mime) throw Error('当前浏览器无法编码此格式或尺寸')
    return blob
  } finally {
    job.dispose()
    canvas.width = 0
  }
}
if (import.meta.hot) import.meta.hot.dispose(() => gpu?.dispose())
