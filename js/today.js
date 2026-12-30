// Today: status, one big log button, one next action, progress.
import { h, button, info, check, card, niceDay } from './dom.js';
import { store, save, today } from './store.js';
import { phase, listFor } from './logic.js';
import { app } from './context.js';
import { logNow, entryForm } from './entries.js';

export function statusCard() {
  const s = store.state, p = phase(s, today());
  const headline = {
    cleared: 'Clearance recorded',
    recovery: `${p.abstinenceLeft} day${p.abstinenceLeft === 1 ? '' : 's'} of recovery left`,
    waiting: `${p.until} day${p.until === 1 ? '' : 's'} until your sample`,
    due: 'Your sample is due today',
    overdue: `Sample date passed ${-p.until} day${p.until === -1 ? '' : 's'} ago`
  }[p.name];
  const note = p.name === 'cleared'
    ? `Clinician clearance recorded${s.clearanceDate ? ' on ' + niceDay(s.clearanceDate) : ''}.`
    : 'Not yet cleared. Continue contraception until your clinician confirms success after semen testing.';
  return h('section', { class: 'status-card', id: 'statusCard' },
    h('p', { class: 'eyebrow' }, `${p.since} days since procedure`),
    h('h2', {}, headline),
    h('p', { class: 'sub' }, p.name === 'cleared' ? '' : `Sample target ${niceDay(p.target)}`),
    h('p', { class: `clearance ${p.name === 'cleared' ? 'ok' : ''}`, role: 'status', id: 'clearanceStatus' }, note));
}

function ring(done, goal) {
  const pct = Math.min(1, done / goal), r = 34, c = 2 * Math.PI * r;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 80 80'); svg.setAttribute('class', 'ring'); svg.setAttribute('aria-hidden', 'true');
  for (const [cls, offset] of [['track', 0], ['value', c * (1 - pct)]]) {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    Object.entries({ cx: 40, cy: 40, r, class: cls, 'stroke-dasharray': c, 'stroke-dashoffset': offset }).forEach(([k, v]) => circle.setAttribute(k, v));
    svg.append(circle);
  }
  return svg;
}

// One switch for every on-screen count. Partner cards always use shareable entries only.
export function countSwitch() {
  if (app.edition === 'clinic') return null;
  const s = store.state;
  const option = (value, label) => h('button', {
    type: 'button', 'aria-pressed': String(s.countDisplayMode === value), 'data-count': value,
    onclick: () => { s.countDisplayMode = value; save(); app.render(); }
  }, label);
  return h('div', { class: 'label-row' },
    h('div', { class: 'segmented', role: 'group', 'aria-label': 'Which entries are counted' }, option('all', 'All entries'), option('shareable', 'Shareable only')),
    info('Which entries are counted', 'All entries: private ones are included in the counts, calendar, charts and calculator on your screen. Shareable only: they are left out, which helps if someone else may look. Partner cards never include private entries, whichever you choose.'));
}

export function progressCard() {
  const s = store.state, done = listFor(s, s.countDisplayMode !== 'shareable').length;
  const label = s.countDisplayMode === 'shareable' ? ' (shareable entries)' : '';
  return card(null, countSwitch(), h('div', { class: 'progress sensitive' },
    s.goal ? ring(done, s.goal) : null,
    h('div', {},
      h('div', { class: 'label-row' }, h('p', { class: 'big', id: 'progressText' }, s.goal ? `${done} of ${s.goal}` : `${done} logged`), info('Your count', 'Entries logged since your procedure, compared with the target count you set in Settings. It is only a personal record. It does not show whether you are cleared.')),
      h('p', { class: 'mini' }, s.goal ? `Toward your personal target${label}. Not a measure of clearance.` : `Logged so far${label}. No target set.`))));
}

function nextAction() {
  const s = store.state, p = phase(s, today());
  const latest = s.tests.at(-1);
  if (p.name === 'cleared') return ['All done', 'Keep a copy of your records.', 'settings', 'Back up'];
  if (p.name === 'recovery') return ['Rest and recover', 'Log any symptoms and work through the first-week list.', 'care', 'Open Care'];
  if (s.journeyStep === 'retest') return ['Arrange the repeat sample', 'Follow your clinician’s new instructions.', 'care', 'Open Care'];
  if (['submitted', 'awaiting'].includes(s.journeyStep)) return ['Chase your result', 'If you have not heard back, call the lab or clinic.', 'care', 'Open Care'];
  if (s.journeyStep === 'review' || (latest && latest.type !== 'Awaiting result')) return ['Review with your clinician', 'Only they can confirm clearance.', 'care', 'Open Care'];
  if (s.lab.labOrder === undefined || s.lab.labOrder === 'unknown') return ['Confirm your lab order', 'Check the lab can test your sample and has the order.', 'care', 'Sample details'];
  if (p.name === 'due' || p.name === 'overdue') return ['Submit your sample', 'Call your lab if you need a new date.', 'care', 'Open Care'];
  return ['Prepare for your sample', 'Check collection, timing and delivery instructions.', 'care', 'Checklist'];
}

export function todayView() {
  const s = store.state;
  const [title, text, tab, label] = nextAction();
  let isPrivate = s.defaultPrivate, held = false, timer;
  const log = button(app.edition === 'clinic' ? '+ Log ejaculation' : '+ Log now', () => { if (held) { held = false; return; } logNow(isPrivate); }, 'log', { id: 'logNow' });
  // Press and hold: log privately (personal), or choose the time (clinic).
  log.addEventListener('pointerdown', () => { held = false; timer = setTimeout(() => { held = true; if (app.edition === 'clinic') entryForm(); else logNow(true); }, 600); });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) log.addEventListener(type, () => clearTimeout(timer));
  log.addEventListener('contextmenu', e => e.preventDefault());

  const clinicNote = app.edition === 'clinic' && s.clinic?.name
    ? card(null, h('p', {}, h('b', {}, s.clinic.name)), s.clinic.contact ? h('p', { class: 'mini' }, s.clinic.contact) : null) : null;

  return [
    statusCard(),
    card(null, log,
      h('div', { class: 'row' },
        app.edition === 'personal' ? check('Private', isPrivate, v => { isPrivate = v; }) : h('span'),
        button('Choose time', () => entryForm(), 'quiet', { id: 'chooseTime' })),
      h('p', { class: 'mini' }, app.edition === 'clinic' ? 'Tap to log now, or choose the time.' : 'Tap to log now. Press and hold to log privately.')),
    card(title, h('p', {}, text), button(label, () => app.go(tab), 'quiet')),
    progressCard(),
    clinicNote,
    app.extras?.todayExtras?.() || null,
    s.introSeen ? null : card('Your records stay on this device',
      h('p', {}, 'Make a backup now and then. Clearing website data or changing phones removes what is stored here.'),
      button('Got it', () => { s.introSeen = true; save(); app.render(); }, 'quiet')),
    backupNudge()
  ];
}

function backupNudge() {
  const s = store.state;
  if (!s.entries.length && !s.privateEntries.length && !s.tests.length) return null;
  const age = s.lastBackup ? Math.floor((Date.now() - Date.parse(s.lastBackup)) / 86400000) : null;
  if (age !== null && age < 14) return null;
  return card(null, h('p', {}, age === null ? 'You have not backed up yet.' : `Last backup ${age} days ago.`), button('Back up', () => app.go('settings'), 'quiet'));
}

export function weekOne(sheetMode = false) {
  const s = store.state;
  const items = ['Ice the area as your clinician advised', 'Rest and avoid heavy lifting', 'Wear supportive underwear', 'Know who to call if something seems wrong'];
  return card('First-week checklist', h('p', { class: 'mini' }, 'General reminders only. Your clinician’s instruction sheet comes first.'),
    items.map((label, i) => check(label, s.weekOne[i], v => { s.weekOne[i] = v; save(); })));
}
