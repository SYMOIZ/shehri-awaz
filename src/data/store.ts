/**
 * Shehri Awaz data store.
 * Uses Cloud Firestore + Storage + anonymous Auth when VITE_FIREBASE_* env vars are set,
 * otherwise keeps everything in localStorage (same key as the admin/manager mockups,
 * so they see citizen reports when opened in the same browser).
 */
import seed from './seed.json';
import type { CitizenPrefs, Complaint, Snapshot } from './types';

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

interface FirebaseHandles {
  db: import('firebase/firestore').Firestore;
  fs: typeof import('firebase/firestore');
  storage: import('firebase/storage').FirebaseStorage;
  st: typeof import('firebase/storage');
}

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

export function firebaseConfig() {
  const env = import.meta.env;
  const cfg = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  };
  return cfg.apiKey && cfg.projectId && cfg.appId ? cfg : null;
}

export class ShehriStore {
  private complaints: Complaint[];
  private prefs: CitizenPrefs;
  private readAlerts: boolean;
  private fb: FirebaseHandles | null = null;
  private listeners = new Set<Listener>();

  constructor() {
    const saved = readJson<{ complaints?: Complaint[]; readAlerts?: boolean }>(STORAGE_KEY);
    this.complaints = saved?.complaints?.length ? saved.complaints : (seed as Complaint[]);
    this.readAlerts = saved?.readAlerts ?? false;
    this.prefs = { ...DEFAULT_PREFS, ...readJson<CitizenPrefs>(PREFS_KEY) };
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key !== STORAGE_KEY || !e.newValue) return;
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
      firebaseConnected: this.fb !== null,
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

  private persist() {
    const prev = readJson<Record<string, unknown>>(STORAGE_KEY) ?? {};
    writeJson(STORAGE_KEY, { ...prev, complaints: this.complaints, readAlerts: this.readAlerts });
  }

  async connectFirebase(): Promise<void> {
    const cfg = firebaseConfig();
    if (!cfg || this.fb) return;
    try {
      const [{ initializeApp, getApps }, auth, fs, st] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/firestore'),
        import('firebase/storage'),
      ]);
      const app = getApps()[0] ?? initializeApp(cfg);
      const a = auth.getAuth(app);
      if (!a.currentUser) await auth.signInAnonymously(a);
      const db = fs.getFirestore(app);
      const col = fs.collection(db, 'complaints');
      const first = await fs.getDocs(fs.query(col, fs.limit(1)));
      if (first.empty) {
        const batch = fs.writeBatch(db);
        (seed as Complaint[]).forEach((c) => batch.set(fs.doc(col, c.id), c));
        await batch.commit();
      }
      fs.onSnapshot(col, (qs) => {
        const list: Complaint[] = [];
        qs.forEach((d) => {
          list.push(d.data() as Complaint);
        });
        if (!list.length) return;
        list.sort((x, y) => (y.id > x.id ? 1 : -1));
        this.complaints = list;
        this.persist();
        this.emit();
      });
      this.fb = { db, fs, storage: st.getStorage(app), st };
      this.emit();
    } catch (err) {
      console.warn('[ShehriStore] Firebase unavailable, staying in local mode:', err);
    }
  }

  private async write(id: string, patch: Partial<Complaint>) {
    this.complaints = this.complaints.map((c) => (c.id === id ? { ...c, ...patch } : c));
    this.persist();
    this.emit();
    if (this.fb) {
      const { fs, db } = this.fb;
      await fs.setDoc(fs.doc(db, 'complaints', id), patch, { merge: true }).catch((e) => console.warn(e));
    }
  }

  async uploadPhoto(file: File, path: string): Promise<string> {
    if (this.fb) {
      try {
        const { st, storage } = this.fb;
        const r = st.ref(storage, `${path}/${Date.now()}_${file.name || 'photo.jpg'}`);
        await st.uploadBytes(r, file);
        return await st.getDownloadURL(r);
      } catch (e) {
        console.warn('[ShehriStore] Storage upload failed, keeping photo on device:', e);
      }
    }
    return downscale(file);
  }

  async createComplaint(input: { catIdx: number; anon: boolean; photo: File | null; lat: number; lng: number; area: string; now?: Date }): Promise<Complaint> {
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
    const beforePhoto = input.photo ? await this.uploadPhoto(input.photo, `complaints/${id}/before`) : '';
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
    if (this.fb) {
      const { fs, db } = this.fb;
      await fs.setDoc(fs.doc(db, 'complaints', id), record).catch((e) => console.warn(e));
    }
    return record;
  }

  verify(id: string, fixed: boolean, now = new Date()) {
    const c = this.complaints.find((x) => x.id === id);
    if (!c) return Promise.resolve();
    const when = fmtDate(now, false);
    const up: [string, [string, string]] = fixed
      ? [when, ['Resident confirmed the fix. Complaint closed.', 'شہری نے حل کی تصدیق کی۔ شکایت بند۔']]
      : [when, ['Resident says it is not fixed. Reopened and escalated.', 'شہری کے مطابق حل نہیں ہوا۔ دوبارہ کھولی گئی۔']];
    return this.write(id, { verdict: fixed ? 'ok' : 'no', status: fixed ? 'Resolved' : 'Reopened', ups: [up, ...c.ups] });
  }

  addSupport(id: string) {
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
