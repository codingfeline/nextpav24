import type { MetadataRoute } from 'next'

// Lets staff add the ordering screen to a tablet's home screen as an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Bangkok Pavilion Orders',
    short_name: 'Orders',
    start_url: '/admin/order',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#b8860b',
    icons: [{ src: '/favicon.png', sizes: '32x32', type: 'image/png' }],
  }
}
