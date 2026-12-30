// Persistence. Stored data that cannot be read is never overwritten.
import { dayKey, defaults, normalise, readable, purgeTrash, merge, encrypt, decrypt } from './logic.js';

export const edition = document.documentElement.dataset.edition === 'clinic' ? 'clinic' : 'personal';
const KEY = edition === 'clinic' ? 'clearpath-clinic-v2' : 'clearpath-web-v2';
const OLD = edition === 'clinic' ? null : 'clearpath-web-v1';
const PREFIX = edition === 'clinic' ? 'clearpath-clinic-' : 'clearpath-web-';
export const today = () => dayKey(new Date());

export const store = { state: defaults(today()), blocked: null, repaired: [], isNew: false, onSaveError: () => {} };

const keepCopy = raw => { try { localStorage.setItem(`${KEY}-recovery-${Date.now()}`, raw); return true; } catch { return false; } };

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY) ?? (OLD && localStorage.getItem(OLD)); } catch { /* storage unavailable */ }
  if (raw === null || raw === undefined) { store.isNew = true; store.state.setupNeeded = true; save(); return; }
  let saved = null;
  try { saved = JSON.parse(raw); } catch { /* handled below */ }
  if (!readable(saved)) { store.blocked = { raw }; return; }
  const { data, repaired } = normalise(saved, today());
  // Keep the original before changing its shape or resetting a setting.
  if ((saved.schema !== 3 || repaired.length) && !keepCopy(raw)) { store.blocked = { raw }; return; }
  if (repaired.includes('procedure')) data.setupNeeded = true;
  store.state = data;
  store.repaired = repaired;
  purgeTrash(store.state);
  save();
}

export function save() {
  if (store.blocked) return false;
  try { localStorage.setItem(KEY, JSON.stringify(store.state)); return true; }
  catch { store.onSaveError(); return false; }
}

export function startOver() {
  const copied = keepCopy(store.blocked.raw);
  return { copied, run() { store.blocked = null; store.state = defaults(today()); store.state.setupNeeded = true; save(); } };
}

export function eraseAll() {
  store.blocked = { raw: '' };
  Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).forEach(k => localStorage.removeItem(k));
}
export const hasOldCopies = () => Object.keys(localStorage).some(k => k === OLD || k.startsWith(`${KEY}-recovery-`));
export function deleteOldCopies() {
  Object.keys(localStorage).filter(k => k === OLD || k.startsWith(`${KEY}-recovery-`)).forEach(k => localStorage.removeItem(k));
}

export async function backupText(passphrase) {
  const { lock, ...data } = store.state; // a device passcode does not travel with a backup
  const body = JSON.stringify({ app: 'ClearPath', version: 3, exportedAt: new Date().toISOString(), data }, null, 2);
  return passphrase ? encrypt(body, passphrase) : body;
}

export async function readBackup(file, askPassphrase) {
  if (file.size > 12_000_000) throw new Error('Backup is too large');
  let parsed = JSON.parse(await file.text());
  if (parsed?.app === 'ClearPath' && parsed.encrypted) {
    const passphrase = await askPassphrase();
    if (passphrase === null) return null;
    parsed = JSON.parse(await decrypt(parsed, passphrase));
  }
  if (parsed?.app !== 'ClearPath' || ![1, 2, 3].includes(parsed.version) || !readable(parsed.data)) throw new Error('Invalid ClearPath backup');
  const { data, repaired } = normalise(parsed.data, today());
  if (repaired.includes('procedure')) throw new Error('The backup has no usable procedure date');
  return data;
}

export function restore(data, mode) {
  if (store.blocked) { keepCopy(store.blocked.raw); store.blocked = null; }
  else if (!store.state.setupNeeded) keepCopy(JSON.stringify(store.state)); // safety copy
  const lock = store.state.lock;
  store.state = mode === 'merge' ? merge(store.state, data) : { ...data, lock };
  delete store.state.setupNeeded;
  return save();
}
