/* Shehri Awaz presentation cards: data + renderer. Content mirrors docs/PERSONAS.md and docs/USER-STORIES.md. */

const LOGO = (s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#14302d"/><path d="M26 51C26 51 12.5 38 12.5 27.5a13.5 13.5 0 0 1 27 0C39.5 38 26 51 26 51Z" fill="#14b8a6"/><circle cx="26" cy="27.5" r="5.5" fill="#14302d"/><path d="M44 21.5a8.5 8.5 0 0 1 0 12" fill="none" stroke="#5eead4" stroke-width="3.2" stroke-linecap="round"/><path d="M48.5 16.5a15 15 0 0 1 0 22" fill="none" stroke="#5eead4" stroke-width="3.2" stroke-linecap="round" opacity=".55"/></svg>`;

const ICON = {
  age: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0"/>',
  area: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  work: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
  lang: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
};
const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;

/* ---------- flat illustrated avatars (no real people) ---------- */
function avatar(o) {
  const { skin, hair = '#231815', shirt, style, beard, glasses, accent = '#14b8a6', age } = o;
  const shade = 'rgba(0,0,0,.12)';
  let back = '', front = '', over = '';
  if (style === 'long') {
    back = `<path d="M54 96C50 52 76 40 100 40s50 12 46 56l4 64H50Z" fill="${hair}"/>`;
    front = `<path d="M65 92C63 58 84 47 103 48c22 1 35 16 32 42-9-17-27-24-46-20-11 3-19 11-24 22Z" fill="${hair}"/>`;
  } else if (style === 'short' || style === 'helmet') {
    front = `<path d="M65 88C62 58 82 47 101 48c22 0 37 13 34 40-4-14-14-22-34-22-17 0-29 8-36 22Z" fill="${hair}"/>`;
  } else if (style === 'hijab') {
    back = `<path d="M50 104c-4-48 22-68 50-68s54 20 50 68c-2 30-14 54-50 66-36-12-48-36-50-66Z" fill="${hair}"/>`;
  }
  if (style === 'helmet') {
    over = `<path d="M62 80c0-30 20-44 38-44s38 14 38 44Z" fill="#f59e0b"/><path d="M98 37h4v42h-4z" fill="rgba(0,0,0,.12)"/><rect x="54" y="76" width="92" height="9" rx="4.5" fill="#d97706"/>`;
  }
  const faceRx = style === 'hijab' ? 30 : 33;
  const faceRy = style === 'hijab' ? 37 : 40;
  const beardSvg = beard
    ? `<path d="M68 98c1 32 18 44 32 44s31-12 32-44c-6 16-18 22-32 22s-26-6-32-22Z" fill="${beard}"/><path d="M87 113c6-5 20-5 26 0-6 3-20 3-26 0Z" fill="${beard}"/>`
    : '';
  const glassesSvg = glasses
    ? `<g fill="none" stroke="#0d1b1a" stroke-width="2.6"><rect x="74" y="83" width="22" height="17" rx="7"/><rect x="104" y="83" width="22" height="17" rx="7"/><path d="M96 90h8"/></g>`
    : '';
  const lines = age ? `<path d="M80 80h12M108 80h12" stroke="${shade}" stroke-width="2" stroke-linecap="round"/>` : '';
  const vest = o.vest
    ? `<path d="M48 220c2-38 18-56 40-62l12 62Z" fill="#f59e0b"/><path d="M152 220c-2-38-18-56-40-62l-12 62Z" fill="#f59e0b"/><path d="M58 196h28M114 196h28" stroke="#fde68a" stroke-width="5"/>`
    : '';
  const jacket = o.jacket
    ? `<path d="M20 220c0-42 34-64 64-68l16 68Z" fill="${o.jacket}"/><path d="M180 220c0-42-34-64-64-68l-16 68Z" fill="${o.jacket}"/>`
    : '';
  const dupatta = o.dupatta ? `<path d="M128 150c22 6 40 24 46 70h-30c-2-28-10-50-26-60Z" fill="${o.dupatta}"/>` : '';
  const drape = style === 'hijab' ? `<path d="M64 120c4 30 18 46 36 50 18-4 32-20 36-50 6 24 2 44-6 56-10 8-22 12-30 12s-20-4-30-12c-8-12-12-32-6-56Z" fill="${hair}"/>` : '';
  return `<svg viewBox="0 0 200 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    ${back}
    <rect x="87" y="116" width="26" height="40" rx="10" fill="${skin}"/>
    <rect x="87" y="128" width="26" height="12" fill="${shade}"/>
    <path d="M18 220c0-44 36-68 82-68s82 24 82 68Z" fill="${shirt}"/>
    <path d="M84 152l16 20 16-20" fill="none" stroke="${accent}" stroke-width="5" stroke-linejoin="round"/>
    ${jacket}${vest}${dupatta}${drape}
    <circle cx="${100 - faceRx}" cy="96" r="7" fill="${skin}"/><circle cx="${100 + faceRx}" cy="96" r="7" fill="${skin}"/>
    <ellipse cx="100" cy="92" rx="${faceRx}" ry="${faceRy}" fill="${skin}"/>
    ${front}${over}
    <path d="M78 82q7-4 14 0M108 82q7-4 14 0" stroke="#1b1f1e" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <circle cx="85" cy="92" r="3.3" fill="#1b1f1e"/><circle cx="115" cy="92" r="3.3" fill="#1b1f1e"/>
    ${lines}
    <path d="M98 96q2 9-3 12" stroke="${shade}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    ${beardSvg}
    <path d="M89 116q11 8 22 0" stroke="#7a2e22" stroke-width="2.8" fill="none" stroke-linecap="round"/>
    <circle cx="78" cy="106" r="6" fill="#e5484d" opacity=".12"/><circle cx="122" cy="106" r="6" fill="#e5484d" opacity=".12"/>
    ${glassesSvg}
  </svg>`;
}

/* ---------- personas ---------- */
const METERS = ['Smartphone skill', 'Reads Urdu', 'Reads English', 'Mobile data', 'Privacy concern'];

const PERSONAS = {
  ayesha: {
    n: '01', name: 'Ayesha Khan', role: 'Busy working parent', type: 'Primary persona', group: 'Citizen',
    look: { skin: '#c68e6a', hair: '#231815', shirt: '#0f766e', style: 'long', accent: '#5eead4', dupatta: '#5eead4' },
    meta: [['age', '34'], ['area', 'Gulshan-e-Iqbal'], ['work', 'Schoolteacher, 2 kids'], ['phone', 'Mid-range Android, 4G']],
    quote: 'I complained about the garbage three times last year. Nobody ever told me if anyone even read it.',
    goal: 'Know that her complaint is moving, and who is responsible for fixing it.',
    needs: ['Report the overflowing bin near her children’s school in under 30 seconds', 'A reference number, a department and a date she can hold the city to', 'No helplines, no waiting on hold'],
    pains: ['Complaints “disappear”: no reference number, no updates', 'Complaints marked “resolved” when nothing has changed', 'Long forms that make her type an address'],
    meters: [4, 5, 4, 4, 2],
    success: 'She reports in under 30 seconds and never has to chase the complaint.',
    helps: 'Tracking ID · 5-step timeline · SMS updates · “Is it actually fixed?”',
    stories: ['US-08', 'US-09', 'US-12', 'US-14'],
  },
  rafiq: {
    n: '02', name: 'Muhammad Rafiq', role: 'Rickshaw driver, low literacy', type: 'Primary persona', group: 'Citizen',
    look: { skin: '#9a6644', hair: '#c9cfcd', beard: '#d5dad8', shirt: '#8a6a4f', style: 'short', accent: '#e8dccb', age: true },
    meta: [['age', '58'], ['area', 'Korangi No. 5'], ['phone', 'Old shared Android, prepaid'], ['lang', 'Urdu · Sindhi']],
    quoteUr: 'میں انگریزی نہیں پڑھ سکتا۔ تصویر کھینچ سکتا ہوں۔',
    quote: 'I can’t read English. I can take a photo.',
    goal: 'Get the open manhole on his daily route covered, in Urdu, without anyone’s help.',
    needs: ['Everything in Urdu, large text and big buttons', 'No typing, no account, no email or OTP', 'Updates by SMS when he has no data'],
    pains: ['English-only apps and forms', 'Losing a half-finished report when the signal drops', 'Tiny tap targets on a small screen'],
    meters: [2, 3, 1, 1, 2],
    success: 'He reports a problem without reading or typing a single word of English.',
    helps: 'One-tap Urdu (RTL) · photo → GPS → category · 44 px targets · saved on phone',
    stories: ['US-01', 'US-03', 'US-13', 'US-18'],
  },
  sana: {
    n: '03', name: 'Sana Baloch', role: 'Student & clean-up volunteer', type: 'Secondary persona', group: 'Citizen',
    look: { skin: '#d6a07c', hair: '#14b8a6', shirt: '#0d1b1a', style: 'hijab', glasses: true, accent: '#5eead4' },
    meta: [['age', '22'], ['area', 'North Nazimabad'], ['work', 'University student'], ['phone', 'Recent Android, Instagram']],
    quote: 'Everyone sees the same sewage, but nobody reports it. They think someone else will, or they’re afraid to give their number.',
    goal: 'Speak up without being exposed, and rally neighbours behind one report.',
    needs: ['Report without her name or number being visible', 'One report with many supporters, not ten duplicates', 'See what is already being handled nearby'],
    pains: ['Fear of being harassed or followed up personally', 'Duplicate reports that split attention'],
    meters: [5, 4, 5, 4, 5],
    success: 'One report with 12 supporters instead of 12 separate reports.',
    helps: 'Always-anonymous mode · nearby map · Add my support · 300 m duplicate check',
    stories: ['US-04', 'US-05', 'US-06', 'US-07'],
  },
  imran: {
    n: '04', name: 'Imran Siddiqui', role: 'Town Municipal Officer', type: 'City side', group: 'Manager',
    look: { skin: '#b97c58', hair: '#1b1f1e', beard: '#1b1f1e', shirt: '#ffffff', style: 'short', glasses: true, jacket: '#1e3a5f', accent: '#0d1b1a' },
    meta: [['age', '45'], ['area', 'Gulshan Town'], ['work', 'Receives & assigns'], ['phone', 'Registers, WhatsApp, Excel']],
    quote: 'I get two hundred complaints a week. Half are the same pothole. I need to know which ten matter most today.',
    goal: 'Fix the complaints that affect the most residents first, and prove it.',
    needs: ['Complaints routed to the right department automatically', 'Ranking by how many residents are affected', 'Exact location and photo with every report'],
    pains: ['Duplicates and vague addresses', 'No evidence of work done', 'Being blamed with no data to answer back'],
    meters: [3, 5, 4, 5, 1],
    success: 'Every complaint in his queue is unique, located and ranked by impact.',
    helps: 'Auto-routing by category · supporter counts · reopened = escalated to him',
    stories: ['US-22', 'US-23', 'US-25', 'US-26'],
  },
  javed: {
    n: '05', name: 'Javed Iqbal', role: 'Field supervisor', type: 'City side', group: 'Field team',
    look: { skin: '#a56d4a', hair: '#1b1f1e', beard: '#2a2420', shirt: '#3d514e', style: 'helmet', vest: true, accent: '#fde68a' },
    meta: [['age', '39'], ['area', 'Works across Gulshan'], ['work', 'Leads a 6-person crew'], ['phone', 'Android, on the move']],
    quote: 'Give me the exact spot and a photo. I’ll send the team and send you the “after” picture.',
    goal: 'Know exactly where to go, and get credit for work that is really done.',
    needs: ['A pin with GPS accuracy, not a vague address', 'The citizen’s before photo', 'A simple way to upload the after photo'],
    pains: ['Wrong addresses and wasted trips', 'Fixing the same thing twice', 'No recognition for work done'],
    meters: [3, 4, 2, 3, 1],
    success: 'The citizen confirms the fix, and that confirmation is his proof of work.',
    helps: 'Pin + ±m accuracy · before/after side by side · citizen confirmation',
    stories: ['US-24', 'US-02', 'US-10'],
  },
};

/* ---------- user stories ---------- */
const S = {
  'US-01': ['rafiq', 'M', 'built', 'Report with a photo', 'to report a problem by taking a photo', 'I don’t have to describe it in writing', ['Camera (rear) or Gallery on “Report a New Issue”', 'Photo moves the sheet to step 2 of 3', 'No text field anywhere in the flow']],
  'US-02': ['ayesha', 'M', 'built', 'Location detected automatically', 'my location filled in for me', 'I don’t have to type an address', ['GPS shows area, coordinates and ±m accuracy', 'Slow or denied GPS falls back to an approximate location', 'Must tap Confirm location to continue']],
  'US-03': ['rafiq', 'M', 'built', 'One-tap category', 'large, colour-coded categories', 'I can pick the right one without reading much', ['6 categories, colour dot, ≥ 52 px tall', 'Submit disabled until a category is chosen', 'Receipt: tracking ID, department, “fix within 3 days”']],
  'US-04': ['sana', 'M', 'built', 'Report anonymously', 'to hide my name and number', 'I can report without fear', ['“Report anonymously” checkbox on the sheet', 'Pre-ticked when “Always anonymous” is on', 'Anonymous reports still get a tracking ID']],
  'US-05': ['sana', 'M', 'built', 'Duplicate warning', 'to know if a neighbour already reported this', 'we don’t split the city’s attention', ['Same category within 300 m shows “Already reported nearby”', 'Shows ID, distance, residents affected', 'Must choose Add my support or Mine is different']],
  'US-06': ['ayesha', 'S', 'built', 'Nearby issues map', 'a map of problems around me', 'I know what is already being handled', ['Home shows “N issues within 2 km”', 'Pins coloured by category, with legend', 'Tap a pin: category, area, residents, distance']],
  'US-07': ['sana', 'M', 'built', 'Add my support', 'to back an existing report', 'it gets more weight without a duplicate', ['Supporter count +1, once per citizen', '“Support added. You will get updates.”', 'Card shows “✓ You support this complaint”']],
  'US-08': ['ayesha', 'M', 'built', 'Tracking ID', 'a reference number', 'I can follow up or quote it to the helpline', ['Format KHI-YYMM-NNNNN', 'Monospace, left to right even in Urdu', 'Shown on receipt, cards and detail']],
  'US-09': ['ayesha', 'M', 'built', 'Progress timeline', 'to see where my complaint is', 'I know it hasn’t been forgotten', ['Submitted → Verified → Assigned → In progress → Resolved', 'Current step highlighted, with dates', 'Department, ETA and latest updates shown']],
  'US-10': ['javed', 'S', 'built', 'Before and after photos', 'before and after photos side by side', 'anyone can judge the fix', ['Citizen photo under Before', 'After shows “awaiting after photo” until uploaded', 'Both visible on the complaint detail']],
  'US-11': ['ayesha', 'S', 'built', 'Status counts & filters', 'counts by status', 'I see everything at a glance', ['Tiles: Total, Pending, In progress, Resolved', 'Tap a tile to open the filtered list', 'Empty filter shows “Nothing here yet”']],
  'US-12': ['ayesha', 'M', 'built', '“Yes, it is fixed”', 'to confirm the fix myself', 'it closes only when the problem is gone', ['Complaints in Verification ask “Is it actually fixed?”', 'Yes → “Thank you. Complaint closed.”', 'Home banner disappears']],
  'US-13': ['rafiq', 'M', 'built', '“No” reopens it', 'to reject a fake fix', 'the city can’t close it on paper only', ['No → status Reopened, “not fixed” update added', 'Escalated to the Town Municipal Officer', 'Saved, and still there after a reload']],
  'US-14': ['ayesha', 'S', 'built', 'Confirmation banner', 'to be reminded when a fix is waiting for me', 'I don’t miss it', ['“One fix needs your confirmation” on Home', 'Shows complaint title and area', 'Review button opens the complaint']],
  'US-15': ['ayesha', 'S', 'demo', 'Alerts list', 'one list of all updates', 'I don’t open each complaint', ['Confirmation requests listed first', 'Unread badge on the Alerts tab', '“Mark all read” button']],
  'US-16': ['rafiq', 'S', 'demo', 'Push & SMS updates', 'updates by SMS', 'I’m informed without mobile data', ['Push and SMS switches in Profile', 'Choices saved on the device', 'Real sending needs the backend']],
  'US-17': ['rafiq', 'C', 'built', 'Help & FAQ', 'quick answers and a helpline', 'I know what to do when stuck', ['FAQs expand in place', 'How long a fix takes, no-account reporting, wrong fixes', 'Helpline 1339, 8 am to 8 pm']],
  'US-18': ['rafiq', 'M', 'built', 'Urdu, right to left', 'the whole app in Urdu', 'I can use it on my own', ['One tap on اردو switches every string', 'Layout mirrors (dir="rtl"), Nastaliq font', 'Tracking IDs stay left to right']],
  'US-19': ['rafiq', 'M', 'built', 'Accessible by default', 'big, clear controls', 'I don’t mis-tap on a small screen', ['Tap targets ≥ 44 px, visible focus rings', 'Roles and aria labels on tabs, switches, dialog', 'Respects reduced motion']],
  'US-20': ['rafiq', 'M', 'built', 'Saved on the device', 'my reports to survive a bad connection', 'I never lose a report', ['Complaints, support, verdicts saved locally', 'Photos downscaled to JPEG first', 'Survives reloads and restarts']],
  'US-21': ['ayesha', 'S', 'built', 'Android app', 'a real app on my phone', 'it’s one tap from my home screen', ['Capacitor app pk.shehriawaz.citizen', 'Camera & location permissions', 'CI builds an APK on every push']],
  'US-22': ['imran', 'M', 'built', 'Auto-routing', 'complaints routed by category', 'nobody sorts them by hand', ['Each category maps to a department', 'e.g. Streetlight → Street Lighting Cell', 'Department shown to the citizen']],
  'US-23': ['imran', 'S', 'demo', 'Priority by support', 'complaints ranked by residents affected', 'I fix the most important first', ['Supporter count stored on each complaint', 'One support per citizen', 'Queue sorting in the manager view']],
  'US-24': ['javed', 'M', 'planned', 'Upload the after photo', 'to upload an after photo and mark it done', 'the citizen is asked to confirm', ['After photo attached to the complaint', 'Status moves to Verification', 'Citizen sees “Is it actually fixed?”']],
  'US-25': ['imran', 'M', 'demo', 'Escalation on reopen', 'reopened complaints escalated to me', 'failed fixes are visible', ['“No” sets status to Reopened', 'Message names the Town Municipal Officer', 'Appears in the TMO queue (backend)']],
  'US-26': ['imran', 'C', 'planned', 'Abuse limits', 'a limit on reports per device per day', 'spam doesn’t flood the queue', ['Photo and GPS required on every report', 'Per-device daily cap', 'Duplicates merged via support']],
};

const STAGES = ['Report', 'Avoid duplicates', 'Track', 'Confirm', 'Stay informed'];
const EPICS = [
  { t: 'Report a problem in seconds', d: 'Photo → location → category. No typing, no account.', stage: 0, ids: ['US-01', 'US-02', 'US-03', 'US-04'] },
  { t: 'Avoid duplicate reports', d: 'One problem, one report, many supporters.', stage: 1, ids: ['US-05', 'US-06', 'US-07'] },
  { t: 'Track the complaint to the fix', d: 'A reference number, a department, a date and a timeline.', stage: 2, ids: ['US-08', 'US-09', 'US-10', 'US-11'] },
  { t: 'The citizen confirms the fix', d: 'Only the person who reported it can close it.', stage: 3, ids: ['US-12', 'US-13', 'US-14'] },
  { t: 'Stay informed', d: 'Updates come to you: in the app, by SMS, or from the helpline.', stage: 4, ids: ['US-15', 'US-16', 'US-17'] },
  { t: 'Works for everyone', d: 'Urdu first, accessible, offline-friendly, on Android and the web.', stage: -1, tag: 'Across all stages', ids: ['US-18', 'US-19', 'US-20', 'US-21'] },
  { t: 'City side: route, prioritise, fix', d: 'What the Town Municipal Officer and field teams need from the same data.', stage: -1, tag: 'Manager & field', ids: ['US-22', 'US-23', 'US-24', 'US-25', 'US-26'] },
];

const PRI = { M: 'Must', S: 'Should', C: 'Could' };
const STAT = { built: 'Built', demo: 'Demo data', planned: 'Planned' };
const STAT_DOT = { built: '#16a34a', demo: '#f59e0b', planned: '#a3b3b0' };

/* ---------- render helpers ---------- */
const foot = (label, page) => `<div class="foot"><div class="brand">${LOGO(20)} Shehri&nbsp;<span>Awaz</span><span style="color:#7fa39e;font-weight:500;margin-left:10px">${label}</span></div>${page ? `<div class="pg">${page}</div>` : ''}</div>`;
const legend = () => `<div class="legend"><span class="chip p-M">Must</span><span class="chip p-S">Should</span><span class="chip p-C">Could</span><span style="width:6px"></span><span class="chip s-built">Built</span><span class="chip s-demo">Demo data</span><span class="chip s-planned">Planned</span></div>`;
const want = (id) => `I want ${S[id][4]}`;

function personaSlide(key, i, total) {
  const p = PERSONAS[key];
  const meters = METERS.map((m, j) => `<div class="meter">${m}<span class="dots">${[0, 1, 2, 3, 4].map((d) => `<i class="${d < p.meters[j] ? 'on' : ''}"></i>`).join('')}</span></div>`).join('');
  return `<section class="slide" id="persona-${p.n}-${key}"><div class="card">
    <div class="p-left">
      <div class="top"><span class="num">PERSONA ${p.n}</span>${LOGO(26)}</div>
      <div class="p-avatar">${avatar(p.look)}</div>
      <div class="quote">${p.quoteUr ? `<span class="ur">${p.quoteUr}</span>` : ''}${p.quote}</div>
    </div>
    <div class="p-right">
      <div class="p-head">
        <div>
          <div class="eyebrow">${p.group} · User persona</div>
          <div class="p-name">${p.name}</div>
          <div class="p-role">${p.role}</div>
          <div class="meta">${p.meta.map(([k, v]) => `<span class="chip soft">${icon(k)}${v}</span>`).join('')}</div>
        </div>
        <div class="p-type"><span class="chip night">${p.type}</span></div>
      </div>
      <div class="col">
        <div class="h">Goal</div>
        <div class="goal">${p.goal}</div>
        <div class="blk"><div class="h">Needs</div><ul class="b">${p.needs.map((x) => `<li>${x}</li>`).join('')}</ul></div>
        <div class="blk"><div class="h">Frustrations</div><ul class="b x">${p.pains.map((x) => `<li>${x}</li>`).join('')}</ul></div>
      </div>
      <div class="col">
        <div class="tech"><div class="h">Tech &amp; context</div>${meters}</div>
        <div class="success"><div class="lab">Success looks like</div>${p.success}<div class="helps">${p.helps}</div></div>
      </div>
      <div class="p-stories"><div class="h">Key user stories</div>
        <div class="row" style="--n:${p.stories.length}">${p.stories.map((id) => `<div class="mini-story"><b>${id} · ${S[id][3]}</b>${want(id)}, so that ${S[id][5]}.</div>`).join('')}</div>
      </div>
    </div>
  </div>${foot('User personas', `${String(i).padStart(2, '0')} / ${String(total).padStart(2, '0')}`)}</section>`;
}

function overviewSlide(total) {
  const cards = Object.entries(PERSONAS).map(([k, p]) => `<div class="ov-p ${p.group === 'Citizen' ? '' : 'city'}">
      <div class="ov-av">${avatar(p.look)}</div>
      <div><span class="chip ${p.group === 'Citizen' ? 'night' : 'mint'}">${p.type}</span></div>
      <div class="nm" style="margin-top:8px">${p.name}</div>
      <div class="rl">${p.role}</div>
      <div class="lab">Goal</div><div class="tx"><b>${p.goal}</b></div>
      <div class="lab">Biggest frustration</div><div class="tx">${p.pains[0]}</div>
      <div class="lab">Success looks like</div><div class="tx">${p.success}</div>
      <div class="ids">${p.stories.map((s) => `<span>${s}</span>`).join('')}</div>
    </div>`).join('');
  return `<section class="slide" id="persona-00-overview"><div class="card ov">
    <div class="eyebrow">User personas · who we design for</div>
    <div class="ov-title">Three citizens. Two people at the city who fix things.</div>
    <p class="ov-sub">Every screen in Shehri Awaz traces back to one of these people and one of their goals.</p>
    <div class="ov-grid">${cards}</div>
  </div>${foot('User personas', `01 / ${String(total).padStart(2, '0')}`)}</section>`;
}

function storyCard(id) {
  const [pk, pri, st, title, w, so, ac] = S[id];
  const p = PERSONAS[pk];
  return `<div class="story">
    <div class="top"><span class="id">${id}</span><span class="chip p-${pri}">${PRI[pri]}</span><span class="chip s-${st}">${STAT[st]}</span></div>
    <div class="who"><div class="av">${avatar(p.look)}</div><div><b>As ${p.name.split(' ')[p.name.startsWith('Muhammad') ? 1 : 0]}</b><small>${p.role}</small></div></div>
    <div class="want"><em>${title.toUpperCase()}</em>I want ${w}</div>
    <div class="so"><em>so that</em> ${so}.</div>
    <div class="ac"><div class="lab">Acceptance criteria</div><ul>${ac.map((x) => `<li>${x}</li>`).join('')}</ul></div>
    <div class="serves"><span>Serves ${p.name.split(' ')[p.name.startsWith('Muhammad') ? 1 : 0]}’s goal</span>${p.goal}</div>
  </div>`;
}

function epicSlide(e, i, total) {
  const n = e.ids.length;
  const cols = n === 5 ? 'repeat(5, 1fr)' : `repeat(${n}, 1fr)`;
  const journey = e.stage >= 0
    ? STAGES.map((s, j) => `<span class="${j === e.stage ? 'on' : ''}">${j + 1} ${s}</span>`).join('')
    : `<span class="on">${e.tag}</span>`;
  return `<section class="slide" id="stories-${String(i + 1).padStart(2, '0')}"><div class="card ep">
    <div class="ep-head">
      <div><div class="eyebrow">Epic ${i + 1} of ${EPICS.length} · User stories</div><div class="ep-title">${e.t}</div><div class="ep-sub">${e.d}</div></div>
      <div class="journey">${journey}</div>
    </div>
    <div class="ep-grid ${n >= 5 ? 'dense' : ''}" style="grid-template-columns:${cols}">${e.ids.map(storyCard).join('')}</div>
  </div>${foot('User stories', '')}<div style="position:absolute;right:44px;bottom:10px">${legend()}</div></section>`;
}

function storyMapSlide() {
  const pill = (id) => `<div class="pill"><span class="mono">${id}</span>${S[id][3]}<span class="dot" style="background:${STAT_DOT[S[id][2]]}"></span></div>`;
  const cols = EPICS.slice(0, 5).map((e, j) => `<div class="map-col"><h4><i>${j + 1}</i>${STAGES[j]}</h4>${e.ids.map(pill).join('')}</div>`).join('');
  const rows = EPICS.slice(5).map((e) => `<div class="map-row"><h5>${e.tag}</h5><div class="pills">${e.ids.map(pill).join('')}</div></div>`).join('');
  return `<section class="slide" id="stories-00-map"><div class="card map-card">
    <div class="ep-head" style="margin:0">
      <div><div class="eyebrow">User stories · story map</div><div class="ep-title">Report it. Track it. Confirm it.</div><div class="ep-sub">26 stories in 7 epics, following a complaint from the first photo to the citizen’s “Yes, it’s fixed”.</div></div>
      <div class="legend" style="margin-top:8px"><span class="chip s-built"><i class="dot" style="background:#16a34a"></i>Built</span><span class="chip s-demo"><i class="dot" style="background:#f59e0b"></i>Demo data</span><span class="chip s-planned"><i class="dot" style="background:#a3b3b0"></i>Planned</span></div>
    </div>
    <div class="map-cols">${cols}</div>
    ${rows}
    <div class="map-row"><h5>Who it serves</h5><div class="pills">${Object.values(PERSONAS).map((p) => { const c = Object.values(S).filter((x) => PERSONAS[x[0]] === p).length; return `<div class="pill who-pill"><span class="av">${avatar(p.look)}</span>${p.name}<span class="mono">${c} stories</span></div>`; }).join('')}</div></div>
  </div>${foot('User stories', '')}</section>`;
}

function renderPersonas(root) {
  const keys = Object.keys(PERSONAS);
  const total = keys.length + 1;
  root.innerHTML = overviewSlide(total) + keys.map((k, i) => personaSlide(k, i + 2, total)).join('');
}
function renderStories(root) {
  root.innerHTML = storyMapSlide() + EPICS.map((e, i) => epicSlide(e, i, EPICS.length)).join('');
}
