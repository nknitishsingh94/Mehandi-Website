import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const localApiPlugin = () => ({
  name: 'local-api-middleware',
  async configureServer(server) {
    const { default: apiApp } = await import('./api/index.js');
    server.middlewares.use((req, res, next) => {
      if (req.url && req.url.startsWith('/api')) {
        return apiApp(req, res, next);
      }
      return next();
    });
  }
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localApiPlugin()]
});
