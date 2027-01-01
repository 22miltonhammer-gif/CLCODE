const CACHE = 'cc-caa4a7fd13f5'
const FILES = ["./","./assets/index-B6k6-487.js","./assets/usda-BzdhWjfZ.js","./assets/index-BZQg8Tel.css","./assets/inter-latin-wght-normal-CKz6SPC4.woff2","./assets/saira-latin-standard-normal-C4UfZ0g6.woff2","./apple-touch-icon-2.png","./icon-192-2.png","./icon-512-2.png","./manifest.webmanifest"]
// The app's own address: the site root on Netlify, a folder on GitHub Pages.
const HOME = new URL('./', location.href).pathname

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('cc-') && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  )
})

// Cache first: launches never wait on the network. New versions arrive with the next worker.
self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  // Only the app's own address comes from the cache. Netlify's login pages must reach the network.
  const { pathname, search } = new URL(request.url)
  if (request.mode === 'navigate' && (pathname !== HOME || search)) {
    e.respondWith(fetch(request).catch(() => caches.match(HOME, { ignoreVary: true })))
    return
  }
  const key = request.mode === 'navigate' ? HOME : request
  e.respondWith(
    caches
      .open(CACHE)
      .then((c) => c.match(key, { ignoreVary: true }))
      .then((hit) => hit || fetch(request)),
  )
})
