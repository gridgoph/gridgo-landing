import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { paintTheme, resolveTheme } from './src/utils/themeResolution.ts'

/**
 * Writes the theme onto <html> before the page first paints, on every route
 * and on the prerendered legal pages, which are built from the same
 * index.html. The script is the source of the two functions useTheme also
 * calls, so the early answer and React's can never differ. It sits first in
 * <head>, ahead of the stylesheet, and does not wait for the entry module.
 */
const themeBeforePaint = (): Plugin => ({
  name: 'gridgo-theme-before-paint',
  transformIndexHtml: () => [
    {
      tag: 'script',
      attrs: { 'data-theme-boot': '' },
      // One line: the script sits ahead of <meta charset>, which must stay within the first 1024 bytes.
      children: `(function(){var resolveTheme=${resolveTheme.toString()};var paintTheme=${paintTheme.toString()};paintTheme(resolveTheme());})();`.replace(/\s+/g, ' '),
      injectTo: 'head-prepend',
    },
  ],
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), themeBeforePaint()],
  build: {
    // The bundle carries other people's code (three.js, React and the rest),
    // and their licences ask that the notice travels with it. This writes each
    // one's full text into the site, and every script says where to find it.
    // scripts/check-build-licences.mjs fails the build if either goes missing.
    license: { fileName: 'third-party-licenses.txt' },
    rolldownOptions: {
      output: {
        postBanner: '/* Licences of the bundled open-source software: /third-party-licenses.txt */',
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5174,
    proxy: {
      // Public /support and /desk both talk to gridgo-api. Leave /api on the
      // path — the API accepts /api/support-tickets as well as /support-tickets.
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
})
