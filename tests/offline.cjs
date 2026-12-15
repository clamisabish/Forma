const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const fs = require('node:fs')
async function checkPalettes(p, fallback) {
  const button = (name) => p.getByRole('button', { name, exact: true })
  const read = async () => {
    await p.waitForTimeout(300)
    return p.evaluate(() => JSON.parse(localStorage.getItem('forma-v1')))
  }
  await p.getByLabel('配色策略').selectOption('莫兰迪')
  await p.getByLabel('色块 3').fill('#80a9de')
  const start = await read()
  assert.equal(start.a.color.colors[2], '#80a9de')
  await button('收藏配色集').click()
  const saved = await read()
  assert.deepEqual(saved, { ...start, palettes: [start.a.color] })
  await p.getByLabel('色块 3').fill('#d4a480')
  await button('收藏配色集').click()
  const two = await read()
  assert.deepEqual(two.palettes, [two.a.color, start.a.color])
  await button('Flow').click()
  await p.reload()
  await button('我的配色 2').click()
  const before = await read()
  assert.equal(before.a.engine, 'Flow')
  const list = p.getByRole('group', { name: '收藏的配色集' })
  await list.getByRole('button', { name: /套用配色集 2/ }).click()
  const applied = await read()
  assert.deepEqual(applied, { ...before, a: { ...before.a, color: start.a.color } })
  assert.equal(await button('已收藏配色集').getAttribute('aria-pressed'), 'true')
  await button('撤销 Ctrl+Z').click()
  assert.deepEqual((await read()).a, before.a)
  await button('重做 Ctrl+Y').click()
  assert.deepEqual((await read()).a, applied.a)
  if (!fallback) {
    await p.locator('aside').screenshot({ path: 'test-output/palettes.png' })
    await p.setViewportSize({ width: 390, height: 844 })
    assert.ok(await list.evaluate((el) => el.scrollWidth <= el.clientWidth))
  }
  await list.getByRole('button', { name: /移除配色集 1/ }).click()
  await button('已收藏配色集').click()
  await button('我的配色 0').waitFor()
  await p.reload()
  await button('我的配色 0').waitFor()
  assert.deepEqual(await read(), { ...applied, palettes: [] })
  console.log(
    'Offline palette favorites, manual colors, cross-engine application, undo/redo and removal passed'
  )
}
;(async () => {
  fs.mkdirSync('test-output', { recursive: true })
  for (const fallback of [false, true]) {
    const b = await chromium.launch({
      channel: process.env.CHANNEL || 'chrome',
      args: fallback ? ['--disable-webgl'] : [],
    })
    try {
      const p = await b.newPage({ offline: true, viewport: { width: 1440, height: 900 } })
      p.setDefaultTimeout(12000)
      const errors = []
      p.on('pageerror', (e) => errors.push(String(e)))
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      p.on('request', (r) => {
        if (r.url().startsWith('http')) errors.push(r.url())
      })
      await p.goto(pathToFileURL('Forma.html').href)
      await p.waitForSelector('.card')
      await p.waitForTimeout(1400)
      assert.equal(await p.locator('.stage small').count(), fallback ? 1 : 0)
      assert.equal(await p.evaluate(() => document.querySelector('.brand img').naturalWidth > 0), true)
      assert.ok(
        await p.evaluate(() => document.querySelector('.stage canvas').toDataURL().length > 55000)
      )
      await p.screenshot({
        path: 'test-output/' + (fallback ? 'fallback' : 'offline') + '.jpg',
        quality: 95,
      })
      await p.getByRole('button', { name: '导出壁纸' }).click()
      await p.getByLabel('分辨率').selectOption({ index: 0 })
      const file = p.waitForEvent('download')
      await p.getByRole('button', { name: '导出 PNG' }).click()
      const d = await file,
        bytes = fs.readFileSync(await d.path())
      assert.equal(bytes.readUInt32BE(16), 1920)
      assert.equal(bytes.readUInt32BE(20), 1080)
      await checkPalettes(p, fallback)
      if (!fallback) {
        await p.getByRole('button', { name: 'Bloom', exact: true }).click()
        const select = p.getByLabel('Bloom 造型')
        const frames = new Set()
        for (const form of ['花冠', '绸缎', '涡旋', '风琴折', '层瓣', '环带', '经典花簇']) {
          await select.selectOption(form)
          await p.waitForTimeout(410)
          const frame = await p.locator('.stage canvas').evaluate((c) => {
            const thumb = document.createElement('canvas')
            thumb.width = 160
            thumb.height = 90
            thumb.getContext('2d').drawImage(c, 0, 0, 160, 90)
            return thumb.toDataURL()
          })
          assert.ok(frame.length > 5000 && !frames.has(frame), form)
          frames.add(frame)
        }
        console.log('7 distinct Bloom renders offline')
      }
      assert.deepEqual(errors, [])
      console.log('Offline', fallback ? 'Canvas2D' : 'WebGL2', 'PNG passed', bytes.length)
    } finally {
      await b.close()
    }
  }
})()
