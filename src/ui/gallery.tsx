import { useState } from 'react'
import { Download, Plus, Trash2, Upload, Heart, RefreshCw } from 'lucide-react'
import type { Art } from '../model'
import { isArt, savedArt, migrateTitle } from '../generate'
import { download, validSize } from '../render'
import { Icon } from './controls'
import { Thumb } from './preview'

export type Library = '历史记录' | '我的收藏' | '参数预设' | '批量生成'
export type Entry = { a: Art; name: string; dims?: number[] }
export const same = (a: Art, b: Art) => JSON.stringify(a) === JSON.stringify(b)
export function Gallery({
  list,
  title,
  art,
  dims,
  select,
  update,
  notify,
  favorites,
  fav,
  refresh,
}: {
  list: Entry[]
  title: Library
  art: Art
  dims: number[]
  select: (a: Art, size?: number[]) => void
  update: (items: Entry[]) => void
  notify: (msg: string) => void
  favorites: Entry[]
  fav: (a: Art, size?: number[]) => void
  refresh: () => void
}) {
  const [name, setName] = useState(art.engine + ' · ' + art.seed)
  const preset = title === '参数预设'
  return (
    <>
      {preset && (
        <div className="presetRow">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={50}
            placeholder="预设名称"
          />
          <button
            disabled={!name.trim()}
            className="btn primary"
            onClick={() => {
              update([{ name: name.trim(), a: art, dims }, ...list])
              notify('预设已保存')
            }}
          >
            <Plus />
            保存当前
          </button>
          <label className="btn">
            <Upload />
            导入 JSON
            <input
              hidden
              type="file"
              accept=".json"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                try {
                  if (file.size > 50000) throw Error()
                  const data = JSON.parse(await file.text())
                  if (!isArt(data.a) || typeof data.name !== 'string') throw Error()
                  const imported = data.dims
                  if (imported && (!Array.isArray(imported) || !validSize(imported[0], imported[1])))
                    throw Error()
                  update([
                    {
                      a: savedArt(data.a),
                      name: migrateTitle(data.name.slice(0, 50), data.a),
                      dims: imported,
                    },
                    ...list,
                  ])
                  notify('已导入，点击缩略图应用')
                } catch {
                  notify('预设格式错误或文件过大')
                }
              }}
            />
          </label>
        </div>
      )}
      {title === '批量生成' && (
        <div className="presetRow">
          <span>按当前锁定项生成 12 张</span>
          <button className="btn" onClick={refresh}>
            <RefreshCw />
            换一批
          </button>
        </div>
      )}
      {!list.length && (
        <p className="empty">
          {preset
            ? '保存当前参数，或导入本地预设'
            : title === '我的收藏'
              ? '点击画布下方的爱心收藏作品'
              : '生成后可在这里回看作品'}
        </p>
      )}
      <div className="gallery">
        {list.map(({ a, name, dims: size = dims }, i) => (
          <article key={i}>
            <button className="thumb" title="应用参数" onClick={() => select(a, size)}>
              <Thumb art={a} aspect={size[0] / size[1]} />
            </button>
            <div className="caption">
              <span>{name}</span>
              {preset ? (
                <Icon
                  title="下载 JSON"
                  onClick={() =>
                    download(
                      new Blob([JSON.stringify({ version: 1, name, a, dims: size }, null, 2)], {
                        type: 'application/json',
                      }),
                      'Forma-' + a.engine + '.json'
                    )
                  }
                >
                  <Download />
                </Icon>
              ) : (
                <Icon title="收藏或移除" onClick={() => fav(a, size)}>
                  <Heart fill={favorites.some((e) => same(a, e.a)) ? 'currentColor' : 'none'} />
                </Icon>
              )}
              {preset && (
                <Icon title="删除预设" onClick={() => update(list.filter((_, j) => j !== i))}>
                  <Trash2 />
                </Icon>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
