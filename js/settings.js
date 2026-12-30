// Settings, privacy, backup and restore.
import { h, $, button, field, input, select, textarea, check, card, ask, tell, prompt, toast, download, shrinkImage, sheet, copyText } from './dom.js';
import { store, save, today, backupText, readBackup, restore, eraseAll, hasOldCopies, deleteOldCopies } from './store.js';
import { isDay, hashPasscode } from './logic.js';
import { app } from './context.js';

const done = () => { save(); app.render(); };
const clamp = (v, min, max, fallback) => Number.isFinite(Number(v)) && v !== '' ? Math.max(min, Math.min(max, Math.trunc(Number(v)))) : fallback;

export async function restoreFlow(file) {
  try {
    const data = await readBackup(file, () => prompt('Encrypted backup', 'Passphrase'));
    if (!data) return;
    const mode = store.blocked || store.state.setupNeeded ? 'replace' : await sheet('Restore backup', close => [
      h('p', {}, `This file has ${data.entries.length + data.privateEntries.length} log entries, ${data.tests.length} results and ${data.symptoms.length} check-ins.`),
      button('Merge with what is here', () => close('merge'), '', { id: 'mergeBackup' }),
      button('Replace everything', () => close('replace'), 'danger', { id: 'replaceBackup' }),
      button('Cancel', () => close(null), 'quiet'),
      h('p', { class: 'mini' }, 'A safety copy of your current records is kept on this device.')]);
    if (mode && restore(data, mode)) location.reload();
  } catch (error) { tell('Restore failed', error.message); }
}

export const restoreButton = () => {
  const file = input('file', '', { accept: '.json,application/json', hidden: true, id: 'importFile', onchange: async e => { const f = e.target.files[0]; if (f) await restoreFlow(f); e.target.value = ''; } });
  return h('div', {}, button('Restore a backup', () => file.click(), 'quiet'), file);
};

async function backup(encrypted) {
  let passphrase = null;
  if (encrypted) {
    passphrase = await prompt('Encrypt backup', 'Choose a passphrase (at least 8 characters). If you lose it, the file cannot be opened.');
    if (passphrase === null) return;
    if (passphrase.length < 8) return tell('Too short', 'Use at least 8 characters.');
    if (await prompt('Confirm passphrase', 'Type it again') !== passphrase) return tell('No match', 'The passphrases were different. Nothing was saved.');
  }
  download(`clearpath-backup-${today()}${encrypted ? '-encrypted' : ''}.json`, await backupText(passphrase));
  store.state.lastBackup = new Date().toISOString(); done();
}

function profileCard() {
  const s = store.state;
  return card('My plan',
    field('Procedure date', input('date', s.procedure, { id: 'procedure', max: today(), onchange: e => { const v = e.target.value; if (isDay(v) && v <= today()) { s.procedure = v; done(); } else e.target.value = s.procedure; } })),
    field('Days to abstain after the procedure', input('number', s.abstinence, { min: '0', max: '60', id: 'abstinence', onchange: e => { s.abstinence = clamp(e.target.value, 0, 60, s.abstinence); done(); } }), 'How long your clinician told you to wait before ejaculating. The app shows a recovery countdown for this period.'),
    field('Weeks until sample', input('number', s.weeks, { min: '1', max: '52', onchange: e => { s.weeks = clamp(e.target.value, 1, 52, s.weeks); done(); } }), 'How many weeks after the procedure your clinician wants the semen sample. It sets your sample date.'),
    field('Sample date override (optional)', input('date', s.sampleOverride, { onchange: e => { s.sampleOverride = e.target.value; s.nextSampleDate = ''; done(); } }), 'Use this if you have an actual date. It replaces the weeks calculation.'),
    field('Personal target count (0 for none)', input('number', s.goal, { min: '0', max: '500', id: 'goal', onchange: e => { s.goal = clamp(e.target.value, 0, 500, s.goal); done(); } }), 'A number to track yourself against, ideally one your clinician gave you. Reaching it does not mean you are cleared.'),
    field('Personal notes', textarea(s.notes, { maxlength: '10000', onchange: e => { s.notes = e.target.value; save(); } })),
    h('p', { class: 'mini' }, 'Use your clinician’s instructions for timing.'));
}

function privacyCard() {
  const s = store.state, personal = app.edition === 'personal';
  return card('Privacy',
    check('Discreet mode', s.discreet, v => { s.discreet = v; done(); }, 'Blurs records on screen. Tap once to reveal.'),
    personal ? check('Neutral mode', s.neutral, v => { s.neutral = v; done(); }, 'Shows the app as “Notes”, uses plain calendar titles and adds a quick-hide button. For the Home Screen name, turn this on before adding the app.') : null,
    personal ? check('New entries are private', s.defaultPrivate, v => { s.defaultPrivate = v; done(); }) : null,
    personal ? field('Count shown on this device', select([['all', 'All entries'], ['shareable', 'Shareable only']], s.countDisplayMode, { id: 'countMode', onchange: e => { s.countDisplayMode = e.target.value; done(); } }), '“All entries” includes private ones in the count and calendar on your screen. “Shareable only” hides them from those, which helps if someone else may look.') : null,
    s.lock
      ? button('Remove passcode', async () => { const code = await prompt('Remove passcode', 'Current passcode'); if (code === null) return; if ((await hashPasscode(code, s.lock.salt)).hash !== s.lock.hash) return tell('Wrong passcode', 'Nothing changed.'); s.lock = null; done(); }, 'quiet')
      : button('Set a passcode', async () => {
        const code = await prompt('Set a passcode', 'At least 4 characters');
        if (code === null) return;
        if (code.length < 4) return tell('Too short', 'Use at least 4 characters.');
        if (await prompt('Confirm passcode', 'Type it again') !== code) return tell('No match', 'Nothing changed.');
        s.lock = await hashPasscode(code); done();
      }, 'quiet', { id: 'setLock' }),
    h('p', { class: 'mini' }, 'A passcode deters casual snooping. It does not encrypt what is stored on this device.'),
    h('a', { href: 'privacy.html' }, 'How your data is handled'));
}

function backupCard() {
  const s = store.state;
  return card('Backup',
    h('p', { class: 'mini' }, s.lastBackup ? `Last backup ${new Date(s.lastBackup).toLocaleDateString()}.` : 'Not backed up yet.'),
    button('Encrypted backup', () => backup(true), '', { id: 'encryptedBackup' }),
    button('Plain backup (readable by anyone with the file)', () => backup(false), 'quiet', { id: 'plainBackup' }),
    restoreButton(),
    hasOldCopies() ? button('Delete old safety copies', async () => { if (await ask('Delete old copies?', 'Removes earlier-version and safety copies on this device. They may contain entries you have since deleted. Current records stay.', 'Delete', true)) { deleteOldCopies(); app.render(); } }, 'quiet', { id: 'deleteCopies' }) : null,
    button('Erase everything…', async () => {
      if (!await ask('Erase everything?', 'Deletes all log entries, notes, tests, photos and old copies on this device. Back up first if you might want them.', 'Continue', true)) return;
      if (!await ask('This cannot be undone', 'Erase all data now?', 'Erase', true)) return;
      eraseAll(); location.reload();
    }, 'danger', { id: 'eraseAll' }));
}

function displayCard() {
  const s = store.state;
  return card('Appearance',
    field('Theme', select([['auto', 'Match my phone'], ['light', 'Light'], ['dark', 'Dark']], s.theme, { onchange: e => { s.theme = e.target.value; done(); } })),
    field('Text size', select([['normal', 'Standard'], ['large', 'Large'], ['larger', 'Larger']], s.textSize, { onchange: e => { s.textSize = e.target.value; done(); } })),
    app.edition === 'personal' ? field('Header photo', input('file', '', { accept: 'image/*', onchange: async e => { try { s.photo = await shrinkImage(e.target.files[0], 1200, 0.65); done(); } catch { tell('Could not read this photo', 'Try a JPG or PNG.'); } } })) : null,
    s.photo ? button('Remove header photo', () => { s.photo = ''; done(); }, 'quiet') : null);
}

// Clinic edition: a provider fills in their usual instructions and shares the link. Nothing about a patient is in it.
function providerCard() {
  const weeks = input('number', 12, { min: '1', max: '52', id: 'pWeeks' }), abstain = input('number', 7, { min: '0', max: '60', id: 'pAbstain' });
  const goal = input('number', '', { min: '0', max: '500', placeholder: 'None', id: 'pGoal' });
  const name = input('text', '', { maxlength: '80', id: 'pName' }), contact = input('text', '', { maxlength: '120', id: 'pContact' });
  const out = input('text', '', { readOnly: true, id: 'pLink', 'aria-label': 'Patient link' });
  const make = () => {
    const p = new URLSearchParams({ weeks: weeks.value, abstain: abstain.value });
    if (goal.value !== '') p.set('goal', goal.value);
    if (name.value) p.set('clinic', name.value);
    if (contact.value) p.set('contact', contact.value);
    out.value = `${location.origin}${location.pathname}#${p}`;
    copyText(out.value);
  };
  return card(null, h('details', {}, h('summary', {}, 'For providers: make a patient link'),
    field('Weeks until semen sample', weeks), field('Days of abstinence', abstain), field('Ejaculation target (optional)', goal),
    field('Practice name', name), field('Practice phone or website', contact),
    button('Make and copy link', make, '', { id: 'makePatientLink' }), out));
}

export const settingsView = () => [profileCard(), privacyCard(), app.extras?.settingsCard?.() || null, displayCard(), backupCard(), app.edition === 'clinic' ? providerCard() : null];
