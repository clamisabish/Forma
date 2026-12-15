const { chromium } = require('playwright-core'),
  fs = require('node:fs')
module.exports = async function run(test, opts = {}) {
  const server = await (await import('vite')).createServer({ server: { host: '127.0.0.1', port: 5189 } })
  await server.listen()
  const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', ...opts })
  const errors = []
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
    p.on('console', (m) => {
      if (['warning', 'error'].includes(m.type())) {
        console.log(m.text().slice(0, 1300))
        if (m.type() === 'error') errors.push(m.text())
      }
    })
    p.on('pageerror', (e) => {
      console.error(e)
      errors.push(e)
    })
    await p.goto(server.resolvedUrls.local[0])
    await p.waitForSelector('.card')
    await p.waitForTimeout(1300)
    fs.mkdirSync('test-output', { recursive: true })
    const shot = async (name) => p.screenshot({ path: 'test-output/' + name + '.jpg', quality: 94 })
    await test(p, shot)
    if (errors.length) throw Error('browser errors: ' + errors.length)
  } finally {
    await b.close()
    await server.close()
  }
}
