import React, { useState } from 'react'
import {
  Check,
  ChevronDown,
  LockKeyhole,
  LockKeyholeOpen,
  Shuffle,
  Box,
  Sun,
  Palette,
  Heart,
  Orbit,
  Copy,
  Dices,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { resolveBloom, originalBloom, bloomControls, bloomOptions } from '../bloomForms'
import { groups, type Art, type Group } from '../model'
import { palette, modes, paletteKey, type ColorSet } from '../palette'
import { material, names } from '../materials'
import { reduced } from '../render'
import { automatic, classic, detailLimits, formControls, options, resolveForm } from '../crystalForms'

export function Icon({ title, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button aria-label={title} title={title} {...props} className={'icon ' + (props.className || '')}>
      {children}
    </button>
  )
}
export function Select({
  options,
  value,
  onChange,
  title,
  children,
}: {
  options: string[]
  value: string
  title: string
  onChange: (v: string) => void
  children?: React.ReactNode
}) {
  return (
    <label className="select">
      {children}
      <select aria-label={title} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  )
}
export function Slider({
  name,
  value,
  onChange,
  min = 0,
  max = 100,
  unit = '',
}: {
  name: string
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
  unit?: string
}) {
  return (
    <label className="slider">
      <span>{name}</span>
      <input
        aria-label={name}
        type="range"
        style={{ '--progress': ((value - min) * 100) / (max - min) + '%' } as React.CSSProperties}
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
      />
      <output>
        {value}
        {unit}
      </output>
    </label>
  )
}
const details = {
  Bloom: ['弯曲度', '扭转度', '层叠密度'],
  Flow: ['波浪幅度', '旋涡强度', '丝带密度'],
  Aurora: ['扩散度', '扭曲度', '光幕密度'],
  Crystal: ['错位程度', '旋转幅度', '几何数量'],
  Field: ['振幅', '卷曲度', '线条密度'],
  Terrain: ['起伏高度', '风向偏移', '地形细节'],
}
type PaletteProps = {
  palettes: ColorSet[]
  updatePalettes: (items: ColorSet[]) => void
  notify: (message: string) => void
}

function PaletteLibrary({
  color,
  apply,
  palettes,
  updatePalettes,
  notify,
}: PaletteProps & {
  color: ColorSet
  apply: (color: ColorSet) => void
}) {
  const [open, setOpen] = useState(false)
  const current = paletteKey(color)
  const saved = palettes.some((p) => paletteKey(p) === current)
  function remove(key: string) {
    updatePalettes(palettes.filter((p) => paletteKey(p) !== key))
    notify('已取消收藏配色集')
  }
  function toggleCurrent() {
    if (saved) return remove(current)
    updatePalettes([{ ...color, colors: [...color.colors] }, ...palettes])
    notify('已收藏配色集')
  }
  return (
    <div
      className="paletteLibrary"
      onKeyDown={(e) => {
        if (e.code === 'Space') e.stopPropagation()
      }}
    >
      <div className="paletteActions">
        <button
          aria-pressed={saved}
          title={saved ? '取消收藏配色集' : '收藏配色集'}
          onClick={toggleCurrent}
        >
          <Heart fill={saved ? 'currentColor' : 'none'} />
          {saved ? '已收藏配色集' : '收藏配色集'}
        </button>
        <button aria-expanded={open} onClick={() => setOpen(!open)}>
          我的配色 <span>{palettes.length}</span>
          <ChevronDown className={open ? 'up' : ''} />
        </button>
      </div>
      {open && (
        <div className="paletteList" role="group" aria-label="收藏的配色集">
          {!palettes.length && <p>点击「收藏配色集」保存当前五色</p>}
          {palettes.map((p, i) => {
            const key = paletteKey(p)
            const label = p.mode + ' · ' + p.hue + '°'
            return (
              <div key={key} className="paletteRow">
                <button
                  aria-label={'套用配色集 ' + (i + 1) + ' ' + label}
                  title={'套用 ' + p.colors.join(' ')}
                  aria-pressed={current === key}
                  onClick={() => {
                    if (current !== key) apply(p)
                  }}
                >
                  <span className="paletteStrip">
                    {p.colors.map((c, j) => (
                      <i key={j} style={{ background: c }} />
                    ))}
                  </span>
                  {label}
                  {current === key && <Check />}
                </button>
                <Icon title={'移除配色集 ' + (i + 1) + ' ' + label} onClick={() => remove(key)}>
                  <Heart fill="currentColor" />
                </Icon>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
type Props = PaletteProps & {
  a: Art
  locks: Group[]
  lock: (k: Group) => void
  shuffle: (k?: Group, seed?: string) => void
  change: (a: Art, merge?: boolean) => void
  reset: () => void
}
export function Controls({
  a,
  locks,
  lock,
  shuffle,
  change,
  reset,
  notify,
  palettes,
  updatePalettes,
}: Props) {
  const [closed, collapse] = useState<Group[]>([]),
    [advanced, toggle] = useState<Group[]>([])
  const [seed, setSeed] = useState(a.seed)
  const [prev, setPrev] = useState(a.seed)
  if (a.seed !== prev) {
    setPrev(a.seed)
    setSeed(a.seed)
  }
  const form = !reduced && a.engine === 'Crystal' ? resolveForm(a.shape) : null
  const bloom = !reduced && a.engine === 'Bloom' ? resolveBloom(a.shape) : null
  const blossom = bloom && bloom !== originalBloom ? bloomControls[bloom] : null
  const autoBloom = '自动 · ' + resolveBloom({ ...a.shape, bloom: automatic })
  const autoLabel = '自动 · ' + resolveForm({ ...a.shape, crystal: automatic })
  const [minCount, maxCount] = form ? detailLimits[form] : (blossom?.range ?? [0, 100])
  const labels = form ? formControls[form] : (blossom?.labels ?? details[reduced ? 'Flow' : a.engine])
  function slider(k: Group, key: string, name: string, min = 0, max = 100, unit = '') {
    const value = (a[k] as Record<string, number | string | string[]>)[key] as number
    return (
      <Slider
        {...{ min, max, name, value, unit }}
        onChange={(n) => change({ ...a, [k]: { ...a[k], [key]: n } }, true)}
      />
    )
  }
  const extra = (k: Group, content: React.ReactNode) => (
    <>
      {advanced.includes(k) && content}
      <button
        className="more"
        onClick={() => toggle(advanced.includes(k) ? advanced.filter((x) => x !== k) : [...advanced, k])}
      >
        {advanced.includes(k) ? '收起' : '更多'}
        <ChevronDown className={advanced.includes(k) ? 'up' : ''} size={13} />
      </button>
    </>
  )
  const submit = () => {
    if (seed.trim() && seed.trim() !== a.seed) shuffle(undefined, seed.trim())
    setSeed(locks.length === 4 ? a.seed : seed.trim() || a.seed)
  }
  const sections = {
    shape: (
      <>
        {bloom && (
          <Select
            title="Bloom 造型"
            options={[autoBloom, ...bloomOptions.slice(1)]}
            value={a.shape.bloom === automatic ? autoBloom : bloom}
            onChange={(v) =>
              change({ ...a, shape: { ...a.shape, bloom: v === autoBloom ? automatic : v } })
            }
          />
        )}
        {form && (
          <Select
            title="晶体造型"
            value={a.shape.crystal && a.shape.crystal !== automatic ? a.shape.crystal : autoLabel}
            options={[autoLabel, ...options.slice(1)]}
            onChange={(v) =>
              change({ ...a, shape: { ...a.shape, crystal: v.startsWith('自动') ? automatic : v } })
            }
          />
        )}
        {slider('shape', 'bend', labels[0])}
        {slider('shape', 'twist', labels[1])}
        {(form && form !== classic) || blossom ? (
          <Slider
            name={labels[2]}
            min={minCount}
            max={maxCount}
            value={minCount + Math.round((a.shape.detail * (maxCount - minCount)) / 100)}
            onChange={(n) =>
              change(
                {
                  ...a,
                  shape: {
                    ...a.shape,
                    detail: Math.round((100 * (n - minCount)) / (maxCount - minCount)),
                  },
                },
                true
              )
            }
          />
        ) : (
          slider('shape', 'detail', labels[2])
        )}
        {slider('shape', 'zoom', '缩放')}
        {extra(
          'shape',
          <>
            {slider('shape', 'angle', '旋转', -180, 180, '°')}
            {slider('shape', 'x', '水平位置')}
            {slider('shape', 'y', '垂直位置')}
          </>
        )}
      </>
    ),
    color: (
      <>
        <Select
          options={modes}
          title="配色策略"
          value={a.color.mode}
          onChange={(v) => change({ ...a, color: palette(a.seed, v, a.color.hue) })}
        />
        <div className="swatches">
          {a.color.colors.map((c, i) => (
            <label key={i} style={{ background: c }} title={c}>
              <input
                aria-label={'色块 ' + (i + 1)}
                type="color"
                value={c}
                onChange={(e) =>
                  change(
                    {
                      ...a,
                      color: {
                        ...a.color,
                        colors: a.color.colors.map((p, j) => (i === j ? e.target.value : p)),
                      },
                    },
                    true
                  )
                }
              />
            </label>
          ))}
        </div>
        <Slider
          name="主色调"
          value={a.color.hue}
          min={0}
          max={360}
          unit="°"
          onChange={(v) => change({ ...a, color: palette(a.seed, a.color.mode, v) }, true)}
        />
        <PaletteLibrary
          {...{ palettes, updatePalettes, notify }}
          color={a.color}
          apply={(color) => change({ ...a, color })}
        />
      </>
    ),
    mat: (
      <>
        <Select
          options={names}
          title="材质类型"
          value={a.mat.name}
          onChange={(v) => change({ ...a, mat: material(v) })}
        >
          <i className="orb" />
        </Select>
        {slider('mat', 'rough', '粗糙度')}
        {extra(
          'mat',
          <>
            {slider('mat', 'metal', '金属度')}
            {slider('mat', 'trans', '透明度')}
            {slider('mat', 'ior', '折射率 ×100', 100, 220)}
            {slider('mat', 'grain', '颗粒感')}
          </>
        )}
      </>
    ),
    light: (
      <>
        {slider('light', 'angle', '光源方向', 0, 360, '°')}
        {slider('light', 'power', '主光强度')}
        {extra(
          'light',
          <>
            {slider('light', 'fill', '补光')}
            {slider('light', 'rim', '轮廓光')}
            {slider('light', 'warm', '色温')}
            {slider('light', 'glow', '泛光')}
          </>
        )}
      </>
    ),
  }
  return (
    <aside>
      <div className="panelTop">
        <SlidersHorizontal size={17} />
        <b>参数调节</b>
        <Icon title="重置当前引擎参数" onClick={reset}>
          <RotateCcw />
        </Icon>
      </div>
      <div className="seed">
        <span>随机种子</span>
        <label>
          <span>#</span>
          <input
            aria-label="随机种子"
            value={seed}
            maxLength={64}
            onChange={(e) => setSeed(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
            onBlur={submit}
          />
          {seed !== a.seed ? (
            <Icon title="应用种子" onMouseDown={(e) => e.preventDefault()} onClick={submit}>
              <Check />
            </Icon>
          ) : (
            <Icon
              title="复制种子"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(a.seed)
                  notify('已复制种子')
                } catch {
                  notify('复制失败，请手动选择种子')
                }
              }}
            >
              <Copy />
            </Icon>
          )}
        </label>
        <Icon title="更换种子" onClick={() => shuffle()}>
          <Dices />
        </Icon>
      </div>
      {groups.map((g, i) => {
        const locked = locks.includes(g),
          open = !closed.includes(g),
          Symbol = [Orbit, Palette, Box, Sun][i],
          name = ['形状', '配色', '材质', '光照'][i]
        return (
          <section key={g}>
            <div className="sectionHead">
              <button
                aria-expanded={open}
                onClick={() => collapse(open ? [...closed, g] : closed.filter((k) => k !== g))}
              >
                <Symbol size={17} />
                {name}
                <ChevronDown size={14} className={open ? '' : 'collapsed'} />
              </button>
              <Icon disabled={locked} title={'随机' + name} onClick={() => shuffle(g)}>
                <Shuffle />
              </Icon>
              <Icon
                className={locked ? 'active' : ''}
                title={(locked ? '解锁' : '锁定') + name}
                onClick={() => lock(g)}
              >
                {locked ? <LockKeyhole /> : <LockKeyholeOpen />}
              </Icon>
            </div>
            {open && (
              <div className="fields">
                {reduced && g === 'mat'
                  ? slider('mat', 'trans', '透明度')
                  : reduced && g === 'light'
                    ? slider('light', 'fill', '阴影柔度')
                    : sections[g]}
              </div>
            )}
          </section>
        )
      })}
    </aside>
  )
}
