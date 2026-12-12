import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The review runs in the page; the share server is the only backend. In
// development it runs on 8796 and Vite proxies /api to it; the hosted build
// calls it on Render (VITE_RADIUS_API).
export default defineConfig({
  plugins: [react()],
  server: { port: 5186, watch: { ignored: ['!**/core/src/**'] }, fs: { allow: ['..'] }, proxy: { '/api': { target: 'http://127.0.0.1:8796', changeOrigin: true } } },
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false },
  test: { environment: 'node', include: ['test/**/*.test.ts'] },
})
