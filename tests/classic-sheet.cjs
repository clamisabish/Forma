// Same geometry inputs, lens and palette for visual comparisons.
const fs = require('node:fs')
const inputs = require('./classic-inputs.cjs')
require('./browser.cjs')(async (p) => {
  const data = await p.evaluate(async (inputs) => {
    const { draw } = await import('/src/render/index.ts')
    const { base } = await import('/src/model.ts')
    const c = document.createElement('canvas')
    const sheet = document.createElement('canvas')
    sheet.width = 1200
    sheet.height = 900
    const ctx = sheet.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    const frames = []
    for (const [i, [id, bend, twist, detail]] of inputs.entries()) {
      const a = {
        ...base,
        shape: {
          ...base.shape,
          bloom: '经典花簇',
          id,
          bend,
          twist,
          detail,
          zoom: i === 0 ? 61 : 48,
          angle: i === 0 ? 148 : 0,
        },
      }
      draw(a, c, 960)
      ctx.drawImage(c, (i % 3) * 400, Math.floor(i / 3) * 225, 400, 225)
      frames.push(c.toDataURL('image/jpeg', 0.98))
    }
    return [sheet.toDataURL('image/jpeg', 0.96), ...frames]
  }, inputs)
  data.forEach((s, i) =>
    fs.writeFileSync(
      'test-output/classic-after' + (i ? '-' + (i - 1) : '') + '.jpg',
      Buffer.from(s.split(',')[1], 'base64')
    )
  )
})
