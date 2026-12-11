// Local API server for development and tests: node scripts/dev-api.mjs  (PORT=3001)
import http from 'node:http';
import { handler } from '../api/_lib/router.js';

const port = Number(process.env.PORT || 3001);
http.createServer((req, res) => handler(req, res)).listen(port, () => console.log(`Shehri Awaz API on http://localhost:${port}`));
