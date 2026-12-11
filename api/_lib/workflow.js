import * as db from './db.js';
import { CATS, DEPARTMENTS, dept as deptOf } from './catalog.js';
import { when } from './seed.js';
import { analyze } from './ai.js';
import { buildEmail } from './emails.js';
import { smtpConfig, sendSmtp } from './smtp.js';
import { HttpError } from './http.js';
import { hashPassword } from './auth.js';

const UR_MONTHS = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];
const urDate = (d) => {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'numeric' }).formatToParts(d);
  const day = p.find((x) => x.type === 'day').value;
  const mon = Number(p.find((x) => x.type === 'month').value);
  return `${day} ${UR_MONTHS[mon - 1]}`;
};

export const ACTIVE = ['Assigned', 'In progress', 'Overdue'];

/* ---------- storage helpers ---------- */
export async function listUsers() {
  const ids = (await db.get('users:index')) || [];
  return (await db.mget(ids.map((i) => `user:${i}`))).filter(Boolean);
}
export const getUser = (id) => db.get(`user:${id}`);
export const publicUser = (u) => ({ id: u.id, role: u.role, name: u.name, title: u.title || '', username: u.username, email: u.email, deptId: u.deptId || null, dept: u.deptId ? deptOf(u.deptId)?.en : null });

export async function findUserByLogin(login) {
  const l = String(login || '').trim().toLowerCase();
  return (await listUsers()).find((u) => u.username.toLowerCase() === l || u.email.toLowerCase() === l) || null;
}

export async function listComplaintsRaw() {
  const ids = (await db.get('complaints:index')) || [];
  return (await db.mget(ids.map((i) => `complaint:${i}`))).filter(Boolean);
}
export const getComplaint = (id) => db.get(`complaint:${id}`);
async function saveComplaint(c) {
  c.updatedAt = new Date().toISOString();
  await db.set(`complaint:${c.id}`, c);
}

async function savePhoto(id, kind, dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl) return '';
  if (!/^data:image\/(jpeg|png|webp|gif);base64,/i.test(dataUrl)) return '';
  if (dataUrl.length > 2_500_000) throw new HttpError(413, 'Photo is too large');
  await db.set(`photo:${id}:${kind}`, dataUrl);
  return `/api/photos/${id}/${kind}`;
}

/* ---------- views ---------- */
function ageLabel(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  const h = ms / 3600_000;
  if (h < 1) return 'Just now';
  if (h < 24) return `${Math.floor(h)}h`;
  return `${Math.floor(h / 24)}d`;
}

export function inScope(actor, c) {
  if (actor.role === 'admin' || actor.role === 'client') return true;
  if (actor.role === 'manager') return c.deptId === actor.deptId;
  if (actor.role === 'employee') return c.assigneeId === actor.id;
  return false;
}

export function toView(c, actor) {
  const d = deptOf(c.deptId);
  const staff = actor.role !== 'client';
  const { ownerId, ownerName, managerId, log, supportersIds, ...rest } = c;
  const v = {
    ...rest,
    dept: d.en,
    deptUr: d.ur,
    age: ageLabel(c.createdAt),
    mine: actor.role === 'client' && ownerId === actor.id,
    supportedByMe: (supportersIds || []).includes(actor.id),
  };
  if (staff) {
    v.reporter = c.anon ? 'Anonymous' : ownerName;
    v.managerId = managerId;
    v.log = log || [];
  }
  return v;
}

/* ---------- notifications ---------- */
async function managersOf(deptId) {
  return (await listUsers()).filter((u) => u.role === 'manager' && u.deptId === deptId);
}
async function admins() {
  return (await listUsers()).filter((u) => u.role === 'admin');
}

function recipient(user) {
  const redirect = process.env.DEMO_NOTIFY_EMAIL;
  if (redirect && /@shehriawaz\.demo$/i.test(user.email)) return { to: redirect, redirected: user.email };
  return { to: user.email, redirected: null };
}

/** Sends each email, records every attempt in the outbox, and never throws. */
export async function notify(items) {
  const cfg = smtpConfig();
  const results = await Promise.all(
    items
      .filter((i) => i.user?.email && !/^u_seed$/.test(i.user.id))
      .map(async (i) => {
        const mail = buildEmail(i.event, { c: i.c, user: i.user, actor: i.actor, note: i.note });
        const { to, redirected } = recipient(i.user);
        const text = redirected ? `${mail.text}\n\n(Demo: intended for ${redirected})` : mail.text;
        const entry = { id: `m_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString(), to, toName: i.user.name, event: i.event, complaintId: i.c?.id || '', subject: mail.subject, status: 'not-configured', error: '' };
        if (cfg) {
          try {
            await sendSmtp(cfg, { to, subject: mail.subject, text, html: mail.html });
            entry.status = 'sent';
          } catch (e) {
            entry.status = 'failed';
            entry.error = String(e.message || e).slice(0, 200);
          }
        }
        return entry;
      }),
  );
  if (results.length) {
    const box = (await db.get('outbox')) || [];
    await db.set('outbox', [...results, ...box].slice(0, 100));
  }
  return results;
}

/* ---------- timeline ---------- */
function note(c, actor, action, en, ur, internal = '') {
  const now = new Date();
  c.ups = [[when(now), [en, ur]], ...c.ups];
  c.log = [...(c.log || []), { at: now.toISOString(), actor: { id: actor.id, name: actor.name, role: actor.role }, action, note: internal }];
}

const mustManage = (actor, c) => {
  if (actor.role === 'admin') return;
  if (actor.role === 'manager' && actor.deptId === c.deptId) return;
  throw new HttpError(403, 'Only the department manager or admin can do this');
};

async function load(id) {
  const c = await getComplaint(id);
  if (!c) throw new HttpError(404, 'Complaint not found');
  return c;
}

/* ---------- registration ---------- */
export async function registerClient({ name, email, password, phone }) {
  name = String(name || '').trim();
  email = String(email || '').trim().toLowerCase();
  if (name.length < 2) throw new HttpError(400, 'Please enter your name');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Please enter a valid email address');
  if (String(password || '').length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
  if (await findUserByLogin(email)) throw new HttpError(409, 'An account with this email already exists');
  const id = `u_${Math.random().toString(36).slice(2, 10)}`;
  const user = { id, role: 'client', name, title: 'Citizen', username: email, email, phone: String(phone || '').slice(0, 20), passHash: hashPassword(password), createdAt: new Date().toISOString() };
  await db.set(`user:${id}`, user);
  await db.set('users:index', [...((await db.get('users:index')) || []), id]);
  const mail = await notify([{ event: 'registered', user }]);
  return { user, mail };
}

/* ---------- complaint operations ---------- */
const clampNum = (v, lo, hi) => (Number.isFinite(Number(v)) && Number(v) >= lo && Number(v) <= hi ? Number(v) : null);

export async function createComplaint(actor, body) {
  if (actor.role !== 'client') throw new HttpError(403, 'Only citizens can raise complaints');
  const lat = clampNum(body.lat, -90, 90);
  const lng = clampNum(body.lng, -180, 180);
  if (lat == null || lng == null) throw new HttpError(400, 'A location is required');
  const area = String(body.area || '').trim().slice(0, 120) || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

  let ai = null;
  const given = body.ai && typeof body.ai === 'object' ? body.ai : null;
  if (given && CATS.some((c) => c.key === given.category)) {
    const idx = CATS.findIndex((c) => c.key === given.category);
    ai = { category: given.category, catIdx: idx, confidence: Math.max(0, Math.min(1, Number(given.confidence) || 0)), summary: String(given.summary || '').slice(0, 300), severity: ['Low', 'Medium', 'High', 'Critical'].includes(given.severity) ? given.severity : 'Medium', deptId: CATS[idx].dept, dept: deptOf(CATS[idx].dept).en, source: ['gemini', 'keyword-fallback'].includes(given.source) ? given.source : 'keyword-fallback' };
  } else if (body.photo && body.catIdx == null) {
    ai = await analyze({ image: body.photo, hint: body.desc || '' });
  }
  let catIdx = Number.isInteger(body.catIdx) && body.catIdx >= 0 && body.catIdx < CATS.length ? body.catIdx : ai ? ai.catIdx : 5;
  if (ai) ai.overridden = ai.catIdx !== catIdx;

  const now = new Date();
  const yymm = String(now.getFullYear()).slice(2) + String(now.getMonth() + 1).padStart(2, '0');
  const used = new Set((await db.get('complaints:index')) || []);
  let id;
  do id = `KHI-${yymm}-${String(Math.floor(10000 + Math.random() * 89999))}`;
  while (used.has(id));

  const cat = CATS[catIdx];
  const d = deptOf(cat.dept);
  const due = new Date(now.getTime() + 3 * 86400000);
  const mgrs = await managersOf(d.id);
  const before = await savePhoto(id, 'before', body.photo);
  const c = {
    id, catIdx, title: cat.en, titleUr: cat.ur, area, areaUr: area, status: 'Pending',
    sev: ai?.severity || (catIdx === 4 ? 'Critical' : 'High'), age: 'Just now', date: when(now, false), dateUr: urDate(now),
    eta: `Due ${when(due, false)}`, etaUr: `${urDate(due)} تک`, etaDate: due.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', year: 'numeric' }),
    dept: d.en, deptUr: d.ur, deptId: d.id, assignee: 'Unassigned', assigneeId: '', managerId: mgrs[0]?.id || '', supporters: 1, supportersIds: [actor.id],
    anon: !!body.anon, desc: String(body.desc || '').slice(0, 500), lat, lng, beforePhoto: before, afterPhoto: '', k: 2,
    ownerId: actor.id, ownerName: actor.name, createdAt: now.toISOString(), updatedAt: now.toISOString(), reopenCount: 0, ai, resolution: null, ups: [], log: [],
  };
  note(c, actor, 'submitted', 'Photo and GPS verified.', 'تصویر اور جی پی ایس تصدیق شدہ۔');
  c.ups = [[when(now), [`Complaint submitted and routed to ${d.en}.`, `شکایت جمع ہو کر ${d.ur} کو بھیجی گئی۔`]], ...c.ups];
  await db.set(`complaint:${id}`, c);
  await db.set('complaints:index', [id, ...((await db.get('complaints:index')) || [])]);
  const owner = await getUser(actor.id);
  const mail = await notify([{ event: 'submitted', c, user: owner }, ...mgrs.map((m) => ({ event: 'submitted-staff', c, user: m }))]);
  return { complaint: c, mail };
}

export async function assign(actor, id, body) {
  const c = await load(id);
  mustManage(actor, c);
  if (!['Pending', 'Reopened', ...ACTIVE].includes(c.status)) throw new HttpError(409, `A ${c.status} complaint cannot be reassigned`);
  const emp = await getUser(String(body.employeeId || ''));
  if (!emp || emp.role !== 'employee') throw new HttpError(400, 'Choose an employee');
  if (emp.deptId !== c.deptId) throw new HttpError(400, `${emp.name} works in another department`);
  const days = Math.max(1, Math.min(30, Number(body.dueDays) || 3));
  const due = new Date(Date.now() + days * 86400000);
  const instructions = String(body.note || '').slice(0, 400);
  c.status = 'Assigned';
  c.assignee = emp.name;
  c.assigneeId = emp.id;
  c.managerId = actor.role === 'manager' ? actor.id : c.managerId;
  c.siteNote = String(body.site || '').slice(0, 200);
  c.eta = `Due ${when(due, false)}`;
  c.etaUr = `${urDate(due)} تک`;
  c.etaDate = due.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', year: 'numeric' });
  c.resolution = null;
  delete c.verdict;
  note(c, actor, 'assigned', `Assigned to ${emp.name}.`, `${emp.name} کو تفویض۔`, `${instructions}${c.siteNote ? ` | Site: ${c.siteNote}` : ''}`);
  await saveComplaint(c);
  const owner = await getUser(c.ownerId);
  const mail = await notify([...(owner ? [{ event: 'assigned', c, user: owner, note: instructions }] : []), { event: 'assigned-staff', c, user: emp, actor, note: `${instructions}${c.siteNote ? ` (Site: ${c.siteNote})` : ''}`.trim() }]);
  return { complaint: c, mail };
}

export async function route(actor, id, body) {
  const c = await load(id);
  mustManage(actor, c);
  if (!['Pending', 'Reopened', ...ACTIVE].includes(c.status)) throw new HttpError(409, `A ${c.status} complaint cannot be re-routed`);
  const idx = Number(body.catIdx);
  if (!Number.isInteger(idx) || idx < 0 || idx >= CATS.length) throw new HttpError(400, 'Choose a category');
  const d = deptOf(CATS[idx].dept);
  const mgrs = await managersOf(d.id);
  c.catIdx = idx;
  c.deptId = d.id;
  c.dept = d.en;
  c.title = CATS[idx].en;
  c.titleUr = CATS[idx].ur;
  c.assignee = 'Unassigned';
  c.assigneeId = '';
  c.status = 'Pending';
  c.managerId = mgrs[0]?.id || '';
  delete c.verdict;
  if (c.ai) c.ai.overridden = c.ai.catIdx !== idx;
  note(c, actor, 'rerouted', `Re-routed to ${d.en}.`, `${d.ur} کو منتقل کی گئی۔`, `Category changed to ${CATS[idx].en}`);
  await saveComplaint(c);
  const mail = await notify(mgrs.map((m) => ({ event: 'submitted-staff', c, user: m })));
  return { complaint: c, mail };
}

export async function start(actor, id) {
  const c = await load(id);
  if (actor.role !== 'employee' || c.assigneeId !== actor.id) throw new HttpError(403, 'This complaint is not assigned to you');
  if (!['Assigned', 'Overdue'].includes(c.status)) throw new HttpError(409, `Cannot start work on a ${c.status} complaint`);
  c.status = 'In progress';
  note(c, actor, 'started', 'Crew is on site and working.', 'عملہ موقع پر کام کر رہا ہے۔');
  await saveComplaint(c);
  return { complaint: c, mail: [] };
}

export async function resolve(actor, id, body) {
  const c = await load(id);
  if (actor.role !== 'employee' || c.assigneeId !== actor.id) throw new HttpError(403, 'This complaint is not assigned to you');
  if (!ACTIVE.includes(c.status)) throw new HttpError(409, `Cannot resolve a ${c.status} complaint`);
  const text = String(body.note || '').trim();
  if (text.length < 3) throw new HttpError(400, 'Describe what was done');
  const after = await savePhoto(id, 'after', body.photo);
  c.status = 'Verification';
  c.resolution = { note: text.slice(0, 500), afterPhoto: after, by: actor.name, at: new Date().toISOString() };
  if (after) c.afterPhoto = after;
  c.eta = 'Done, awaiting you';
  c.etaUr = 'حل ہو گیا، تصدیق درکار';
  delete c.verdict;
  note(c, actor, 'resolved', after ? 'Crew fixed the problem and uploaded an after photo.' : 'Crew reports the problem is fixed.', after ? 'عملے نے مسئلہ حل کر کے بعد کی تصویر اپ لوڈ کی۔' : 'عملے کے مطابق مسئلہ حل ہو گیا۔', text);
  await saveComplaint(c);
  const owner = await getUser(c.ownerId);
  const staff = [...(await managersOf(c.deptId)), ...(await admins())];
  const mail = await notify([...(owner ? [{ event: 'resolved', c, user: owner }] : []), ...staff.map((u) => ({ event: 'resolved-staff', c, user: u, actor }))]);
  return { complaint: c, mail };
}

export async function returnWork(actor, id, body) {
  const c = await load(id);
  mustManage(actor, c);
  if (c.status !== 'Verification' || c.verdict) throw new HttpError(409, 'Only work awaiting the citizen can be sent back');
  const reason = String(body.note || '').trim();
  if (reason.length < 3) throw new HttpError(400, 'Tell the employee what is missing');
  c.status = 'In progress';
  c.eta = 'Rework requested';
  c.etaUr = 'دوبارہ کام کی ہدایت';
  note(c, actor, 'returned', 'Manager reviewed the work and asked the crew to redo it.', 'منیجر نے جائزے کے بعد دوبارہ کام کی ہدایت کی۔', reason);
  await saveComplaint(c);
  const emp = await getUser(c.assigneeId);
  const mail = emp ? await notify([{ event: 'returned', c, user: emp, actor, note: reason }]) : [];
  return { complaint: c, mail };
}

export async function verify(actor, id, body) {
  const c = await load(id);
  if (actor.role !== 'client' || c.ownerId !== actor.id) throw new HttpError(403, 'Only the citizen who reported this can confirm it');
  if (c.status !== 'Verification' || c.verdict) throw new HttpError(409, 'There is nothing to confirm right now');
  const fixed = body.fixed === true;
  const owner = await getUser(c.ownerId);
  const staff = [...(await managersOf(c.deptId)), ...(await admins())];
  const emp = c.assigneeId ? await getUser(c.assigneeId) : null;
  let items;
  if (fixed) {
    c.status = 'Resolved';
    c.verdict = 'ok';
    c.eta = 'Closed';
    c.etaUr = 'بند';
    note(c, actor, 'closed', 'Resident confirmed the fix. Complaint closed.', 'شہری نے حل کی تصدیق کی۔ شکایت بند۔');
    items = [{ event: 'closed', c, user: owner }, ...[...staff, ...(emp ? [emp] : [])].map((u) => ({ event: 'closed-staff', c, user: u }))];
  } else {
    c.status = 'Reopened';
    c.verdict = 'no';
    c.reopenCount = (c.reopenCount || 0) + 1;
    c.eta = 'Reopened, escalated';
    c.etaUr = 'دوبارہ کھولی گئی';
    note(c, actor, 'rejected', 'Resident says it is not fixed. Reopened and escalated.', 'شہری کے مطابق حل نہیں ہوا۔ دوبارہ کھولی گئی۔');
    items = [{ event: 'reopened', c, user: owner }, ...[...staff, ...(emp ? [emp] : [])].map((u) => ({ event: 'rejected', c, user: u }))];
  }
  await saveComplaint(c);
  const mail = await notify(items);
  return { complaint: c, mail };
}

export async function support(actor, id) {
  const c = await load(id);
  if (actor.role !== 'client') throw new HttpError(403, 'Only citizens can add support');
  c.supportersIds = c.supportersIds || [];
  if (!c.supportersIds.includes(actor.id)) {
    c.supportersIds.push(actor.id);
    c.supporters = (c.supporters || 1) + 1;
    await saveComplaint(c);
  }
  return { complaint: c, mail: [] };
}

/* ---------- reporting ---------- */
export async function listFor(actor) {
  return (await listComplaintsRaw()).filter((c) => inScope(actor, c)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

const bucket = (c) => (c.status === 'Reopened' || c.verdict === 'no' ? 'reopened' : c.status === 'Pending' ? 'pending' : c.status === 'Verification' ? 'verification' : c.status === 'Resolved' ? 'resolved' : 'active');

export async function stats(actor) {
  const list = await listFor(actor);
  const byStatus = {};
  const byBucket = { pending: 0, active: 0, verification: 0, resolved: 0, reopened: 0 };
  const byDept = {};
  for (const c of list) {
    byStatus[c.status] = (byStatus[c.status] || 0) + 1;
    byBucket[bucket(c)]++;
    byDept[c.deptId] = (byDept[c.deptId] || 0) + 1;
  }
  const ai = list.filter((c) => c.ai && c.ai.source !== 'seed');
  return { total: list.length, byStatus, byBucket, byDept, ai: { analysed: ai.length, agreed: ai.filter((c) => !c.ai.overridden).length } };
}

export async function org(actor) {
  const users = await listUsers();
  const list = await listComplaintsRaw();
  const depts = DEPARTMENTS.filter((d) => actor.role === 'admin' || d.id === actor.deptId);
  return depts.map((d) => {
    const mine = list.filter((c) => c.deptId === d.id);
    const count = (fn) => mine.filter(fn).length;
    return {
      id: d.id, name: d.en, nameUr: d.ur,
      managers: users.filter((u) => u.role === 'manager' && u.deptId === d.id).map(publicUser),
      employees: users.filter((u) => u.role === 'employee' && u.deptId === d.id).map((e) => ({ ...publicUser(e), open: mine.filter((c) => c.assigneeId === e.id && ACTIVE.includes(c.status)).length, awaiting: mine.filter((c) => c.assigneeId === e.id && c.status === 'Verification').length, closed: mine.filter((c) => c.assigneeId === e.id && c.status === 'Resolved').length })),
      counts: { total: mine.length, pending: count((c) => bucket(c) === 'pending'), active: count((c) => bucket(c) === 'active'), verification: count((c) => bucket(c) === 'verification'), resolved: count((c) => bucket(c) === 'resolved'), reopened: count((c) => bucket(c) === 'reopened') },
    };
  });
}
