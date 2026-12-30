// Personal-edition extras on Today and Settings. Not loaded in the clinic edition.
import { h, button, info, check, card } from './dom.js';
import { store, save, today } from './store.js';
import { diffDays } from './logic.js';
import { app } from './context.js';
import { cardOfTheDay, cardsView } from './cards.js';

// Badges reward organising and follow-through, never how often you ejaculate.
export function badges() {
  const s = store.state;
  return [
    ['First check-in', s.symptoms.length > 0],
    ['Lab order confirmed', ['confirmed', 'notneeded'].includes(s.lab.labOrder)],
    ['Checklist complete', s.checks.every(Boolean)],
    ['Questions ready', !!s.questions.trim()],
    ['Sample submitted', s.tests.length > 0 || ['submitted', 'awaiting', 'review'].includes(s.journeyStep)],
    ['Backed up', !!s.lastBackup],
    ['Waiting period complete', diffDays(s.procedure, today()) >= s.abstinence]
  ];
}

export function todayExtras() {
  const s = store.state, nodes = [];
  if (s.partnerStudioEnabled) {
    const c = cardOfTheDay();
    if (c) nodes.push(card('Card of the day', h('p', { class: 'sensitive' }, c.title), button('Open in Cards', () => app.openCard(c.id), 'quiet')));
  }
  if (s.gameEnabled) {
    const list = badges(), earned = list.filter(b => b[1]).length;
    nodes.push(card('Journey badges', h('p', {}, `${earned} of ${list.length}`),
      h('ul', { class: 'badges sensitive' }, list.map(([name, ok]) => h('li', { class: ok ? 'ok' : '' }, `${ok ? '✓' : '○'} ${name}`)))));
  }
  return nodes.length ? h('div', {}, nodes) : null;
}

export function settingsCard() {
  const s = store.state;
  return card(['Extras', info('Extras', 'Partner cards: adds a Cards tab with images you can choose to send. Nothing is sent automatically. Journey badges: small markers for getting organised, such as confirming your lab order. They are not tied to how often you ejaculate.')],
    check('Partner cards', s.partnerStudioEnabled, v => { s.partnerStudioEnabled = v; save(); app.render(); }, 'Adds a Cards tab. Off by default.'),
    check('Journey badges', s.gameEnabled, v => { s.gameEnabled = v; save(); app.render(); }, 'For getting organised. No streaks or targets.'));
}
export { cardsView };
