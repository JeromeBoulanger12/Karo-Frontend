import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv, minify, type Plugin } from 'vite'

// No console output in production: the debug logs printed members' emails, budget data and API errors (with their
// request headers) in the browser console. Each chunk is compressed once with dropConsole before Vite minifies it.
const dropConsole: Plugin = {
  name: 'karo-drop-console',
  apply: 'build',
  async renderChunk(code, chunk) {
    const result = await minify(chunk.fileName, code, { compress: { dropConsole: true, dropDebugger: true }, mangle: false })
    return { code: result.code, map: null }
  }
}

// Content Security Policy, as a <meta> tag (the other security headers are in public/_headers). Scripts only from the site and Stripe,
// requests only to the API, Supabase and Stripe, so an injected script could not load code or send data elsewhere.
// Vuetify sets inline styles, hence 'unsafe-inline' for styles only. Added to the production build only: the dev
// server needs its own websocket and inline modules.
const contentSecurityPolicy = (apiOrigin: string): Plugin => ({
  name: 'karo-content-security-policy',
  apply: 'build',
  transformIndexHtml(html) {
    const policy = [
      "default-src 'self'",
      "script-src 'self' https://js.stripe.com https://*.js.stripe.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://*.stripe.com",
      "font-src 'self' data:",
      `connect-src 'self' ${apiOrigin} https://alwjyidwlsndccezppzr.supabase.co https://*.stripe.com`,
      "frame-src https://*.stripe.com https://*.stripe.network",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join('; ')
    return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`)
  }
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // Served at the root of karobudget.ca
  base: '/',
  plugins: [vue(), dropConsole, contentSecurityPolicy(new URL(loadEnv(mode, '.').VITE_API_BASE_URL || 'http://localhost:5274').origin)],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5274',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '/api')
      }
    }
  }
}))
