/**
 * Storage adapter. Uses an Upstash / Vercel KV (Redis REST) database when KV_REST_API_URL and
 * KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL / _TOKEN) are set. Without them it falls back to
 * process memory, which works for a single warm instance only (fine for local runs and tests).
 */
const mem = (globalThis.__shehriMem ??= new Map());

function kvConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

export const storageKind = () => (kvConfig() ? 'kv' : 'memory');

async function cmd(args) {
  const cfg = kvConfig();
  const r = await fetch(cfg.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`KV error: ${j.error || r.status}`);
  return j.result;
}

export async function get(key) {
  if (!kvConfig()) return mem.has(key) ? structuredClone(mem.get(key)) : null;
  const v = await cmd(['GET', key]);
  return v == null ? null : JSON.parse(v);
}

export async function set(key, value) {
  if (!kvConfig()) {
    mem.set(key, structuredClone(value));
    return;
  }
  await cmd(['SET', key, JSON.stringify(value)]);
}

export async function del(key) {
  if (!kvConfig()) {
    mem.delete(key);
    return;
  }
  await cmd(['DEL', key]);
}

export async function mget(keys) {
  if (!keys.length) return [];
  if (!kvConfig()) return keys.map((k) => (mem.has(k) ? structuredClone(mem.get(k)) : null));
  const res = await cmd(['MGET', ...keys]);
  return res.map((v) => (v == null ? null : JSON.parse(v)));
}

/** Test helper: wipe the in-memory store. */
export function _resetMemory() {
  mem.clear();
}
