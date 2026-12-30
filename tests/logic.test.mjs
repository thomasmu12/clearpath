import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as L from '../js/logic.js';
import { cards, themes } from '../js/cards-data.js';

const T = '2026-12-30';
const base = (extra = {}) => ({ ...L.defaults(T), procedure: '2026-11-12', ...extra });

test('dates cross month and year boundaries', () => {
  assert.equal(L.addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(L.diffDays('2026-11-12', T), 48);
  assert.equal(L.diffDays('2027-03-01', '2027-03-31'), 30);
});

test('sample date: repeat date, then override, then weeks', () => {
  assert.equal(L.sampleDate(base()), '2027-02-04');
  assert.equal(L.sampleDate(base({ sampleOverride: '2027-03-15' })), '2027-03-15');
  assert.equal(L.sampleDate(base({ sampleOverride: '2027-03-15', nextSampleDate: '2027-04-01' })), '2027-04-01');
});

test('phases', () => {
  assert.equal(L.phase(base({ procedure: '2026-12-28' }), T).name, 'recovery');
  assert.equal(L.phase(base(), T).name, 'waiting');
  assert.equal(L.phase(base(), '2027-02-04').name, 'due');
  assert.equal(L.phase(base(), '2027-03-01').name, 'overdue');
  assert.equal(L.phase(base({ cleared: true }), T).name, 'cleared');
});

test('weekly buckets use whole calendar days', () => {
  const list = ['2026-12-24T00:05:00', '2026-12-24T23:50:00', '2026-12-23T23:59:00'].map(x => new Date(x).toISOString());
  assert.deepEqual(L.weeklyBuckets(list, T, 2), [1, 2]);
});

test('projected total and goal date always agree', () => {
  for (const mode of ['forward', 'week']) for (let weekday = 0; weekday < 7; weekday++) for (let logged = 0; logged < 6; logged++)
    for (let rate = 0.5; rate <= 7; rate += 0.5) for (const days of [3, 10, 36]) for (const need of [1, 3, 8, 15]) {
      const r = L.project({ logged, goal: logged + need, days, rate, mode, weekday, loggedThisWeek: 1 });
      assert.equal(r.total >= logged + need, r.goalDay !== null && r.goalDay <= days, `${mode} ${weekday} ${rate} ${days} ${need}`);
    }
});

test('custom wording placeholders handle singular and plural', () => {
  const text = '{left} {left:load|loads} {left:remains|remain}';
  assert.equal(L.fillText(text, { left: 1 }), '1 load remains');
  assert.equal(L.fillText(text, { left: 2 }), '2 loads remain');
});

test('legacy records upgrade without losing anything', () => {
  const old = {
    procedure: '2026-11-12', weeks: 12, goal: 20, photo: '', entries: ['2026-12-02T12:00:00Z', '2026-12-02T12:00:00Z'], privateEntries: [],
    tests: [{ title: 'Dec 20, 2026 · Motile sperm reported', detail: 'call back' }],
    symptoms: [{ title: 'Dec 1, 2026 · Pain 3/10', detail: 'Groin · Resting · sore' }], partner: { partnerTone: '4' }
  };
  assert.ok(L.readable(old));
  const { data, repaired } = L.normalise(old, T);
  assert.deepEqual(repaired, []);
  assert.equal(data.entries.length, 2);
  assert.equal(data.tests[0].date, '2026-12-20');
  assert.equal(data.tests[0].type, 'Motile sperm reported');
  assert.equal(data.symptoms[0].pain, 3);
  assert.equal(data.symptoms[0].note, 'sore');
  assert.equal(data.cardPrefs.maxLevel, 4);
});

test('bad settings are repaired, bad records are refused', () => {
  const { data, repaired } = L.normalise({ procedure: '', weeks: 12, goal: -4, entries: ['2026-12-02T12:00:00Z'] }, T);
  assert.deepEqual(repaired, ['procedure', 'goal']);
  assert.equal(data.entries.length, 1);
  assert.equal(L.readable({ entries: ['nonsense'] }), false);
  assert.equal(L.readable({ entries: [], tests: [null] }), false);
});

test('merge keeps both sides without doubling shared items', () => {
  const a = base({ entries: ['2026-12-01T10:00:00Z', '2026-12-02T10:00:00Z'] });
  const b = base({ entries: ['2026-12-02T10:00:00Z', '2026-12-03T10:00:00Z'] });
  assert.equal(L.merge(a, b).entries.length, 3);
});

test('encrypted backup round trip and wrong passphrase', async () => {
  const sealed = await L.encrypt('secret records', 'correct horse', 1000);
  assert.ok(!sealed.includes('secret records'));
  assert.equal(await L.decrypt(sealed, 'correct horse'), 'secret records');
  await assert.rejects(L.decrypt(sealed, 'wrong'), /Wrong passphrase/);
});

test('calendar file is a valid all-day event with an alarm', () => {
  const text = L.calendar([{ id: 'a', date: '2026-12-31', title: 'Sample, due' }]);
  for (const part of ['DTSTAMP:', 'DTSTART;VALUE=DATE:20261231', 'DTEND;VALUE=DATE:20270101', 'BEGIN:VALARM', 'SUMMARY:Sample\\, due']) assert.ok(text.includes(part), part);
});

test('symptom warnings', () => {
  assert.ok(L.symptomWarning(2, 'I have a fever'));
  assert.ok(L.symptomWarning(9, ''));
  assert.ok(!L.symptomWarning(2, 'mild ache after walking'));
});

test('card catalogue is consistent', () => {
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length);
  assert.equal(new Set(cards.map(c => c.text)).size, cards.length, 'duplicate wording');
  for (const c of cards) {
    assert.ok(c.level >= 1 && c.level <= 5 && c.themes.every(t => themes[t]), c.id);
    assert.ok(!/cheeky|\{/i.test(c.text), c.id);
  }
});

test('offline lists match the files, and the clinic edition has no card code', () => {
  for (const [sw, dir] of [['../sw.js', '../'], ['../clinic/sw.js', '../clinic/']]) {
    const text = readFileSync(new URL(sw, import.meta.url), 'utf8');
    const list = text.slice(text.indexOf('['), text.indexOf('];')).match(/'[^']+'/g).map(x => x.slice(1, -1)).filter(x => !x.endsWith('/'));
    for (const file of list) assert.ok(existsSync(new URL(dir + file, import.meta.url)), `${sw}: ${file}`);
    if (sw.includes('clinic')) assert.ok(!list.some(f => /cards|extras|render|partner|open-card/.test(f)));
  }
});

test('the version shown in Settings matches the offline cache', async () => {
  const { VERSION } = await import('../js/version.js');
  assert.ok(readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes(`'clearpath-app-v${VERSION}'`));
});

test('counted cards show the real count and read correctly for one', () => {
  const card = { text: 'A few to go.', counted: '{Left} to go. Wear {left:it|them}.' };
  assert.equal(L.cardText(card, null), 'A few to go.');
  assert.equal(L.cardText(card, { left: 0 }), 'A few to go.');
  assert.equal(L.cardText(card, { left: 17 }), 'Seventeen to go. Wear them.');
  assert.equal(L.cardText(card, { left: 1 }), 'One to go. Wear it.');
  assert.equal(L.cardText(card, { left: 42 }), '42 to go. Wear them.');
  for (const c of cards) for (const left of [1, 2, 9, 25]) assert.ok(!/[{}|]/.test(L.cardText(c, { left })), c.id);
});

test('own and edited cards', () => {
  assert.equal(L.fromTyped('{count} to go. Just {count}.'), '{Left} to go. Just {left}.');
  assert.equal(L.toTyped('{Left} to go. Just {left}.'), '{count} to go. Just {count}.');
  const deck = L.allCards(cards, { [cards[0].id]: { text: 'changed' } }, [{ id: 'mine-1', text: 'own', level: 5 }]);
  assert.equal(deck.length, cards.length + 1);
  assert.equal(deck[0].text, 'changed');
  assert.ok(deck.at(-1).own && deck.at(-1).themes[0] === 'mine');
  const a = L.defaults(T), b = { ...L.defaults(T), myCards: [{ id: 'mine-1', text: 'own' }] };
  assert.equal(L.merge(a, b).myCards.length, 1);
});
