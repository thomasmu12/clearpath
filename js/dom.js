// Small DOM helpers: element builder, sheets (instead of alert/confirm/prompt), toast, files.
export const $ = id => document.getElementById(id);

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false));
  return el;
}

export const button = (label, onclick, style = '', extra = {}) => h('button', { type: 'button', class: `btn ${style}`, onclick, ...extra }, label);

// A small "i" button that explains the thing next to it.
export const info = (title, text) => h('button', {
  type: 'button', class: 'info', 'aria-label': `About ${title}`,
  onclick: e => { e.preventDefault(); e.stopPropagation(); tell(title, text); }
}, h('span', { 'aria-hidden': 'true' }, 'i'));

export function field(label, input, help) {
  input.id ||= `f-${Math.random().toString(36).slice(2, 8)}`;
  const name = h('label', { for: input.id }, label);
  return h('div', { class: 'field' }, help ? h('div', { class: 'label-row' }, name, info(label, help)) : name, input);
}
export const input = (type, value, extra = {}) => h('input', { type, value: value ?? '', class: 'input', ...extra });
export const select = (options, value, extra = {}) => {
  const el = h('select', { class: 'input', ...extra }, options.map(([v, label]) => h('option', { value: String(v) }, label)));
  el.value = String(value);
  return el;
};
export const textarea = (value, extra = {}) => { const el = h('textarea', { class: 'input', rows: '3', ...extra }); el.value = value || ''; return el; };
export const check = (label, checked, onchange, hint) => {
  const box = h('input', { type: 'checkbox', checked: !!checked, onchange: e => onchange?.(e.target.checked, e.target) });
  return h('label', { class: 'check' }, box, h('span', {}, label, hint ? h('small', {}, hint) : null));
};
export const card = (title, ...children) => h('section', { class: 'card' }, title ? h('h2', {}, title) : null, children);

// A modal sheet. `build(close)` returns its content. Resolves with the value passed to close().
export function sheet(title, build, { sticky = false, id } = {}) {
  return new Promise(resolve => {
    const dialog = h('dialog', { class: 'sheet', 'aria-label': title, id });
    const close = value => { dialog.close?.(); dialog.remove(); resolve(value); };
    dialog.addEventListener('cancel', e => { e.preventDefault(); if (!sticky) close(null); });
    dialog.append(h('h2', {}, title), ...[build(close)].flat().filter(Boolean));
    document.body.append(dialog);
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
  });
}
export const ask = (title, message, yes = 'OK', danger = false) => sheet(title, close => [
  h('p', {}, message),
  h('div', { class: 'row' }, button('Cancel', () => close(false), 'quiet'), button(yes, () => close(true), danger ? 'danger' : ''))
]).then(Boolean);
export const tell = (title, message) => sheet(title, close => [h('p', {}, message), button('OK', () => close(true))]);
export const prompt = (title, message, type = 'password') => sheet(title, close => {
  const box = input(type, '');
  return [h('form', { onsubmit: e => { e.preventDefault(); close(box.value); } }, field(message, box),
    h('div', { class: 'row' }, button('Cancel', () => close(null), 'quiet'), h('button', { class: 'btn', type: 'submit' }, 'Continue')))];
});

let timer;
export function toast(message, actions = []) {
  const area = $('toast');
  area.replaceChildren(h('span', {}, message), ...actions.map(([label, run]) => button(label, () => { area.hidden = true; run(); }, 'small')));
  area.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { area.hidden = true; }, 8000);
}

export function download(name, content, type = 'application/json') {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function shareFiles(files, fallbackNote = true) {
  if (navigator.share && navigator.canShare?.({ files })) {
    try { await navigator.share({ files }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  files.forEach(f => download(f.name, f));
  if (fallbackNote) toast('Saved to your downloads so you can attach it.');
  return true;
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied.'); }
  catch { toast('Copying is not available in this browser.'); }
}

export async function shrinkImage(file, max = 1400, quality = 0.7) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = h('canvas', { width: Math.max(1, Math.round(img.width * scale)), height: Math.max(1, Math.round(img.height * scale)) });
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality); // re-encoding drops photo metadata
  } finally { URL.revokeObjectURL(url); }
}

export const niceDay = (key, options = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  key ? new Date(`${key}T12:00:00`).toLocaleDateString(undefined, options) : 'Not set';
export const niceTime = stamp => new Date(stamp).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export const localInput = stamp => { const d = new Date(stamp), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
