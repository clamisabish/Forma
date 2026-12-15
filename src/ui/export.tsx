import { useRef, useState, useEffect } from 'react'
import { Download } from 'lucide-react'
import type { Art } from '../model'
import { formats, sizes, validSize, download, encode } from '../render'
import { Select, Slider } from './controls'
import { Preview } from './preview'
export const resolutionLabels = sizes
  .map(
    ([w, h], i) =>
      w + ' × ' + h + ' · ' + ['FHD', 'QHD', '4K', '5K', '8K', '超宽屏', '16∶10', '手机', '方形'][i]
  )
  .concat('自定义')
export function Export({
  art,
  dims,
  complete,
}: {
  art: Art
  dims: number[]
  complete: (size: number[]) => void
}) {
  const [size, setSize] = useState(dims),
    [format, setFormat] = useState('PNG'),
    [quality, setQuality] = useState(95)
  const [w, h] = size,
    valid = validSize(w, h)
  const [custom, setCustom] = useState(!sizes.some(([x, y]) => w === x && h === y))
  const [progress, setProgress] = useState(-1),
    [error, setError] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const busy = progress >= 0
  async function run() {
    controller.current = new AbortController()
    setProgress(0)
    setError('')
    try {
      await new Promise((r) => setTimeout(r, 25))
      const blob = await encode(art, w, h, format, quality, setProgress, controller.current.signal)
      download(blob, 'Forma-' + art.engine + '-' + w + 'x' + h + '.' + format.toLowerCase())
      complete(size)
    } catch (e) {
      if (!controller.current.signal.aborted)
        setError(e instanceof Error ? e.message : '导出失败，请降低分辨率')
    } finally {
      setProgress(-1)
    }
  }
  return (
    <div className="export">
      <Preview art={art} aspect={valid ? w / h : 16 / 9} full={false} />
      <fieldset disabled={busy}>
        <span>分辨率</span>
        <Select
          options={resolutionLabels}
          title="分辨率"
          value={custom ? '自定义' : resolutionLabels[sizes.findIndex(([x, y]) => x === w && y === h)]}
          onChange={(v) => {
            setCustom(v === '自定义')
            const selected = sizes[resolutionLabels.indexOf(v)]
            if (selected) setSize(selected)
          }}
        />
        {custom && (
          <div className="dimension">
            <input
              aria-label="宽"
              type="number"
              value={w || ''}
              onChange={(e) => setSize([+e.target.value, h])}
            />{' '}
            ×{' '}
            <input
              aria-label="高"
              type="number"
              value={h || ''}
              onChange={(e) => setSize([w, +e.target.value])}
            />
          </div>
        )}
        {!valid && <small>每边 64–16383 像素，最多 4800 万像素</small>}
        <span>文件格式</span>
        <div className="formats">
          {formats.map((f) => (
            <button key={f} onClick={() => setFormat(f)} className={format === f ? 'chosen' : ''}>
              {f}
            </button>
          ))}
        </div>
        {format !== 'PNG' && (
          <Slider name="图像质量" value={quality} onChange={setQuality} min={20} unit="%" />
        )}
      </fieldset>
      {error && <small>{error}</small>}
      {busy ? (
        <button className="btn" onClick={() => controller.current?.abort()}>
          正在渲染 {progress}% · 取消
        </button>
      ) : (
        <button className="btn primary" disabled={!valid} onClick={run}>
          <Download />
          导出 {format}
        </button>
      )}
    </div>
  )
}
