/** Local static preview of the repository; no dependencies or production hosting behavior. */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.md': 'text/plain',
  '.json': 'application/json',
  '.tgz': 'application/gzip',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.webp': 'image/webp',
};

/**
 * Start the preview server. `port: 0` asks the OS for a free port, which is what
 * the test launcher uses so it never collides with a developer's `npm run dev`.
 * @returns {Promise<{origin:string, port:number, close():Promise<void>}>}
 */
export function startServer({ root = '.', port = 4340, host = '127.0.0.1' } = {}) {
  const base = path.resolve(root);
  const server = http.createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      let file = path.resolve(base, '.' + pathname);
      if (!file.startsWith(base + path.sep) && file !== base) {
        res.writeHead(403).end();
        return;
      }
      if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
      const data = await readFile(file);
      const headers = {
        'Content-Type': types[path.extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
        'Accept-Ranges': 'bytes',
      };
      // HTML audio needs byte ranges to seek, including in the local preview.
      if (req.headers.range) {
        const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
        const start = range?.[1] ? Number(range[1]) : Math.max(0, data.length - Number(range?.[2]));
        const end = range?.[1] && range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1;
        if (!range || (!range[1] && !range[2]) || !Number.isSafeInteger(start) || start > end || start >= data.length) {
          res.writeHead(416, { ...headers, 'Content-Range': `bytes */${data.length}` }).end();
          return;
        }
        res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${data.length}`, 'Content-Length': end - start + 1 });
        res.end(req.method === 'HEAD' ? undefined : data.subarray(start, end + 1));
      } else {
        res.writeHead(200, { ...headers, 'Content-Length': data.length });
        res.end(req.method === 'HEAD' ? undefined : data);
      }
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const actual = server.address().port;
      resolve({
        origin: `http://${host === '127.0.0.1' ? 'localhost' : host}:${actual}`,
        port: actual,
        close: () => new Promise(done => { server.closeAllConnections?.(); server.close(() => done()); }),
      });
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { origin } = await startServer({
    root: process.argv.includes('--dist') ? 'dist' : '.',
    port: Number(process.env.PORT) || 4340,
  });
  console.log(`Liquid studies → ${origin}/site/`);
}
