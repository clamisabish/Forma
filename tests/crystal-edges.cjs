// Render the same high-contrast material with fixed poses for inspecting grazing edges.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const tag = process.argv[2] === 'before' ? 'before' : 'after'
require('./browser.cjs')(async (p) => {
  const result = await p.evaluate(async () => {
    const { generate } = await import('/src/generate.ts')
    const { material } = await import('/src/materials.ts')
    const { draw, reduced } = await import('/src/render/index.ts')
    if (reduced) throw Error('This test requires WebGL 2')
    const images = []
    const forms = ['切面宝石', '六棱晶簇', '棱镜扇', '扭转光环', '液态玻璃', '经典叠片']
    for (const [i, form] of forms.entries()) {
      const art = generate('57206115', 'Crystal')
      art.shape = {
        ...art.shape,
        crystal: form,
        detail: i === 0 ? 0 : 44,
        x: 50,
        y: 50,
        zoom: 52,
        angle: 18,
      }
      art.color.colors = ['#240513', '#720931', '#dc205f', '#fa629d', '#ffd5df']
      art.mat = material(i < 2 ? '陶瓷' : '透明玻璃')
      art.mat.grain = 0
      const c = document.createElement('canvas')
      const t = performance.now()
      draw(art, c, 960)
      const ms = Math.round(performance.now() - t)
      const ctx = c.getContext('2d')
      const pixels = ctx.getImageData(0, 0, c.width, c.height).data
      let noise = 0,
        spikes = 0
      // A bright pixel isolated from all its direct neighbours often indicates discontinuous normals.
      const lum = (j) => pixels[j] * 0.299 + pixels[j + 1] * 0.587 + pixels[j + 2] * 0.114
      const stride = c.width * 4
      for (let j = stride + 4; j < pixels.length - stride - 4; j += 4) {
        const excess = lum(j) - Math.max(lum(j + 4), lum(j - 4), lum(j - stride), lum(j + stride))
        if (excess > 24) spikes++
        noise += Math.max(0, excess - 12)
      }
      images.push({ form, spikes, noise: Math.round(noise), ms, url: c.toDataURL() })
    }
    return images
  })
  result.forEach(({ url, ...stats }, i) => {
    assert.ok(url.length > 10000)
    if (tag === 'after' && i === 0)
      assert.ok(stats.spikes < 50, 'Isolated glints on the cut gem: ' + stats.spikes)
    fs.writeFileSync(
      'test-output/edges-' + tag + '-' + i + '.png',
      Buffer.from(url.split(',')[1], 'base64')
    )
    console.log(stats)
  })
})
