import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Emits sw.js with the exact list of built files, so the first visit caches the whole app. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const source = readFileSync('src/sw.js', 'utf8')
      const statics = readdirSync('public').filter((f) => !f.startsWith('splash'))
      const built = Object.keys(bundle).filter((f) => f !== 'index.html')
      const files = ['/', ...[...built, ...statics].map((f) => '/' + f)]
      const hash = createHash('sha256').update(source).update(files.join())
      for (const f of statics) hash.update(readFileSync('public/' + f))
      hash.update(readFileSync('index.html'))
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: source
          .replace('__VERSION__', hash.digest('hex').slice(0, 12))
          .replace('__FILES__', JSON.stringify(files)),
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  build: { target: 'safari16', assetsInlineLimit: 0 },
})
