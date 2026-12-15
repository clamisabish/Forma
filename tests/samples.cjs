// Generate actual downloads from the standalone app. No example image is an input.
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
  try {
    const p = await b.newPage({ offline: true, viewport: { width: 1440, height: 900 } })
    await p.goto(pathToFileURL('Forma.html').href)
    fs.mkdirSync('examples', { recursive: true })
    const button = (name) => p.getByRole('button', { name, exact: true })
    await p.waitForSelector('.card')
    assert.equal(await p.locator('.stage small').count(), 0)
    for (const engine of ['Bloom', 'Flow', 'Aurora', 'Crystal', 'Field', 'Terrain']) {
      if (process.argv.length > 2 && !process.argv.slice(2).includes(engine)) continue
      await button(engine).click()
      await button('导出壁纸').click()
      await button('JPEG').click()
      await p.getByLabel('图像质量').press('End')
      const download = p.waitForEvent('download', { timeout: 120000 })
      await button('导出 JPEG').click()
      const file = await download
      assert.ok(file.suggestedFilename().endsWith('3840x2160.jpeg'))
      await file.saveAs('examples/' + engine + '.jpg')
      console.log(engine, file.suggestedFilename())
    }
  } finally {
    await b.close()
  }
})()
