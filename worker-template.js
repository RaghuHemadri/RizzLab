// Portable PWA. A fresh build generates a new cache key.
const scope = self.registration.scope
const prefix = 'rizzlab:' + scope + ':'
const version = prefix + 'REVISION'
const files = /*ASSETS*/ []
const pathOf = (name) => new URL(name, scope).href
const assets = new Set(files.map(pathOf))
const index = pathOf('index.html')
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version)
      await cache.addAll([...assets].map((url) => new Request(url, { cache: 'reload' })))
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys.filter((k) => k.startsWith(prefix) && k !== version).map((k) => caches.delete(k)),
      )
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (!url.href.startsWith(scope) || url.href.startsWith(pathOf('api/'))) return
  url.hash = ''
  url.search = ''
  const target = url.href === scope ? index : url.href
  if (!assets.has(target)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(version)
      return (await cache.match(target)) || fetch(req)
    })(),
  )
})
