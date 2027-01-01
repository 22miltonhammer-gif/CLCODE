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
      const files = ['./', ...[...built, ...statics].map((f) => './' + f)]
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

// GitHub Pages can't run the assistant's function or send headers, so the rules go in the page.
const pages = !!process.env.PAGES
const pagesHead: Plugin = {
  name: 'pages-head',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: "default-src 'self'; connect-src 'self' https://auplszvhkbwzqmgvydzj.supabase.co; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'" }, injectTo: 'head-prepend' },
    { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head' },
    { tag: 'meta', attrs: { name: 'robots', content: 'noindex' }, injectTo: 'head' },
  ],
}

// Shown in Settings, so it is clear which version a phone is running.
const build = new Date().toLocaleString('en-GB', { timeZone: 'Europe/Berlin', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(build), __ASSISTANT__: JSON.stringify(!pages) },
  plugins: [react(), tailwindcss(), serviceWorker(), pages && pagesHead],
  build: { target: 'safari16', assetsInlineLimit: 0 },
})
