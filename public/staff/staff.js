/* Shehri Awaz staff portal: manager, admin and employee dashboards (plain JS, no build step). */
(() => {
  const API = (window.SA_API_BASE || '') + '/api';
  const $app = document.getElementById('app');
  const $toast = document.getElementById('toast');
  const LS = 'sa_staff_token';

  const S = { token: localStorage.getItem(LS) || '', user: null, cfg: null, complaints: [], org: [], stats: null, emails: null, employees: [], tab: '', filter: 'all', q: '', sel: null, loginErr: '', busy: false, mapsReady: false, health: null };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ROLE = { admin: 'Management (Admin)', manager: 'Department manager', employee: 'Field employee' };
  const BUCKETS = { pending: 'Needs assignment', active: 'In progress', verification: 'Awaiting citizen', reopened: 'Reopened', resolved: 'Closed' };
  const COLORS = { pending: '#f59e0b', active: '#14b8a6', verification: '#2563eb', reopened: '#e5484d', resolved: '#16a34a' };
  const bucket = (c) => (c.status === 'Reopened' || c.verdict === 'no' ? 'reopened' : c.status === 'Pending' ? 'pending' : c.status === 'Verification' ? 'verification' : c.status === 'Resolved' ? 'resolved' : 'active');

  const photo = (p) => (!p ? '' : /^(https?:|data:)/.test(p) ? p : p.startsWith('/api/') ? (window.SA_API_BASE || '') + p : p.startsWith('/') ? p : '/' + p);
  const gmapsLink = (c) => `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}`;

  function toast(msg) {
    $toast.textContent = msg;
    $toast.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => $toast.classList.remove('show'), 3200);
  }

  async function api(path, opts = {}) {
    const r = await fetch(API + path, { method: opts.method || 'GET', headers: { 'Content-Type': 'application/json', ...(S.token ? { Authorization: 'Bearer ' + S.token } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && S.token) {
      logout();
      throw new Error('Session expired. Please sign in again.');
    }
    if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
    return j;
  }

  /* ---------- data ---------- */
  async function load() {
    const [cs, st] = await Promise.all([api('/complaints'), api('/stats').catch(() => null)]);
    S.complaints = cs.complaints;
    S.stats = st;
    if (S.user.role !== 'employee') {
      S.org = (await api('/org')).departments;
      S.employees = (await api('/employees')).employees;
    }
    if (S.user.role === 'admin') S.emails = await api('/emails');
    if (S.sel) {
      const fresh = S.complaints.find((c) => c.id === S.sel.id);
      if (fresh) S.sel = fresh;
    }
  }

  function tabsFor(role) {
    if (role === 'admin') return [['overview', 'Overview', '◎'], ['complaints', 'Complaints', '☰'], ['map', 'Map', '⌖'], ['org', 'Organisation', '⛬'], ['emails', 'Emails', '✉']];
    if (role === 'manager') return [['overview', 'Overview', '◎'], ['complaints', 'Complaints', '☰'], ['map', 'Map', '⌖'], ['org', 'My team', '⛬']];
    return [['complaints', 'My tasks', '☰'], ['map', 'Map', '⌖']];
  }

  /* ---------- auth ---------- */
  async function login(username, password) {
    S.busy = true;
    S.loginErr = '';
    render();
    try {
      const r = await api('/auth/login', { method: 'POST', body: { username, password } });
      if (r.user.role === 'client') throw new Error('Citizens use the Shehri Awaz mobile app, not the staff portal.');
      S.token = r.token;
      S.user = r.user;
      localStorage.setItem(LS, r.token);
      S.tab = tabsFor(r.user.role)[0][0];
      await boot();
    } catch (e) {
      S.loginErr = e.message;
      S.token = '';
      S.user = null;
      localStorage.removeItem(LS);
    }
    S.busy = false;
    render();
  }

  function logout() {
    S.token = '';
    S.user = null;
    S.sel = null;
    localStorage.removeItem(LS);
    render();
  }

  async function boot() {
    S.cfg = S.cfg || (await api('/config'));
    await load();
    if (S.cfg.mapsKey && !window.google?.maps && !document.getElementById('gmaps')) {
      window.__saMaps = () => {
        S.mapsReady = true;
        if (S.tab === 'map' || S.sel) render();
      };
      const s = document.createElement('script');
      s.id = 'gmaps';
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(S.cfg.mapsKey)}&callback=__saMaps`;
      s.async = true;
      document.head.appendChild(s);
    } else if (window.google?.maps) S.mapsReady = true;
  }

  /* ---------- views ---------- */
  const badge = (c) => `<span class="badge b-${bucket(c)}">${esc(c.status === 'Pending' ? 'Needs assignment' : c.status === 'Verification' ? 'Awaiting citizen' : c.status)}</span>`;

  function loginView() {
    const demos = [['Admin', 'admin', 'Admin@123'], ['Manager', 'manager', 'Manager@123'], ['Employee', 'employee', 'Employee@123']];
    return `<div class="login"><form class="login-card" id="login" autocomplete="on">
      <div class="brand"><i>SA</i>Shehri <span>Awaz</span></div>
      <h1>Staff portal</h1><div class="muted small">For managers, management and field employees. Citizens use the mobile app.</div>
      ${S.loginErr ? `<div class="err" role="alert">${esc(S.loginErr)}</div>` : ''}
      ${S.health && S.health.storage === 'memory' ? '<div class="err" style="background:#fdf1dc;color:#8a5a0a">Demo storage is temporary. Connect an Upstash Redis database in Vercel so data is kept between requests.</div>' : ''}
      <label class="field"><span>Username or email</span><input name="username" autocomplete="username" required autocapitalize="none" /></label>
      <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required /></label>
      <button class="btn teal full" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Signing in…' : 'Sign in'}</button>
      <div class="demo"><b>Demo accounts</b><div class="chips">${demos.map(([l, u, p]) => `<button type="button" class="chip-b" data-act="fill" data-u="${u}" data-p="${p}">${l}</button>`).join('')}</div><div class="muted small" style="margin-top:8px">Tap a role to fill the form, then sign in.</div></div>
    </form></div>`;
  }

  function statCards(list) {
    const n = (b) => list.filter((c) => bucket(c) === b).length;
    return `<div class="stats">${[['all', 'Total', '#17332f', list.length], ...Object.keys(BUCKETS).map((b) => [b, BUCKETS[b], COLORS[b], n(b)])].map(([f, l, col, v]) => `<button class="stat btn-like" data-act="goto" data-f="${f}"><div class="l"><i style="background:${col}"></i>${l}</div><div class="v">${v}</div></button>`).join('')}</div>`;
  }

  function item(c) {
    return `<button class="item" data-act="open" data-id="${esc(c.id)}"><div class="thumb" style="background-image:url('${esc(photo(c.beforePhoto))}')"></div><div><h4>${esc(c.title)} ${c.ai && c.ai.source !== 'seed' ? `<span class="ai-tag">AI ${Math.round((c.ai.confidence || 0) * 100)}%</span>` : ''}</h4><div class="meta"><span class="mono">${esc(c.id)}</span><span>${esc(c.area)}</span><span>${esc(c.dept)}</span><span>${esc(c.assignee)}</span><span>${esc(c.age)}</span></div></div>${badge(c)}</button>`;
  }

  function filtered() {
    const q = S.q.trim().toLowerCase();
    return S.complaints.filter((c) => (S.filter === 'all' || bucket(c) === S.filter) && (!q || `${c.id} ${c.title} ${c.area} ${c.assignee} ${c.dept}`.toLowerCase().includes(q)));
  }

  function overview() {
    const list = S.complaints;
    const ai = S.stats?.ai;
    const depts = S.org;
    const waiting = list.filter((c) => bucket(c) === 'pending');
    const review = list.filter((c) => bucket(c) === 'verification' || bucket(c) === 'reopened');
    const sys = S.user.role === 'admin' && S.cfg ? `<div class="panel"><h3>System status</h3><div class="chips" style="margin:0">${[['Database', S.cfg.storage === 'kv' ? 'Connected (Redis)' : 'Temporary memory', S.cfg.storage === 'kv'], ['Email (SMTP)', S.cfg.email ? 'Configured' : 'Not configured', S.cfg.email], ['AI (Gemini)', S.cfg.ai === 'gemini' ? 'Connected' : 'Keyword fallback', S.cfg.ai === 'gemini'], ['Google Maps', S.cfg.mapsKey ? 'Connected' : 'OpenStreetMap (live)', !!S.cfg.mapsKey]].map(([l, v, ok]) => `<span class="badge ${ok ? 'b-resolved' : 'b-pending'}">${l}: ${v}</span>`).join('')}</div></div>` : '';
    return `${statCards(list)}${sys}
      <div class="panel"><div class="between"><h3>Needs your attention</h3><span class="muted small">${waiting.length} to assign · ${review.length} to review</span></div>
        <div class="list">${[...waiting, ...review].slice(0, 6).map(item).join('') || '<div class="empty">Nothing waiting. Great work.</div>'}</div></div>
      <div class="panel"><h3>Workload by department</h3>${depts.map((d) => { const t = d.counts.total || 1; return `<div style="margin:10px 0"><div class="between small"><b>${esc(d.name)}</b><span class="muted">${d.counts.total} complaints · ${d.counts.resolved} closed</span></div><div class="bar"><i style="width:${Math.round((d.counts.resolved / t) * 100)}%"></i></div></div>`; }).join('')}</div>
      ${ai ? `<div class="panel"><h3>AI triage</h3><div class="muted">${ai.analysed ? `${ai.agreed} of ${ai.analysed} live AI classifications were kept by managers (${Math.round((ai.agreed / ai.analysed) * 100)}%).` : 'No live AI classifications yet. Raise a complaint from the citizen app to see AI routing here.'}</div></div>` : ''}`;
  }

  function complaintsView() {
    const f = filtered();
    const chips = ['all', ...Object.keys(BUCKETS)].map((k) => `<button class="pill-f ${S.filter === k ? 'on' : ''}" data-act="filter" data-f="${k}">${k === 'all' ? 'All' : BUCKETS[k]} (${k === 'all' ? S.complaints.length : S.complaints.filter((c) => bucket(c) === k).length})</button>`).join('');
    return `<div class="tools"><input id="q" type="search" placeholder="Search ID, area, employee…" value="${esc(S.q)}" aria-label="Search complaints" /></div><div class="tools">${chips}</div><div class="list">${f.map(item).join('') || '<div class="empty">No complaints match.</div>'}</div>`;
  }

  function mapView() {
    const list = filtered().length || S.filter !== 'all' ? filtered() : S.complaints;
    const legend = Object.keys(BUCKETS).map((b) => `<span><i style="background:${COLORS[b]}"></i>${BUCKETS[b]}</span>`).join('');
    const selected = list.find((c) => c.id === S.pinSel) || list[0];
    const chips = ['all', ...Object.keys(BUCKETS)].map((k) => `<button class="pill-f ${S.filter === k ? 'on' : ''}" data-act="filter" data-f="${k}">${k === 'all' ? 'All' : BUCKETS[k]}</button>`).join('');
    return `<div class="tools">${chips}</div><div class="legend">${legend}</div>
      <div class="map" id="bigmap">${S.cfg?.mapsKey ? '' : pinMap(list, selected)}</div>
      ${S.cfg?.mapsKey ? '' : '<div class="muted small" style="margin-top:6px">Live OpenStreetMap view. Set GOOGLE_MAPS_API_KEY to switch to Google Maps.</div>'}
      ${selected ? `<div class="panel" style="margin-top:12px"><div class="between wrap"><div><b>${esc(selected.title)}</b> <span class="mono small muted">${esc(selected.id)}</span><div class="muted small">${esc(selected.area)} · ${esc(selected.assignee)}</div></div><div class="row"><a class="btn light sm" target="_blank" rel="noopener" href="${gmapsLink(selected)}">Open in Google Maps</a><button class="btn sm" data-act="open" data-id="${esc(selected.id)}">Details</button></div></div></div>` : ''}`;
  }

  function pinMap(list, selected) {
    if (!list.length) return '<div class="empty">No complaints to show.</div>';
    const lats = list.map((c) => c.lat), lngs = list.map((c) => c.lng);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats), minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
    const dLat = Math.max(maxLat - minLat, 0.02), dLng = Math.max(maxLng - minLng, 0.02);
    const pins = list.map((c) => `<button class="pin ${selected && selected.id === c.id ? 'on' : ''}" aria-label="${esc(c.title)} ${esc(c.area)}" data-act="pick" data-id="${esc(c.id)}" style="left:${8 + ((c.lng - minLng) / dLng) * 84}%;top:${92 - ((c.lat - minLat) / dLat) * 84}%;background:${COLORS[bucket(c)]}"></button>`).join('');
    return `<div class="pinmap">${pins}</div>`;
  }

  function orgView() {
    const admin = S.user.role === 'admin';
    return `${admin ? `<div class="root"><div class="node-av" style="width:38px;height:38px;border-radius:50%;background:var(--mint);color:var(--night);display:grid;place-items:center;font-weight:800">${esc(S.user.name[0])}</div><div><b>${esc(S.user.name)}</b><div class="small" style="opacity:.8">${esc(S.user.title || 'Management')} · oversees ${S.org.length} departments</div></div></div>` : ''}
    <div class="tree">${S.org.map((d) => `<div class="dept"><div class="dept-h"><div><b>${esc(d.name)}</b><div class="muted small">${d.counts.total} complaints · ${d.counts.pending} to assign · ${d.counts.active} in progress · ${d.counts.verification} awaiting citizen · ${d.counts.reopened} reopened · ${d.counts.resolved} closed</div></div></div>
      <div class="dept-b">${d.managers.map((m) => `<div class="node mgr"><div class="av">${esc(m.name[0])}</div><div><b>${esc(m.name)}</b><div class="small muted">Manager · ${esc(m.title)} · ${esc(m.email)}</div></div></div>`).join('')}
      ${d.employees.map((e) => `<div class="node emp"><div class="av" style="background:#64748b">${esc(e.name[0])}</div><div class="grow"><b>${esc(e.name)}</b><div class="small muted">${esc(e.title)}</div></div><div class="small">${e.open} open · ${e.awaiting} awaiting · ${e.closed} closed</div></div>`).join('')}</div></div>`).join('')}</div>`;
  }

  function emailsView() {
    const e = S.emails;
    return `<div class="panel"><div class="between wrap"><h3>Email log</h3><span class="badge ${e.smtp ? 'b-resolved' : 'b-pending'}">${e.smtp ? 'SMTP connected' : 'SMTP not configured: emails are logged only'}</span></div>
      ${e.emails.length ? `<div style="overflow:auto"><table><thead><tr><th>Time</th><th>Event</th><th>To</th><th>Subject</th><th>Status</th></tr></thead><tbody>${e.emails.map((m) => `<tr><td class="small">${new Date(m.at).toLocaleString('en-GB', { timeZone: 'Asia/Karachi', hour12: false })}</td><td>${esc(m.event)}</td><td class="small">${esc(m.to)}</td><td>${esc(m.subject)}</td><td><span class="badge ${m.status === 'sent' ? 'b-resolved' : m.status === 'failed' ? 'b-reopened' : 'b-pending'}" title="${esc(m.error)}">${esc(m.status)}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No emails yet.</div>'}</div>
      <div class="panel"><h3>Demo controls</h3><div class="muted small" style="margin-bottom:10px">Restore the original demo complaints so you can run the presentation again. Registered citizen accounts are kept.</div><button class="btn red sm" data-act="reset">Reset demo data</button></div>`;
  }

  /* ---------- detail drawer ---------- */
  function drawer(c) {
    const role = S.user.role;
    const staff = role === 'admin' || role === 'manager';
    const b = bucket(c);
    const ai = c.ai;
    const emps = S.employees.filter((e) => e.deptId === c.deptId);
    let actions = '';
    if (staff && ['pending', 'active', 'reopened'].includes(b)) {
      actions += `<div class="panel"><h3>${c.assigneeId ? 'Reassign' : 'Assign to an employee'}</h3>
        <label class="field"><span>Employee (${esc(c.dept)})</span><select id="a-emp">${emps.map((e) => `<option value="${esc(e.id)}" ${e.id === c.assigneeId ? 'selected' : ''}>${esc(e.name)}, ${esc(e.title)}</option>`).join('')}</select></label>
        <label class="field"><span>Site / location instructions</span><input id="a-site" placeholder="e.g. Pole 14 near the park gate" value="${esc(c.siteNote || '')}" /></label>
        <label class="field"><span>Instructions for the employee</span><textarea id="a-note" placeholder="What should be done?"></textarea></label>
        <label class="field"><span>Due in (days)</span><input id="a-days" type="number" min="1" max="30" value="3" /></label>
        <button class="btn teal full" data-act="assign" ${emps.length ? '' : 'disabled'}>${c.assigneeId ? 'Reassign' : 'Assign complaint'}</button></div>
        <div class="panel"><h3>Review AI routing</h3><div class="muted small" style="margin-bottom:8px">Wrong department? Re-route it and the right manager will be notified.</div>
        <div class="row"><select id="r-cat">${(S.cfg?.categories || []).map((k, i) => `<option value="${i}" ${i === c.catIdx ? 'selected' : ''}>${esc(k.en)} → ${esc((S.cfg.departments.find((d) => d.id === k.dept) || {}).en)}</option>`).join('')}</select><button class="btn light sm" data-act="route">Re-route</button></div></div>`;
    }
    if (staff && b === 'verification') {
      actions += `<div class="panel"><h3>Review the completed work</h3><div class="muted small" style="margin-bottom:8px">The citizen has been asked to confirm. If the work looks incomplete, send it back first.</div>
        <label class="field"><span>What is missing?</span><input id="ret-note" placeholder="e.g. Photo is unclear, area not fully cleaned" /></label><button class="btn light sm" data-act="return">Send back to employee</button></div>`;
    }
    if (role === 'employee' && c.assigneeId === S.user.id) {
      if (['Assigned', 'Overdue'].includes(c.status)) actions += `<div class="panel"><button class="btn teal full" data-act="start">Start work on site</button></div>`;
      if (['Assigned', 'In progress', 'Overdue'].includes(c.status)) {
        actions += `<div class="panel"><h3>Submit resolution</h3>
          <label class="field"><span>What did you do?</span><textarea id="s-note" placeholder="Describe the fix"></textarea></label>
          <label class="field"><span>After photo</span><input id="s-photo" type="file" accept="image/*" capture="environment" /></label>
          <button class="btn teal full" data-act="resolve">Submit resolution</button></div>`;
      }
    }
    const photos = `<div class="photos"><figure>${c.beforePhoto ? `<img src="${esc(photo(c.beforePhoto))}" alt="Before" />` : ''}<figcaption>Reported</figcaption></figure><figure>${c.afterPhoto ? `<img src="${esc(photo(c.afterPhoto))}" alt="After" />` : '<div class="empty" style="aspect-ratio:4/3;border:2px dashed var(--line);border-radius:12px;display:grid;place-items:center">No after photo yet</div>'}<figcaption>After the fix</figcaption></figure></div>`;
    return `<div class="scrim" data-act="close-scrim"><aside class="drawer" role="dialog" aria-modal="true" aria-label="Complaint ${esc(c.id)}">
      <div class="drawer-h"><div><h2 style="font-size:19px">${esc(c.title)}</h2><div class="mono small muted">${esc(c.id)}</div></div><div class="row">${badge(c)}<button class="btn light sm" data-act="close" aria-label="Close">✕</button></div></div>
      ${photos}
      <div class="panel" style="margin-top:12px"><dl class="kv"><dt>Location</dt><dd>${esc(c.area)}<br><span class="mono small muted">${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}</span></dd><dt>Department</dt><dd>${esc(c.dept)}</dd><dt>Assigned to</dt><dd>${esc(c.assignee)}${c.siteNote ? `<br><span class="small muted">Site: ${esc(c.siteNote)}</span>` : ''}</dd><dt>Reported by</dt><dd>${esc(c.reporter || 'Citizen')} · ${esc(c.date)}</dd><dt>Due</dt><dd>${esc(c.eta)}</dd><dt>Supporters</dt><dd>${c.supporters}</dd>${c.desc ? `<dt>Note</dt><dd>${esc(c.desc)}</dd>` : ''}${c.reopenCount ? `<dt>Reopened</dt><dd>${c.reopenCount}×</dd>` : ''}${c.resolution ? `<dt>Resolution</dt><dd>${esc(c.resolution.note)}<br><span class="small muted">by ${esc(c.resolution.by)}</span></dd>` : ''}</dl></div>
      ${ai ? `<div class="panel"><div class="between"><h3>AI identification</h3><span class="ai-tag">${ai.source === 'gemini' ? 'Gemini' : ai.source === 'seed' ? 'Demo data' : 'Keyword fallback'}</span></div><div><b>${esc((S.cfg?.categories || [])[ai.catIdx]?.en || ai.category)}</b> · ${Math.round((ai.confidence || 0) * 100)}% confidence · suggested ${esc(ai.dept)}${ai.overridden ? ' <span class="badge b-pending">changed</span>' : ''}</div><div class="muted small" style="margin-top:6px">${esc(ai.summary)}</div></div>` : ''}
      <div class="panel"><div class="between wrap"><h3>Location</h3><a class="btn light sm" target="_blank" rel="noopener" href="${gmapsLink(c)}">Open in Google Maps</a></div><div class="map" id="minimap" style="height:220px">${S.cfg?.mapsKey ? '' : `<iframe title="Map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=${c.lat},${c.lng}&z=16&output=embed"></iframe>`}</div></div>
      ${actions}
      <div class="panel"><h3>Progress</h3><ul class="tl">${c.ups.map((u) => `<li>${esc(u[1][0])}<time>${esc(u[0])}</time></li>`).join('')}</ul></div>
      ${c.log ? `<div class="panel"><h3>Audit trail</h3><ul class="tl">${[...c.log].reverse().map((l) => `<li><b>${esc(l.action)}</b> by ${esc(l.actor.name)} (${esc(l.actor.role)})${l.note ? `<br><span class="small muted">${esc(l.note)}</span>` : ''}<time>${new Date(l.at).toLocaleString('en-GB', { timeZone: 'Asia/Karachi', hour12: false })}</time></li>`).join('')}</ul></div>` : ''}
    </aside></div>`;
  }

  /* ---------- shell ---------- */
  function shell() {
    const tabs = tabsFor(S.user.role);
    const pending = S.complaints.filter((c) => (S.user.role === 'employee' ? ['Assigned', 'Overdue'].includes(c.status) : bucket(c) === 'pending' || bucket(c) === 'reopened')).length;
    const titles = { overview: 'Overview', complaints: S.user.role === 'employee' ? 'My assigned tasks' : 'Complaints', map: 'Complaint map', org: S.user.role === 'admin' ? 'Organisation hierarchy' : 'My team', emails: 'Email notifications' };
    const body = { overview, complaints: complaintsView, map: mapView, org: orgView, emails: emailsView }[S.tab]();
    const nav = tabs.map(([k, l, ic]) => `<button class="nav ${S.tab === k ? 'on' : ''}" data-act="tab" data-t="${k}" ${S.tab === k ? 'aria-current="page"' : ''}><span>${ic}</span>${l}${k === 'complaints' && pending ? `<span class="n">${pending}</span>` : ''}</button>`).join('');
    const mnav = tabs.map(([k, l, ic]) => `<button class="${S.tab === k ? 'on' : ''}" data-act="tab" data-t="${k}"><span class="ic">${ic}</span>${l}</button>`).join('');
    return `<div class="shell"><nav class="side"><div class="brand"><i>SA</i>Shehri <span>Awaz</span></div>${nav}<div class="me"><b>${esc(S.user.name)}</b><div>${ROLE[S.user.role]}${S.user.dept ? ' · ' + esc(S.user.dept) : ''}</div><button class="btn light sm" style="margin-top:10px" data-act="logout">Sign out</button></div></nav>
      <main class="main"><div class="top"><div><h2>${titles[S.tab]}</h2><div class="muted small">${esc(S.user.name)} · ${ROLE[S.user.role]}${S.user.dept ? ' · ' + esc(S.user.dept) : ''}</div></div><div class="row"><button class="btn light sm" data-act="refresh">Refresh</button><button class="btn light sm mlogout" data-act="logout">Sign out</button></div></div>${body}</main>
      <nav class="mbar" aria-label="Sections">${mnav}</nav></div>${S.sel ? drawer(S.sel) : ''}`;
  }

  function render() {
    const active = document.activeElement;
    const keep = active && active.id === 'q' ? { v: active.value, s: active.selectionStart } : null;
    $app.innerHTML = S.user ? shell() : loginView();
    if (keep) {
      const q = document.getElementById('q');
      if (q) { q.focus(); q.setSelectionRange(keep.s, keep.s); }
    }
    initMaps();
  }

  /* ---------- Google Maps ---------- */
  const markers = [];
  let leafletP = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (leafletP) return leafletP;
    const base = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4';
    leafletP = new Promise((resolve, reject) => {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `${base}/leaflet.min.css`; document.head.appendChild(l);
      const sc = document.createElement('script'); sc.src = `${base}/leaflet.min.js`;
      const t = setTimeout(() => reject(new Error('timeout')), 10000);
      sc.onload = () => { clearTimeout(t); window.L ? resolve(window.L) : reject(new Error('missing')); };
      sc.onerror = () => { clearTimeout(t); reject(new Error('load')); };
      document.head.appendChild(sc);
    }).catch((e) => { leafletP = null; throw e; });
    return leafletP;
  }
  /* Real OpenStreetMap map (no key needed) used when Google Maps is not configured. */
  function initOsm() {
    const big = document.getElementById('bigmap');
    const mini = document.getElementById('minimap');
    if (!(big && S.tab === 'map') && !(mini && S.sel)) return;
    loadLeaflet().then((L) => {
      const tiles = () => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' });
      const big2 = document.getElementById('bigmap');
      if (big2 && S.tab === 'map' && !big2._lf) {
        const list = filtered().length || S.filter !== 'all' ? filtered() : S.complaints;
        big2.innerHTML = '';
        big2._lf = true;
        const map = L.map(big2, { center: [24.8607, 67.0011], zoom: 11 });
        tiles().addTo(map);
        const pts = [];
        list.forEach((c) => {
          const on = S.pinSel === c.id;
          L.circleMarker([c.lat, c.lng], { radius: on ? 13 : 10, color: '#fff', weight: on ? 4 : 2.5, fillColor: COLORS[bucket(c)], fillOpacity: 1 })
            .bindTooltip(`${c.title} (${c.id})`).on('click', () => { S.pinSel = c.id; render(); }).addTo(map);
          pts.push([c.lat, c.lng]);
        });
        if (pts.length > 1) map.fitBounds(pts, { padding: [30, 30] });
        else if (pts.length) map.setView(pts[0], 15);
      }
    }).catch(() => {});
  }
  function initMaps() {
    if (S.user && S.cfg && !S.cfg.mapsKey) initOsm();
    if (!S.user || !S.mapsReady || !window.google?.maps) return;
    const big = document.getElementById('bigmap');
    if (big && S.tab === 'map') {
      const list = filtered().length || S.filter !== 'all' ? filtered() : S.complaints;
      const map = new google.maps.Map(big, { center: { lat: 24.8607, lng: 67.0011 }, zoom: 11, streetViewControl: false, mapTypeControl: false });
      const bounds = new google.maps.LatLngBounds();
      list.forEach((c) => {
        const m = new google.maps.Marker({ map, position: { lat: c.lat, lng: c.lng }, title: `${c.title} (${c.id})`, icon: { path: google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: COLORS[bucket(c)], fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 } });
        m.addListener('click', () => { S.sel = c; render(); });
        bounds.extend(m.getPosition());
        markers.push(m);
      });
      if (list.length > 1) map.fitBounds(bounds, 40);
    }
    const mini = document.getElementById('minimap');
    if (mini && S.sel) {
      const pos = { lat: S.sel.lat, lng: S.sel.lng };
      const map = new google.maps.Map(mini, { center: pos, zoom: 16, streetViewControl: false, mapTypeControl: false });
      new google.maps.Marker({ map, position: pos });
    }
  }

  /* ---------- events ---------- */
  async function act(name, el) {
    const c = S.sel;
    const run = async (path, body, okMsg) => {
      try {
        const r = await api(`/complaints/${c.id}/${path}`, { method: 'POST', body });
        S.sel = r.complaint;
        await load();
        const m = r.email;
        toast(`${okMsg}${m && m.total ? ` · ${m.sent} email${m.sent === 1 ? '' : 's'} sent${m.failed ? `, ${m.failed} failed` : ''}${m.notConfigured ? ` (${m.notConfigured} logged, SMTP not set)` : ''}` : ''}`);
      } catch (e) {
        toast(e.message);
      }
      render();
    };
    switch (name) {
      case 'fill': { const f = document.getElementById('login'); f.username.value = el.dataset.u; f.password.value = el.dataset.p; return; }
      case 'tab': S.tab = el.dataset.t; S.filter = 'all'; return render();
      case 'goto': S.tab = 'complaints'; S.filter = el.dataset.f; return render();
      case 'filter': S.filter = el.dataset.f; return render();
      case 'open': S.sel = S.complaints.find((x) => x.id === el.dataset.id); return render();
      case 'pick': S.pinSel = el.dataset.id; return render();
      case 'close': S.sel = null; return render();
      case 'close-scrim': return;
      case 'logout': return logout();
      case 'refresh': try { await load(); toast('Updated'); } catch (e) { toast(e.message); } return render();
      case 'reset': if (confirm('Reset all demo complaints to the original data?')) { try { await api('/demo/reset', { method: 'POST', body: {} }); S.sel = null; await load(); toast('Demo data restored'); } catch (e) { toast(e.message); } render(); } return;
      case 'assign': return run('assign', { employeeId: val('a-emp'), site: val('a-site'), note: val('a-note'), dueDays: Number(val('a-days')) || 3 }, 'Assigned');
      case 'route': return run('route', { catIdx: Number(val('r-cat')) }, 'Re-routed');
      case 'return': return run('return', { note: val('ret-note') }, 'Sent back');
      case 'start': return run('start', {}, 'Work started');
      case 'resolve': {
        const file = document.getElementById('s-photo')?.files?.[0];
        const dataUrl = file ? await shrink(file) : '';
        return run('resolve', { note: val('s-note'), photo: dataUrl }, 'Resolution submitted');
      }
    }
  }
  const val = (id) => document.getElementById(id)?.value || '';

  function shrink(file, max = 960) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k);
        cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg', 0.75));
      };
      img.onerror = () => resolve('');
      img.src = url;
    });
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    if (t.dataset.act === 'close-scrim') { if (e.target === t) { S.sel = null; render(); } return; }
    act(t.dataset.act, t);
  });
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'login') return;
    e.preventDefault();
    login(e.target.username.value.trim(), e.target.password.value);
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'q') { S.q = e.target.value; render(); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.sel) { S.sel = null; render(); } });

  // live refresh so all dashboards stay in step (skipped while a form is open)
  setInterval(async () => {
    if (!S.user || document.hidden) return;
    try {
      const before = S.sel ? S.sel.status + S.sel.updatedAt : '';
      await load();
      // with a complaint open, only redraw when it changed so half-typed forms are not wiped
      if (!S.sel || S.sel.status + S.sel.updatedAt !== before) render();
    } catch { /* offline: keep what is on screen */ }
  }, 15000);

  (async () => {
    api('/health').then((h) => { S.health = h; if (!S.user) render(); }).catch(() => {});
    if (S.token) {
      try {
        S.user = (await api('/me')).user;
        S.tab = tabsFor(S.user.role)[0][0];
        await boot();
      } catch { S.user = null; }
    }
    render();
  })();
})();
