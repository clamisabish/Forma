const assert = require('node:assert/strict')
require('./browser.cjs')(async (p, shot) => {
  p.setDefaultTimeout(25000)
  const select = p.getByLabel('晶体造型')
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  const state = async () => {
    await p.waitForTimeout(400)
    return p.evaluate(() => JSON.parse(localStorage.getItem('forma-v1')))
  }
  await click('Crystal')
  const seed = await state()
  assert.equal(seed.a.shape.crystal, '自动')
  await shot('crystal-editor')
  await click('批量生成')
  await p.waitForFunction(
    () =>
      Array.from(document.querySelectorAll('.thumb canvas')).filter((c) => c.toDataURL().length > 5000)
        .length >= 9
  )
  await shot('crystal-batch')
  const names = (await p.locator('.caption span').allTextContents()).map((s) => s.split(' · ')[0])
  assert.equal(names.length, 12)
  assert.equal(new Set(names).size, 5)
  assert.ok(!names.includes('星轨'))
  assert.equal(await select.locator('option').filter({ hasText: '星轨' }).count(), 0)
  assert.ok(names.every((n) => [2, 3].includes(names.filter((k) => k === n).length)))
  await click('关闭')
  await select.selectOption('六棱晶簇')
  await click('随机形状')
  const fixed = await state()
  assert.equal(fixed.a.shape.crystal, '六棱晶簇')
  assert.notEqual(fixed.a.shape.id, seed.a.shape.id)
  await click('锁定形状')
  await p.getByRole('button', { name: /随机生成/ }).click()
  assert.deepEqual((await state()).a.shape, fixed.a.shape)
  await click('解锁形状')
  await select.selectOption({ index: 0 })
  const name = await select.inputValue()
  await click('随机形状')
  assert.notEqual(await select.inputValue(), name)
  const old = structuredClone(seed.a)
  delete old.shape.crystal
  old.shape.id = 'K'
  await p.evaluate((a) => {
    const state = JSON.parse(localStorage.getItem('forma-v1'))
    state.a = a
    state.favorites = [{ a, name: 'v1' }]
    state.presets = [{ a, name: 'v1' }]
    localStorage.setItem('forma-v1', JSON.stringify(state))
  }, old)
  // The current page saves on pagehide, so set up the old data on navigation.
  await p.addInitScript(
    (a) =>
      localStorage.setItem(
        'forma-v1',
        JSON.stringify({
          a,
          locks: [],
          history: [],
          favorites: [
            { a, name: 'v1' },
            { a: { ...a, shape: { ...a.shape, crystal: '星轨' } }, name: '星轨 · ' + a.seed },
          ],
          presets: [{ a, name: 'v1' }],
        })
      ),
    old
  )
  await p.reload()
  await select.waitFor()
  const now = await state()
  for (const group of [now.history, now.favorites, now.presets])
    assert.equal(group[0].a.shape.crystal, '经典叠片')
  assert.equal(now.favorites[1].a.shape.crystal, '自动')
  assert.ok(!now.favorites[1].name.includes('星轨'))
  assert.deepEqual(now.favorites[1].a.color, old.color)
  await click('收藏')
  await p.locator('.thumb').first().click()
  assert.equal(await select.inputValue(), '经典叠片')
  console.log('Crystal family selection, balanced batches, shape lock and saved v1 data passed')
})
