import seedComplaints from './seed-data.js';
import { CATS, DEPARTMENTS } from './catalog.js';
import { hashPassword } from './auth.js';
import * as db from './db.js';

/** Demo accounts. Passwords are documented in CREDENTIALS.md. */
export const DEMO_USERS = [
  { id: 'u_admin', role: 'admin', name: 'Rubina Haider', title: 'Director, Citizen Services', username: 'admin', email: 'admin@shehriawaz.demo', password: 'Admin@123' },
  { id: 'u_mgr_swm', role: 'manager', name: 'Bilal Siddiqui', title: 'Manager, Solid Waste Management', deptId: 'swm', username: 'manager', email: 'manager@shehriawaz.demo', password: 'Manager@123' },
  { id: 'u_mgr_light', role: 'manager', name: 'Nadia Hussain', title: 'Manager, Street Lighting Cell', deptId: 'light', username: 'manager.lighting', email: 'nadia@shehriawaz.demo', password: 'Manager@123' },
  { id: 'u_mgr_works', role: 'manager', name: 'Asif Raza', title: 'Manager, Works & Services', deptId: 'works', username: 'manager.works', email: 'asif@shehriawaz.demo', password: 'Manager@123' },
  { id: 'u_mgr_water', role: 'manager', name: 'Zainab Malik', title: 'Manager, Water & Sewerage Board', deptId: 'water', username: 'manager.water', email: 'zainab@shehriawaz.demo', password: 'Manager@123' },
  { id: 'u_mgr_tmo', role: 'manager', name: 'Farhan Qazi', title: 'Manager, Town Municipal Office', deptId: 'tmo', username: 'manager.tmo', email: 'farhan@shehriawaz.demo', password: 'Manager@123' },
  { id: 'u_emp_kamran', role: 'employee', name: 'Kamran Ali', title: 'Field supervisor', deptId: 'swm', username: 'employee', email: 'employee@shehriawaz.demo', password: 'Employee@123' },
  { id: 'u_emp_omar', role: 'employee', name: 'Omar Farooqui', title: 'Electrician', deptId: 'light', username: 'omar', email: 'omar@shehriawaz.demo', password: 'Employee@123' },
  { id: 'u_emp_hina', role: 'employee', name: 'Hina Mirza', title: 'Road engineer', deptId: 'works', username: 'hina', email: 'hina@shehriawaz.demo', password: 'Employee@123' },
  { id: 'u_emp_imran', role: 'employee', name: 'Imran Qureshi', title: 'Sewer crew lead', deptId: 'water', username: 'imran', email: 'imran@shehriawaz.demo', password: 'Employee@123' },
  { id: 'u_emp_sana', role: 'employee', name: 'Sana Baloch', title: 'Sewer crew', deptId: 'water', username: 'sana', email: 'sana@shehriawaz.demo', password: 'Employee@123' },
  { id: 'u_emp_faisal', role: 'employee', name: 'Faisal Ahmed', title: 'Sewer crew', deptId: 'water', username: 'faisal', email: 'faisal@shehriawaz.demo', password: 'Employee@123' },
  { id: 'u_emp_tariq', role: 'employee', name: 'Tariq Mehmood', title: 'Sewer crew', deptId: 'water', username: 'tariq', email: 'tariq@shehriawaz.demo', password: 'Employee@123' },
  { id: 'u_emp_rashid', role: 'employee', name: 'Rashid Mehmood', title: 'Town inspector', deptId: 'tmo', username: 'rashid', email: 'rashid@shehriawaz.demo', password: 'Employee@123' },
  { id: 'u_client', role: 'client', name: 'Ayesha Khan', title: 'Citizen, Gulshan-e-Iqbal', username: 'client', email: 'client@shehriawaz.demo', password: 'Client@123' },
];

const EXTRA = [
  {
    id: 'KHI-2611-04820', catIdx: 5, title: 'Fallen branch blocking footpath', titleUr: 'گری ہوئی شاخ سے فٹ پاتھ بند', area: 'Bahadurabad Chowrangi', areaUr: 'بہادر آباد چورنگی',
    status: 'Assigned', sev: 'Medium', age: '1d', eta: 'Due in 2 days', etaUr: '2 دن میں', dept: 'Town Municipal Office', deptUr: 'ٹاؤن میونسپل آفس', assignee: 'Rashid Mehmood',
    supporters: 3, anon: false, desc: 'A large branch fell after last night\'s wind and blocks the footpath.', lat: 24.8845, lng: 67.0707, beforePhoto: 'seed/other-before.svg', afterPhoto: '', k: 3, mine: false,
    ups: [['Yesterday', ['Assigned to a town inspector.', 'ٹاؤن انسپکٹر کو تفویض۔']], ['Yesterday', ['Verified and routed.', 'تصدیق ہو کر بھیجی گئی۔']]],
  },
  {
    id: 'KHI-2611-04826', catIdx: 0, title: 'Garbage dumped beside school gate', titleUr: 'اسکول گیٹ کے پاس کچرا', area: 'Gulshan-e-Iqbal, Block 5', areaUr: 'گلشن اقبال، بلاک 5',
    status: 'Assigned', sev: 'High', age: '2h', eta: 'Due in 1 day', etaUr: '1 دن میں', dept: 'Solid Waste Management', deptUr: 'سالڈ ویسٹ مینجمنٹ', assignee: 'Kamran Ali',
    supporters: 4, anon: false, desc: 'A pile of rubbish is blocking the school entrance.', lat: 24.9204, lng: 67.0932, beforePhoto: 'seed/garbage-before.svg', afterPhoto: '', k: 3, mine: false,
    ups: [['Today', ['Assigned to a field supervisor.', 'فیلڈ سپروائزر کو تفویض۔']], ['Today', ['Verified and routed.', 'تصدیق ہو کر بھیجی گئی۔']]],
  },
  {
    id: 'KHI-2611-04811', catIdx: 5, title: 'Broken footpath slabs', titleUr: 'ٹوٹی ہوئی فٹ پاتھ', area: 'Saddar, near Zainab Market', areaUr: 'صدر، زینب مارکیٹ کے قریب',
    status: 'Pending', sev: 'Medium', age: '3h', eta: 'Due in 3 days', etaUr: '3 دن میں', dept: 'Town Municipal Office', deptUr: 'ٹاؤن میونسپل آفس', assignee: 'Unassigned',
    supporters: 1, anon: true, desc: 'Several slabs are loose and trip pedestrians.', lat: 24.8571, lng: 67.0273, beforePhoto: 'seed/other-before.svg', afterPhoto: '', k: 2, mine: false,
    ups: [['Today', ['Complaint submitted and routed to Town Municipal Office.', 'شکایت جمع ہو کر ٹاؤن میونسپل آفس کو بھیجی گئی۔']]],
  },
];

const EMP_BY_NAME = Object.fromEntries(DEMO_USERS.filter((u) => u.role === 'employee').map((u) => [u.name, u]));
const MGR_BY_DEPT = Object.fromEntries(DEMO_USERS.filter((u) => u.role === 'manager').map((u) => [u.deptId, u]));

function ageMs(age) {
  const m = /^(\d+)\s*(h|d|w)/i.exec(age || '');
  if (!m) return 3600_000;
  return Number(m[1]) * { h: 3600_000, d: 86400_000, w: 604800_000 }[m[2].toLowerCase()];
}

const deptIdOf = (catIdx) => CATS[catIdx]?.dept ?? 'tmo';

/** Karachi-local "11 Dec" / "11 Dec, 21:40" helpers. */
export function when(d, withTime = true) {
  const o = { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short' };
  const date = d.toLocaleDateString('en-GB', o);
  if (!withTime) return date;
  return `${date}, ${d.toLocaleTimeString('en-GB', { timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit' })}`;
}

export function buildSeedComplaints(now = Date.now()) {
  return [...seedComplaints, ...EXTRA].map((s) => {
    const createdAt = new Date(now - ageMs(s.age)).toISOString();
    const deptId = deptIdOf(s.catIdx);
    const emp = EMP_BY_NAME[s.assignee];
    const done = s.status === 'Verification' || s.status === 'Resolved';
    const cat = CATS[s.catIdx];
    return {
      ...s,
      createdAt,
      updatedAt: createdAt,
      ownerId: s.mine ? 'u_client' : 'u_seed',
      ownerName: s.mine ? 'Ayesha Khan' : 'Resident',
      deptId,
      assigneeId: emp ? emp.id : '',
      managerId: MGR_BY_DEPT[deptId]?.id || '',
      status: s.status,
      reopenCount: 0,
      seeded: true,
      ai: {
        category: cat.key, catIdx: s.catIdx, confidence: 0.9 + ((s.k * 7) % 9) / 100, summary: `Photo shows: ${s.title.toLowerCase()}.`,
        severity: s.sev, deptId, dept: s.dept, source: 'seed', overridden: false,
      },
      resolution: done ? { note: 'Site cleared and the problem fixed.', afterPhoto: s.afterPhoto, by: emp?.name || 'Field crew', at: createdAt } : null,
      verdict: s.status === 'Resolved' ? 'ok' : s.verdict,
      log: [{ at: createdAt, actor: { name: s.mine ? 'Ayesha Khan' : 'Resident', role: 'client' }, action: 'submitted', note: '' }],
    };
  });
}

export async function ensureSeed() {
  if (await db.get('meta:seeded:v1')) return;
  const ids = [];
  for (const u of DEMO_USERS) {
    const { password, ...rest } = u;
    await db.set(`user:${u.id}`, { ...rest, passHash: hashPassword(password, `demo-${u.id}`), createdAt: new Date().toISOString() });
    ids.push(u.id);
  }
  await db.set('users:index', ids);
  await writeComplaints();
  await db.set('meta:seeded:v1', true);
}

async function writeComplaints() {
  const list = buildSeedComplaints();
  for (const c of list) await db.set(`complaint:${c.id}`, c);
  await db.set('complaints:index', list.map((c) => c.id));
  await db.set('outbox', []);
}

/** Admin "reset demo": restore the original complaints, keep registered users. */
export async function resetDemo() {
  const idx = (await db.get('complaints:index')) || [];
  for (const id of idx) {
    await db.del(`complaint:${id}`);
    await db.del(`photo:${id}:before`);
    await db.del(`photo:${id}:after`);
  }
  await writeComplaints();
}

export { DEPARTMENTS };
