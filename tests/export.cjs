const assert = require('node:assert/strict')
require('./browser.cjs')(async (p) => {
  const cases = [
    ['Bloom', 1920, 1080, 'PNG'],
    ['Field', 1440, 3200, 'JPEG'],
    ['Flow', 3440, 1440, 'WebP'],
    ['Terrain', 2560, 1600, 'PNG'],
    ['Crystal', 1920, 1080, 'PNG'],
    ['Aurora', 3840, 2160, 'JPEG'],
  ]
  if (process.argv.includes('--8k')) cases.push(['Bloom', 7680, 4320, 'PNG'])
  for (const test of cases) {
    const info = await p.evaluate(async ([engine, w, h, format]) => {
      const { encode } = await import('/src/render/index.ts')
      const { generate, sampleSeed } = await import('/src/generate.ts')
      const art = generate(sampleSeed(engine), engine)
      let start = performance.now(),
        tiles = 0
      const blob = await encode(art, w, h, format, 95, () => tiles++, new AbortController().signal)
      const elapsed = performance.now() - start
      const bitmap = await createImageBitmap(blob)
      const c = document.createElement('canvas')
      c.width = 400
      c.height = Math.round((400 * h) / w)
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(bitmap, 0, 0, c.width, c.height)
      // Look for flat output or blank tiles and test continuity right at tile boundaries.
      const thumb = c.toDataURL('image/jpeg', 0.94)
      let data = ctx.getImageData(0, 0, c.width, c.height).data
      const unique = new Set(new Uint32Array(data.buffer)).size
      let seam = 0,
        near = 0
      c.width = 4
      c.height = h
      for (let x = 1280; x < w - 1; x += 1280) {
        ctx.drawImage(bitmap, x - 2, 0, 4, h, 0, 0, 4, h)
        data = ctx.getImageData(0, 0, 4, h).data
        for (let j = 0; j < data.length; j += 16)
          for (let k = 0; k < 3; k++) {
            seam += Math.abs(data[j + k + 4] - data[j + k + 8])
            near +=
              (Math.abs(data[j + k] - data[j + k + 4]) + Math.abs(data[j + k + 8] - data[j + k + 12])) /
              2
          }
      }
      const size = [bitmap.width, bitmap.height]
      bitmap.close()
      return {
        engine,
        size,
        ms: Math.round(elapsed),
        format: blob.type,
        bytes: blob.size,
        tiles,
        unique,
        verticalSeamRatio: +(seam / near).toFixed(3),
        thumb,
      }
    }, test)
    const { thumb, ...report } = info
    console.log(JSON.stringify(report))
    require('fs').writeFileSync(
      'test-output/export-' + test[0] + '.jpg',
      Buffer.from(thumb.split(',')[1], 'base64')
    )
    assert.deepEqual(info.size, test.slice(1, 3))
    assert.equal(info.format, 'image/' + test[3].toLowerCase())
    assert.ok(info.unique > 500 && info.verticalSeamRatio < 1.7)
  }
})
