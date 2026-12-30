import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// WhatsApp and Facebook only show a link's picture when it has a full address. Vercel tells the build which site this is.
const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : ''
const fullAddresses = {
  name: 'veda-full-addresses',
  transformIndexHtml: (html) => (siteUrl
    ? html.replaceAll('content="/og-v2.png"', `content="${siteUrl}/og-v2.png"`)
      .replace('<meta property="og:type"', `<meta property="og:url" content="${siteUrl}/" />\n    <meta property="og:type"`)
    : html),
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    fullAddresses,
    VitePWA({
      // Not 'autoUpdate': that reloads the page by itself, some seconds after it was opened (src/pwa.js says when a new version is taken).
      registerType: 'prompt',
      injectRegister: 'auto',
      includeAssets: [
        'favicon.svg',
        'veda-icon.svg',
        'apple-touch-icon.png',
        'pwa-64x64.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'maskable-icon-192x192.png',
        'maskable-icon-512x512.png',
      ],
      manifest: {
        name: 'Veda – The Ultimate Care',
        short_name: 'Veda',
        description: 'A clear bilingual health companion for symptom guidance, first aid, nearby care and teleconsultation.',
        theme_color: '#FFFFFF',
        background_color: '#FFFFFF',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        scope: '/',
        id: '/',
        categories: ['health', 'medical', 'lifestyle'],
        icons: [
          {
            src: '/pwa-64x64.png',
            sizes: '64x64',
            type: 'image/png',
          },
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/maskable-icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/veda-icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
        shortcuts: [
          {
            name: 'Check Symptoms',
            short_name: 'Symptoms',
            description: 'Check your symptoms with voice & interactive guidance',
            url: '/symptom-checker',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }],
          },
          {
            name: 'First Aid Emergency',
            short_name: 'First Aid',
            description: 'Step-by-step emergency first aid protocols',
            url: '/first-aid',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }],
          },
          {
            name: 'Nearby Hospitals',
            short_name: 'Hospitals',
            description: 'Find verified hospitals and emergency departments',
            url: '/nearby',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }],
          },
          {
            name: 'Teleconsultation',
            short_name: 'Doctors',
            description: 'Connect with certified doctors online',
            url: '/teleconsultation',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }],
          },
        ],
      },
      devOptions: {
        enabled: true,
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,ico}'],
        // The pictures that WhatsApp and Facebook show beside a link (1.2 MB): the app itself never draws them, so a
        // phone does not fetch and keep them with the rest of the app.
        globIgnores: ['**/node_modules/**/*', 'og*.png'],
        cleanupOutdatedCaches: true,
        clientsClaim: true, // the first visit is kept for offline use too, without opening Veda a second time
        importScripts: ['/booking-alerts.js'],
        // Opening an API address in the browser shows the API's answer, not the app.
        navigateFallbackDenylist: [/^\/api\//, /^\/robots\.txt$/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /^https:\/\/[a-c]\.tile\.openstreetmap\.org\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'osm-tiles-cache',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            // What the clinic adds or takes out in the admin panel. The server is asked first, so a line that was
            // withdrawn is gone the next time Veda opens; the copy kept here is for a phone without a connection.
            urlPattern: /\/api\/(public\/symptoms|public\/conditions|public\/first-aid|public\/hospitals)/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'veda-api-cache',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
    }),
  ],
})
