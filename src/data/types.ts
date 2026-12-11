/** One complaint, in the same shape the admin and manager mockups use. */
export interface Complaint {
  id: string;
  catIdx: number;
  title: string;
  titleUr: string;
  area: string;
  areaUr: string;
  /** Pending | Assigned | In progress | Overdue | Verification | Resolved | Reopened */
  status: string;
  sev: string;
  age: string;
  date: string;
  dateUr: string;
  eta: string;
  etaUr: string;
  etaDate: string;
  dept: string;
  deptUr: string;
  assignee: string;
  supporters: number;
  anon: boolean;
  desc: string;
  lat: number;
  lng: number;
  beforePhoto: string;
  afterPhoto: string;
  k: number;
  mine: boolean;
  /** Newest first: [when, [english, urdu]] */
  ups: [string, [string, string]][];
  /** Citizen's answer to "Is it actually fixed?" */
  verdict?: 'ok' | 'no';
  supportedByMe?: boolean;
  /** Set by the server: AI identification of the photo. */
  ai?: AiResult | null;
}

/** What the AI saw in a complaint photo and which department it suggests. */
export interface AiResult {
  category: string;
  catIdx: number;
  confidence: number;
  summary: string;
  severity: string;
  deptId: string;
  dept: string;
  source: string;
  overridden?: boolean;
}

export interface SessionUser {
  id: string;
  role: string;
  name: string;
  email: string;
  username: string;
}

export interface CitizenPrefs {
  notif: boolean;
  sms: boolean;
  anon: boolean;
}

export interface Snapshot {
  complaints: Complaint[];
  prefs: CitizenPrefs;
  readAlerts: boolean;
  /** The signed-in citizen, or null in local demo mode. */
  user: SessionUser | null;
}

/** Citizen-facing status buckets used for chips, stats and filters. */
export type Bucket = 'pending' | 'progress' | 'resolved' | 'reopened';

export function bucketOf(c: Complaint): Bucket {
  if (c.verdict === 'no' || c.status === 'Reopened') return 'reopened';
  if (c.status === 'Pending') return 'pending';
  if (c.status === 'Verification' || c.status === 'Resolved') return 'resolved';
  return 'progress';
}

/** A fix is waiting on the citizen when the department marked it done and they have not answered. */
export function needsVerdict(c: Complaint): boolean {
  return c.mine && c.status === 'Verification' && !c.verdict;
}
