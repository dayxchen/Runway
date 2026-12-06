import { existsSync } from 'node:fs'
import { join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Settings the /api functions read. The secrets have no VITE_ prefix, so
 * they never reach the browser bundle. (The project URL isn't secret.)
 */
const SERVER_ENV = ['VITE_SUPABASE_URL', 'SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'PLAID_CLIENT_ID', 'PLAID_SECRET', 'PLAID_ENV']

/**
 * Serves /api/* during `npm run dev` by running the same files Vercel deploys
 * (api/plaid/link-token.ts → POST /api/plaid/link-token), so local
 * development doesn't need the Vercel CLI.
 */
function devApi(): Plugin {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next()
        const url = new URL(req.url, 'http://localhost')
        const file = `${url.pathname}.ts`
        const send = (status: number, body: string) => {
          res.statusCode = status
          res.setHeader('content-type', 'application/json')
          res.end(body)
        }
        if (!/^\/api\/[\w/-]+\.ts$/.test(file) || !existsSync(join(server.config.root, file))) {
          return send(404, JSON.stringify({ error: { code: 'not_found', message: 'No such API route.' } }))
        }
        try {
          const chunks: Buffer[] = []
          for await (const chunk of req) chunks.push(chunk as Buffer)
          const method = req.method ?? 'GET'
          const headers = new Headers()
          for (const [key, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(key, value)
          const request = new Request(url, { method, headers, body: method === 'GET' || method === 'HEAD' ? undefined : Buffer.concat(chunks) })

          const mod = (await server.ssrLoadModule(file)) as { default: { fetch: (r: Request) => Promise<Response> } }
          const response = await mod.default.fetch(request)
          res.statusCode = response.status
          response.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (error) {
          server.config.logger.error(String(error instanceof Error ? (error.stack ?? error) : error))
          send(500, JSON.stringify({ error: { code: 'server_error', message: 'Something went wrong on our side. Please try again.' } }))
        }
      })
    },
  }
}

/*
 * Installable app (vite-plugin-pwa): the web app manifest, icons, and a
 * service worker that keeps the app shell so it opens offline. Data on this
 * device works offline too; accounts and banks need a connection.
 */
const pwa = VitePWA({
  // Ask before switching to a new version (UpdatePrompt.tsx), so nobody loses a half-typed entry.
  registerType: 'prompt',
  includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
  manifest: {
    name: 'Runway',
    short_name: 'Runway',
    description: "Know what's safe to spend until payday.",
    theme_color: '#F2B632',
    background_color: '#EEF1F5',
    display: 'standalone',
    start_url: '/',
    scope: '/',
    lang: 'en',
    categories: ['finance'],
    icons: [
      { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    // Code and styles. The icons and includeAssets above are added by the plugin.
    globPatterns: ['**/*.{js,css,html}'],
    // Every page is the app (index.html), but /api/* must always reach the server.
    navigateFallback: 'index.html',
    navigateFallbackDenylist: [/^\/api\//],
    cleanupOutdatedCaches: true,
    runtimeCaching: [
      {
        // The fonts' stylesheet: use the saved copy, refresh it in the background.
        urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
        handler: 'StaleWhileRevalidate',
        options: { cacheName: 'google-fonts-stylesheets' },
      },
      {
        // The font files never change at a given address.
        urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
        handler: 'CacheFirst',
        options: {
          cacheName: 'google-fonts-webfonts',
          expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
    ],
  },
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Give the dev API the server-only values from .env.local (Vite itself only exposes VITE_ ones).
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of SERVER_ENV) if (env[key] !== undefined) process.env[key] ??= env[key]

  return {
    plugins: [react(), tailwindcss(), devApi(), pwa],
  }
})
