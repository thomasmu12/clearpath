// Care: testing journey, clearance, results, symptoms, questions, reminders and reports.
import { h, $, button, info, field, input, select, textarea, check, card, sheet, ask, tell, toast, niceDay, download, copyText, shrinkImage } from './dom.js';
import { store, save, today } from './store.js';
import { RESULT_TYPES, sampleDate, calendar, symptomWarning, uid, listFor, addDays, diffDays } from './logic.js';
import { app } from './context.js';
import { weekOne } from './today.js';

const done = () => { save(); app.render(); };
const contradicts = type => type === 'Motile sperm reported' || type === 'Repeat requested';
const byDate = (a, b) => (a.date || '').localeCompare(b.date || '');

function journeyCard() {
  const s = store.state;
  const steps = [['planning', 'Planning sample'], ['scheduled', 'Sample scheduled'], ['submitted', 'Sample submitted'], ['awaiting', 'Awaiting lab results'], ['retest', 'Retest requested'], ['review', 'Results in, awaiting clinician review']];
  return card(['Testing journey', info('Testing journey', 'Your own note of where you are with semen testing. It changes the suggested next step on Today. It never records clearance.')],
    field('Status', select(steps, s.journeyStep, { id: 'journeyStep', onchange: e => { s.journeyStep = e.target.value; done(); } })),
    field('Next sample date', input('date', sampleDate(s), { id: 'journeyDate', onchange: e => { s.nextSampleDate = e.target.value; done(); } }), 'When you plan to give your next sample. Countdowns, the pace calculator and calendar reminders use it.'),
    field('Follow-up appointment (optional)', input('date', s.testDate, { onchange: e => { s.testDate = e.target.value; done(); } })));
}

function clearanceCard() {
  const s = store.state;
  if (s.cleared) return card('Clinician clearance',
    h('p', {}, `Recorded${s.clearanceDate ? ' on ' + niceDay(s.clearanceDate) : ''}. This is your record of what your clinician said.`),
    button('Remove this record', async () => {
      if (!await ask('Remove clearance?', 'Remove the saved clinician-clearance confirmation?', 'Remove', true)) return;
      s.cleared = false; s.clearanceDate = ''; done();
    }, 'quiet', { id: 'removeClearance' }));
  const when = input('date', today(), { id: 'clearanceDate', min: s.procedure, max: today() });
  let confirmed = false;
  const record = button('Record clinician confirmation', async () => {
    const date = when.value;
    if (!date || date < s.procedure || date > today()) return tell('Check the date', 'The confirmation date must be between your procedure date and today.');
    const latest = s.tests.filter(t => t.type !== 'Awaiting result' && (!t.date || t.date <= date)).sort(byDate).at(-1);
    const caution = !latest ? 'No test result is logged on or before this date. ' : contradicts(latest.type) ? `Your latest logged result is “${latest.type}”. Check with your clinician first. ` : '';
    if (!await ask('Record clearance?', `${caution}Did your clinician explicitly confirm clearance based on semen testing?`, 'Yes, record it')) return;
    s.cleared = true; s.clearanceDate = date; done();
  }, '', { id: 'recordClearance', disabled: true });
  return card('Clinician clearance',
    h('p', { class: 'mini' }, 'Only your clinician can clear you. ClearPath never works it out from counts or results.'),
    check('My clinician has explicitly confirmed that I am cleared', false, v => { confirmed = v; record.disabled = !confirmed; }),
    field('Date they confirmed', when), record);
}

function resultForm(existing) {
  const s = store.state;
  return sheet(existing ? 'Edit result' : 'Add test result', close => {
    const date = input('date', existing?.date || today(), { id: 'resultDate', max: today() });
    const type = select(RESULT_TYPES.map(t => [t, t]), existing?.type || RESULT_TYPES[0], { id: 'resultType' });
    const lab = input('text', existing?.lab || s.lab.labName || '', { maxlength: '200' });
    const note = textarea(existing?.note, { maxlength: '2000' });
    let image = existing?.image || '';
    const file = input('file', '', { accept: 'image/*', onchange: async e => {
      try { image = await shrinkImage(e.target.files[0], 1400, 0.6); } catch { tell('Could not read that image', 'Try a JPG or PNG.'); }
    } });
    const submit = async event => {
      event.preventDefault();
      const item = { id: existing?.id || uid(), date: date.value, type: type.value, lab: lab.value, note: note.value, image };
      const removes = s.cleared && contradicts(item.type) && (!s.clearanceDate || !item.date || item.date >= s.clearanceDate);
      if (removes && !await ask('This removes clearance', `Saving “${item.type}” removes your recorded clearance. Record it again only after your clinician confirms.`, 'Save result', true)) return;
      const before = JSON.stringify(s);
      s.tests = [...s.tests.filter(t => t.id !== item.id), item].sort(byDate);
      if (removes) { s.cleared = false; s.clearanceDate = ''; }
      s.journeyStep = item.type === 'Repeat requested' ? 'retest' : item.type === 'Awaiting result' ? 'awaiting' : 'review';
      if (!save()) { store.state = JSON.parse(before); return; }
      close(true); app.render();
    };
    return h('form', { onsubmit: submit }, field('Collection date', date), field('Result', type), field('Lab', lab), field('Clinician notes', note), field('Photo of the report (optional)', file),
      h('div', { class: 'row' }, button('Cancel', () => close(), 'quiet'), h('button', { type: 'submit', class: 'btn', id: 'saveResult' }, 'Save result')));
  });
}

function resultsCard() {
  const s = store.state;
  return card('Test results',
    h('ul', { class: 'list sensitive' }, [...s.tests].reverse().map(t => h('li', {},
      h('span', {}, h('b', {}, t.type), h('small', {}, [t.date ? niceDay(t.date) : '', t.lab, t.note].filter(Boolean).join(' · '))),
      h('span', { class: 'actions' },
        t.image ? button('Report', () => sheet('Report photo', close => [h('img', { src: t.image, alt: 'Attached lab report', class: 'full' }), button('Close', () => close())]), 'quiet small') : null,
        button('Edit', () => resultForm(t), 'quiet small', { 'aria-label': `Edit result ${t.type}` }),
        button('Delete', async () => { if (await ask('Delete result?', t.type, 'Delete', true)) { s.tests = s.tests.filter(x => x.id !== t.id); done(); } }, 'quiet small', { 'aria-label': `Delete result ${t.type}` }))))),
    s.tests.length ? null : h('p', { class: 'mini' }, 'Nothing recorded yet.'),
    h('div', { class: 'row' }, button('Add result', () => resultForm(), '', { id: 'newResult' }),
      button('Schedule repeat', () => sheet('Repeat sample', close => {
        const date = input('date', '', { id: 'retestDate', min: today() });
        return [field('Date', date), button('Save', () => { if (!date.value) return; s.nextSampleDate = date.value; s.journeyStep = 'retest'; close(); done(); })];
      }), 'quiet', { id: 'newRetest' })));
}

function prepCard() {
  const s = store.state;
  const set = (key) => e => { s.lab[key] = e.target.value; save(); };
  const items = ['Appointment or mail-in kit is ready', 'Collection and abstinence instructions checked', 'Sample drop-off time and place confirmed', 'I know how I will get results'];
  return card('Sample day',
    items.map((label, i) => check(label, s.checks[i], v => { s.checks[i] = v; save(); })),
    h('details', {}, h('summary', {}, 'Lab details'),
      field('Lab or mail-in provider', input('text', s.lab.labName, { onchange: set('labName') })),
      field('Phone, address or website', input('text', s.lab.labContact, { onchange: set('labContact') })),
      field('Lab order', select([['unknown', 'Not confirmed'], ['confirmed', 'Confirmed with provider'], ['notneeded', 'No order needed']], s.lab.labOrder || 'unknown', { onchange: e => { set('labOrder')(e); app.render(); } })),
      field('Collection supplies', select([['unknown', 'Not ready'], ['ready', 'Cup or kit ready'], ['onsite', 'Collect on site']], s.lab.labKit || 'unknown', { onchange: set('labKit') })),
      field('Provider instructions', textarea(s.lab.labInstructions, { onchange: set('labInstructions') }))),
    h('p', { class: 'mini' }, 'Requirements differ between labs. Follow your provider’s instructions.'));
}

export function calendarEvents() {
  const s = store.state, neutral = s.neutral, target = sampleDate(s);
  const name = (plain, quiet) => neutral ? quiet : plain;
  const events = [{ id: 'sample', date: target, title: name('Semen sample due', 'Appointment'), description: name('Follow your lab instructions.', 'Reminder') }];
  events.push({ id: 'results', date: addDays(target, 7), title: name('Call for your semen test result', 'Make a call'), description: '' });
  if (s.testDate) events.push({ id: 'followup', date: s.testDate, title: name('Clinic follow-up', 'Appointment'), description: '' });
  return events;
}
function symptomForm(existing) {
  const s = store.state;
  return sheet(existing ? 'Edit check-in' : 'Symptom check-in', close => {
    const date = input('date', existing?.date || today(), { max: today() });
    const value = h('b', {}, String(existing?.pain ?? 2));
    const pain = h('input', { type: 'range', id: 'pain', min: '0', max: '10', value: String(existing?.pain ?? 2), oninput: e => { value.textContent = e.target.value; } });
    const where = select(['Scrotum', 'Groin', 'Lower abdomen', 'Lower back', 'Other'].map(v => [v, v]), existing?.location || 'Scrotum');
    const activity = select(['Resting', 'Light walking', 'Normal daily activity', 'Exercise'].map(v => [v, v]), existing?.activity || 'Resting');
    const note = textarea(existing?.note, { maxlength: '2000', id: 'symptomNote' });
    const submit = event => {
      event.preventDefault();
      const item = { id: existing?.id || uid(), date: date.value, pain: Number(pain.value), location: where.value, activity: activity.value, note: note.value };
      s.symptoms = [...s.symptoms.filter(x => x.id !== item.id), item].sort(byDate);
      close(); done();
      if (symptomWarning(item.pain, item.note)) tell('Please contact your clinician', 'Severe or worsening pain, swelling, fever, pus or bleeding should be checked promptly. Seek urgent care if it feels serious. This app cannot diagnose.');
    };
    return h('form', { onsubmit: submit }, field('Date', date), h('div', { class: 'field' }, h('label', { for: 'pain' }, 'Pain level: ', value, ' / 10'), pain),
      field('Where', where), field('Activity', activity), field('Notes', note),
      h('div', { class: 'row' }, button('Cancel', () => close(), 'quiet'), h('button', { type: 'submit', class: 'btn', id: 'saveSymptom' }, 'Save check-in')));
  });
}

const symptomLine = x => `${x.date ? niceDay(x.date) : 'Undated'} · Pain ${x.pain}/10 · ${[x.location, x.activity, x.note].filter(Boolean).join(' · ')}`;

function symptomsCard() {
  const s = store.state, recent = s.symptoms.slice(-14);
  return card('Symptoms',
    recent.length > 1 ? h('div', { class: 'trend sensitive', role: 'img', 'aria-label': `Pain over the last ${recent.length} check-ins: ${recent.map(x => x.pain).join(', ')}` },
      recent.map(x => { const bar = h('i'); bar.style.height = `${4 + x.pain * 5}px`; return bar; })) : null,
    h('ul', { class: 'list sensitive' }, [...s.symptoms].reverse().map(x => h('li', {}, h('span', {}, symptomLine(x)),
      h('span', { class: 'actions' }, button('Edit', () => symptomForm(x), 'quiet small', { 'aria-label': 'Edit check-in' }),
        button('Delete', async () => { if (await ask('Delete check-in?', symptomLine(x), 'Delete', true)) { s.symptoms = s.symptoms.filter(y => y.id !== x.id); done(); } }, 'quiet small', { 'aria-label': 'Delete check-in' }))))),
    button('Add check-in', () => symptomForm(), '', { id: 'addSymptom' }),
    h('p', { class: 'warning' }, 'Seek prompt medical advice for worsening or severe pain, swelling, fever, pus, bleeding or other concerning symptoms. This journal does not diagnose.'));
}

// Printable summary. Each section is opt-in.
function summarySheet() {
  const s = store.state;
  const include = { dates: true, results: true, symptoms: true, questions: true, count: false };
  const build = () => {
    const rows = (title, lines) => [h('h2', {}, title), h('ul', {}, (lines.length ? lines : ['None recorded']).map(l => h('li', {}, l)))];
    return [h('h1', {}, 'Post-vasectomy summary'), h('p', {}, `Prepared ${niceDay(today())}. Patient-reported; not a diagnosis or clearance.`),
      include.dates ? rows('Dates', [`Procedure: ${niceDay(s.procedure)}`, `Sample target: ${niceDay(sampleDate(s))}`, `Clearance: ${s.cleared ? 'patient recorded ' + niceDay(s.clearanceDate) : 'not recorded'}`]) : null,
      include.results ? rows('Test results', s.tests.map(t => [t.date ? niceDay(t.date) : 'Undated', t.type, t.lab, t.note].filter(Boolean).join(' · '))) : null,
      include.symptoms ? rows('Symptoms', s.symptoms.map(symptomLine)) : null,
      include.questions ? rows('Questions for my clinician', s.questions.split('\n').filter(Boolean)) : null,
      include.count ? rows('Ejaculations since procedure', [`${listFor(s, true).length} logged`]) : null].flat().filter(Boolean);
  };
  return sheet('Clinician summary', close => [
    h('p', { class: 'mini' }, 'Choose what to include.'),
    [['dates', 'Dates and clearance'], ['results', 'Test results'], ['symptoms', 'Symptoms'], ['questions', 'My questions'], ['count', 'Ejaculation count']].map(([k, label]) => check(label, include[k], v => { include[k] = v; })),
    button('Print or save as PDF', () => { $('print').replaceChildren(...build()); close(); window.print(); }, '', { id: 'printSummary' }),
    button('Copy as text', () => { const box = h('div', {}, build()); copyText([...box.querySelectorAll('h1,h2,p,li')].map(e => e.textContent).join('\n')); close(); }, 'quiet'),
    button('Close', () => close(), 'quiet')]);
}

function toolsCard() {
  const s = store.state;
  return card('Reminders and report',
    field('Questions for my clinician (one per line)', textarea(s.questions, { id: 'questions', onchange: e => { s.questions = e.target.value; save(); } })),
    button('Add reminders to my calendar', () => { download('reminders.ics', calendar(calendarEvents()), 'text/calendar'); toast('Open the file to add the reminders.'); }, 'quiet', { id: 'ics' }),
    button('Clinician summary', summarySheet, 'quiet', { id: 'summary' }),
    button('Clear testing information…', async () => {
      if (!await ask('Clear testing information?', 'Removes results, sample dates, lab details, the checklist and any clearance record. Your log, symptoms and procedure date stay. Back up first if you want a copy.', 'Clear', true)) return;
      Object.assign(s, { tests: [], journeyStep: 'planning', nextSampleDate: '', sampleOverride: '', testDate: '', lab: {}, checks: [false, false, false, false], cleared: false, clearanceDate: '' });
      done();
    }, 'quiet', { id: 'clearTesting' }));
}

export function careView() {
  const early = diffDays(store.state.procedure, today()) < 14;
  const sections = [clearanceCard(), journeyCard(), resultsCard(), prepCard(), symptomsCard(), toolsCard()];
  return early ? [weekOne(), ...sections] : [...sections, weekOne()];
}
