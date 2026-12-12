import * as db from './db.js';
import { storageKind } from './db.js';
import { signToken, verifyToken, verifyPassword, usingDefaultSecret, sessionKey } from './auth.js';
import { HttpError, readBody, send } from './http.js';
import { ensureSeed, resetDemo } from './seed.js';
import { analyze, aiMode } from './ai.js';
import { smtpConfig } from './smtp.js';
import { DEPARTMENTS, CATS } from './catalog.js';
import * as wf from './workflow.js';

let seeded = false;

async function authenticate(req, required = true) {
  const h = req.headers.authorization || '';
  const p = verifyToken(h.startsWith('Bearer ') ? h.slice(7) : '');
  if (!p) {
    if (required) throw new HttpError(401, 'Please sign in');
    return null;
  }
  const u = await wf.getUser(p.uid);
  if (!u) throw new HttpError(401, 'Account no longer exists');
  return u;
}

const need = (u, ...roles) => {
  if (!roles.includes(u.role)) throw new HttpError(403, 'You do not have access to this');
};

const outView = (actor, r) => ({ complaint: wf.toView(r.complaint, actor), email: summariseMail(r.mail) });
const summariseMail = (m = []) => ({ sent: m.filter((x) => x.status === 'sent').length, failed: m.filter((x) => x.status === 'failed').length, notConfigured: m.filter((x) => x.status === 'not-configured').length, total: m.length });

export async function route(req, res) {
  const url = new URL(req.url, 'http://local');
  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const method = req.method;
  const [a, b, c, d] = parts;

  if (!seeded) {
    await ensureSeed();
    seeded = true;
  }

  if (a === 'health' && method === 'GET') {
    return send(res, 200, { ok: true, storage: storageKind(), email: !!smtpConfig(), ai: aiMode(), maps: !!process.env.GOOGLE_MAPS_API_KEY, defaultSecret: usingDefaultSecret(), sessions: sessionKey(), time: new Date().toISOString() });
  }
  if (a === 'config' && method === 'GET') {
    return send(res, 200, { mapsKey: process.env.GOOGLE_MAPS_API_KEY || '', ai: aiMode(), email: !!smtpConfig(), storage: storageKind(), departments: DEPARTMENTS, categories: CATS.map(({ key, en, ur, dept }) => ({ key, en, ur, dept })) });
  }

  if (a === 'photos' && method === 'GET' && b && c) {
    const data = await db.get(`photo:${b}:${c}`);
    if (!data) throw new HttpError(404, 'No photo');
    const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(data);
    if (!m) throw new HttpError(404, 'No photo');
    return send(res, 200, Buffer.from(m[2], 'base64'), { 'Content-Type': m[1], 'Cache-Control': 'public, max-age=3600' });
  }

  if (a === 'auth') {
    if (b === 'register' && method === 'POST') {
      const body = await readBody(req);
      const { user, mail } = await wf.registerClient(body);
      return send(res, 201, { token: signToken({ uid: user.id }), user: wf.publicUser(user), email: summariseMail(mail) });
    }
    if (b === 'login' && method === 'POST') {
      const body = await readBody(req);
      const u = await wf.findUserByLogin(body.username || body.email);
      if (!u || !verifyPassword(String(body.password || ''), u.passHash)) throw new HttpError(401, 'Wrong username or password');
      return send(res, 200, { token: signToken({ uid: u.id }), user: wf.publicUser(u) });
    }
    throw new HttpError(404, 'Not found');
  }

  const me = await authenticate(req);

  if (a === 'me' && method === 'GET') return send(res, 200, { user: wf.publicUser(me) });

  if (a === 'ai' && b === 'analyze' && method === 'POST') {
    const body = await readBody(req);
    return send(res, 200, { ai: await analyze({ image: body.image, hint: body.hint || '', filename: body.filename || '' }) });
  }

  if (a === 'complaints') {
    if (!b && method === 'GET') {
      const list = await wf.listFor(me);
      return send(res, 200, { complaints: list.map((x) => wf.toView(x, me)) });
    }
    if (!b && method === 'POST') {
      const r = await wf.createComplaint(me, await readBody(req));
      return send(res, 201, outView(me, r));
    }
    if (b && !c && method === 'GET') {
      const x = await wf.getComplaint(b);
      if (!x || !wf.inScope(me, x)) throw new HttpError(404, 'Complaint not found');
      return send(res, 200, { complaint: wf.toView(x, me) });
    }
    if (b && c && method === 'POST') {
      const body = await readBody(req);
      const ops = {
        assign: () => (need(me, 'manager', 'admin'), wf.assign(me, b, body)),
        route: () => (need(me, 'manager', 'admin'), wf.route(me, b, body)),
        return: () => (need(me, 'manager', 'admin'), wf.returnWork(me, b, body)),
        start: () => wf.start(me, b),
        resolve: () => wf.resolve(me, b, body),
        verify: () => wf.verify(me, b, body),
        support: () => wf.support(me, b),
      };
      if (!ops[c]) throw new HttpError(404, 'Unknown action');
      return send(res, 200, outView(me, await ops[c]()));
    }
  }

  if (a === 'stats' && method === 'GET') {
    need(me, 'manager', 'admin', 'employee');
    return send(res, 200, await wf.stats(me));
  }
  if (a === 'org' && method === 'GET') {
    need(me, 'manager', 'admin');
    return send(res, 200, { departments: await wf.org(me) });
  }
  if (a === 'employees' && method === 'GET') {
    need(me, 'manager', 'admin');
    const users = (await wf.listUsers()).filter((u) => u.role === 'employee' && (me.role === 'admin' || u.deptId === me.deptId));
    return send(res, 200, { employees: users.map(wf.publicUser) });
  }
  if (a === 'emails' && method === 'GET') {
    need(me, 'admin');
    return send(res, 200, { smtp: !!smtpConfig(), emails: (await db.get('outbox')) || [] });
  }
  if (a === 'demo' && b === 'reset' && method === 'POST') {
    need(me, 'admin');
    await resetDemo();
    return send(res, 200, { ok: true });
  }
  throw new HttpError(404, 'Not found');
}

export async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return send(res, 204, {});
  try {
    await route(req, res);
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message });
    console.error(e);
    send(res, 500, { error: 'Something went wrong. Please try again.' });
  }
}
