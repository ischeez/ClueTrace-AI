import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

type ProxyWithErrorEvents = {
  on(event: 'error', listener: (error: Error, request: unknown, response: {
    headersSent: boolean
    writeHead(status: number, headers: Record<string, string>): void
    end(body: string): void
  }) => void): void
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3011',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
        timeout: 45_000,
        proxyTimeout: 45_000,
        configure: (proxy) => {
          const proxyEvents = proxy as unknown as ProxyWithErrorEvents
          proxyEvents.on('error', (_error, _request, response) => {
            if (!response.headersSent) {
              response.writeHead(503, { 'Content-Type': 'application/json' })
            }
            response.end(JSON.stringify({ statusCode: 503, message: 'ClueTrace backend is unavailable' }))
          })
        },
      },
    },
  },
})
