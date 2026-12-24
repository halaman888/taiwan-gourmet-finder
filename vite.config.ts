import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function loadMinifiedCatalog(): { json: string; version: string } {
  const seedPath = path.resolve(process.cwd(), 'data/seedRestaurants.json');
  const raw = fs.readFileSync(seedPath, 'utf8');
  const parsed = JSON.parse(raw);
  const json = JSON.stringify(parsed);
  const version = crypto.createHash('sha256').update(json).digest('hex').slice(0, 10);
  return { json, version };
}

function staticCatalogPlugin(catalog: { json: string; version: string }): Plugin {
  return {
    name: 'static-restaurant-catalog',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.split('?')[0] === '/data/restaurants.json') {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(catalog.json);
          return;
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'data/restaurants.json',
        source: catalog.json,
      });
    },
  };
}

const catalog = loadMinifiedCatalog();

export default defineConfig({
  plugins: [react(), staticCatalogPlugin(catalog)],
  define: {
    __CATALOG_VERSION__: JSON.stringify(catalog.version),
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3001',
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
