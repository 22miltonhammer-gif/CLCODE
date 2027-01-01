// Regenerates the PNG icons and iOS launch image. Needs Playwright: node scripts/icons.mjs
// iOS keeps icons by address, so give the files a new number when the design changes.
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')

// A C for Command that is also a progress ring, closing on its target. Drawn on a 512 grid.
const DEFS = `<defs>
  <linearGradient id="o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a3d"/><stop offset=".55" stop-color="#ff5500"/><stop offset="1" stop-color="#d93a00"/></linearGradient>
  <linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ffe3d3"/></linearGradient>
  <filter id="s" filterUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#7a1f00" flood-opacity=".38"/></filter>
</defs>`
const R = 136, end = (48 * Math.PI) / 180
const x = 250 + R * Math.cos(end), dy = R * Math.sin(end)
const ring = (stroke) => `<path d="M${x} ${256 + dy}A${R} ${R} 0 1 1 ${x} ${256 - dy}" fill="none" stroke="${stroke}" stroke-width="66" stroke-linecap="round"/>`
const dot = (fill) => `<circle cx="386" cy="256" r="33" fill="${fill}"/>`
const icon = `<rect width="512" height="512" fill="url(#o)"/><g filter="url(#s)">${ring('url(#w)')}</g>${dot('#171717')}`

const b = await chromium.launch()
const shoot = async (w, h, box, svg, path) => {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.setContent(`<body style="margin:0;background:#121212"><svg style="display:block" width="${w}" height="${h}" viewBox="${box}">${DEFS}${svg}</svg>`)
  await p.screenshot({ path }); await p.close()
}
for (const [s, n] of [[180, 'apple-touch-icon-2'], [192, 'icon-192-2'], [512, 'icon-512-2']])
  await shoot(s, s, '0 0 512 512', icon, `public/${n}.png`)
await shoot(1170, 2532, '0 0 1170 2532', `<g transform="translate(405 1086) scale(.703)">${ring('#fff')}${dot('#ff5500')}</g>`, 'public/splash-1170x2532.png')
await b.close()
