import { useLayoutEffect, useRef, useState } from 'react'
import type { Art } from '../model'
import { draw } from '../render'
const thumbs = new Map<string, string>()
const pending = new Set<() => void>()
let frame = 0
function pump() {
  const start = performance.now()
  for (const paint of pending) {
    pending.delete(paint)
    paint()
    if (performance.now() - start > 12) break
  }
  frame = pending.size ? requestAnimationFrame(pump) : 0
}
export function Thumb({ art, aspect = 16 / 9 }: { art: Art; aspect?: number }) {
  const width = Math.max(1, Math.round(Math.min(320, 320 * aspect)))
  const key = JSON.stringify([art, aspect]),
    ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    let cancelled = false
    function paint() {
      if (cancelled || !ref.current) return
      const c = ref.current
      if (thumbs.has(key)) {
        const img = new Image()
        img.onload = () => {
          if (!cancelled) c.getContext('2d')!.drawImage(img, 0, 0)
        }
        img.src = thumbs.get(key)!
      } else {
        draw(art, c, width, true, aspect)
        if (thumbs.size >= 100) thumbs.delete(thumbs.keys().next().value!)
        thumbs.set(key, c.toDataURL('image/jpeg', 0.94))
      }
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        pending.add(paint)
        if (!frame) frame = requestAnimationFrame(pump)
      },
      { rootMargin: '150px' }
    )
    observer.observe(ref.current!)
    return () => {
      cancelled = true
      observer.disconnect()
      pending.delete(paint)
    }
  }, [key])
  return <canvas ref={ref} width={width} height={Math.max(1, Math.round(width / aspect))} />
}
export function Preview({ art, aspect, full }: { art: Art; aspect: number; full: boolean }) {
  const holder = useRef<HTMLDivElement>(null),
    ref = useRef<HTMLCanvasElement>(null)
  const [bounds, resize] = useState([0, 0]),
    [error, fail] = useState('')
  const budget = useRef(2350000),
    previous = useRef(0)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([{ contentRect: r }]) => resize([r.width, r.height]))
    observer.observe(holder.current!)
    return () => observer.disconnect()
  }, [])
  const width = Math.min(bounds[0], bounds[1] * aspect)
  useLayoutEffect(() => {
    if (!width) return
    const update = (fast: boolean) => {
      try {
        const maxWidth = Math.min(
          3456,
          3456 * aspect,
          Math.sqrt((fast ? 275000 : budget.current) * aspect)
        )
        const t = performance.now()
        draw(
          art,
          ref.current!,
          Math.max(1, Math.min(width * (fast ? 1 : Math.max(1.35, devicePixelRatio)), maxWidth)),
          fast,
          aspect
        )
        const dt = performance.now() - t
        if (!fast)
          budget.current =
            dt > 160
              ? Math.max(880000, budget.current * 0.72)
              : dt < 55
                ? Math.min(4450000, budget.current * 1.15)
                : budget.current
        fail('')
      } catch {
        fail('预览失败，请刷新或降低画布尺寸')
      }
    }
    const fast = performance.now() - previous.current < 230
    previous.current = performance.now()
    const frame = requestAnimationFrame(() => update(fast))
    const timer = fast ? setTimeout(() => update(false), 190) : 0
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [width, aspect, art, full])
  return (
    <div className="holder" ref={holder}>
      {error}
      <canvas
        ref={ref}
        aria-label="壁纸预览"
        style={{ width, height: width / aspect, display: error ? 'none' : 'block' }}
      />
    </div>
  )
}
