// Vite plugin: the question route and the thread headers for `vite` and `vite preview`.
//   import question from './server/vite.mjs';
//   export default { plugins: [question()] };
import { makeHandler } from './question.mjs';

export const HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
};

export default function question(options) {
  const attach = (server) => {
    const handler = makeHandler(options);
    server.middlewares.use((req, res, next) => {
      for (const [k, v] of Object.entries(HEADERS)) res.setHeader(k, v);
      if (req.url.split('?')[0] === '/api/question') handler(req, res); else next();
    });
  };
  return { name: 'which-platform-question', configureServer: attach, configurePreviewServer: attach };
}
