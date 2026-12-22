import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const localApiPlugin = () => ({
  name: 'local-api-middleware',
  async configureServer(server) {
    const apiModuleUrl = pathToFileURL(path.resolve(server.config.root, 'api', 'index.js')).href;
    const { default: apiApp } = await import(/* @vite-ignore */ apiModuleUrl);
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
