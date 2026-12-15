const fs = require('node:fs')
const assert = require('node:assert/strict')
const which = process.argv[2] || 'random'
if (!/^[a-z0-9_-]+$/i.test(which)) throw Error('invalid sheet name')
require('./browser.cjs')(async (p, shot) => {
  const data = await p.evaluate(async (which) => {
    const { draw, reduced } = await import('/src/render/index.ts')
    const { generate, sampleSeed } = await import('/src/generate.ts')
    if (reduced) throw Error('WebGL2 required')
    const { forms } = await import('/src/crystalForms.ts')
    const rows = which === 'forms' ? forms.length : 4,
      cols = 3,
      w = 448,
      h = 252
    const all = document.createElement('canvas')
    all.width = cols * w
    all.height = rows * h
    const ctx = all.getContext('2d')
    let samples = []
    for (let i = 0; i < rows * cols; i++) {
      const seed = i === 0 ? sampleSeed('Crystal') : String(57206100 + i + (which === 'more' ? 60 : 0))
      const a = generate(seed, 'Crystal')
      if (which === 'rings') {
        const proto = generate(sampleSeed('Crystal'), 'Crystal')
        const id = [
          16385740, 16385743, 16385744, 16385745, 16385746, 16385750, 16385761, 16385764, 16385765,
          16385766, 16385778, 16385743,
        ][i]
        Object.assign(a, proto)
        Object.assign(a.shape, { id: String(id), detail: i === 11 ? 69 : 43 })
      }
      if (which === 'forms') {
        a.shape.crystal = forms[Math.floor(i / cols)]
        if (i % cols === 0) {
          a.color = generate(sampleSeed('Crystal'), 'Crystal').color
          a.mat = generate(sampleSeed('Crystal'), 'Crystal').mat
        }
      }
      const c = document.createElement('canvas')
      const start = performance.now()
      draw(a, c, w * 2)
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h, w, h)
      samples.push([seed, a.mat.name, Math.round(performance.now() - start)])
    }
    return { url: all.toDataURL('image/jpeg', 0.955), samples }
  }, which)
  fs.writeFileSync(
    'test-output/crystal-' + which + '.jpg',
    Buffer.from(data.url.split(',')[1], 'base64')
  )
  console.log(data.samples)
  assert.ok(data.url.length > 40000)
})
