// Logging, editing, deleting and recovering entries.
import { h, button, field, input, check, sheet, ask, toast, niceTime, localInput } from './dom.js';
import { store, save, today } from './store.js';
import { dayKey, diffDays, uid } from './logic.js';
import { app } from './context.js';

const listOf = isPrivate => isPrivate ? store.state.privateEntries : store.state.entries;

function commit(change) {
  const before = JSON.stringify(store.state);
  change();
  if (!save()) { store.state = JSON.parse(before); return false; }
  app.render();
  return true;
}

const describe = (value, isPrivate) => store.state.discreet ? '' : ` ${niceTime(value)}${isPrivate ? ' · private' : ''}`;

export function removeOne(value, isPrivate) {
  const list = listOf(isPrivate), i = list.indexOf(value);
  if (i < 0) return false;
  list.splice(i, 1);
  return true;
}

export function logNow(isPrivate = store.state.defaultPrivate) {
  const value = new Date().toISOString();
  if (!commit(() => listOf(isPrivate).push(value))) return;
  const actions = [['Undo', () => commit(() => removeOne(value, isPrivate))]];
  if (!isPrivate && app.edition === 'personal') actions.push(['Make private', () => commit(() => { if (removeOne(value, false)) store.state.privateEntries.push(value); })]);
  const early = diffDays(store.state.procedure, today()) < store.state.abstinence;
  toast(`Saved.${describe(value, isPrivate)}${early ? ' This is inside your waiting period; contact your clinician if you have concerns.' : ''}`, actions);
}

export function deleteEntry(value, isPrivate) {
  const item = { id: uid(), value, private: isPrivate, deletedAt: new Date().toISOString() };
  if (!commit(() => { if (removeOne(value, isPrivate)) store.state.trash.push(item); })) return;
  toast('Entry deleted.', [['Undo', () => restoreEntry(item.id)]]);
}

export function restoreEntry(id) {
  commit(() => {
    const i = store.state.trash.findIndex(t => t.id === id);
    if (i < 0) return;
    const [item] = store.state.trash.splice(i, 1);
    listOf(item.private).push(item.value);
  });
}

// Add or edit with a chosen time. `original` is { value, private } when editing.
export function entryForm({ original = null, day = null } = {}) {
  const start = original ? original.value : day && day !== today() ? `${day}T12:00` : new Date().toISOString();
  return sheet(original ? 'Edit entry' : 'Add entry', close => {
    const when = input('datetime-local', localInput(start), { id: 'entryDateTime', required: true });
    let isPrivate = original ? original.private : store.state.defaultPrivate;
    const error = h('p', { class: 'error', role: 'alert' });
    const submit = async event => {
      event.preventDefault();
      const chosen = new Date(when.value);
      if (Number.isNaN(chosen.getTime()) || dayKey(chosen) < store.state.procedure || chosen > new Date()) {
        error.textContent = 'Choose a time between your procedure date and now.';
        return;
      }
      const unchanged = original && when.value === localInput(original.value);
      const value = unchanged ? original.value : chosen.toISOString();
      if (value !== original?.value) {
        const others = [...store.state.entries, ...store.state.privateEntries];
        if (original) others.splice(others.indexOf(original.value), 1);
        if (others.some(v => localInput(v) === localInput(value)) && !await ask('Same time', 'There is already an entry at this time. Save another?', 'Save another')) return;
      }
      if (original && !listOf(original.private).includes(original.value)) { error.textContent = 'This entry no longer exists.'; return; }
      const ok = commit(() => { if (original) removeOne(original.value, original.private); listOf(isPrivate).push(value); });
      if (ok) { close(true); toast(`${original ? 'Updated.' : 'Saved.'}${describe(value, isPrivate)}`); }
    };
    return h('form', { onsubmit: submit }, field('Date and time', when),
      app.edition === 'personal' ? check('Private entry', isPrivate, v => { isPrivate = v; }, 'Counts for you; never appears on partner cards.') : null,
      error,
      h('div', { class: 'row' }, button('Cancel', () => close(false), 'quiet'), h('button', { type: 'submit', class: 'btn', id: 'saveEntry' }, original ? 'Save changes' : 'Save entry')));
  });
}
