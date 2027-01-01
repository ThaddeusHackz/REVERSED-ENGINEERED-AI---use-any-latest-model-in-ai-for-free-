import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Serves the Vercel function during local development.
const localHub = (): Plugin => ({
  name: 'local-hub',
  configureServer(server) {
    const env = { ...loadEnv(server.config.mode, process.cwd(), ''), ...process.env }
    server.middlewares.use('/api/hub', async (req, res) => {
      const chunks: Buffer[] = []
      for await (const chunk of req) chunks.push(chunk)
      const { handleHub } = await server.ssrLoadModule('/server/hub.ts')
      const response: Response = await handleHub(new Request('http://localhost/api/hub', { method: req.method, headers: req.headers as Record<string, string>, body: chunks.length ? Buffer.concat(chunks) : undefined }), env)
      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(await response.text())
    })
  },
})

export default defineConfig({
  plugins: [react(), localHub()],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
  build: {
    sourcemap: true,
    chunkSizeWarningLimit: 1200,
  },
})
