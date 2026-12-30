// App shell: startup screens, navigation and rendering.
import { h, $, button, field, input, sheet, ask, tell, download } from './dom.js';
import { store, load, save, today, startOver } from './store.js';
import { isDay, hashPasscode } from './logic.js';
import { app } from './context.js';
import { todayView } from './today.js';
import { historyView } from './history.js';
import { careView } from './care.js';
import { settingsView, restoreButton } from './settings.js';
import { entryForm } from './entries.js';

const clinic = app.edition === 'clinic';
const views = { today: todayView, history: historyView, care: careView, settings: settingsView, cards: () => app.extras?.cardsView() || [] };
const titles = { today: 'Today', history: 'History', care: 'Care', cards: 'Cards', settings: 'Settings' };

function applyPreferences() {
  const s = store.state, root = document.documentElement;
  root.dataset.theme = s.theme;
  root.dataset.text = s.textSize;
  document.body.classList.toggle('discreet', s.discreet);
  const name = s.neutral ? 'Notes' : 'ClearPath';
  document.title = s.neutral ? 'Notes' : clinic ? 'ClearPath — Post-vasectomy tracker' : 'ClearPath — Recovery Tracker';
  $('brandName').textContent = name;
  $('brandMark').hidden = s.neutral;
  $('hide').hidden = !(s.neutral || s.discreet);
  if (!clinic) {
    document.querySelector('meta[name="apple-mobile-web-app-title"]').content = name;
    document.querySelector('link[rel="apple-touch-icon"]').href = s.neutral ? 'assets/icon-neutral.png' : 'apple-touch-icon.png';
  }
  const header = document.querySelector('header');
  header.style.backgroundImage = s.photo ? `linear-gradient(rgba(9,31,40,.7),rgba(9,31,40,.7)),url(${JSON.stringify(s.photo)})` : '';
  header.classList.toggle('photo', !!s.photo);
}

app.render = () => {
  applyPreferences();
  const showCards = !clinic && store.state.partnerStudioEnabled;
  if (app.tab === 'cards' && !showCards) app.tab = 'today';
  document.querySelector('nav [data-tab="cards"]')?.toggleAttribute('hidden', !showCards);
  const scroll = window.scrollY;
  const open = [...$('view').querySelectorAll('details')].map(d => d.open);
  $('view').replaceChildren(h('h1', { class: 'page-title' }, titles[app.tab]), ...views[app.tab]().flat().filter(Boolean));
  $('view').querySelectorAll('details').forEach((d, i) => { d.open = !!open[i]; });
  for (const b of document.querySelectorAll('[data-tab]')) {
    if (b.dataset.tab === app.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  window.scrollTo(0, scroll);
};
app.go = tab => {
  app.tab = tab;
  $('view').replaceChildren();
  app.render();
  window.scrollTo(0, 0);
};

// Discreet mode: the first tap reveals an area for a few seconds, the next tap acts.
document.addEventListener('click', event => {
  if (!store.state.discreet || !event.isTrusted) return;
  const area = event.target.closest?.('.sensitive');
  if (!area || area.classList.contains('reveal')) return;
  event.preventDefault(); event.stopPropagation();
  area.classList.add('reveal');
  setTimeout(() => area.classList.remove('reveal'), 8000);
}, true);

// Quick hide: a blank notes page. Tap the title three times to return.
function hideScreen() {
  let taps = 0;
  sheet('Notes', close => [
    h('textarea', { class: 'input decoy', 'aria-label': 'Notes', placeholder: 'Start typing…' }),
    button('Done', () => { if (++taps >= 3) close(); }, 'quiet', { id: 'decoyDone' })
  ], { sticky: true, id: 'decoy' });
}

function showRecovery() {
  sheet('Your saved data could not be read', close => [
    h('p', {}, 'ClearPath has not changed or deleted it, and will not save anything until you choose. Download a copy first.'),
    button('Download saved data', () => download(`clearpath-unreadable-${today()}.json`, store.blocked.raw)),
    restoreButton(),
    button('Start over', async () => {
      if (!await ask('Start empty?', 'Download your saved data first if you have not.', 'Start over', true)) return;
      const next = startOver();
      if (!next.copied && !await ask('No space for a copy', 'Unless you downloaded it, the old data will be lost.', 'Continue', true)) return;
      next.run(); location.reload();
    }, 'danger')
  ], { sticky: true, id: 'recoveryDialog' });
}

// Values a provider may put in the link fragment (clinic edition only). Shown for the patient to check.
function linkDefaults() {
  if (!clinic || !location.hash) return {};
  const p = new URLSearchParams(location.hash.slice(1));
  const num = (k, min, max) => p.has(k) && Number.isInteger(Number(p.get(k))) && p.get(k) !== '' && Number(p.get(k)) >= min && Number(p.get(k)) <= max ? Number(p.get(k)) : undefined;
  return { weeks: num('weeks', 1, 52), abstinence: num('abstain', 0, 60), goal: num('goal', 0, 500), name: (p.get('clinic') || '').slice(0, 80), contact: (p.get('contact') || '').slice(0, 120) };
}

function showSetup() {
  const s = store.state, link = linkDefaults();
  sheet('Set up ClearPath', () => {
    const procedure = input('date', '', { id: 'setupProcedure', max: today() });
    const abstinence = input('number', link.abstinence ?? s.abstinence, { id: 'setupAbstinence', min: '0', max: '60' });
    const weeks = input('number', link.weeks ?? s.weeks, { id: 'setupWeeks', min: '1', max: '52' });
    const goal = input('number', link.goal ?? (clinic ? '' : s.goal), { id: 'setupGoal', min: '0', max: '500', placeholder: 'None' });
    const submit = event => {
      event.preventDefault();
      if (!isDay(procedure.value) || procedure.value > today()) return tell('Procedure date', 'Enter your procedure date. It cannot be in the future.');
      const n = (el, min, max, d) => el.value === '' ? d : Math.max(min, Math.min(max, Math.trunc(Number(el.value))));
      Object.assign(s, { procedure: procedure.value, abstinence: n(abstinence, 0, 60, 7), weeks: n(weeks, 1, 52, 12), goal: n(goal, 0, 500, 0) });
      if (link.name || link.contact) s.clinic = { name: link.name, contact: link.contact };
      delete s.setupNeeded;
      if (save()) location.replace(location.pathname);
    };
    return h('form', { onsubmit: submit },
      h('p', {}, link.name ? `The link you opened suggests settings from “${link.name}”. Check them against your instructions.` : 'This stays on this device. Use your clinician’s instructions.'),
      field('Procedure date', procedure), field('Days to abstain after the procedure', abstinence), field('Weeks until your semen sample', weeks),
      field(clinic ? 'Ejaculation target, if your provider gave one' : 'Personal target count (optional)', goal),
      h('button', { type: 'submit', class: 'btn', id: 'setupStart' }, 'Start'), restoreButton());
  }, { sticky: true, id: 'setupDialog' });
}

async function lockScreen() {
  const main = document.querySelector('main'), nav = document.querySelector('nav');
  main.hidden = nav.hidden = true;
  await sheet('Locked', close => {
    const code = input('password', '', { id: 'unlockCode', autocomplete: 'off' });
    const error = h('p', { class: 'error', role: 'alert' });
    return h('form', { onsubmit: async e => { e.preventDefault(); if ((await hashPasscode(code.value, store.state.lock.salt)).hash === store.state.lock.hash) close(true); else error.textContent = 'Wrong passcode.'; } },
      field('Passcode', code), error, h('button', { type: 'submit', class: 'btn' }, 'Unlock'),
      button('Forgot passcode', async () => {
        if (await ask('Erase to reset?', 'The only way past a forgotten passcode is to erase all data, then restore a backup.', 'Erase', true)) { const { eraseAll } = await import('./store.js'); eraseAll(); location.reload(); }
      }, 'quiet'));
  }, { sticky: true, id: 'lockDialog' });
  main.hidden = nav.hidden = false;
}

function registerWorker() {
  if (!('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js', { scope: './' }).then(reg => {
    const offer = worker => {
      if (!worker || !had) return;
      $('update').hidden = false;
      $('update').onclick = () => { worker.postMessage('skip'); navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); };
    };
    offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
  }).catch(() => {});
}

async function start() {
  store.onSaveError = () => tell('Could not save', 'Device storage may be full. Back up from Settings and remove large photos.');
  if (!clinic) app.extras = await import('./extras.js');
  app.openCard = async id => { const { openCard } = await import('./open-card.js'); openCard(id); };
  load();
  $('hide').onclick = hideScreen;
  $('settingsButton').onclick = () => app.go('settings');
  for (const b of document.querySelectorAll('nav [data-tab]')) b.onclick = () => app.go(b.dataset.tab);
  $('navLog').onclick = () => entryForm();
  app.render();
  registerWorker();
  navigator.storage?.persist?.().catch(() => {});
  if (store.blocked) return showRecovery();
  if (store.state.lock) {
    await lockScreen();
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (store.state.lock && Date.now() - hiddenAt > 60000 && !$('lockDialog')) lockScreen();
    });
  }
  if (store.repaired.length) tell('Some settings were reset', `These were missing or invalid: ${store.repaired.join(', ')}. Your records were kept. Please check Settings.`);
  if (store.state.setupNeeded) return showSetup();
  // Quick-log link (for Shortcuts or Back Tap). Always confirmed before saving.
  if (new URLSearchParams(location.search).get('action') === 'log') {
    history.replaceState(null, '', location.pathname);
    if (await ask('Log now?', 'Add an entry for the current time?', 'Log')) { const { logNow } = await import('./entries.js'); logNow(); }
  }
  // Keep "today" fresh if the app stays open overnight.
  let day = today();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== day) { day = today(); app.render(); } });
}
start();
