/** Categories (same order as src/data/store.ts CATS) and the departments that handle them. */
export const CATS = [
  { key: 'garbage', en: 'Garbage', ur: 'کچرا', dept: 'swm' },
  { key: 'sewerage', en: 'Sewerage', ur: 'سیوریج', dept: 'water' },
  { key: 'streetlight', en: 'Streetlight', ur: 'اسٹریٹ لائٹ', dept: 'light' },
  { key: 'road', en: 'Road / pothole', ur: 'سڑک / گڑھا', dept: 'works' },
  { key: 'manhole', en: 'Open manhole', ur: 'کھلا مین ہول', dept: 'water' },
  { key: 'other', en: 'Other', ur: 'دیگر', dept: 'tmo' },
];

export const DEPARTMENTS = [
  { id: 'swm', en: 'Solid Waste Management', ur: 'سالڈ ویسٹ مینجمنٹ' },
  { id: 'water', en: 'Water & Sewerage Board', ur: 'واٹر اینڈ سیوریج بورڈ' },
  { id: 'light', en: 'Street Lighting Cell', ur: 'اسٹریٹ لائٹنگ سیل' },
  { id: 'works', en: 'Works & Services', ur: 'ورکس اینڈ سروسز' },
  { id: 'tmo', en: 'Town Municipal Office', ur: 'ٹاؤن میونسپل آفس' },
];

export const dept = (id) => DEPARTMENTS.find((d) => d.id === id);
export const catIdxByKey = (key) => {
  const i = CATS.findIndex((c) => c.key === key);
  return i < 0 ? 5 : i;
};
