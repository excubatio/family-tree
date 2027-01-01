import { stat, readFile } from 'node:fs/promises';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { toSlimTree } from './src/lib/slimTree.js';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.gif': 'image/gif',
  '.htm': 'text/html; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.rtf': 'application/rtf',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.webp': 'image/webp',
};

/**
 * Serves the generated data and published media straight from the repository
 * root during `npm run dev`, without copying anything. data/tree.json is
 * synthesized on first request by slicing data/family.json. The production
 * build writes the same paths into dist/ (scripts/prepare-build.mjs), so the
 * app always resolves them relative to the site root.
 */
function familyArchiveDevPlugin() {
  const prefixes = ['/data/', '/ancestry-archive/', '/records/', '/media/'];
  let slimTreeCache = null;

  return {
    name: 'family-archive-dev-server',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          if (req.method !== 'GET' && req.method !== 'HEAD') {
            next();
            return;
          }
          const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
          if (pathname === '/data/tree.json') {
            if (!slimTreeCache) {
              const raw = await readFile(path.join(repoRoot, 'data', 'family.json'), 'utf8');
              slimTreeCache = JSON.stringify(toSlimTree(JSON.parse(raw)));
            }
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Content-Length', Buffer.byteLength(slimTreeCache));
            res.end(slimTreeCache);
            return;
          }
          if (!prefixes.some((prefix) => pathname.startsWith(prefix))) {
            next();
            return;
          }
          const filePath = path.normalize(path.join(repoRoot, pathname));
          if (!filePath.startsWith(repoRoot)) {
            res.statusCode = 403;
            res.end('Forbidden');
            return;
          }
          const info = await stat(filePath).catch(() => null);
          if (!info || !info.isFile()) {
            res.statusCode = 404;
            res.end('Not found');
            return;
          }
          res.setHeader(
            'Content-Type',
            MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
          );
          res.setHeader('Content-Length', info.size);
          if (req.method === 'HEAD') {
            res.end();
            return;
          }
          fs.createReadStream(filePath).pipe(res);
        } catch {
          next();
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [vue(), familyArchiveDevPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Relative base so one build works on a GitHub Pages project path
  // (excubatio.github.io/family-tree/) and at a domain root on any other
  // static host such as Cloudflare Pages. Routing is hash-based for the
  // same reason (see src/router/index.js).
  base: './',
  build: {
    outDir: 'dist',
  },
});
