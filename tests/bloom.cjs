const fs = require('node:fs')
const mode = process.argv[2] || 'forms',
  start = Number(process.argv[3] || 0)
if (!/^(forms|auto|fixed|portrait|audition|hero)$/.test(mode)) throw Error('sheet name')
require('./browser.cjs')(async (p) => {
  const result = await p.evaluate(
    async ([mode, start]) => {
      const { draw, reduced } = await import('/src/render/index.ts')
      if (reduced) throw Error('WebGL required')
      const { generate, sampleSeed } = await import('/src/generate.ts')
      const demo = generate(sampleSeed('Bloom'), 'Bloom')
      const forms = (await import('/src/bloomForms.ts')).bloomForms
      const auto = mode === 'auto',
        portrait = mode === 'portrait',
        hero = mode === 'hero'
      const w = hero ? 1104 : portrait ? 180 : 400,
        h = hero ? 621 : portrait ? 400 : 225
      const cols = hero ? 1 : portrait ? forms.length : 3,
        rows = hero ? 1 : portrait ? 2 : auto ? 4 : forms.length
      const sheet = document.createElement('canvas')
      sheet.width = cols * w
      sheet.height = rows * h
      const ctx = sheet.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      const c = document.createElement('canvas')
      for (let i = 0; i < cols * rows; i++) {
        const id = i + start
        const a = id === 0 ? structuredClone(demo) : generate(String(48321000 + id), 'Bloom')
        if (!auto && !hero) a.shape.bloom = forms[portrait ? i % cols : Math.floor(i / cols)]
        if (mode === 'fixed' || (mode === 'forms' && i % 3 === 0)) {
          a.color = demo.color
          a.mat = demo.mat
          a.light = demo.light
        }
        if (mode === 'audition') {
          a.shape.bloom = '花冠'
          a.shape.zoom = 55
          a.shape.bend = 68
          a.shape.twist = 70
          a.shape.detail = 65
          a.shape.id = ['80591602', '48321009', '48321006'][i % 3]
          a.shape.angle = [-18, 5, -44, 154, 72, -163][Math.floor(i / 3)]
          a.shape.x = 56
          a.shape.y = 50
          a.color = demo.color
          a.light = demo.light
          a.mat = demo.mat
        }
        draw(a, c, hero ? w : 2 * w, false, w / h)
        ctx.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h, w, h)
      }
      return sheet.toDataURL('image/jpeg', 0.954)
    },
    [mode, start]
  )
  fs.writeFileSync(
    'test-output/bloom-' + mode + start + '.jpg',
    Buffer.from(result.split(',')[1], 'base64')
  )
})
