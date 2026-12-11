// Serves a static folder plus the /api handler on one port: node scripts/serve-local.mjs <dir> [port]
// Used for local end-to-end checks without Vercel. Unknown paths fall back to index.html like vercel.json.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { handler } from '../api/_lib/router.js';

const dir = path.resolve(process.argv[2] || 'dist');
const port = Number(process.argv[3] || process.env.PORT || 3000);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

http
  .createServer((req, res) => {
    if (req.url.startsWith('/api/')) return handler(req, res);
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = path.join(dir, p);
    if (!f.startsWith(dir)) return res.writeHead(403).end();
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) f = path.join(dir, 'index.html');
    res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream');
    fs.createReadStream(f).pipe(res);
  })
  .listen(port, () => console.log(`http://localhost:${port}  (${dir})`));
