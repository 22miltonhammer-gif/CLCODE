// Regenerates the PNG icons and iOS launch image. Needs Playwright: node scripts/icons.mjs
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')

// The mark is a slice of the year ruler with today's needle.
const mark = (s) => {
  const heights = [0.16, 0.24, 0.2, 0.3, 0.52, 0.12, 0.12]
  const bar = 0.045, step = 0.09, x0 = 0.5 - (step * 6 + bar) / 2
  return heights.map((h, i) => {
    const color = i === 4 ? '#ff5500' : i < 4 ? '#ffffff' : '#5a5a5e'
    return `<rect x="${(x0 + i * step) * s}" y="${(0.74 - h) * s}" width="${bar * s}" height="${h * s}" fill="${color}"/>`
  }).join('')
}
const b = await chromium.launch()
const shoot = async (w, h, svg, path) => {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.setContent(`<body style="margin:0;background:#121212"><svg style="display:block" width="${w}" height="${h}">${svg}</svg>`)
  await p.screenshot({ path }); await p.close()
}
for (const [s, n] of [[180, 'apple-touch-icon'], [192, 'icon-192'], [512, 'icon-512']])
  await shoot(s, s, mark(s), `public/${n}.png`)
await shoot(1170, 2532, `<g transform="translate(335 1016)">${mark(500)}</g>`, 'public/splash-1170x2532.png')
await b.close()
