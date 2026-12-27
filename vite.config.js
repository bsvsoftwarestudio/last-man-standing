import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

// The number from package.json, and the commit it was built from, so every release can be told apart.
const { version } = JSON.parse(readFileSync(new URL('package.json', import.meta.url)))
let commit = 'local'
try {
  commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
} catch {
  // Built from a copy without git.
}

// The menu compares its own version with this file on the server. It is never cached for offline use.
const versionFile = {
  name: 'version-file',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, commit }) })
  },
}

// https://vite.dev/config/
export default defineConfig({
  define: { __VERSION__: JSON.stringify(version), __COMMIT__: JSON.stringify(commit) },
  plugins: [
    react(),
    versionFile,
    VitePWA({
      // src/pwa/update.js registers the service worker and decides when to switch versions.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png'],
      manifest: {
        id: '/',
        name: 'Last Man Standing',
        short_name: 'Last Man',
        description: 'A platform arena shooter. Be the last one standing.',
        start_url: '/',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'landscape',
        background_color: '#0e1424',
        theme_color: '#0e1424',
        categories: ['games'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,webp}'],
        maximumFileSizeToCacheInBytes: 4_000_000,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 1700, // Phaser, loaded separately from the menu
  },
  test: {
    include: ['tests/**/*.test.js'],
    testTimeout: 60_000,
  },
})
