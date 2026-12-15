const assert = require('node:assert/strict')
require('./browser.cjs')(async (p, shot) => {
  const select = p.getByLabel('Bloom 造型')
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  const read = async () => {
    await p.waitForTimeout(330)
    return p.evaluate(() => JSON.parse(localStorage.getItem('forma-v1')))
  }
  const report = await p.evaluate(async () => {
    const { generate, variants, vary, isArt } = await import('/src/generate.ts')
    const { base } = await import('/src/model.ts')
    const { bloomForms, resolveBloom, originalBloom } = await import('/src/bloomForms.ts')
    const { draw } = await import('/src/render/index.ts')
    const { bloom } = await import('/src/engines/bloom.ts')
    const a = generate(base.seed, 'Bloom')
    const c = document.createElement('canvas')
    function image(art) {
      draw(art, c, 512)
      return c.toDataURL()
    }
    if (
      !isArt(base) ||
      resolveBloom(base.shape) !== originalBloom ||
      image(base) !== image({ ...base, shape: { ...base.shape, bloom: originalBloom } })
    )
      throw Error('legacy')
    if (isArt({ ...a, shape: { ...a.shape, bloom: '???' } })) throw Error('invalid model')
    const frames = new Set()
    for (const f of bloomForms) {
      const pinned = { ...a, shape: { ...a.shape, bloom: f } }
      const first = image(pinned)
      if (first !== image(pinned) || frames.has(first)) throw Error('render ' + f)
      frames.add(first)
      if (vary(pinned, '88', []).shape.bloom !== f) throw Error('pinned ' + f)
      for (const n of [0, 100]) {
        const geos = bloom({ ...pinned, shape: { ...pinned.shape, detail: n, bend: n, twist: n } }, 26)
        for (const g of geos) {
          if (
            !g.attributes.position.array.every(Number.isFinite) ||
            !g.attributes.normal.array.every(Number.isFinite)
          )
            throw Error('nonfinite ' + f)
          g.dispose()
        }
      }
    }
    for (let i = 0; i < 25; i++) {
      const batch = variants(a, [], false, 12)
      const labels = batch.map((v) => resolveBloom(v.shape))
      for (const form of bloomForms)
        if (labels.filter((f) => f === form).length !== 2) throw Error('batch')
      for (let j = 0; j < batch.length; j++) {
        if (
          labels[j] === (j ? labels[j - 1] : resolveBloom(a.shape)) ||
          labels[j] !== resolveBloom(generate(batch[j].seed, 'Bloom').shape)
        )
          throw Error('repeat')
      }
    }
    return bloomForms
  })
  assert.equal(await select.inputValue(), '自动 · 花冠')
  await shot('bloom-editor')
  await click('批量生成')
  await p.waitForFunction(
    () =>
      Array.from(document.querySelectorAll('.thumb canvas')).filter((c) => c.toDataURL().length > 5000)
        .length === 12
  )
  const names = (await p.locator('.caption span').allTextContents()).map((s) => s.split(' · ')[0])
  for (const f of report) assert.equal(names.filter((n) => n === f).length, 2)
  await shot('bloom-batch')
  await click('关闭')
  await select.selectOption('风琴折')
  await p.getByLabel('折痕数量').press('End')
  const edited = await read()
  assert.equal(edited.a.shape.detail, 100)
  await click('随机形状')
  const b = await read()
  assert.equal(b.a.shape.bloom, '风琴折')
  assert.notEqual(b.a.shape.id, edited.a.shape.id)
  await click('锁定形状')
  await p.getByRole('button', { name: /随机生成/ }).click()
  assert.deepEqual((await read()).a.shape, b.a.shape)
  await click('解锁形状')
  await click('收藏当前壁纸')
  await p.reload()
  assert.equal(await select.inputValue(), '风琴折')
  await select.selectOption('环带')
  await click('撤销 Ctrl+Z')
  assert.equal(await select.inputValue(), '风琴折')
  await select.selectOption({ index: 0 })
  const prev = await select.inputValue()
  await click('随机形状')
  assert.notEqual(await select.inputValue(), prev)
  await click('收藏')
  await p.locator('.thumb').first().click()
  assert.equal(await select.inputValue(), '风琴折')
  const old = await p.evaluate(async () => (await import('/src/model.ts')).base)
  await click('预设')
  await p
    .locator('input[type=file]')
    .setInputFiles({
      name: 'old.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ name: '旧版', a: old })),
    })
  await p.locator('.thumb').first().click()
  assert.equal(await select.inputValue(), '经典花簇')
  await p.reload()
  assert.equal(await select.inputValue(), '经典花簇')
  await p.addInitScript(
    (a) => localStorage.setItem('forma-v1', JSON.stringify({ a, favorites: [{ name: 'v1', a }] })),
    old
  )
  await p.reload()
  assert.equal(await select.inputValue(), '自动 · 花冠')
  await click('收藏')
  await p.locator('.thumb').first().click()
  assert.equal(await select.inputValue(), '经典花簇')
  assert.deepEqual((await read()).a, { ...old, shape: { ...old.shape, bloom: '经典花簇' } })
  console.log(
    'Bloom models, repeatability, extreme meshes, 25 batches, controls, shape lock, undo, reload, favorites and legacy passed'
  )
})
