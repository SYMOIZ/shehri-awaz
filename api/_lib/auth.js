import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const DEV_SECRET = 'shehri-awaz-local-dev-secret';
const INSTANCE_SECRET = randomBytes(32).toString('hex');

/**
 * Signing secret. Set AUTH_SECRET in production. If it is missing we derive one from the KV token
 * (also secret). On Vercel without either we derive it from the deployment ID, which is not in the
 * repository and is the same for every instance of one deployment, so a login is not rejected when
 * the next request lands on another instance. The fixed dev secret is for local runs only.
 */
function secret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  const kv = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (kv) return createHmac('sha256', 'shehri-awaz').update(kv).digest('hex');
  if (!process.env.VERCEL) return DEV_SECRET;
  const deployment = process.env.VERCEL_DEPLOYMENT_ID;
  return deployment ? createHmac('sha256', 'shehri-awaz-deployment').update(deployment).digest('hex') : INSTANCE_SECRET;
}
/** Where the signing key comes from (no secret value), shown by /api/health. */
export const sessionKey = () => {
  if (process.env.AUTH_SECRET) return 'auth-secret';
  if (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN) return 'kv';
  if (!process.env.VERCEL) return 'local';
  return process.env.VERCEL_DEPLOYMENT_ID ? 'deployment' : 'per-instance';
};
export const usingDefaultSecret = () => !process.env.AUTH_SECRET;

export function hashPassword(password, salt = randomBytes(12).toString('hex')) {
  const h = scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${h}`;
}

export function verifyPassword(password, stored) {
  const [salt, h] = String(stored).split(':');
  if (!salt || !h) return false;
  const a = Buffer.from(scryptSync(password, salt, 32).toString('hex'));
  const b = Buffer.from(h);
  return a.length === b.length && timingSafeEqual(a, b);
}

const b64 = (s) => Buffer.from(s).toString('base64url');

export function signToken(payload, ttlSeconds = 60 * 60 * 24 * 7) {
  const body = b64(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds }));
  const sig = createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expect = createHmac('sha256', secret()).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expect);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return p.exp > Date.now() / 1000 ? p : null;
  } catch {
    return null;
  }
}
