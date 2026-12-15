import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Undo2,
  Redo2,
  Heart,
  History,
  Bookmark,
  Download,
  Monitor,
  ChevronDown,
  Maximize,
  Shuffle,
  LayoutGrid,
  Check,
  X,
  Layers3,
  Minimize,
} from 'lucide-react'
import { type Art, base, groups, type Group, engines } from './model'
import { generate, vary, variants, isArt, sampleSeed, savedArt, migrateTitle } from './generate'
import { automatic, resolveForm } from './crystalForms'
import { resolveBloom, originalBloom } from './bloomForms'
import { isPalette, type ColorSet } from './palette'
import { reduced, sizes, validSize } from './render'
import { Controls, Icon } from './ui/controls'
import { Preview, Thumb } from './ui/preview'
import { Export, resolutionLabels } from './ui/export'
import { Gallery, same, type Entry, type Library } from './ui/gallery'
import './style.css'

const samples = engines.map((e) => generate(sampleSeed(e), e))
const initial = {
  a: samples[0],
  locks: [] as Group[],
  auto: false,
  dims: sizes[2],
  history: [] as Entry[],
  favorites: [] as Entry[],
  palettes: [] as ColorSet[],
  presets: [] as Entry[],
}
function load() {
  try {
    const v = JSON.parse(localStorage.getItem('forma-v1') || 'null')
    if (isArt(v?.a)) {
      const entries = (xs: Entry[]) =>
        Array.isArray(xs)
          ? xs
              .filter(
                (x) =>
                  isArt(x?.a) &&
                  typeof x?.name === 'string' &&
                  (!x.dims || validSize(x.dims[0], x.dims[1]))
              )
              .map((x) => ({ ...x, a: savedArt(x.a), name: migrateTitle(x.name, x.a) }))
          : []
      const legacy = v.a.engine === 'Crystal' && !v.a.shape.crystal
      const history = entries(v.history)
      let current = savedArt(v.a)
      if (same(v.a, base) && !v.locks?.length) {
        if (!history.some((e) => same(e.a, current)))
          history.unshift({ name: originalBloom + ' · ' + base.seed, a: current })
        current = samples[0]
      }
      if (legacy) {
        // Preserve the previous render in history while opening the redesigned editor.
        const previous = savedArt(v.a)
        if (!history.some((e) => same(e.a, previous)))
          history.unshift({ name: '经典叠片 · ' + previous.seed, a: previous })
        current =
          v.a.seed === sampleSeed('Crystal') && !v.locks?.length
            ? generate(v.a.seed, 'Crystal')
            : { ...v.a, shape: { ...v.a.shape, crystal: automatic } }
      }
      return {
        a: current,
        auto: v.auto === true,
        locks: groups.filter((g) => v.locks?.includes(g)),
        dims: validSize(v.dims?.[0], v.dims?.[1]) ? v.dims : sizes[2],
        presets: entries(v.presets),
        history: history.slice(0, 72),
        favorites: entries(v.favorites),
        palettes: Array.isArray(v.palettes) ? (v.palettes as unknown[]).filter(isPalette) : [],
      }
    }
  } catch {}
  return initial
}

function App() {
  const [state, set] = useState(load),
    { a, history, locks, auto, dims, favorites, presets } = state
  const item = (a: Art, size = dims) => ({
    a,
    dims: size,
    name:
      (reduced
        ? a.engine
        : a.engine === 'Bloom'
          ? resolveBloom(a.shape)
          : a.engine === 'Crystal'
            ? resolveForm(a.shape)
            : a.engine) +
      ' · ' +
      a.seed,
  })
  const patch = (p: Partial<typeof initial>) => set((prev) => ({ ...prev, ...p }))
  const [modal, show] = useState<Library | '导出壁纸' | null>(null),
    [batch, store] = useState<Entry[]>([])
  const [past, back] = useState<Art[]>([]),
    [future, forward] = useState<Art[]>([])
  const [full, fullscreen] = useState(false),
    [message, msg] = useState('')
  const timer = useRef(0),
    last = useRef(0)
  function notify(s: string) {
    msg(s)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => msg(''), 2100)
  }
  useEffect(() => {
    const save = () => {
      try {
        localStorage.setItem('forma-v1', JSON.stringify(state))
      } catch {
        notify('浏览器存储已满，设置仅在本次会话生效')
      }
    }
    const id = setTimeout(save, 140)
    window.addEventListener('pagehide', save)
    return () => {
      clearTimeout(id)
      window.removeEventListener('pagehide', save)
    }
  }, [state])
  function change(next: Art, merge = false, record = false) {
    if (same(a, next)) return
    if (!merge || Date.now() - last.current > 400) back([...past.slice(-59), a])
    last.current = merge ? Date.now() : 0
    forward([])
    patch({
      a: next,
      ...(record
        ? {
            history: [
              item(next),
              item(a),
              ...history.filter((e) => !same(a, e.a) && !same(next, e.a)),
            ].slice(0, 72),
          }
        : {}),
    })
  }
  function undo() {
    if (!past.length) return
    last.current = 0
    patch({ a: past[past.length - 1] })
    forward([a, ...future])
    back(past.slice(0, -1))
  }
  function redo() {
    if (!future.length) return
    last.current = 0
    patch({ a: future[0] })
    back([...past, a])
    forward(future.slice(1))
  }
  function shuffle(k?: Group, seed?: string) {
    if (locks.length === 4) {
      notify('请先解锁一个参数组')
      return
    }
    change(seed ? vary(a, seed, locks, auto, k) : variants(a, locks, auto, 1, k)[0], false, true)
  }
  function favorite(art: Art, size = dims) {
    const found = favorites.some((v) => same(v.a, art))
    patch({
      favorites: found ? favorites.filter((v) => !same(v.a, art)) : [item(art, size), ...favorites],
    })
    notify(found ? '已取消收藏' : '已加入收藏')
  }
  function bulk() {
    if (locks.length === 4) {
      notify('请先解锁一个参数组')
      return
    }
    store(variants(a, locks, auto, 12).map((v) => item(v)))
    show('批量生成')
  }
  const loved = favorites.some((e) => same(e.a, a))
  const [w, h] = dims
  function toggleFull() {
    if (full) {
      if (document.fullscreenElement) document.exitFullscreen()
      fullscreen(false)
    } else {
      fullscreen(true)
      document.documentElement.requestFullscreen?.().catch(() => {})
    }
  }
  useEffect(() => {
    const fs = () => {
      if (!document.fullscreenElement) fullscreen(false)
    }
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        show(null)
        fullscreen(false)
        return
      }
      if (modal || (e.target as HTMLElement).matches('input,select,textarea')) return
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        shuffle()
      }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
        e.preventDefault()
        e.shiftKey ? redo() : undo()
      }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') {
        e.preventDefault()
        redo()
      }
      if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey) toggleFull()
    }
    document.addEventListener('fullscreenchange', fs)
    window.addEventListener('keydown', keys)
    return () => {
      document.removeEventListener('fullscreenchange', fs)
      window.removeEventListener('keydown', keys)
    }
  })
  const ratio = w / h
  const ratioName =
    Math.abs(ratio - 16 / 9) < 0.001
      ? '16:9'
      : ratio === 1.6
        ? '16:10'
        : ratio === 1
          ? '1:1'
          : ratio === 0.45
            ? '9:20'
            : ratio === 3440 / 1440
              ? '21:9'
              : '自定义'
  return (
    <div className={'app' + (full ? ' full' : '')}>
      <header inert={!!modal}>
        <div className="brand">
          <img src="/forma.svg" alt="" />
          Forma
        </div>
        <i className="divider" />
        <Icon title="撤销 Ctrl+Z" disabled={!past.length} onClick={undo}>
          <Undo2 />
        </Icon>
        <Icon title="重做 Ctrl+Y" disabled={!future.length} onClick={redo}>
          <Redo2 />
        </Icon>
        <nav>
          <button title="历史记录" onClick={() => show('历史记录')}>
            <History />
            <span>历史记录</span>
          </button>
          <button title="我的收藏" onClick={() => show('我的收藏')}>
            <Heart />
            <span>收藏</span>
          </button>
          <button title="参数预设" onClick={() => show('参数预设')}>
            <Bookmark />
            <span>预设</span>
          </button>
          <i className="divider" />
          <button className="btn primary" onClick={() => show('导出壁纸')}>
            <Download />
            导出壁纸
          </button>
        </nav>
      </header>
      <main inert={!!modal}>
        <div className="workspace">
          <div className="stage" onDoubleClick={toggleFull}>
            <Preview art={a} aspect={ratio} full={full} />
            {full && (
              <Icon title="退出全屏" onClick={toggleFull}>
                <Minimize />
              </Icon>
            )}
            {reduced && !full && <small>WebGL 2 不可用 · 简化波浪模式</small>}
          </div>
          <div className="actions">
            <label className="size">
              <Monitor size={17} />
              {ratioName}
              <ChevronDown size={14} />
              <span>
                {w} × {h}
              </span>
              <select
                aria-label="画布尺寸"
                value={sizes.findIndex(([x, y]) => x === w && y === h)}
                onChange={(e) =>
                  +e.target.value < 0 ? show('导出壁纸') : patch({ dims: sizes[+e.target.value] })
                }
              >
                {resolutionLabels.map((s, i) => (
                  <option value={i === sizes.length ? -1 : i} key={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <div className="make">
              <button className="btn primary" onClick={() => shuffle()}>
                <Shuffle />
                随机生成<kbd>Space</kbd>
              </button>
              <button className="btn" title="批量生成" onClick={bulk}>
                <LayoutGrid />
                批量生成
              </button>
            </div>
            <div className="tools">
              <Icon
                title={loved ? '取消收藏' : '收藏当前壁纸'}
                onClick={() => favorite(a)}
                className={loved ? 'active' : ''}
              >
                <Heart fill={loved ? 'currentColor' : 'none'} />
              </Icon>
              <i className="divider" />
              <Icon title="全屏预览 F" onClick={toggleFull}>
                <Maximize />
              </Icon>
            </div>
          </div>
          <div className="engines">
            <div className="engineTitle">
              <Layers3 size={17} />
              {reduced ? '简化波浪预设' : '生成引擎'}
              <button role="switch" aria-checked={auto} onClick={() => patch({ auto: !auto })}>
                {reduced ? '随机预设' : '随机引擎'}
                <i />
              </button>
            </div>
            <div className="cards">
              {samples.map((sample) => {
                const selected = sample.engine === a.engine
                return (
                  <button
                    className={'card' + (selected ? ' selected' : '')}
                    key={sample.engine}
                    aria-pressed={selected}
                    onClick={() => {
                      if (selected) return
                      const next = { ...sample }
                      for (const g of locks) Object.assign(next, { [g]: a[g] })
                      if (next.engine === 'Bloom' && !next.shape.bloom)
                        next.shape = { ...next.shape, bloom: automatic }
                      if (next.engine === 'Crystal' && !next.shape.crystal)
                        next.shape = { ...next.shape, crystal: automatic }
                      change(next, false, true)
                      patch({ auto: false })
                    }}
                  >
                    <Thumb art={sample} />
                    <b>{sample.engine}</b>
                    {selected && (
                      <i>
                        <Check size={13} strokeWidth={3} />
                      </i>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        <Controls
          {...{ a, locks, shuffle, change, notify }}
          palettes={state.palettes}
          updatePalettes={(palettes) => patch({ palettes })}
          lock={(g) =>
            patch({ locks: locks.includes(g) ? locks.filter((v) => v !== g) : [...locks, g] })
          }
          reset={() => change(samples[engines.indexOf(a.engine)])}
        />
      </main>
      {modal && (
        <div
          className="backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) show(null)
          }}
        >
          <div
            className={'dialog' + (modal === '导出壁纸' ? ' narrow' : '')}
            role="dialog"
            aria-label={modal}
            aria-modal="true"
          >
            <div className="dialogTitle">
              {modal}
              <Icon title="关闭" onClick={() => show(null)}>
                <X />
              </Icon>
            </div>
            {modal === '导出壁纸' ? (
              <Export
                art={a}
                dims={dims}
                complete={(size) => {
                  patch({ dims: size })
                  show(null)
                  notify('壁纸已生成，已开始下载')
                }}
              />
            ) : (
              <Gallery
                title={modal}
                list={
                  { 参数预设: presets, 历史记录: history, 我的收藏: favorites, 批量生成: batch }[modal]
                }
                art={a}
                favorites={favorites}
                fav={favorite}
                refresh={bulk}
                dims={dims}
                select={(v, size) => {
                  change(v, false, true)
                  if (size) patch({ dims: size })
                  show(null)
                }}
                update={(items) => patch({ presets: items })}
                notify={notify}
              />
            )}
          </div>
        </div>
      )}
      {message && <div role="status">{message}</div>}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
