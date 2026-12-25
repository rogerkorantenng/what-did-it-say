// Serves dist/ and the question route. No framework.
//   npm run build && npm start            PORT, HOST, QUESTION_MODE=saved, TRUST_PROXY=1
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { liveIsOn, makeHandler } from './question.mjs';
import { makeRewordHandler } from './reword.mjs';
import { HEADERS } from './vite.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.wasm': 'application/wasm', '.onnx': 'application/octet-stream',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.webm': 'audio/webm',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json',
};

export function makeServer({ root = fileURLToPath(new URL('../dist/', import.meta.url)), handler = makeHandler(), reword = makeRewordHandler() } = {}) {
  root = normalize(root + sep);
  return createServer(async (req, res) => {
    for (const [k, v] of Object.entries(HEADERS)) res.setHeader(k, v);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const say = (code, text) => { res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(req.method === 'HEAD' ? undefined : text); };
    try {
      let path;
      try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return say(400, 'Bad address'); }
      if (path === '/api/question') return await handler(req, res);
      if (path === '/api/reword') return await reword(req, res);
      if (req.method !== 'GET' && req.method !== 'HEAD') return say(405, 'Use GET');
      if (path.includes('\0')) return say(400, 'Bad address');
      let file = join(root, path);
      if (!file.startsWith(root)) return say(404, 'Not found');
      let info = await stat(file).catch(() => null);
      if (info?.isDirectory()) { file = join(file, 'index.html'); info = await stat(file).catch(() => null); }
      if (!info?.isFile()) return say(404, 'Not found');

      const head = {
        'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
        'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
        'Last-Modified': info.mtime.toUTCString(), 'Accept-Ranges': 'bytes',
      };
      if (!req.headers.range && Date.parse(req.headers['if-modified-since']) >= Math.floor(info.mtimeMs / 1000) * 1000) { res.writeHead(304, head); return res.end(); }
      // Browsers ask for parts of a sound when the visitor jumps around in it.
      let start = 0, end = info.size - 1, code = 200;
      const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
      if (r && (r[1] || r[2])) {
        if (r[1]) { start = +r[1]; if (r[2]) end = Math.min(end, +r[2]); } else start = Math.max(0, info.size - +r[2]);
        if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${info.size}` }); return res.end(); }
        code = 206; head['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
      }
      head['Content-Length'] = Math.max(0, end - start + 1);
      res.writeHead(code, head);
      if (req.method === 'HEAD' || !info.size) return res.end();
      createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
    } catch (e) { console.error('server error:', e.code ?? e.name); if (!res.headersSent) say(500, 'Server error'); else res.destroy(); }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 4173;
  makeServer(process.env.DIST ? { root: process.env.DIST } : {}).listen(port, process.env.HOST, () => console.log(`http://localhost:${port}  questions: ${liveIsOn() ? 'live' : 'saved only'}`));
}
