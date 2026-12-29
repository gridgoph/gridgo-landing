import { readFileSync, writeFileSync } from 'node:fs'

// Keep the sign's first paint independent of the marketing site's remote font.
const html = readFileSync('dist/index.html', 'utf8')
writeFileSync('dist/shop.html', html.replace(/<link [^>]*href="https:\/\/fonts\.g(oogleapis|static)\.com[^>]*>/g, ''))
