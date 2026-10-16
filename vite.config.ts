import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  // Read the un-prefixed names from .env (SUPABASE_URL etc.) but expose ONLY
  // the three public values below. Secrets such as OPENROUTER_API_KEY never
  // reach the browser bundle.
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icons/apple-touch-icon.png', 'assets/*.png'],
        manifest: {
          name: 'ScribbleSense',
          short_name: 'ScribbleSense',
          description: 'A simple handwriting screening tool for children aged 6-12.',
          theme_color: '#E14578',
          background_color: '#FFFBFE',
          display: 'standalone',
          orientation: 'landscape',
          start_url: '/',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallback: '/index.html',
        },
      }),
    ],
    define: {
      __SUPABASE_URL__: JSON.stringify(env.SUPABASE_URL ?? ''),
      __SUPABASE_ANON_KEY__: JSON.stringify(env.SUPABASE_ANON_KEY ?? ''),
      __DEMO_MODE__: JSON.stringify(env.DEMO_MODE ?? ''),
    },
  }
})
