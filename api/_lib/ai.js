/**
 * AI triage of a complaint photo. Uses Gemini when GEMINI_API_KEY is set; otherwise a clearly
 * labelled keyword fallback (file name / hint text only, it cannot see the image).
 */
import { CATS, catIdxByKey, dept } from './catalog.js';

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    category: { type: 'STRING', enum: CATS.map((c) => c.key) },
    confidence: { type: 'NUMBER' },
    summary: { type: 'STRING' },
    severity: { type: 'STRING', enum: ['Low', 'Medium', 'High', 'Critical'] },
  },
  required: ['category', 'confidence', 'summary', 'severity'],
};

const PROMPT = `You triage civic complaints photographed by residents of Karachi, Pakistan.
Look at the photo and choose exactly one category:
- garbage: overflowing bins, dumped rubbish, litter piles
- sewerage: sewage overflow, blocked drains, flooded street with dirty water
- streetlight: broken, dark or damaged street lamp or pole
- road: pothole, cracked or damaged road surface
- manhole: open, missing or broken manhole cover
- other: anything else (or not a civic issue)
Return JSON with category, confidence (0 to 1), a one-sentence neutral summary of what you see, and severity (Low, Medium, High, Critical; Critical only for safety hazards such as an open manhole).`;

const KEYWORDS = [
  ['manhole', /manhole|open\s*cover|gutter\s*cover/i],
  ['sewerage', /sewer|sewage|drain|overflow|gutter/i],
  ['streetlight', /street\s*-?light|lamp|light\s*pole|pole|dark/i],
  ['road', /road|pothole|crack|asphalt|tarmac|street/i],
  ['garbage', /garbage|trash|waste|rubbish|litter|dump|bin|kachra|kuchra/i],
];

export function fallbackAnalyze({ hint = '', filename = '' }) {
  const text = `${hint} ${filename}`;
  for (const [key, re] of KEYWORDS) {
    if (re.test(text)) {
      return shape({ category: key, confidence: 0.55, summary: `Matched "${key}" from the description or file name.`, severity: key === 'manhole' ? 'Critical' : 'High' }, 'keyword-fallback');
    }
  }
  return shape({ category: 'other', confidence: 0, summary: 'AI is not configured, so this photo could not be identified. Please choose a category.', severity: 'Medium' }, 'keyword-fallback');
}

function shape(r, source) {
  const catIdx = catIdxByKey(r.category);
  const d = dept(CATS[catIdx].dept);
  return {
    category: CATS[catIdx].key,
    catIdx,
    confidence: Math.max(0, Math.min(1, Number(r.confidence) || 0)),
    summary: String(r.summary || '').slice(0, 300),
    severity: ['Low', 'Medium', 'High', 'Critical'].includes(r.severity) ? r.severity : 'Medium',
    deptId: d.id,
    dept: d.en,
    source,
  };
}

function parseDataUrl(u) {
  const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(String(u || ''));
  return m ? { mime: m[1], data: m[2] } : null;
}

export const aiMode = () => (process.env.GEMINI_API_KEY ? 'gemini' : 'fallback');

export async function analyze({ image, hint = '', filename = '' }) {
  const key = process.env.GEMINI_API_KEY;
  const img = parseDataUrl(image);
  if (!key || !img) return fallbackAnalyze({ hint, filename });
  const base = process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com';
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    const r = await fetch(`${base}/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: hint ? `${PROMPT}\nResident's note: ${hint}` : PROMPT }, { inline_data: { mime_type: img.mime, data: img.data } }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.1 },
      }),
    });
    clearTimeout(timer);
    if (!r.ok) throw new Error(`Gemini ${r.status}`);
    const j = await r.json();
    const text = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    return shape(JSON.parse(text), 'gemini');
  } catch (e) {
    const fb = fallbackAnalyze({ hint, filename });
    fb.summary = `Gemini unavailable (${e.message}). ${fb.summary}`;
    return fb;
  }
}
