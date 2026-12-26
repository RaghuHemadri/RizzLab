// Portable PWA. A fresh build generates a new cache key.
const scope = self.registration.scope
const prefix = 'rizzlab:' + scope + ':'
const version = prefix + '902162fd2af8ce65'
const files = ["OFL.txt","Poppins-OFL.txt","bundle.js","display.ttf","dm-400Regular.ttf","dm-700Bold.ttf","hero.webp","icon-180.png","icon-192.png","icon-512.png","icon-64.png","index.html","lesson-0.webp","lesson-1.webp","lesson-2.webp","lesson-3.webp","lesson-4.webp","lesson-5.webp","manifest.webmanifest","mode-0.webp","mode-1.webp","mode-2.webp","mode-3.webp","paper.html","style.css"]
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
