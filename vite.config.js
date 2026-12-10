import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode, isSsrBuild }) => ({
  publicDir: isSsrBuild ? false : undefined,
  ssr: isSsrBuild ? { noExternal: true } : undefined,
  server: {
    proxy: {
      '/api': {
        target: loadEnv(mode, process.cwd(), '').API_PROXY_TARGET || 'https://n8n.ntcomp-cloud.ru',
        changeOrigin: true,
      },
    },
  },
  plugins: [react(), tailwindcss()],
}))
