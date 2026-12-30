// Service worker: keeps the site usable offline, mainly so staff can take
// orders at /admin/order when the connection drops.
//
// - Pages: network first (with a timeout for poor wifi), falling back to the
//   last copy saved on this device.
// - Next.js build files (/_next/static, hashed): cache first.
// - Other same-origin files (images, fonts, icons): stale-while-revalidate.
//
// Bump VERSION to drop everything cached by an older worker.
const VERSION = 'v1'
const PAGES = `pages-${VERSION}`
const ASSETS = `assets-${VERSION}`
const NETWORK_TIMEOUT_MS = 4000

// Pages to have ready offline even if they haven't been opened yet.
const PRECACHE_PAGES = ['/admin/order', '/admin/order/print', '/admin/orders']

self.addEventListener('install', event => {
  event.waitUntil(precache().finally(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keep = [PAGES, ASSETS]
      for (const key of await caches.keys()) if (!keep.includes(key)) await caches.delete(key)
      await self.clients.claim()
    })()
  )
})

// The page can ask for a refresh of the precache (e.g. after logging in).
self.addEventListener('message', event => {
  if (event.data === 'precache') event.waitUntil(precache())
})

async function precache() {
  const pages = await caches.open(PAGES)
  const assets = await caches.open(ASSETS)
  await Promise.all(
    PRECACHE_PAGES.map(async path => {
      try {
        const res = await fetch(path, { credentials: 'same-origin' })
        // Not logged in: the middleware redirects to /admin/login. Don't keep that.
        if (!isCacheablePage(res)) return
        const html = await res.clone().text()
        await pages.put(path, res)
        // Also fetch the JS/CSS the page needs, so it works before being opened.
        const files = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) || [])
        await Promise.all(
          [...files].map(async file => {
            if (await assets.match(file)) return
            try {
              const r = await fetch(file)
              if (r.ok) await assets.put(file, r)
            } catch {}
          })
        )
      } catch {}
    })
  )
}

const isCacheablePage = res =>
  res && res.ok && !res.redirected && res.type === 'basic' &&
  (res.headers.get('content-type') || '').includes('text/html')

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return
  // Next.js client navigation data. Offline it fails and Next falls back to a
  // full page load, which is then served from the page cache below.
  if (request.headers.get('RSC') || url.searchParams.has('_rsc')) return
  // Never cache the dev server's hot reload.
  if (url.pathname.startsWith('/_next/webpack-hmr')) return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(event, request, url))
  } else if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request))
  } else if (/\.(png|jpe?g|webp|gif|svg|ico|woff2?|ttf|css|js)$/i.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event, request))
  }
})

async function networkFirstPage(event, request, url) {
  const cache = await caches.open(PAGES)
  const network = fetch(request).then(res => {
    if (isCacheablePage(res)) {
      const copy = res.clone()
      event.waitUntil(cache.put(request, copy))
    }
    // Logged out: forget the admin pages kept on this device.
    if (res.redirected && new URL(res.url).pathname === '/admin/login') {
      event.waitUntil(clearAdminPages(cache))
    }
    return res
  })

  try {
    return await withTimeout(network, NETWORK_TIMEOUT_MS)
  } catch {
    // Exact URL first, then the same page without its query
    // (e.g. /admin/order/print?autoprint=1 -> /admin/order/print).
    const cached =
      (await cache.match(request)) || (await cache.match(url.origin + url.pathname))
    if (cached) return cached
    // Slow but not offline: keep waiting for the network.
    try {
      return await network
    } catch {
      return offlinePage()
    }
  }
}

async function clearAdminPages(cache) {
  for (const req of await cache.keys()) {
    if (new URL(req.url).pathname.startsWith('/admin')) await cache.delete(req)
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS)
  const cached = await cache.match(request)
  if (cached) return cached
  const res = await fetch(request)
  if (res.ok) cache.put(request, res.clone())
  return res
}

async function staleWhileRevalidate(event, request) {
  const cache = await caches.open(ASSETS)
  const cached = await cache.match(request)
  const network = fetch(request)
    .then(res => {
      if (res.ok) cache.put(request, res.clone())
      return res
    })
    .catch(() => undefined)
  if (cached) {
    event.waitUntil(network)
    return cached
  }
  return (await network) || new Response('', { status: 504 })
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      v => (clearTimeout(t), resolve(v)),
      e => (clearTimeout(t), reject(e))
    )
  })
}

function offlinePage() {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Offline</title>
<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem;line-height:1.5">
<h1>You're offline</h1>
<p>This page hasn't been saved on this device yet.</p>
<p><a href="/admin/order">Go to Take an Order</a> &middot; <a href="javascript:location.reload()">Try again</a></p>
</body>`,
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  )
}
