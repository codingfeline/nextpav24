'use client'

import { Button } from '@radix-ui/themes'
import axios from 'axios'
import { useRouter } from 'next/navigation'

const LogoutButton = () => {
  const router = useRouter()

  const onLogout = async () => {
    await axios.post('/api/admin/logout')
    // Forget the admin pages the service worker saved for offline use.
    try {
      for (const name of await caches.keys()) {
        if (!name.startsWith('pages-')) continue
        const cache = await caches.open(name)
        for (const req of await cache.keys()) {
          if (new URL(req.url).pathname.startsWith('/admin')) await cache.delete(req)
        }
      }
    } catch {}
    router.push('/admin/login')
    router.refresh()
  }

  return (
    <Button variant="soft" color="gray" onClick={onLogout}>
      Log out
    </Button>
  )
}

export default LogoutButton
