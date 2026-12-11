/**
 * Shehri Awaz data store. Complaints live in localStorage on this device, under the same key
 * the admin and manager mockups use, so they see citizen reports opened in the same browser.
 */
import seed from './seed.json';
import * as remote from './api';
import type { AiResult, CitizenPrefs, Complaint, SessionUser, Snapshot } from './types';

const STORAGE_KEY = 'shehri-awaz-db-v1';
const PREFS_KEY = 'shehri-awaz-citizen-prefs';

export const CATS: [string, string, string][] = [
  ['Garbage', 'کچرا', '#d97706'],
  ['Sewerage', 'سیوریج', '#2563eb'],
  ['Streetlight', 'اسٹریٹ لائٹ', '#8b5cf6'],
  ['Road / pothole', 'سڑک / گڑھا', '#a16207'],
  ['Open manhole', 'کھلا مین ہول', '#e5484d'],
  ['Other', 'دیگر', '#64748b'],
];

const DEPTS: [string, string][] = [
  ['Solid Waste Management', 'سالڈ ویسٹ مینجمنٹ'],
  ['Water & Sewerage Board', 'واٹر اینڈ سیوریج بورڈ'],
  ['Street Lighting Cell', 'اسٹریٹ لائٹنگ سیل'],
  ['Works & Services', 'ورکس اینڈ سروسز'],
  ['Water & Sewerage Board', 'واٹر اینڈ سیوریج بورڈ'],
  ['Town Municipal Office', 'ٹاؤن میونسپل آفس'],
];

const URDU_MONTHS = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];

export function fmtDate(d: Date, ur: boolean, withYear = false): string {
  if (ur) return `${d.getDate()} ${URDU_MONTHS[d.getMonth()]}${withYear ? ' ' + d.getFullYear() : ''}`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });
}

type Listener = (s: Snapshot) => void;

const DEFAULT_PREFS: CitizenPrefs = { notif: true, sms: true, anon: false };

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
}

/** Data saved before the seed had photos keeps empty or placeholder photo fields: fill them in from the seed. */
function withSeedPhotos(list: Complaint[]): Complaint[] {
  const byId = new Map((seed as Complaint[]).map((c) => [c.id, c]));
  const stale = (v: string) => !v || v === 'uploaded' || v.startsWith('data:image/svg+xml');
  return list.map((c) => {
    const s = byId.get(c.id);
    if (!s) return c;
    return {
      ...c,
      beforePhoto: stale(c.beforePhoto) ? s.beforePhoto : c.beforePhoto,
      afterPhoto: stale(c.afterPhoto) && s.afterPhoto ? s.afterPhoto : c.afterPhoto,
    };
  });
}

export class ShehriStore {
  private complaints: Complaint[];
  private prefs: CitizenPrefs;
  private readAlerts: boolean;
  private listeners = new Set<Listener>();
  /** Set while a citizen is signed in: complaints then live on the server instead of this device. */
  private user: SessionUser | null = null;
  private timer: number | undefined;
  private sig = '';

  constructor() {
    const saved = readJson<{ complaints?: Complaint[]; readAlerts?: boolean }>(STORAGE_KEY);
    this.complaints = saved?.complaints?.length ? withSeedPhotos(saved.complaints) : (seed as Complaint[]);
    this.readAlerts = saved?.readAlerts ?? false;
    this.prefs = { ...DEFAULT_PREFS, ...readJson<CitizenPrefs>(PREFS_KEY) };
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (this.user || e.key !== STORAGE_KEY || !e.newValue) return;
        const next = readJson<{ complaints?: Complaint[] }>(STORAGE_KEY);
        if (next?.complaints?.length) {
          this.complaints = next.complaints;
          this.emit();
        }
      });
    }
  }

  private cached: Snapshot | null = null;

  /** Same object until something changes, as useSyncExternalStore requires. */
  snapshot(): Snapshot {
    return (this.cached ??= {
      complaints: this.complaints,
      prefs: this.prefs,
      readAlerts: this.readAlerts,
      user: this.user,
    });
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    this.cached = null;
    const snap = this.snapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  /** Start a signed-in session: complaints come from the API and refresh every 15 seconds. */
  async startSession(user: SessionUser) {
    this.user = user;
    this.complaints = [];
    this.sig = '';
    this.emit();
    await this.refresh();
    if (typeof window !== 'undefined') {
      window.clearInterval(this.timer);
      this.timer = window.setInterval(() => void this.refresh(), 15000);
    }
  }

  endSession() {
    if (typeof window !== 'undefined') window.clearInterval(this.timer);
    this.user = null;
    this.complaints = [];
    this.emit();
  }

  /** Pull the latest complaints from the server so all dashboards show the same status. */
  async refresh() {
    if (!this.user) return;
    try {
      const list = (await remote.listComplaints()).map(fixPhotos);
      const sig = JSON.stringify(list);
      if (sig === this.sig) return;
      this.sig = sig;
      this.complaints = list;
      this.emit();
    } catch {
      /* offline or server asleep: keep showing what we have */
    }
  }

  private replace(c: Complaint) {
    const next = fixPhotos(c);
    this.complaints = this.complaints.some((x) => x.id === next.id) ? this.complaints.map((x) => (x.id === next.id ? next : x)) : [next, ...this.complaints];
    this.sig = '';
    this.emit();
    return next;
  }

  /** Ask the AI what a photo shows. Returns null in local demo mode or if the call fails. */
  async analyze(file: File): Promise<AiResult | null> {
    if (!this.user) return null;
    try {
      const image = await this.uploadPhoto(file);
      return image ? await remote.analyze(image, file.name) : null;
    } catch {
      return null;
    }
  }

  private persist() {
    if (this.user) return;
    const prev = readJson<Record<string, unknown>>(STORAGE_KEY) ?? {};
    writeJson(STORAGE_KEY, { ...prev, complaints: this.complaints, readAlerts: this.readAlerts });
  }

  private async write(id: string, patch: Partial<Complaint>) {
    this.complaints = this.complaints.map((c) => (c.id === id ? { ...c, ...patch } : c));
    this.persist();
    this.emit();
  }

  /** Photos stay on the device as a downscaled JPEG data URL. */
  async uploadPhoto(file: File): Promise<string> {
    return downscale(file);
  }

  async createComplaint(input: { catIdx: number; anon: boolean; photo: File | null; lat: number; lng: number; area: string; ai?: AiResult | null; now?: Date }): Promise<Complaint> {
    if (this.user) {
      const photo = input.photo ? await this.uploadPhoto(input.photo) : '';
      const created = await remote.createComplaint({ catIdx: input.catIdx, anon: input.anon, photo, lat: input.lat, lng: input.lng, area: input.area, ai: input.ai });
      return this.replace(created);
    }
    const now = input.now ?? new Date();
    const yymm = String(now.getFullYear()).slice(2) + String(now.getMonth() + 1).padStart(2, '0');
    const used = new Set(this.complaints.map((c) => c.id));
    let id = '';
    do id = `KHI-${yymm}-${String(Math.floor(10000 + Math.random() * 89999))}`;
    while (used.has(id));
    const eta = new Date(now.getTime() + 3 * 86400000);
    const [cat, catUr] = CATS[input.catIdx] ?? CATS[5];
    const [dept, deptUr] = DEPTS[input.catIdx] ?? DEPTS[5];
    const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const beforePhoto = input.photo ? await this.uploadPhoto(input.photo) : '';
    const record: Complaint = {
      id,
      catIdx: input.catIdx,
      title: cat,
      titleUr: catUr,
      area: input.area,
      areaUr: input.area,
      status: 'Pending',
      sev: input.catIdx === 4 ? 'Critical' : 'High',
      age: 'Just now',
      date: fmtDate(now, false),
      dateUr: fmtDate(now, true),
      eta: `Due ${fmtDate(eta, false)}`,
      etaUr: `${fmtDate(eta, true)} تک`,
      etaDate: fmtDate(eta, false, true),
      dept,
      deptUr,
      assignee: 'Unassigned',
      supporters: 1,
      anon: input.anon,
      desc: '',
      lat: input.lat,
      lng: input.lng,
      beforePhoto,
      afterPhoto: '',
      k: 2,
      mine: true,
      ups: [
        [time, ['Photo and GPS verified.', 'تصویر اور جی پی ایس تصدیق شدہ۔']],
        [time, [`Complaint submitted and routed to ${dept}.`, `شکایت جمع ہو کر ${deptUr} کو بھیجی گئی۔`]],
      ],
    };
    this.complaints = [record, ...this.complaints];
    this.persist();
    this.emit();
    return record;
  }

  verify(id: string, fixed: boolean, now = new Date()) {
    if (this.user) return remote.verify(id, fixed).then((c) => void this.replace(c));
    const c = this.complaints.find((x) => x.id === id);
    if (!c) return Promise.resolve();
    const when = fmtDate(now, false);
    const up: [string, [string, string]] = fixed
      ? [when, ['Resident confirmed the fix. Complaint closed.', 'شہری نے حل کی تصدیق کی۔ شکایت بند۔']]
      : [when, ['Resident says it is not fixed. Reopened and escalated.', 'شہری کے مطابق حل نہیں ہوا۔ دوبارہ کھولی گئی۔']];
    return this.write(id, { verdict: fixed ? 'ok' : 'no', status: fixed ? 'Resolved' : 'Reopened', ups: [up, ...c.ups] });
  }

  addSupport(id: string) {
    if (this.user) return remote.support(id).then((c) => void this.replace(c));
    const c = this.complaints.find((x) => x.id === id);
    if (!c || c.supportedByMe) return Promise.resolve();
    return this.write(id, { supporters: (c.supporters || 1) + 1, supportedByMe: true });
  }

  markAlertsRead() {
    this.readAlerts = true;
    this.persist();
    this.emit();
  }

  togglePref(key: keyof CitizenPrefs) {
    this.prefs = { ...this.prefs, [key]: !this.prefs[key] };
    writeJson(PREFS_KEY, this.prefs);
    this.emit();
  }
}

/** Server photo paths are relative to the API; make them absolute for the Android build. */
function fixPhotos(c: Complaint): Complaint {
  return { ...c, beforePhoto: remote.withBase(c.beforePhoto), afterPhoto: remote.withBase(c.afterPhoto) };
}

/** Shrink a photo to a JPEG data URL so local mode does not overflow localStorage. */
function downscale(file: File, max = 960): Promise<string> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    const giveUp = window.setTimeout(() => resolve(''), 8000);
    img.onload = () => {
      window.clearTimeout(giveUp);
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k);
      cv.height = Math.round(img.height * k);
      cv.getContext('2d')?.drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = () => {
      window.clearTimeout(giveUp);
      URL.revokeObjectURL(url);
      resolve('');
    };
    img.src = url;
  });
}

export const store = new ShehriStore();
