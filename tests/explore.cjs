require('./browser.cjs')(async (p, shot) => {
  await shot('desktop')
  for (const seed of process.argv.slice(2)) {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(seed)) throw Error('Use a filename-safe test seed')
    const urls = await p.evaluate(async (s) => {
      const { draw } = await import('/src/render/index.ts')
      const { generate, sampleSeed } = await import('/src/generate.ts')
      const { engines } = await import('/src/model.ts')
      return engines.map((e) => {
        const art = generate(s === 'demo' ? sampleSeed(e) : s, e)
        const c = document.createElement('canvas')
        draw(art, c, 800, false)
        return c.toDataURL('image/jpeg', 0.96)
      })
    }, seed)
    urls.forEach((url, i) =>
      require('fs').writeFileSync(
        'test-output/' + seed + '-' + i + '.jpg',
        Buffer.from(url.split(',')[1], 'base64')
      )
    )
  }
})
