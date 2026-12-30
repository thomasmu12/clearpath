// History: month calendar with day sheet, charts, pacing, recently deleted.
import { h, button, info, field, input, select, check, card, sheet, niceDay, niceTime, ask } from './dom.js';
import { store, save, today } from './store.js';
import { dayKey, addDays, diffDays, listFor, countOn, countBetween, weeklyBuckets, project, sampleDate, TRASH_DAYS } from './logic.js';
import { app } from './context.js';
import { entryForm, deleteEntry, restoreEntry } from './entries.js';
import { progressCard } from './today.js';

let month = null;
const pace = { rate: 2, mode: 'forward', lookback: 14, weeks: 'plan', goal: null };

const allEntries = () => [
  ...store.state.entries.map(value => ({ value, private: false })),
  ...store.state.privateEntries.map(value => ({ value, private: true }))
].sort((a, b) => Date.parse(b.value) - Date.parse(a.value));

function daySheet(day) {
  return sheet(niceDay(day, { weekday: 'long', month: 'long', day: 'numeric' }), close => {
    const list = allEntries().filter(e => dayKey(e.value) === day);
    const allowed = day >= store.state.procedure && day <= today();
    return [
      list.length ? h('ul', { class: 'list' }, list.map(e => h('li', {},
        h('span', {}, new Date(e.value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), e.private ? ' · 🔒 private' : ''),
        h('span', { class: 'actions' },
          button('Edit', async () => { close(); await entryForm({ original: e }); }, 'quiet small', { 'aria-label': `Edit entry ${niceTime(e.value)}` }),
          button('Delete', () => { close(); deleteEntry(e.value, e.private); }, 'quiet small', { 'aria-label': `Delete entry ${niceTime(e.value)}` })))))
        : h('p', {}, 'Nothing logged.'),
      allowed ? button('Add entry on this day', async () => { close(); await entryForm({ day }); }, '', { id: 'addOnDay' }) : null,
      button('Close', () => close(), 'quiet')
    ];
  });
}

function calendarCard() {
  const s = store.state;
  month ||= today().slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const shift = n => { const d = new Date(y, m - 1 + n, 1); month = dayKey(d).slice(0, 7); app.render(); };
  const cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => h('span', { class: 'weekday', 'aria-hidden': 'true' }, d));
  for (let i = 0; i < new Date(y, m - 1, 1).getDay(); i++) cells.push(h('span'));
  const shown = listFor(s, s.countDisplayMode !== 'shareable');
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) {
    const day = `${month}-${String(d).padStart(2, '0')}`;
    const n = countOn(shown, day), locked = countOn(s.privateEntries, day) > 0;
    cells.push(h('button', {
      type: 'button', class: `day${n ? ' has' : ''}${day === today() ? ' today' : ''}`, 'data-day': day,
      'aria-label': `${niceDay(day, { month: 'long', day: 'numeric' })}${s.discreet ? '' : `, ${n} logged`}${day === today() ? ', today' : ''}`,
      onclick: () => daySheet(day)
    }, h('span', {}, String(d)), n ? h('span', { class: 'count' }, `${n}${locked ? '🔒' : ''}`) : null));
  }
  return card(null,
    h('div', { class: 'row' },
      button('‹', () => shift(-1), 'quiet', { 'aria-label': 'Previous month' }),
      h('h2', { id: 'monthName' }, new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })),
      button('›', () => shift(1), 'quiet', { 'aria-label': 'Next month' })),
    h('div', { class: 'calendar sensitive' }, cells),
    h('p', { class: 'mini' }, 'Tap a day to see, add, edit or delete entries.'));
}

const svgEl = (tag, attrs, text) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  if (text) el.textContent = text;
  return el;
};

// Cumulative total with a goal line and a slower-to-faster range toward the sample date.
function cumulativeChart(list) {
  const s = store.state, start = s.procedure, end = sampleDate(s) > today() ? sampleDate(s) : today();
  const span = Math.max(1, diffDays(start, end)), soFar = Math.max(0, diffDays(start, today()));
  const recent = countBetween(list, addDays(today(), -13), today()) / 2;
  const series = Array.from({ length: soFar + 1 }, (_, i) => countBetween(list, start, addDays(start, i)));
  const low = project({ logged: list.length, goal: s.goal, days: span - soFar, rate: recent * 0.7 }).total;
  const high = project({ logged: list.length, goal: s.goal, days: span - soFar, rate: recent * 1.3 }).total;
  const top = Math.max(1, s.goal, high, list.length);
  const x = d => 30 + d / span * 280, y = v => 130 - v / top * 115;
  const svg = svgEl('svg', { viewBox: '0 0 320 150', class: 'chart', role: 'img', 'aria-label': `Cumulative log: ${list.length} so far. At your recent pace, between ${low} and ${high} by ${niceDay(end)}.` });
  if (list.length && soFar < span) svg.append(svgEl('polygon', { class: 'range', points: `${x(soFar)},${y(list.length)} ${x(span)},${y(high)} ${x(span)},${y(low)}` }));
  if (s.goal) svg.append(svgEl('line', { class: 'goal', x1: 30, x2: 310, y1: y(s.goal), y2: y(s.goal) }), svgEl('text', { x: 2, y: y(s.goal) + 4 }, String(s.goal)));
  svg.append(svgEl('polyline', { class: 'actual', points: series.map((v, i) => `${x(i)},${y(v)}`).join(' ') }),
    svgEl('text', { x: 30, y: 146 }, niceDay(start, { month: 'short', day: 'numeric' })),
    svgEl('text', { x: 310, y: 146, 'text-anchor': 'end' }, niceDay(end, { month: 'short', day: 'numeric' })));
  return h('div', { class: 'sensitive' }, svg,
    h('p', { class: 'mini' }, recent ? `At about your recent pace: ${low}–${high} by ${niceDay(end)}. An estimate, not a prediction of clearance.` : 'Log a few entries to see a range.'));
}

function chartCard() {
  const s = store.state, list = listFor(s, s.countDisplayMode !== 'shareable');
  const weeks = weeklyBuckets(list, today()), max = Math.max(1, ...weeks);
  return card(['Progress', info('Progress', 'Bars: how many you logged in each seven-day block, newest on the right. Line: your running total since the procedure. Dashed line: your target count. Shaded area: where you might be by the sample date if you go about 30% slower or faster than in the last 14 days.')],
    h('div', { class: 'bars sensitive' }, weeks.map((n, i) => {
      const bar = h('div'); bar.style.height = `${Math.max(6, n / max * 90)}px`;
      return h('div', { class: 'barcol' }, h('b', {}, String(n)), bar, h('small', {}, i === weeks.length - 1 ? 'Last 7 days' : `${weeks.length - 1 - i}w before`));
    })),
    cumulativeChart(list));
}

function paceCard() {
  const s = store.state, box = h('div', { class: 'sensitive', id: 'paceOut' });
  pace.goal ??= s.goal || 20;
  const target = () => pace.weeks === 'plan' ? sampleDate(s) : addDays(s.procedure, Number(pace.weeks) * 7);
  const draw = () => {
    const list = listFor(s, app.edition === 'clinic' || s.paceIncludePrivate), days = Math.max(0, diffDays(today(), target()));
    const weekday = (new Date().getDay() + 6) % 7, loggedThisWeek = countBetween(list, addDays(today(), -weekday), today());
    const observed = countBetween(list, addDays(today(), -pace.lookback + 1), today()) * 7 / pace.lookback;
    const rate = pace.mode === 'history' ? observed : pace.rate;
    const need = Math.max(0, pace.goal - list.length);
    const result = project({ logged: list.length, goal: pace.goal, days, rate, mode: pace.mode === 'week' ? 'week' : 'forward', loggedThisWeek, weekday });
    const goalDate = need === 0 ? 'Already met' : result.goalDay === null ? 'No projection' : niceDay(addDays(today(), result.goalDay));
    const stat = (label, value, id, help) => h('div', { class: 'tile' }, h('div', { class: 'label-row' }, h('small', {}, label), info(label, help)), h('b', { id }, value));
    box.replaceChildren(
      h('p', { class: 'mini', id: 'paceSummary' }, app.edition === 'clinic' ? `Starting from ${list.length} logged.` : `Starting from ${list.length} ${s.paceIncludePrivate ? '(including private entries)' : '(shareable entries only)'}.`),
      h('div', { class: 'grid' },
        stat('Sample target', niceDay(target()), 'paceTarget', 'The date this estimate runs to: your saved sample date, or the timing you are previewing above.'), stat('Days left', String(days), 'paceDays', 'Days from today to that sample target.'),
        stat('Needed per week', days ? (need * 7 / days).toFixed(1) : '—', 'paceNeeded', 'The weekly average that would reach your target count by the sample date: what is still left, divided by the weeks remaining. A dash means no days are left. This is arithmetic, not a recommendation.'), stat('Projected total', String(result.total), 'paceTotal', 'Where your count would be on the sample date: what is already logged plus what the weekly rate below would add.'),
        stat('Target reached', goalDate, 'paceGoalDate', 'The estimated day your count reaches the target at this rate. “No projection” means a rate of zero, or more than two years away. It says nothing about clearance.'), stat('Rate used, per week', rate.toFixed(1), 'paceRate', 'The weekly average behind this estimate: the slider value, or your own recent logging if Method is “Use recent activity”.')));
  };
  const rateValue = h('b', {}, String(pace.rate));
  const apply = button('Apply to my plan', async () => {
    const weeks = Number(pace.weeks);
    if (!await ask('Change your plan?', `Plan your sample for ${weeks} weeks after the procedure? This replaces any override or repeat date.`, 'Apply')) return;
    Object.assign(s, { weeks, sampleOverride: '', nextSampleDate: '' });
    pace.weeks = 'plan'; save(); app.render();
  }, 'quiet', { id: 'paceApply', hidden: pace.weeks === 'plan' });
  draw();
  return card(['Pace calculator', info('Pace calculator', 'Lets you try out “what if” plans: how a weekly average compares with a target count by your sample date. Nothing here changes your records, and your plan only changes if you tap “Apply to my plan”. A count never shows that you are sterile. Only semen testing and your clinician can.')],
    h('p', { class: 'mini' }, 'What-if only. Not medical advice and not a suggested frequency.'),
    field('Target count', input('number', pace.goal, { min: '1', max: '500', inputmode: 'numeric', id: 'paceGoal', oninput: e => { pace.goal = Math.max(1, Math.min(500, Number(e.target.value) || 1)); draw(); } }), 'The total number of ejaculations since the procedure that you want to try planning for. It starts from your saved target. Changing it here does not change the saved one (that is in Settings). Use your clinician’s number if they gave one.'),
    field('Sample timing', select([['plan', 'My saved plan'], ...[8, 10, 12, 14, 16].map(w => [w, `${w} weeks after procedure`])], pace.weeks, { id: 'paceWeeks', onchange: e => { pace.weeks = e.target.value; apply.hidden = pace.weeks === 'plan'; draw(); } }), '“My saved plan” uses your current sample date. The other choices preview a different date without saving it. Tap “Apply to my plan” to keep one.'),
    apply,
    field('Method', select([['forward', 'From today forward'], ['week', 'Count this calendar week'], ['history', 'Use recent activity']], pace.mode, { id: 'paceMode', onchange: e => { pace.mode = e.target.value; draw(); } }), 'From today forward: spreads your weekly average evenly from today.\n\nCount this calendar week: what you have already logged since Monday counts toward this week’s average, so the rest of the week only adds what is left.\n\nUse recent activity: ignores the slider and uses how often you have actually logged lately.'),
    field('Recent activity window', select([[7, '7 days'], [14, '14 days'], [28, '28 days']], pace.lookback, { onchange: e => { pace.lookback = Number(e.target.value); draw(); } }), 'How far back to look when working out your actual rate. It only matters when Method is “Use recent activity”.'),
    h('div', { class: 'field' }, h('div', { class: 'label-row' }, h('label', { for: 'paceRateInput' }, 'What if I average per week: ', rateValue), info('What if I average', 'Slide to try a weekly average and see how the estimate changes. It is not used when Method is “Use recent activity”.')),
      h('input', { type: 'range', id: 'paceRateInput', min: '0', max: '7', step: '0.5', value: String(pace.rate), oninput: e => { pace.rate = Number(e.target.value); rateValue.textContent = e.target.value; draw(); } })),
    app.edition === 'personal' ? h('div', { class: 'label-row' }, check('Include private entries', s.paceIncludePrivate, v => { s.paceIncludePrivate = v; save(); draw(); }), info('Include private entries', 'Off: the calculator starts from shareable entries only. On: private entries count too. Either way they never appear on partner cards.')) : null,
    box);
}

function deletedCard() {
  const s = store.state;
  if (!s.trash.length) return null;
  return card(null, h('details', {}, h('summary', {}, `Recently deleted (${s.trash.length})`),
    h('p', { class: 'mini' }, `Kept for ${TRASH_DAYS} days.`),
    h('ul', { class: 'list sensitive' }, [...s.trash].reverse().map(t => h('li', {},
      h('span', {}, niceTime(t.value), t.private ? ' · private' : ''), button('Restore', () => restoreEntry(t.id), 'quiet small'))))));
}

export const historyView = () => [progressCard(), calendarCard(), chartCard(), paceCard(), deletedCard()];
