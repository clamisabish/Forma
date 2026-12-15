require('./browser.cjs')(async (p) => {
  const urls = await p.evaluate(async () => {
    const { draw } = await import('/src/render/index.ts')
    const { base } = await import('/src/model.ts')
    let pics = []
    for (const [id, bend, twist, detail, zoom, angle] of [
      ['80591602', 64, 55, 48, 56, 0],
      ['80591602', 73, 39, 74, 63, 18],
      ['80591602', 62, 68, 80, 61, 148],
      ['80591602', 54, 60, 75, 59, -38],
      ['25439251', 75, 50, 69, 69, 17],
      ['23855151', 56, 38, 61, 71, -10],
      ['198', 62, 64, 71, 63, 29],
      ['274', 46, 49, 52, 62, 18],
      ['87297134', 75, 59, 86, 67, -25],
      ['90268112', 72, 66, 60, 76, 65],
      ['42', 76, 73, 77, 66, -19],
      ['82', 59, 63, 77, 62, 12],
    ]) {
      const art = { ...base, shape: { ...base.shape, id, bend, twist, detail, zoom, angle } }
      const c = document.createElement('canvas')
      draw(art, c, 832)
      pics.push(c.toDataURL('image/jpeg', 0.96))
    }
    return pics
  })
  urls.forEach((url, i) =>
    require('fs').writeFileSync('test-output/v' + i + '.jpg', Buffer.from(url.split(',')[1], 'base64'))
  )
})
