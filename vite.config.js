import { defineConfig } from 'vite';
import question from './server/vite.mjs';
import { existsSync, createReadStream, statSync } from 'node:fs';
import { join, normalize } from 'node:path';

// Local copies of the speech models, if there are any: WP_MODELS=/path npm run dev
const models = () => ({
  name: 'local-models',
  configureServer(s) {
    const root = process.env.WP_MODELS;
    if (root) s.middlewares.use('/models', (req, res, next) => {
      const f = join(root, normalize(decodeURIComponent(req.url.split('?')[0])));
      if (!f.startsWith(root) || !existsSync(f) || !statSync(f).isFile()) return next();
      res.setHeader('content-length', statSync(f).size); res.setHeader('content-type', f.endsWith('.json') ? 'application/json' : 'application/octet-stream');
      createReadStream(f).pipe(res);
    });
  },
});
export default defineConfig({ plugins: [question(), models()], worker: { format: 'es' }, optimizeDeps: { exclude: ['onnxruntime-web'] } });
