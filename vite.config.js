import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const resolveSiteUrl = () => {
  const raw =
    process.env.VITE_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '') ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');
  return raw.trim().replace(/\/+$/, '');
};

const openGraphMetaPlugin = () => ({
  name: 'open-graph-meta',
  transformIndexHtml(html) {
    const siteUrl = resolveSiteUrl();
    const ogImageUrl = siteUrl ? `${siteUrl}/og-image.jpg` : '/og-image.jpg';
    const absoluteTags = siteUrl
      ? [
          `<link rel="canonical" href="${siteUrl}/" />`,
          `<meta property="og:url" content="${siteUrl}/" />`,
          siteUrl.startsWith('https://')
            ? `<meta property="og:image:secure_url" content="${ogImageUrl}" />`
            : ''
        ]
          .filter(Boolean)
          .join('\n    ')
      : '';

    return html
      .replaceAll('__OG_IMAGE_URL__', ogImageUrl)
      .replace('<!-- __OG_ABSOLUTE_TAGS__ -->', absoluteTags);
  }
});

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
  plugins: [react(), openGraphMetaPlugin(), localApiPlugin()]
});
