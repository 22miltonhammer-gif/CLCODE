// Builds src/lib/usda.txt from USDA National Nutrient Database SR 28 (public domain).
// Usage: node scripts/usda.mjs <folder with ABBREV.txt and FOOD_DES.txt>
// The files are in the npm package fda-nutrient-database@1.0.2, under data/.
import { readFileSync, writeFileSync } from 'node:fs'

const dir = process.argv[2]
const rows = (f) => readFileSync(`${dir}/${f}`, 'latin1').split(/\r?\n/).filter(Boolean)
  .map((l) => l.split('^').map((v) => v.replace(/^~|~$/g, '')))
const des = new Map(rows('FOOD_DES.txt').map((r) => [r[0].padStart(5, '0'), r]))
// 0300 baby food, 3500 Native American foods
const SKIP = new Set(['0300', '3500'])
const NOISE = /^(?:separable lean.*|trimmed to.*|all grades|choice|select|prime|upc:.*|usda.*|commodity.*|includes foods.*|year round average|all commercial varieties|without salt|with salt|with salt added|without salt added|no salt added|unenriched|enriched|bone-in|boneless|lip off|lip-on|with added vitamin.*|without added vitamin.*|with added ascorbic.*|without added ascorbic.*|all areas|meat only|domestic|imported)$/i

const seen = new Set()
const out = []
for (const r of rows('ABBREV.txt')) {
  const d = des.get(r[0].padStart(5, '0'))
  if (!d || SKIP.has(d[1])) continue
  const name = d[2].replace(/\([^)]*\)/g, '').replace(/[|]/g, ' ').split(',').map((s) => s.trim())
    .filter((s) => s && !NOISE.test(s)).join(', ').replace(/\s+/g, ' ')
  const key = name.toLowerCase()
  if (!name || seen.has(key)) continue
  seen.add(key)
  // Columns: 3 kcal, 4 protein, 5 fat, 7 carbs, then two household measures with their weights near the end.
  const [kcal, p, f, c] = [r[3], r[4], r[5], r[7]].map((v) => +(+v || 0).toFixed(1))
  const n = r.length
  const measures = [[+r[n - 5], r[n - 4]], [+r[n - 3], r[n - 2]]].filter(([g]) => g > 0)
  const cup = measures.find(([, m]) => /^1 cup/i.test(m))?.[0]
  const piece = measures.find(([, m]) => !/cup|tbsp|tsp|cubic|fl oz/i.test(m))?.[0] ?? measures[0]?.[0]
  out.push([name, Math.round(kcal), p, c, f, Math.round(piece ?? 100), cup ? Math.round(cup) : ''].join('|'))
}
writeFileSync(new URL('../src/lib/usda.txt', import.meta.url), out.join('\n') + '\n')
console.log(out.length, 'foods')
