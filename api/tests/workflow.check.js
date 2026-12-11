// Run with: node --test api/tests/
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';

let api, smtp, gemini, base;
const mails = [];
const geminiCalls = [];

function startSmtp() {
  return new Promise((resolve) => {
    const server = net.createServer((sock) => {
      let mode = 'cmd';
      let data = '';
      let msg = { from: '', to: '', raw: '' };
      sock.write('220 mock ESMTP\r\n');
      let buf = '';
      sock.on('data', (d) => {
        buf += d.toString();
        let i;
        while ((i = buf.indexOf('\r\n')) >= 0) {
          const line = buf.slice(0, i);
          buf = buf.slice(i + 2);
          if (mode === 'data') {
            if (line === '.') {
              mails.push({ ...msg, raw: data });
              data = '';
              mode = 'cmd';
              sock.write('250 queued\r\n');
            } else data += line + '\n';
            continue;
          }
          if (/^EHLO/i.test(line)) sock.write('250-mock\r\n250-AUTH PLAIN LOGIN\r\n250 8BITMIME\r\n');
          else if (/^AUTH PLAIN/i.test(line)) {
            const [, user, pass] = Buffer.from(line.split(' ')[2], 'base64').toString().split('\0');
            sock.write(user === 'mailer' && pass === 'secret' ? '235 ok\r\n' : '535 bad\r\n');
          } else if (/^MAIL FROM/i.test(line)) { msg = { from: line, to: '', raw: '' }; sock.write('250 ok\r\n'); }
          else if (/^RCPT TO/i.test(line)) { msg.to = line; sock.write('250 ok\r\n'); }
          else if (/^DATA/i.test(line)) { mode = 'data'; sock.write('354 go\r\n'); }
          else if (/^QUIT/i.test(line)) { sock.write('221 bye\r\n'); sock.end(); }
          else sock.write('250 ok\r\n');
        }
      });
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function startGemini() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      let b = '';
      for await (const c of req) b += c;
      geminiCalls.push({ url: req.url, key: req.headers['x-goog-api-key'], body: JSON.parse(b) });
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ category: 'streetlight', confidence: 0.93, summary: 'A street lamp pole with the lamp head dark.', severity: 'High' }) }] } }] }));
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const PHOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

async function call(method, path, body, token) {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, body: ct.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()), headers: r.headers };
}
const login = async (username, password) => (await call('POST', '/api/auth/login', { username, password })).body.token;

before(async () => {
  smtp = await startSmtp();
  gemini = await startGemini();
  process.env.SMTP_HOST = '127.0.0.1';
  process.env.SMTP_PORT = String(smtp.address().port);
  process.env.SMTP_USER = 'mailer';
  process.env.SMTP_PASS = 'secret';
  process.env.SMTP_FROM = 'Shehri Awaz <no-reply@shehriawaz.pk>';
  process.env.SMTP_STARTTLS = 'false';
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_BASE_URL = `http://127.0.0.1:${gemini.address().port}`;
  process.env.DEMO_NOTIFY_EMAIL = 'presenter@example.com';
  const { handler } = await import('../_lib/router.js');
  api = http.createServer((req, res) => handler(req, res));
  await new Promise((r) => api.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${api.address().port}`;
});

after(() => {
  api.close();
  smtp.close();
  gemini.close();
});

const decode = (m) => {
  const parts = [...m.raw.matchAll(/Content-Transfer-Encoding: base64\n\n([\s\S]*?)\n--/g)].map((x) => Buffer.from(x[1].replace(/\n/g, ''), 'base64').toString('utf8'));
  return { subject: (m.raw.match(/^Subject: (.*)$/m) || [])[1], text: parts[0] || '' };
};

test('health, config and demo logins', async () => {
  const h = await call('GET', '/api/health');
  assert.equal(h.body.ok, true);
  assert.equal(h.body.email, true);
  for (const [u, p, role] of [['client', 'Client@123', 'client'], ['manager', 'Manager@123', 'manager'], ['admin', 'Admin@123', 'admin'], ['employee', 'Employee@123', 'employee']]) {
    const r = await call('POST', '/api/auth/login', { username: u, password: p });
    assert.equal(r.status, 200, u);
    assert.equal(r.body.user.role, role);
  }
  assert.equal((await call('POST', '/api/auth/login', { username: 'client', password: 'nope' })).status, 401);
  assert.equal((await call('GET', '/api/complaints')).status, 401);
});

test('registration creates a client and sends a welcome email', async () => {
  const before = mails.length;
  const r = await call('POST', '/api/auth/register', { name: 'Test Citizen', email: 'Test.Citizen@example.com', password: 'longenough1' });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.role, 'client');
  assert.equal(r.body.email.sent, 1);
  assert.equal(mails.length, before + 1);
  assert.match(decode(mails.at(-1)).subject, /Welcome/);
  assert.ok(mails.at(-1).to.includes('test.citizen@example.com'));
  assert.equal((await call('POST', '/api/auth/register', { name: 'Dup', email: 'test.citizen@example.com', password: 'longenough1' })).status, 409);
  assert.equal((await call('POST', '/api/auth/register', { name: 'X', email: 'bad', password: 'longenough1' })).status, 400);
  const again = await call('POST', '/api/auth/login', { username: 'test.citizen@example.com', password: 'longenough1' });
  assert.equal(again.status, 200);
});

test('AI analysis uses Gemini and returns a routed department', async () => {
  const t = await login('client', 'Client@123');
  const r = await call('POST', '/api/ai/analyze', { image: PHOTO, hint: '' }, t);
  assert.equal(r.status, 200);
  assert.equal(r.body.ai.category, 'streetlight');
  assert.equal(r.body.ai.dept, 'Street Lighting Cell');
  assert.equal(r.body.ai.source, 'gemini');
  assert.equal(geminiCalls.at(-1).key, 'test-key');
  assert.ok(geminiCalls.at(-1).body.contents[0].parts[1].inline_data.data.length > 10);
});

test('full workflow: report, assign, resolve, reject, reopen, reassign, resolve, confirm', async () => {
  const client = await login('client', 'Client@123');
  const mgr = await login('manager.lighting', 'Manager@123');
  const otherMgr = await login('manager', 'Manager@123');
  const emp = await login('omar', 'Employee@123');
  const admin = await login('admin', 'Admin@123');
  const start = mails.length;

  // 1-2. Client raises a complaint; AI identifies it
  const created = await call('POST', '/api/complaints', { photo: PHOTO, lat: 24.9, lng: 67.05, area: 'Test Road, PECHS', anon: false }, client);
  assert.equal(created.status, 201);
  const c = created.body.complaint;
  assert.match(c.id, /^KHI-\d{4}-\d{5}$/);
  assert.equal(c.deptId, 'light');
  assert.equal(c.catIdx, 2);
  assert.equal(c.ai.source, 'gemini');
  assert.equal(c.mine, true);
  assert.equal(c.status, 'Pending');
  assert.ok(c.beforePhoto.startsWith('/api/photos/'));
  const photo = await call('GET', c.beforePhoto);
  assert.equal(photo.status, 200);
  assert.equal(photo.headers.get('content-type'), 'image/jpeg');

  // 3. visible to the right manager only
  const mList = (await call('GET', '/api/complaints', null, mgr)).body.complaints;
  assert.ok(mList.find((x) => x.id === c.id));
  const oList = (await call('GET', '/api/complaints', null, otherMgr)).body.complaints;
  assert.ok(!oList.find((x) => x.id === c.id));
  assert.equal((await call('POST', `/api/complaints/${c.id}/assign`, { employeeId: 'u_emp_omar' }, otherMgr)).status, 403);

  // wrong-department employee rejected
  assert.equal((await call('POST', `/api/complaints/${c.id}/assign`, { employeeId: 'u_emp_kamran' }, mgr)).status, 400);

  // 4-5. Manager assigns, employee sees it
  const asg = await call('POST', `/api/complaints/${c.id}/assign`, { employeeId: 'u_emp_omar', note: 'Bring a ladder', site: 'Pole 14 near the park gate', dueDays: 2 }, mgr);
  assert.equal(asg.status, 200);
  assert.equal(asg.body.complaint.status, 'Assigned');
  assert.equal(asg.body.complaint.assignee, 'Omar Farooqui');
  const eList = (await call('GET', '/api/complaints', null, emp)).body.complaints;
  assert.ok(eList.find((x) => x.id === c.id));
  assert.equal((await call('POST', `/api/complaints/${c.id}/resolve`, { note: 'done' }, client)).status, 403);

  // 6. Employee works and resolves
  assert.equal((await call('POST', `/api/complaints/${c.id}/start`, {}, emp)).body.complaint.status, 'In progress');
  assert.equal((await call('POST', `/api/complaints/${c.id}/resolve`, { note: '' }, emp)).status, 400);
  const res1 = await call('POST', `/api/complaints/${c.id}/resolve`, { note: 'Replaced the lamp head', photo: PHOTO }, emp);
  assert.equal(res1.body.complaint.status, 'Verification');
  assert.ok(res1.body.complaint.afterPhoto.startsWith('/api/photos/'));

  // 8-9. Client rejects -> reopened
  assert.equal((await call('POST', `/api/complaints/${c.id}/verify`, { fixed: false }, emp)).status, 403);
  const rej = await call('POST', `/api/complaints/${c.id}/verify`, { fixed: false }, client);
  assert.equal(rej.body.complaint.status, 'Reopened');
  assert.equal(rej.body.complaint.verdict, 'no');
  assert.equal(rej.body.complaint.reopenCount, 1);
  assert.equal((await call('POST', `/api/complaints/${c.id}/verify`, { fixed: false }, client)).status, 409);

  // manager reassigns, employee fixes again, client confirms -> closed
  const asg2 = await call('POST', `/api/complaints/${c.id}/assign`, { employeeId: 'u_emp_omar', note: 'Check the wiring too' }, mgr);
  assert.equal(asg2.body.complaint.status, 'Assigned');
  assert.equal(asg2.body.complaint.verdict, undefined);
  await call('POST', `/api/complaints/${c.id}/resolve`, { note: 'Rewired the pole and replaced the lamp', photo: PHOTO }, emp);

  // manager can send bad work back before the client answers... then employee resubmits
  const back = await call('POST', `/api/complaints/${c.id}/return`, { note: 'Photo is blurry' }, mgr);
  assert.equal(back.body.complaint.status, 'In progress');
  await call('POST', `/api/complaints/${c.id}/resolve`, { note: 'Retook the photo', photo: PHOTO }, emp);

  const ok = await call('POST', `/api/complaints/${c.id}/verify`, { fixed: true }, client);
  assert.equal(ok.body.complaint.status, 'Resolved');
  assert.equal(ok.body.complaint.verdict, 'ok');

  // all three dashboards see the same final state
  for (const t of [client, mgr, admin, emp]) {
    const g = await call('GET', `/api/complaints/${c.id}`, null, t);
    assert.equal(g.body.complaint.status, 'Resolved');
  }
  // clients never see the audit log; staff do
  assert.equal((await call('GET', `/api/complaints/${c.id}`, null, client)).body.complaint.log, undefined);
  const staffView = (await call('GET', `/api/complaints/${c.id}`, null, admin)).body.complaint;
  assert.ok(staffView.log.length >= 8);
  assert.equal(staffView.ups[0][1][0], 'Resident confirmed the fix. Complaint closed.');

  // Emails for every step reached the SMTP server
  const subjects = mails.slice(start).map((m) => decode(m).subject);
  const has = (re) => assert.ok(subjects.some((s) => re.test(s)), `missing email ${re}: ${subjects.join(' || ')}`);
  has(/Complaint KHI-\d{4}-\d{5} received/);   // submitted
  has(/New complaint .* for Street Lighting/); // submitted -> manager
  has(/assigned to Omar/);                     // assigned (client)
  has(/New assignment/);                       // assigned (employee)
  has(/Is it really fixed/);                   // resolved (client)
  has(/Resolution submitted/);                 // resolved (management)
  has(/Resolution rejected/);                  // rejected (management)
  has(/reopened/);                             // reopened (client)
  has(/Work returned/);                        // manager sent back
  has(/Complaint .* closed$/);                 // closed (client)
  has(/closed by the citizen/);                // closed (management)
  assert.ok(mails.slice(start).every((m) => m.to.includes('presenter@example.com')), 'demo redirect applied');
  const body = decode(mails.slice(start).find((m) => /Is it really fixed/.test(decode(m).subject)));
  assert.match(body.text, /intended for client@shehriawaz\.demo/);

  // outbox is visible to admin only
  const box = await call('GET', '/api/emails', null, admin);
  assert.ok(box.body.emails.length >= 10);
  assert.ok(box.body.emails.every((e) => e.status === 'sent'));
  assert.equal((await call('GET', '/api/emails', null, mgr)).status, 403);
});

test('manager re-routes an AI result to another department', async () => {
  const client = await login('client', 'Client@123');
  const mgr = await login('manager.lighting', 'Manager@123');
  const water = await login('manager.water', 'Manager@123');
  const c = (await call('POST', '/api/complaints', { photo: PHOTO, lat: 24.8, lng: 67.0, area: 'Somewhere' }, client)).body.complaint;
  assert.equal(c.deptId, 'light');
  const r = await call('POST', `/api/complaints/${c.id}/route`, { catIdx: 1 }, mgr);
  assert.equal(r.body.complaint.deptId, 'water');
  assert.equal(r.body.complaint.ai.overridden, true);
  assert.ok((await call('GET', '/api/complaints', null, water)).body.complaints.find((x) => x.id === c.id));
  assert.ok(!(await call('GET', '/api/complaints', null, mgr)).body.complaints.find((x) => x.id === c.id));
});

test('org, stats and reset are scoped by role', async () => {
  const admin = await login('admin', 'Admin@123');
  const mgr = await login('manager', 'Manager@123');
  const org = (await call('GET', '/api/org', null, admin)).body.departments;
  assert.equal(org.length, 5);
  assert.ok(org.every((d) => d.managers.length === 1 && d.employees.length >= 1));
  assert.equal((await call('GET', '/api/org', null, mgr)).body.departments.length, 1);
  const st = (await call('GET', '/api/stats', null, admin)).body;
  assert.ok(st.total >= 16);
  assert.equal((await call('POST', '/api/demo/reset', {}, mgr)).status, 403);
  assert.equal((await call('POST', '/api/demo/reset', {}, admin)).status, 200);
  const after = (await call('GET', '/api/complaints', null, admin)).body.complaints;
  assert.equal(after.length, 16);
});

test('the seeded citizen complaint awaiting verification can be confirmed', async () => {
  const client = await login('client', 'Client@123');
  const list = (await call('GET', '/api/complaints', null, client)).body.complaints;
  const waiting = list.find((c) => c.mine && c.status === 'Verification');
  assert.ok(waiting, 'seed has a complaint waiting for the demo client');
  const r = await call('POST', `/api/complaints/${waiting.id}/verify`, { fixed: false }, client);
  assert.equal(r.body.complaint.status, 'Reopened');
});
