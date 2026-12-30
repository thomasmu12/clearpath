// Read-only partner page. Everything it shows comes from the link fragment, which is never sent to a server.
import { h, $, shareFiles } from './dom.js';
import { dayKey, diffDays, isDay } from './logic.js';
import { replies } from './cards-data.js';
import { drawCard, toFile } from './render.js';

let data = null;
try { data = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(location.hash.slice(1)), c => c.charCodeAt(0)))); } catch { /* invalid link */ }
const today = dayKey(new Date());
const valid = data && isDay(data.s) && isDay(data.x) && data.x >= today;
const days = valid ? diffDays(today, data.s) : 0;

$('view').append(valid ? h('section', { class: 'status-card' },
  h('h2', {}, days > 0 ? `${days} day${days === 1 ? '' : 's'} to the sample` : 'Sample day has arrived'),
  h('p', {}, data.n ? `From ${String(data.n).slice(0, 20)}` : ''),
  h('p', { class: 'clearance' }, 'A countdown is not clearance. Keep using contraception until a clinician confirms.'))
  : h('section', { class: 'card' }, h('h2', {}, 'This link has expired or is incomplete'), h('p', {}, 'Ask for a new one.')));

if (valid) $('view').append(h('section', { class: 'card' }, h('h2', {}, 'Send a reply'),
  h('div', { class: 'chips' }, replies.map(([title, message]) => h('button', {
    type: 'button', class: 'chip',
    onclick: async () => shareFiles([await toFile(drawCard({ layout: 'courier', title, message, brand: false }).canvas, 'reply.png')])
  }, title)))));
