// Optional local build step: turn the Vite output into a file:// compatible document.
import { readFileSync, writeFileSync } from 'node:fs'
const read = (path) => readFileSync(path, 'utf8')
const logo = 'data:image/svg+xml;base64,' + readFileSync('public/forma.svg').toString('base64')
const html = read('dist/index.html')
  .replace(
    /<script type="module" crossorigin src="([^"]+)"><\/script>/,
    (_, file) =>
      '<script type="module">' + read('dist' + file).replace(/<\/script/gi, '<\\/script') + '</script>'
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="([^"]+)">/,
    (_, file) => '<style>' + read('dist' + file) + '</style>'
  )
  .replaceAll('/forma.svg', logo)
if (!html.includes('<style>') || !html.includes('<script type="module">'))
  throw Error('Unexpected Vite HTML')
writeFileSync('Forma.html', html)
console.log('Offline build: Forma.html')
