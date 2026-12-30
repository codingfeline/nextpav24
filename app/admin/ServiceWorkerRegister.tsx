'use client'

import { useEffect } from 'react'

// Registers /sw.js so admin pages (and any page opened on this device) work offline.
// Only in production builds: in `next dev` a service worker caches stale code.
const ServiceWorkerRegister = () => {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker
      .register('/sw.js')
      .then(async () => {
        // Make sure the order pages are saved now that we're logged in.
        const reg = await navigator.serviceWorker.ready
        reg.active?.postMessage('precache')
      })
      .catch(() => {})
  }, [])
  return null
}

export default ServiceWorkerRegister
