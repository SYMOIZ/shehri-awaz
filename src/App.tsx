import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { CATS, store as defaultStore, type ShehriStore } from './data/store';
import { bucketOf, needsVerdict, type AiResult, type Bucket, type Complaint, type Snapshot } from './data/types';
import { AREAS, FALLBACK_POS, MAP_BG, distanceM, fmtCoords, getPosition, gmapsEmbed, gmapsUrl, project, type LatLng } from './geo';
import { FAQS, makeT, type Key, type Tr } from './i18n';
import { LogoMark, TAB_ICONS } from './brand';
import { LiveMap, type Mark } from './LiveMap';

type View = 'home' | 'complaints' | 'detail' | 'nearby' | 'alerts' | 'profile';
type Filter = 'all' | 'pending' | 'progress' | 'resolved';

const CHIP: Record<Bucket, [string, string]> = {
  pending: ['#fdf1dc', '#8a5a0a'],
  progress: ['#e0f2ef', '#0f766e'],
  resolved: ['#dff3e6', '#1f7a3a'],
  reopened: ['#fde8e6', '#b3261e'],
};
const DEPT_UR: Record<string, string> = { swm: 'سالڈ ویسٹ مینجمنٹ', water: 'واٹر اینڈ سیوریج بورڈ', light: 'اسٹریٹ لائٹنگ سیل', works: 'ورکس اینڈ سروسز', tmo: 'ٹاؤن میونسپل آفس' };
const BUCKET_KEY: Record<Bucket, Key> = { pending: 'pending', progress: 'progress', resolved: 'resolved', reopened: 'reopenedSt' };

function inFilter(c: Complaint, f: Filter) {
  const b = bucketOf(c);
  if (f === 'all') return true;
  if (f === 'progress') return b === 'progress' || b === 'reopened';
  return b === f;
}

function useStore(s: ShehriStore): Snapshot {
  const subscribe = useCallback((cb: () => void) => s.subscribe(cb), [s]);
  return useSyncExternalStore(subscribe, () => s.snapshot());
}

function Chip({ c, t }: { c: Complaint; t: Tr }) {
  const b = bucketOf(c);
  return (
    <span className="chip" style={{ background: CHIP[b][0], color: CHIP[b][1] }}>
      {t(BUCKET_KEY[b])}
    </span>
  );
}

function Photo({ src, label, className, dim }: { src?: string; label: string; className?: string; dim?: boolean }) {
  if (src) return <img className={`ph ${className ?? ''}`} src={src} alt={label} />;
  return (
    <div className={`ph ${className ?? ''}`} style={dim ? { opacity: 0.55 } : undefined}>
      {label}
    </div>
  );
}

function ComplaintCard({ c, ur, t, onOpen }: { c: Complaint; ur: boolean; t: Tr; onOpen: (id: string) => void }) {
  return (
    <button className="card row" onClick={() => onOpen(c.id)}>
      <Photo src={c.beforePhoto} label="photo" className="thumb" />
      <div className="grow">
        <div className="between">
          <Chip c={c} t={t} />
          <span className="mono id">{c.id}</span>
        </div>
        <div className="title">{ur ? c.titleUr : c.title}</div>
        <div className="muted small">
          {CATS[c.catIdx]?.[ur ? 1 : 0]} · {ur ? c.areaUr : c.area}
        </div>
        <div className="muted small">
          {ur ? c.dateUr : c.date} · {ur ? c.etaUr : c.eta}
        </div>
      </div>
    </button>
  );
}

function MapPins({ items, center, sel, onPick, small }: { items: Complaint[]; center: LatLng; sel?: string; onPick?: (id: string) => void; small?: boolean }) {
  return (
    <>
      {items.map((c) => {
        const p = project(c, center);
        if (!p) return null;
        const color = bucketOf(c) === 'resolved' ? '#16a34a' : CATS[c.catIdx]?.[2] ?? '#64748b';
        const size = small ? 14 : sel === c.id ? 30 : 22;
        const style = { left: `${p.x}%`, top: `${p.y}%`, width: size, height: size, margin: -size / 2, background: color };
        return onPick ? (
          <button key={c.id} className="pin" style={style} aria-label={`${CATS[c.catIdx]?.[0]} ${c.area}`} onClick={() => onPick(c.id)} />
        ) : (
          <div key={c.id} className="pin" style={style} />
        );
      })}
      <div className="me" />
    </>
  );
}

const markOf = (c: Complaint): Mark => ({
  id: c.id,
  lat: c.lat,
  lng: c.lng,
  color: bucketOf(c) === 'resolved' ? '#16a34a' : CATS[c.catIdx]?.[2] ?? '#64748b',
  label: `${CATS[c.catIdx]?.[0] ?? ''} · ${c.area}`,
});

interface ReportState {
  step: 0 | 1 | 2 | 3 | 4;
  photo: File | null;
  photoUrl: string;
  pos: LatLng | null;
  accuracy: number | null;
  cat: number;
  dupOk: boolean;
  anon: boolean;
  busy: boolean;
  created: Complaint | null;
  /** AI identification of the photo (signed-in mode only). */
  ai: AiResult | null;
  aiBusy: boolean;
  /** Area chosen by hand instead of the GPS fix. */
  areaName: string;
}

const CLOSED_REPORT: ReportState = { step: 0, photo: null, photoUrl: '', pos: null, accuracy: null, cat: -1, dupOk: false, anon: false, busy: false, created: null, ai: null, aiBusy: false, areaName: '' };

export default function App({ store = defaultStore, now = new Date(), onSignOut }: { store?: ShehriStore; now?: Date; onSignOut?: () => void }) {
  const snap = useStore(store);
  const [ur, setUr] = useState(false);
  const [view, setView] = useState<View>('home');
  const [sel, setSel] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [pinId, setPinId] = useState('');
  const [faq, setFaq] = useState(-1);
  const [toast, setToast] = useState('');
  const [rep, setRep] = useState<ReportState>(CLOSED_REPORT);
  const [here, setHere] = useState<LatLng>(FALLBACK_POS);
  const toastTimer = useRef<number | undefined>(undefined);
  const scroller = useRef<HTMLDivElement>(null);
  const t = useMemo(() => makeT(ur), [ur]);

  useEffect(() => {
    let live = true;
    getPosition(4000).then(({ pos }) => live && setHere(pos));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo?.({ top: 0 });
  }, [view, sel]);

  const say = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2400);
  };

  const mine = snap.complaints.filter((c) => c.mine);
  const others = snap.complaints.filter((c) => !c.mine);
  const verifyFirst = mine.find(needsVerdict);
  const nearbyCount = others.filter((c) => distanceM(c, here) <= 2000).length;
  const nearbySorted = [...others].sort((a, b) => distanceM(a, here) - distanceM(b, here));
  const pin = others.find((c) => c.id === pinId) ?? nearbySorted[0];
  const cur = snap.complaints.find((c) => c.id === sel);

  const notes = mine
    .flatMap((c) =>
      c.ups.slice(0, 2).map((u, j) => ({
        key: `${c.id}-${j}`,
        id: c.id,
        title: j === 0 && needsVerdict(c) ? t('isFixed') : ur ? c.titleUr : c.title,
        body: u[1][ur ? 1 : 0],
        when: u[0],
        ch: j % 2 ? 'App' : 'SMS',
        prio: (needsVerdict(c) ? 0 : 1) + j,
      })),
    )
    .sort((a, b) => a.prio - b.prio);
  const unread = snap.readAlerts ? 0 : Math.min(2, notes.length);

  const open = (id: string) => {
    setSel(id);
    setView('detail');
  };

  const startReport = () => setRep({ ...CLOSED_REPORT, step: 1, anon: snap.prefs.anon });

  const onPhoto = (file: File | undefined) => {
    if (!file) return;
    setRep((r) => ({ ...r, step: 2, photo: file, photoUrl: URL.createObjectURL(file), pos: null }));
    getPosition().then(({ pos, accuracy }) => setRep((r) => (r.step === 2 ? { ...r, pos, accuracy } : r)));
    if (snap.user) {
      setRep((r) => ({ ...r, aiBusy: true, ai: null }));
      store.analyze(file).then((ai) =>
        setRep((r) => {
          if (r.photo !== file) return r;
          return { ...r, aiBusy: false, ai, cat: ai && ai.confidence >= 0.5 && ai.category !== 'other' && r.cat < 0 ? ai.catIdx : r.cat };
        }),
      );
    }
  };

  const chooseArea = (name: string) => {
    const a = AREAS.find((x) => x.name === name);
    if (!a) {
      getPosition().then(({ pos, accuracy }) => setRep((r) => ({ ...r, pos, accuracy, areaName: '' })));
      return;
    }
    setRep((r) => ({ ...r, pos: { lat: a.lat, lng: a.lng }, accuracy: null, areaName: a.name }));
  };

  const dup =
    rep.step === 3 && rep.cat >= 0 && rep.pos
      ? others.find((c) => c.catIdx === rep.cat && bucketOf(c) !== 'resolved' && distanceM(c, rep.pos!) <= 300)
      : undefined;
  const showDup = !!dup && !rep.dupOk;
  const canSubmit = rep.cat >= 0 && !showDup && !rep.busy;

  const nearestArea = (p: LatLng) => {
    if (rep.areaName) return rep.areaName;
    const best = [...snap.complaints].sort((a, b) => distanceM(a, p) - distanceM(b, p))[0];
    return best && distanceM(best, p) < 1500 ? best.area : fmtCoords(p);
  };

  const submit = async () => {
    if (!canSubmit || !rep.pos) return;
    setRep((r) => ({ ...r, busy: true }));
    try {
      const created = await store.createComplaint({ catIdx: rep.cat, anon: rep.anon, photo: rep.photo, lat: rep.pos.lat, lng: rep.pos.lng, area: nearestArea(rep.pos), ai: rep.ai });
      setRep((r) => ({ ...r, step: 4, busy: false, created }));
    } catch {
      setRep((r) => ({ ...r, busy: false }));
      say(ur ? 'جمع نہیں ہو سکی۔ دوبارہ کوشش کریں۔' : 'Could not submit. Please try again.');
    }
  };

  const support = async (id: string) => {
    await store.addSupport(id);
    setRep(CLOSED_REPORT);
    say(t('supportAdded'));
  };

  const count = (f: Filter) => mine.filter((c) => inFilter(c, f)).length;
  const stats: [Filter, Key, string][] = [
    ['all', 'total', '#17332f'],
    ['pending', 'pending', '#f59e0b'],
    ['progress', 'progress', '#14b8a6'],
    ['resolved', 'resolved', '#16a34a'],
  ];

  const tabs: [keyof typeof TAB_ICONS, Key][] = [
    ['home', 'home'],
    ['complaints', 'complaints'],
    ['nearby', 'map'],
    ['alerts', 'alertsTab'],
    ['profile', 'profile'],
  ];

  const today = now.toLocaleDateString(ur ? 'ur-PK' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="stage">
      <aside className="intro">
        <div className="intro-brand">
          <LogoMark size={48} />
          <div>
            <b>
              Shehri <span className="teal">Awaz</span>
            </b>
            <div className="intro-ur" lang="ur" dir="rtl">
              شہری آواز
            </div>
          </div>
        </div>
        <div className="eyebrow">Karachi · Citizen app</div>
        <h1>Your voice, on the map.</h1>
        <p>Report a civic problem in three taps, follow it to the fix, and decide yourself whether it is really fixed. In English and Urdu.</p>
        <ol className="pillars">
          <li>
            <b>Report</b>
            <span>Photo, GPS and category. No typing.</span>
          </li>
          <li>
            <b>Track</b>
            <span>Tracking ID, department, timeline, SMS updates.</span>
          </li>
          <li>
            <b>Confirm</b>
            <span>Only the citizen can close a complaint. “No” reopens and escalates it.</span>
          </li>
        </ol>
        <div className="intro-foot">Duplicate reports are merged with Add my support · anonymous reporting · works offline</div>
      </aside>

      <div className="device">
        <div className="app" dir={ur ? 'rtl' : 'ltr'} lang={ur ? 'ur' : 'en'} data-ur={ur || undefined}>
          <div className={`toast ${toast ? 'show' : ''}`} role="status" aria-live="polite">
            {toast}
          </div>

          <main className="scroll" ref={scroller}>
            {view === 'home' && (
              <>
                <header className="hero">
                  <div className="blob" />
                  <div className="between rel">
                    <div className="brand">
                      <LogoMark size={34} />
                      <div>
                        <b className="brand-name">
                          Shehri <span className="brand-accent">Awaz</span>
                        </b>
                        <div className="brand-tag">{t('tagline')}</div>
                      </div>
                    </div>
                    <button className="lang" onClick={() => setUr(!ur)}>
                      {ur ? 'English' : 'اردو'}
                    </button>
                  </div>
                  <div className="rel date">{today}</div>
                  <div className="rel welcome">{snap.user ? (ur ? `خوش آمدید، ${snap.user.name.split(' ')[0]}` : `Welcome back, ${snap.user.name.split(' ')[0]}`) : t('welcome')}</div>
                  <div className="rel sub">{t('sub')}</div>
                  <div className="rel offline">{snap.user ? t('synced') : t('offline')}</div>
                  <button className="rel cta" onClick={startReport}>
                    <span className="plus">+</span>
                    {t('report')}
                  </button>
                </header>

                <div className="stats">
                  {stats.map(([f, k, color]) => (
                    <button
                      key={f}
                      className="stat"
                      onClick={() => {
                        setFilter(f);
                        setView('complaints');
                      }}
                    >
                      <div className="stat-l">
                        <i style={{ background: color }} />
                        {t(k)}
                      </div>
                      <div className="stat-n">{count(f)}</div>
                    </button>
                  ))}
                </div>

                {verifyFirst && (
                  <button className="verify-banner" onClick={() => open(verifyFirst.id)}>
                    <span className="grow">
                      <b>{t('vb')}</b>
                      <br />
                      <span className="small">
                        {ur ? verifyFirst.titleUr : verifyFirst.title}, {ur ? verifyFirst.areaUr : verifyFirst.area}
                      </span>
                    </span>
                    <span className="pill-dark">{t('review')}</span>
                  </button>
                )}

                <div className="section-h">
                  <b>{t('mine')}</b>
                  <button className="link" onClick={() => setView('complaints')}>
                    {t('seeAll')}
                  </button>
                </div>
                <div className="list">
                  {mine.slice(0, 3).map((c) => (
                    <ComplaintCard key={c.id} c={c} ur={ur} t={t} onOpen={open} />
                  ))}
                </div>

                <div className="section-h">
                  <b>{t('nearby')}</b>
                  <button className="link" onClick={() => setView('nearby')}>
                    {t('openMap')}
                  </button>
                </div>
                <div className="map small-map" style={{ background: MAP_BG }}>
                  <LiveMap compact center={here} zoom={13} marks={others.map(markOf)} me={here} fallback={<MapPins items={others} center={here} small />} />
                  <div className="map-badge">{ur ? `2 کلومیٹر میں ${nearbyCount} مسائل` : `${nearbyCount} issues within 2 km`}</div>
                </div>
              </>
            )}

            {view === 'complaints' && (
              <>
                <div className="page-h">
                  <h2>{t('mine')}</h2>
                </div>
                <div className="filters" role="tablist">
                  {stats.map(([f, k]) => (
                    <button key={f} role="tab" aria-selected={filter === f} className={`filter ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
                      {t(k)} {count(f)}
                    </button>
                  ))}
                </div>
                <div className="list pad-b">
                  {mine
                    .filter((c) => inFilter(c, filter))
                    .map((c) => (
                      <ComplaintCard key={c.id} c={c} ur={ur} t={t} onOpen={open} />
                    ))}
                  {count(filter) === 0 && (
                    <div className="empty">
                      <b>{t('emptyH')}</b>
                      <br />
                      {t('emptyP')}
                    </div>
                  )}
                </div>
              </>
            )}

            {view === 'detail' && cur && <Detail c={cur} ur={ur} t={t} store={store} onBack={() => setView(cur.mine ? 'complaints' : 'nearby')} />}

            {view === 'nearby' && (
              <>
                <div className="page-h">
                  <h2>{t('nearby')}</h2>
                  <div className="muted small">{t('nearbySub')}</div>
                </div>
                <div className="legend">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className="leg">
                      <i style={{ background: CATS[i][2] }} />
                      {CATS[i][ur ? 1 : 0]}
                    </span>
                  ))}
                  <span className="leg">
                    <i style={{ background: '#16a34a' }} />
                    {t('resolved')}
                  </span>
                </div>
                <div className="map big-map" style={{ background: MAP_BG }}>
                  <LiveMap center={here} zoom={13} marks={others.map(markOf)} selId={pin?.id} onPick={setPinId} me={here} fallback={<MapPins items={others} center={here} sel={pin?.id} onPick={setPinId} />} />
                </div>
                {pin && (
                  <div className="panel pin-card">
                    <div className="between start">
                      <div>
                        <div className="pin-cat">{CATS[pin.catIdx]?.[ur ? 1 : 0]}</div>
                        <div className="muted small">{ur ? pin.areaUr : pin.area}</div>
                      </div>
                      {bucketOf(pin) === 'resolved' ? <Chip c={pin} t={t} /> : <span className="chip" style={{ background: CHIP.pending[0], color: CHIP.pending[1] }}>{t('alreadyReported')}</span>}
                    </div>
                    <div className="muted small meta">
                      {ur ? `${pin.supporters} رہائشی متاثر · ${pin.deptUr}` : `${pin.supporters} residents affected · ${pin.dept}`} · {Math.round(distanceM(pin, here)).toLocaleString()} m
                    </div>
                    {bucketOf(pin) !== 'resolved' &&
                      (pin.supportedByMe ? (
                        <div className="ok-line">✓ {t('supported')}</div>
                      ) : (
                        <>
                          <button className="btn-dark full" onClick={() => support(pin.id)}>
                            {t('support')}
                          </button>
                          <div className="hint">{t('noDup')}</div>
                        </>
                      ))}
                  </div>
                )}
              </>
            )}

            {view === 'alerts' && (
              <>
                <div className="page-h between">
                  <h2>{t('alerts')}</h2>
                  <button className="link" onClick={() => store.markAlertsRead()}>
                    {t('markRead')}
                  </button>
                </div>
                <div className="list pad-b">
                  {notes.length === 0 && <div className="empty">{t('noAlerts')}</div>}
                  {notes.map((n, j) => {
                    const u = j < unread;
                    return (
                      <button key={n.key} className={`note ${u ? 'unread' : ''}`} onClick={() => open(n.id)}>
                        <div className="dot" />
                        <div className="grow">
                          <div className="note-t">{n.title}</div>
                          <div className="muted small">{n.body}</div>
                          <div className="when">
                            {n.when} · {n.ch}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {view === 'profile' && (
              <>
                <div className="profile-h">
                  <div className="avatar">{snap.user ? snap.user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase() : 'AK'}</div>
                  <div>
                    <b className="big">{snap.user ? snap.user.name : 'Ayesha Khan'}</b>
                    <div className="muted small">{snap.user ? snap.user.email : '0321-•••4410 · Gulshan-e-Iqbal'}</div>
                  </div>
                </div>
                <div className="list">
                  {(
                    [
                      ['notif', 'pushT', 'pushD'],
                      ['sms', 'smsT', 'smsD'],
                      ['anon', 'anonT', 'anonD'],
                    ] as const
                  ).map(([k, a, b]) => (
                    <button key={k} className="card toggle" role="switch" aria-checked={snap.prefs[k]} onClick={() => store.togglePref(k)}>
                      <span className="grow">
                        <b>{t(a)}</b>
                        <br />
                        <span className="muted small">{t(b)}</span>
                      </span>
                      <span className={`sw ${snap.prefs[k] ? 'on' : ''}`}>
                        <span className="kn" />
                      </span>
                    </button>
                  ))}
                </div>
                {onSignOut && snap.user && (
                  <button className="btn-light full signout" onClick={onSignOut}>
                    {t('signOut')}
                  </button>
                )}
                <div className="panel help">
                  <div className="help-h">{t('help')}</div>
                  {FAQS.map(([q, a], j) => (
                    <button key={j} className="faq" aria-expanded={faq === j} onClick={() => setFaq(faq === j ? -1 : j)}>
                      <div className="between">
                        <span>{q[ur ? 1 : 0]}</span>
                        <span className="teal">{faq === j ? '−' : '+'}</span>
                      </div>
                      {faq === j && <div className="muted small">{a[ur ? 1 : 0]}</div>}
                    </button>
                  ))}
                  <div className="helpline">{t('helpline')}</div>
                </div>
              </>
            )}
          </main>

          <nav className="tabs">
            {tabs.map(([k, label]) => {
              const on = view === k || (k === 'complaints' && view === 'detail');
              return (
                <button key={k} className={`tab ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => setView(k)}>
                  <span className="tab-i">{TAB_ICONS[k]}</span>
                  <span className="tab-t">{t(label)}</span>
                  {k === 'alerts' && unread > 0 && <span className="badge">{unread}</span>}
                </button>
              );
            })}
          </nav>

          {rep.step > 0 && (
            <div className="scrim" onClick={(e) => e.target === e.currentTarget && setRep(CLOSED_REPORT)}>
              <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
                <div className="grab" />
                <div className="between">
                  <b id="sheet-title" className="big">
                    {t(rep.step === 1 ? 'addPhoto' : rep.step === 2 ? 'confirmLoc' : rep.step === 3 ? 'whatProblem' : 'submitted')}
                  </b>
                  <button className="x" aria-label={t('close')} onClick={() => setRep(CLOSED_REPORT)}>
                    ✕
                  </button>
                </div>
                {rep.step < 4 && (
                  <div className="bars">
                    {[1, 2, 3].map((n) => (
                      <div key={n} style={{ background: rep.step >= n ? '#0f766e' : '#d6dedc' }} />
                    ))}
                  </div>
                )}

                {rep.step === 1 && (
                  <>
                    <div className="drop">
                      <div className="cam">📷</div>
                      <div className="drop-t">{t('takePhoto')}</div>
                      <div className="row-c">
                        <label className="btn-dark">
                          {t('camera')}
                          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
                        </label>
                        <label className="btn-light">
                          {t('gallery')}
                          <input type="file" accept="image/*" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
                        </label>
                      </div>
                    </div>
                    <div className="hint">{t('minType')}</div>
                  </>
                )}

                {rep.step === 2 && (
                  <>
                    <div className="map loc-map" style={{ background: MAP_BG }}>
                      <LiveMap
                        center={rep.pos ?? FALLBACK_POS}
                        zoom={16}
                        pick={{ pos: rep.pos, onChange: (p) => setRep((r) => ({ ...r, pos: p, accuracy: null, areaName: '' })) }}
                        fallback={<div className="me big-me" />}
                      />
                      {rep.photoUrl && <img className="loc-photo" src={rep.photoUrl} alt="" />}
                    </div>
                    <div className="hint">{t('dragPin')}</div>
                    {rep.pos ? (
                      <>
                        <b>{nearestArea(rep.pos)}</b>
                        <div className="mono muted coords">
                          {fmtCoords(rep.pos)}
                          {rep.accuracy != null && ` · ±${Math.round(rep.accuracy)} m`}
                        </div>
                        <div className={rep.accuracy != null ? 'ok-line' : 'warn-line'}>{rep.accuracy != null ? `✓ ${t('gpsOk')}` : t('gpsApprox')}</div>
                        <a className="link gm-link" href={gmapsUrl(rep.pos)} target="_blank" rel="noopener noreferrer">
                          {t('openGmaps')}
                        </a>
                        <select className="area-pick" aria-label={t('wrongPlace')} value={rep.areaName} onChange={(e) => chooseArea(e.target.value)}>
                          <option value="">{t('myGps')}</option>
                          {AREAS.map((a) => (
                            <option key={a.name} value={a.name}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                        <button className="btn-dark full" onClick={() => setRep((r) => ({ ...r, step: 3 }))}>
                          {t('confirmLoc')}
                        </button>
                      </>
                    ) : (
                      <div className="muted">{t('locating')}</div>
                    )}
                  </>
                )}

                {rep.step === 3 && (
                  <>
                    {rep.aiBusy && <div className="ai-box">{t('aiLooking')}</div>}
                    {!rep.aiBusy && snap.user && (
                      <div className="ai-box">
                        {rep.ai && rep.ai.confidence >= 0.5 && rep.ai.category !== 'other' ? (
                          <>
                            <b>{t('aiSuggests')}: {CATS[rep.ai.catIdx]?.[ur ? 1 : 0]}</b> ({Math.round(rep.ai.confidence * 100)}%)
                            <br />
                            {t('aiRouted')}: {ur ? DEPT_UR[rep.ai.deptId] ?? rep.ai.dept : rep.ai.dept}
                            <br />
                            <span className="muted small">{t('aiChange')}</span>
                          </>
                        ) : (
                          t('aiOff')
                        )}
                      </div>
                    )}
                    <div className="cats">
                      {CATS.map((c, j) => (
                        <button key={j} className={`cat ${rep.cat === j ? 'on' : ''}`} aria-pressed={rep.cat === j} onClick={() => setRep((r) => ({ ...r, cat: j, dupOk: false }))}>
                          <i style={{ background: c[2] }} />
                          <span>{c[ur ? 1 : 0]}</span>
                        </button>
                      ))}
                    </div>
                    {showDup && dup && (
                      <div className="dup">
                        <b>{t('dupH')}</b>
                        <br />
                        {dup.id} · {Math.round(distanceM(dup, rep.pos!))} m · {ur ? `${dup.supporters} رہائشی` : `${dup.supporters} residents`}
                        <div className="row-c start">
                          <button className="btn-dark" onClick={() => support(dup.id)}>
                            {t('addSupport')}
                          </button>
                          <button className="btn-light" onClick={() => setRep((r) => ({ ...r, dupOk: true }))}>
                            {t('reportAnyway')}
                          </button>
                        </div>
                      </div>
                    )}
                    <button className="check" role="checkbox" aria-checked={rep.anon} onClick={() => setRep((r) => ({ ...r, anon: !r.anon }))}>
                      <span className={`box ${rep.anon ? 'on' : ''}`}>{rep.anon ? '✓' : ''}</span>
                      {t('anonymous')}
                    </button>
                    <button className="submit" disabled={!canSubmit} onClick={submit}>
                      {rep.busy ? t('submitting') : t('submit')}
                    </button>
                  </>
                )}

                {rep.step === 4 && rep.created && (
                  <div className="done">
                    <div className="tick">✓</div>
                    <div className="done-h">{t('received')}</div>
                    <div className="muted small">{t('saveId')}</div>
                    <div className="track-id mono">{rep.created.id}</div>
                    <div className="routed">
                      <b>{t('routed')}</b>
                      <br />
                      {ur ? rep.created.deptUr : rep.created.dept} · {t('etaThree')}
                    </div>
                    <div className="col">
                      <button
                        className="btn-dark"
                        onClick={() => {
                          open(rep.created!.id);
                          setRep(CLOSED_REPORT);
                        }}
                      >
                        {t('trackIt')}
                      </button>
                      <button className="btn-light" onClick={() => setRep(CLOSED_REPORT)}>
                        {t('done')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Detail({ c, ur, t, store, onBack }: { c: Complaint; ur: boolean; t: Tr; store: ShehriStore; onBack: () => void }) {
  const b = bucketOf(c);
  const doneCount = b === 'resolved' ? 5 : b === 'pending' ? 2 : 3;
  const current = b === 'resolved' ? -1 : b === 'pending' ? 2 : 3;
  const days = c.ups.map((u) => u[0]).reverse();
  const steps = t('steps').split('|');
  const hasAfter = b === 'resolved' || b === 'reopened';
  const askVerdict = c.mine && (c.status === 'Verification' || !!c.verdict);
  return (
    <>
      <div className="back-row">
        <button className="link back" onClick={onBack}>
          {t('back')}
        </button>
      </div>
      <div className="detail">
        <div>
          <div className="between">
            <span className="mono id">{c.id}</span>
            <Chip c={c} t={t} />
          </div>
          <h2 className="detail-h">{ur ? c.titleUr : c.title}</h2>
          <div className="muted">
            {CATS[c.catIdx]?.[ur ? 1 : 0]} · {ur ? c.areaUr : c.area}
          </div>
        </div>
        <div className="two">
          <div className="mini">
            <div className="lab">{t('dept')}</div>
            <b className="small">{ur ? c.deptUr : c.dept}</b>
          </div>
          <div className="mini">
            <div className="lab">{t('eta')}</div>
            <b className="small">{c.etaDate}</b>
          </div>
        </div>
        <div className="panel">
          <ol className="timeline">
            {steps.map((name, j) => {
              const dn = j < doneCount;
              const now = j === current;
              return (
                <li key={j} className={`${dn ? 'done' : ''} ${now ? 'now' : ''}`}>
                  <div className="rail">
                    <div className="node">{dn ? '✓' : ''}</div>
                    <div className="line" />
                  </div>
                  <div className="step">
                    <div className="step-t">{name}</div>
                    <div className="muted small">{dn ? days[Math.min(j, days.length - 1)] ?? '' : now ? t('current') : t('upcoming')}</div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="panel">
          <b>{t('photos')}</b>
          <div className="two mt">
            <div>
              <div className="lab">{t('before')}</div>
              <Photo src={c.beforePhoto} label={c.beforePhoto ? '' : t('before').toLowerCase()} className="tall" />
            </div>
            <div>
              <div className="lab">{t('after')}</div>
              <Photo src={c.afterPhoto} label={hasAfter ? t('after').toLowerCase() : t('awaitingAfter')} className="tall" dim={!hasAfter} />
            </div>
          </div>
        </div>
        {c.ai && c.ai.source !== 'seed' && (
          <div className="ai-box">
            <b>
              {t('aiBadge')}: {CATS[c.ai.catIdx]?.[ur ? 1 : 0]}
            </b>{' '}
            ({Math.round(c.ai.confidence * 100)}%)
          </div>
        )}
        <div className="panel">
          <div className="between">
            <b>{t('location')}</b>
            <a className="link" href={gmapsUrl(c)} target="_blank" rel="noopener noreferrer">
              {t('openGmaps')}
            </a>
          </div>
          <iframe className="gm-embed" title={t('location')} loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={gmapsEmbed(c)} />
        </div>
        {c.ups.length > 0 && (
          <div className="panel">
            <b>{t('updates')}</b>
            {c.ups.map((u, j) => (
              <div key={j} className="update">
                <span className="mono muted when-col">{u[0]}</span>
                <span>{u[1][ur ? 1 : 0]}</span>
              </div>
            ))}
          </div>
        )}
        {askVerdict && (
          <div className="verify">
            <b className="big">{t('isFixed')}</b>
            <div className="verify-sub">{t('isFixedSub')}</div>
            {!c.verdict && (
              <div className="col">
                <button className="btn-teal" onClick={() => store.verify(c.id, true)}>
                  {t('yes')}
                </button>
                <button className="btn-ghost" onClick={() => store.verify(c.id, false)}>
                  {t('no')}
                </button>
              </div>
            )}
            {c.verdict === 'ok' && <div className="thanks">{t('thanks')}</div>}
            {c.verdict === 'no' && <div className="reopened">{t('reopened')}</div>}
          </div>
        )}
      </div>
    </>
  );
}
