// Pure date, pacing, data and file-format logic. No DOM, so it can be tested in Node.
export const RESULT_TYPES = ['Awaiting result', 'No sperm reported', 'Nonmotile sperm reported', 'Motile sperm reported', 'Repeat requested'];
export const TRASH_DAYS = 30;

const pad = n => String(n).padStart(2, '0');
export const dayKey = value => { const d = new Date(value); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00`));
export const isStamp = v => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const utcDay = key => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
export const diffDays = (from, to) => Math.round(utcDay(to) - utcDay(from));
export const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n, 12)); };
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function defaults(today) {
  return {
    schema: 3, procedure: today, weeks: 12, goal: 20, abstinence: 7,
    entries: [], privateEntries: [], trash: [], defaultPrivate: false,
    countDisplayMode: 'all', paceIncludePrivate: false,
    sampleOverride: '', nextSampleDate: '', testDate: '', journeyStep: 'planning',
    cleared: false, clearanceDate: '', lab: {}, checks: [false, false, false, false], weekOne: [false, false, false, false],
    tests: [], symptoms: [], questions: '', notes: '', photo: '',
    partnerStudioEnabled: false, gameEnabled: false, discreet: false, neutral: false,
    theme: 'auto', textSize: 'normal', lock: null, lastBackup: '', introSeen: false,
    myCards: [], cardEdits: {},
    cardPrefs: { maxLevel: 2, blockedThemes: [], favorites: [], sent: [], hidden: [] },
    couple: {}, redeemed: {}
  };
}

export const sampleDate = s => s.nextSampleDate || s.sampleOverride || addDays(s.procedure, s.weeks * 7);

export function phase(s, today) {
  const since = Math.max(0, diffDays(s.procedure, today));
  const target = sampleDate(s);
  const until = diffDays(today, target);
  const name = s.cleared ? 'cleared' : since < s.abstinence ? 'recovery' : until > 0 ? 'waiting' : until === 0 ? 'due' : 'overdue';
  return { name, since, until, target, abstinenceLeft: Math.max(0, s.abstinence - since) };
}

export const listFor = (s, includePrivate) => includePrivate ? [...s.entries, ...s.privateEntries] : s.entries;
export const countOn = (list, day) => list.filter(e => dayKey(e) === day).length;
export const countBetween = (list, first, last) => list.filter(e => { const k = dayKey(e); return k >= first && k <= last; }).length;

// Rolling seven-calendar-day buckets, oldest first.
export function weeklyBuckets(list, today, weeks = 4) {
  return Array.from({ length: weeks }, (_, i) => {
    const last = addDays(today, -7 * (weeks - 1 - i));
    return countBetween(list, addDays(last, -6), last);
  });
}

// One simulated series drives both the projected total and the goal date.
export function project({ logged, goal, days, rate, mode = 'forward', loggedThisWeek = 0, weekday = 0, horizon = 730 }) {
  const restOfWeek = 7 - weekday; // Monday = 0, includes today
  const allowance = Math.min(Math.max(0, rate - loggedThisWeek), rate * restOfWeek / 7);
  const added = d => {
    if (d <= 0 || rate <= 0) return 0;
    if (mode !== 'week') return Math.floor(rate * d / 7 + 1e-9);
    const now = allowance * Math.min(d, restOfWeek) / restOfWeek;
    return Math.floor(now + rate * Math.max(0, d - restOfWeek) / 7 + 1e-9);
  };
  let goalDay = null;
  if (goal > 0) {
    for (let d = 0; d <= horizon; d++) if (logged + added(d) >= goal) { goalDay = d; break; }
  }
  return { total: logged + added(Math.max(0, days)), goalDay, added };
}

export function fillText(template, values) {
  return template
    .replace(/\{(\w+):([^|}]*)\|([^}]*)\}/g, (_, key, one, many) => Number(values?.[key]) === 1 ? one : many)
    .replace(/\{(goal|logged|left|days|weekly)\}/g, (_, key) => values ? String(values[key]) : '');
}
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
// People type {count}; stored wording uses {Left} at the start of a sentence and {left} elsewhere.
export const fromTyped = t => t.replace(/(^|[.!?]\s+)\{count\}/g, '$1{Left}').replace(/\{count\}/g, '{left}');
export const toTyped = t => (t || '').replace(/\{[Ll]eft\}/g, '{count}');
// Built-in cards with the person's edits applied, followed by their own cards.
export const allCards = (builtIn, edits = {}, mine = []) => [
  ...builtIn.map(c => edits[c.id] ? { ...c, ...edits[c.id], thread: undefined, edited: true } : c),
  ...mine.map(c => ({ format: 'classic', themes: ['mine'], ...c, own: true }))
];

// The counted wording is used only when numbers are wanted and something is left to count.
export function cardText(card, values) {
  if (!card.counted || !(values?.left > 0)) return card.text;
  const word = WORDS[values.left] || String(values.left);
  return card.counted.replace(/\{left\}/g, word).replace(/\{left:([^|}]*)\|([^}]*)\}/g, (_, one, many) => values.left === 1 ? one : many).replace('{Left}', word[0].toUpperCase() + word.slice(1));
}

export const symptomWarning = (pain, note) => Number(pain) >= 8 || /\b(fever|chills|pus|discharge from|bleeding|spreading|red and hot|rapid(ly)? swell|very swollen|swelling (is )?(worse|worsening|growing))/i.test(note || '');

const icsText = v => String(v).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
export function calendar(events, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ClearPath//Reminders//EN'];
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${e.date.replace(/-/g, '')}-${e.id}@clearpath.invalid`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${e.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(e.date, 1).replace(/-/g, '')}`,
      `SUMMARY:${icsText(e.title)}`, `DESCRIPTION:${icsText(e.description || '')}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(e.title)}`, 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

// ---------- validation and migration ----------
const whole = (v, min, max) => Number.isInteger(Number(v)) && v !== '' && v !== null && Number(v) >= min && Number(v) <= max;
const stamps = v => Array.isArray(v) && v.every(isStamp);
const objects = v => Array.isArray(v) && v.every(x => x && typeof x === 'object');
export const readable = d => !!d && typeof d === 'object' && stamps(d.entries) && (d.privateEntries === undefined || stamps(d.privateEntries))
  && ['tests', 'symptoms', 'trash'].every(k => d[k] === undefined || objects(d[k]));

const legacyDay = title => { const t = Date.parse(String(title).split(' · ')[0]); return Number.isNaN(t) ? '' : dayKey(t); };
function upgradeTest(t) {
  if (t.id) return t;
  const [first, ...rest] = String(t.title || '').split(' · ');
  const type = rest.join(' · ') || first;
  const note = t.detail && t.detail !== 'No notes' ? String(t.detail) : '';
  return { id: uid(), date: legacyDay(t.title), type, note, lab: '', image: '' };
}
function upgradeSymptom(x) {
  if (x.id) return x;
  const pain = Number(/Pain (\d+)\/10/.exec(x.title || '')?.[1] ?? 0);
  const [location = '', activity = '', ...note] = String(x.detail || '').split(' · ');
  return { id: uid(), date: legacyDay(x.title), pain, location, activity, note: note.join(' · ') };
}

// Returns a complete, current-shape copy. Records are never dropped; bad settings are reset and reported.
export function normalise(input, today) {
  const base = defaults(today);
  const data = { ...input };
  const repaired = [];
  const rules = {
    procedure: isDay, weeks: v => whole(v, 1, 52), goal: v => whole(v, 0, 500), abstinence: v => whole(v, 0, 60),
    photo: v => typeof v === 'string', checks: Array.isArray, weekOne: Array.isArray,
    lab: v => !!v && typeof v === 'object', myCards: v => Array.isArray(v) && v.every(c => c && typeof c.id === 'string' && typeof c.text === 'string'), cardEdits: v => !!v && typeof v === 'object', cardPrefs: v => !!v && typeof v === 'object'
  };
  for (const [key, ok] of Object.entries(rules)) {
    if (key in data ? !ok(data[key]) : ['procedure', 'weeks', 'goal'].includes(key)) { delete data[key]; repaired.push(key); }
  }
  const out = { ...base, ...data };
  for (const k of ['weeks', 'goal', 'abstinence']) out[k] = Number(out[k]);
  out.cardPrefs = { ...base.cardPrefs, ...out.cardPrefs };
  if (!input.cardPrefs && input.partner?.partnerTone) out.cardPrefs.maxLevel = Math.min(5, Math.max(1, Number(input.partner.partnerTone) || 2));
  delete out.partner;
  out.entries = [...out.entries].sort();
  out.privateEntries = [...(out.privateEntries || [])].sort();
  out.tests = (out.tests || []).map(upgradeTest);
  out.symptoms = (out.symptoms || []).map(upgradeSymptom);
  out.schema = 3;
  return { data: out, repaired };
}

export function purgeTrash(s, now = Date.now()) {
  s.trash = s.trash.filter(t => now - Date.parse(t.deletedAt) < TRASH_DAYS * 86400000);
}

// Merge keeps everything from both sides; identical entry times count once per duplicate.
export function merge(current, incoming) {
  const times = (a, b) => {
    const left = [...a];
    const extra = b.filter(x => { const i = left.indexOf(x); if (i < 0) return true; left.splice(i, 1); return false; });
    return [...a, ...extra].sort();
  };
  const records = (a, b) => [...a, ...b.filter(x => !a.some(y => y.id === x.id || (y.date === x.date && y.type === x.type && y.pain === x.pain && y.note === x.note)))];
  return {
    ...current,
    entries: times(current.entries, incoming.entries), privateEntries: times(current.privateEntries, incoming.privateEntries),
    myCards: [...(current.myCards || []), ...(incoming.myCards || []).filter(c => !(current.myCards || []).some(x => x.id === c.id))],
    cardEdits: { ...incoming.cardEdits, ...current.cardEdits },
    tests: records(current.tests, incoming.tests), symptoms: records(current.symptoms, incoming.symptoms)
  };
}

// ---------- encrypted backups ----------
const b64 = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function key(passphrase, salt, iterations) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encrypt(text, passphrase, iterations = 310000) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(passphrase, salt, iterations), new TextEncoder().encode(text));
  return JSON.stringify({ app: 'ClearPath', encrypted: 1, iterations, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) });
}
export async function decrypt(envelope, passphrase) {
  const e = typeof envelope === 'string' ? JSON.parse(envelope) : envelope;
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(e.iv) }, await key(passphrase, unb64(e.salt), e.iterations), unb64(e.data));
    return new TextDecoder().decode(plain);
  } catch { throw new Error('Wrong passphrase or damaged file'); }
}
export async function hashPasscode(code, salt = b64(crypto.getRandomValues(new Uint8Array(12)))) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + code));
  return { salt, hash: b64(new Uint8Array(digest)) };
}
