import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import mockApi from './mocks/api.js'

export default defineConfig(({ command, mode, isSsrBuild }) => {
  const useMockApi = command === 'serve' && mode === 'mock'
  return {
    cacheDir: useMockApi ? 'node_modules/.vite-mock' : undefined,
    publicDir: isSsrBuild ? false : undefined,
    ssr: isSsrBuild ? { noExternal: true } : undefined,
    server: useMockApi ? {} : {
      proxy: {
        '/api': {
          target: loadEnv(mode, process.cwd(), '').API_PROXY_TARGET || 'https://n8n.ntcomp-cloud.ru',
          changeOrigin: true,
        },
      },
    },
    plugins: [react(), tailwindcss(), ...(useMockApi ? [mockApi()] : [])],
  }
})
