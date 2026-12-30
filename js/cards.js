// Partner card studio and couple extras. Loaded only in the personal edition.
import { h, button, info, field, input, select, textarea, check, card, sheet, ask, toast, shareFiles, download, niceDay, shrinkImage } from './dom.js';
import { store, save, today } from './store.js';
import { sampleDate, diffDays, fillText, cardText, allCards, fromTyped, toTyped, uid, addDays } from './logic.js';
import { cards, themes, replies, coupons, bingo } from './cards-data.js';
import { drawCard, toFile, LAYOUTS } from './render.js';
import { app } from './context.js';

const PHOTOS = { roses: 'Roses', sunset: 'Sunset coast', 'after-dark': 'After-dark neon', custom: 'My own photo' };
const studio = { id: null, theme: 'all', favorites: false, level: null, layout: 'auto', size: 'square', photo: 'roses', numbers: false, stats: 'facts', brand: true, emoji: true, subtitle: '', custom: false, text: '' };
let customImage = null;
const images = {};

const prefs = () => store.state.cardPrefs;
const deck = () => allCards(cards, store.state.cardEdits, store.state.myCards);

// The limits that actually apply: personal settings, tightened by the couple's deck.
export function limits() {
  const p = prefs(), { a, b } = store.state.couple;
  let max = p.maxLevel;
  const blocked = new Set(p.blockedThemes);
  for (const person of [a, b]) if (person) { max = Math.min(max, person.maxLevel); person.blockedThemes.forEach(t => blocked.add(t)); }
  return { max, blocked };
}
export function available(card) {
  const p = prefs();
  const { max, blocked } = limits();
  const words = (p.blockedWords || '').toLowerCase().split(',').map(w => w.trim()).filter(Boolean);
  const wording = `${card.title} ${card.text}`.toLowerCase();
  return !words.some(w => wording.includes(w)) && card.level <= max && !card.themes.some(t => blocked.has(t)) && !prefs().hidden.includes(card.id) && (!card.needsClearance || store.state.cleared);
}
const inRecovery = () => diffDays(store.state.procedure, today()) < store.state.abstinence;
const shareable = c => !inRecovery() || !!c?.safe;

function choices() {
  return deck().filter(c => available(c)
    && (studio.theme === 'all' || c.themes.includes(studio.theme))
    && (!studio.favorites || prefs().favorites.includes(c.id))
    && (studio.level === null || c.level === studio.level));
}
const current = list => list.find(c => c.id === studio.id) || list.find(c => !prefs().sent.includes(c.id)) || list[0];

export function cardOfTheDay() {
  const list = deck().filter(c => available(c) && shareable(c));
  if (!list.length) return null;
  let n = 0; for (const ch of today()) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return list[n % list.length];
}

function values() {
  const s = store.state, goal = s.goal, logged = s.entries.length; // shareable entries only
  const left = Math.max(0, goal - logged), days = Math.max(0, diffDays(today(), sampleDate(s)));
  return { goal, logged, left, days, weekly: days > 0 ? (left * 7 / days).toFixed(1) : '—' };
}
export function statsLine(v, style) {
  if (!v.goal) return `${v.logged} logged · ${v.days} days to test`;
  if (style === 'friendly') return `${v.left} little step${v.left === 1 ? '' : 's'} left`;
  if (style === 'flirty') return `${v.left} private invitation${v.left === 1 ? '' : 's'} left`;
  return `${v.logged}/${v.goal} logged · ${v.left} left · ${v.days} days to test`;
}

function image(name) {
  if (name === 'custom') return customImage;
  if (!images[name]) { const img = new Image(); img.onload = () => app.tab === 'cards' && app.render(); img.src = `assets/${name}.jpg`; images[name] = img; }
  return images[name];
}

function options(c) {
  const v = values(), numbers = studio.numbers;
  const custom = studio.custom && studio.text.trim();
  const message = custom ? fillText(studio.text.trim(), numbers ? v : { goal: 'my goal', logged: 'some', left: 'a few', days: 'some', weekly: 'my own pace' }) : cardText(c, numbers ? v : null);
  let layout = studio.layout === 'auto' ? c?.format || 'classic' : studio.layout;
  if (layout === 'thread' && (custom || !c?.thread)) layout = 'classic';
  return { layout, size: studio.size, title: custom ? 'A note for you' : c.title, message, thread: custom ? null : c.thread, stats: numbers ? statsLine(v, studio.stats) : '', brand: studio.brand, emoji: studio.emoji, subtitle: studio.subtitle, image: layout === 'photo' ? image(studio.photo) : null };
}

async function reveal(opts) {
  const teaser = drawCard({ ...opts, layout: 'classic', message: 'I have something to tell you. Open the next one.', thread: null, stats: '', title: 'Part one', subtitle: '' }).canvas;
  return [await toFile(teaser, 'card-1.png'), await toFile(drawCard(opts).canvas, 'card-2.png')];
}

const remember = (key, id, on) => { const set = new Set(prefs()[key]); if (on) set.add(id); else set.delete(id); prefs()[key] = [...set]; save(); };

// Shows exactly what an image gives away before it leaves the phone.
function privacyPreview(c) {
  const parts = [];
  if (studio.numbers) parts.push('your shareable count and days to test');
  if (studio.custom) parts.push('your own words');
  if (studio.brand) parts.push('the ClearPath name');
  if (studio.layout === 'photo' || (studio.layout === 'auto' && c?.format === 'photo')) parts.push('the background photo (without its location data)');
  return `This image shows ${parts.length ? parts.join(', ') : 'only the card wording'}. It never includes private entries.`;
}

// A visible one-line explanation, and a row that pairs a control with its "i" button.
const lead = text => h('p', { class: 'mini lead' }, text);
const titled = (title, help) => [title, info(title, help)];
const explained = (title, help, control) => h('div', { class: 'label-row' }, control, info(title, help));

function studioCard() {
  const preview = h('img', { class: 'preview sensitive', alt: '', id: 'preview' });
  const warning = h('p', { class: 'warning', id: 'cardWarning', hidden: true });
  const reveals = h('p', { class: 'mini', id: 'privacyPreview' });
  const share = button('Share', () => send(false), '', { id: 'share' });
  const saveButton = button('Save image', () => send(true), 'quiet', { id: 'saveImage' });
  const two = button('Two-part reveal', async () => { const c = current(choices()); await shareFiles(await reveal(options(c))); remember('sent', c.id, true); }, 'quiet');
  const picker = h('select', { class: 'input', id: 'cardPick', onchange: e => { studio.id = e.target.value; app.render(); } });
  const list = choices(), c = current(list);
  studio.id = c?.id ?? null; // stay on this card while options change
  picker.append(...list.map(x => h('option', { value: x.id }, `${prefs().favorites.includes(x.id) ? '★ ' : ''}${x.title}${prefs().sent.includes(x.id) ? ' · sent' : ''}`)));
  let ready = false;

  const draw = () => {
    const chosen = current(choices());
    ready = !!chosen || (studio.custom && !!studio.text.trim());
    preview.hidden = !ready;
    let overflow = false;
    if (ready) {
      const result = drawCard(options(chosen));
      overflow = result.overflow;
      preview.src = result.canvas.toDataURL('image/png');
      preview.alt = `Card preview: ${options(chosen).message}`;
    }
    const blocked = !ready || !shareable(studio.custom ? null : chosen);
    share.disabled = saveButton.disabled = two.disabled = blocked;
    warning.hidden = !(overflow || (ready && blocked));
    warning.textContent = overflow ? 'This text is too long for the layout and will be cut off. Shorten it or choose a taller size.' : 'You are still in your waiting period, so cards can’t be shared yet.';
    reveals.textContent = ready ? privacyPreview(chosen) : '';
  };

  async function send(downloadOnly) {
    const chosen = current(choices());
    const file = await toFile(drawCard(options(chosen)).canvas, 'card.png');
    if (downloadOnly) download(file.name, file); else if (!await shareFiles([file])) return;
    if (chosen && !studio.custom) { remember('sent', chosen.id, true); toast('Marked as sent.'); }
  }

  const step = n => { const l = choices(); if (!l.length) return; const i = l.findIndex(x => x.id === current(l).id); studio.id = l[(i + n + l.length) % l.length].id; app.render(); };
  const chip = (label, active, onclick) => h('button', { type: 'button', class: `chip${active ? ' active' : ''}`, 'aria-pressed': String(active), onclick }, label);
  const { max, blocked } = limits();
  if (c) picker.value = c.id;

  const element = card(titled('Send a card', 'A card is a picture with a joke on it that you can send to your partner. 1: pick a card below. 2: change its look if you like. 3: tap Share, or save the picture and attach it to a message yourself. Nothing is ever sent automatically.'),
    lead('This is a preview of the picture your partner would get.'),
    preview, warning,
    list.length ? null : h('p', { id: 'noCards' }, 'No cards match these filters. Loosen a filter, or change your comfort limits below.'),
    h('div', { class: 'row' }, share, saveButton),
    explained('Share and Save image', 'Share opens your phone’s share menu so you can send the picture. Save image puts it in your downloads without sending it. The line below tells you what the picture gives away.', reveals),
    h('div', { class: 'label-row' }, h('p', { class: 'label' }, 'Choose a card'), info('Choose a card', 'Previous and Next step through the cards. Shuffle jumps to a random one you have not sent yet. The Card list lets you pick one by name; “sent” marks ones you have already shared.')),
    h('div', { class: 'row' },
      button('‹ Previous', () => step(-1), 'quiet'),
      button('Shuffle', () => { const fresh = choices().filter(x => x.id !== c?.id && !prefs().sent.includes(x.id)); const l = fresh.length ? fresh : choices(); if (l.length) { studio.id = l[Math.floor(Math.random() * l.length)].id; app.render(); } }, 'quiet', { id: 'shuffle' }),
      button('Next ›', () => step(1), 'quiet')),
    c ? field('Card', picker) : null,
    c ? h('div', { class: 'row' },
      chip(prefs().favorites.includes(c.id) ? '★ Favorite' : '☆ Favorite', prefs().favorites.includes(c.id), () => { remember('favorites', c.id, !prefs().favorites.includes(c.id)); app.render(); }),
      chip('Never show again', false, () => { remember('hidden', c.id, true); studio.id = null; app.render(); toast('Hidden.', [['Undo', () => { remember('hidden', c.id, false); app.render(); }]]); }),
      info('Favorite and Never show again', 'Favorite saves this card so you can find it with “Favorites only”. Never show again hides it; you can bring it back from “See and edit all cards”.')) : null,
    h('div', { class: 'label-row' }, h('p', { class: 'label' }, 'Spice'), info('Spice', 'Filters the cards by how explicit they are. You only see levels up to the highest one allowed under “Comfort limits” further down. To unlock dirtier ones, raise it there.')),
    cappedNote(),
    h('div', { class: 'chips' }, chip('Any', studio.level === null, () => { studio.level = null; app.render(); }),
      [1, 2, 3, 4, 5].filter(n => n <= max && deck().some(x => x.level === n)).map(n => chip(['Sweet', 'Flirty', 'Suggestive', 'Dirty', 'Filthy'][n - 1], studio.level === n, () => { studio.level = n; app.render(); }))),
    field('Theme', select([['all', 'All themes'], ...Object.entries(themes).filter(([k]) => !blocked.has(k))], studio.theme, { id: 'theme', onchange: e => { studio.theme = e.target.value; app.render(); } }), 'Narrows the list by type. “The countdown” cards are about how many you have left. “Offers & deliveries” are invitations. “My own” are ones you wrote.'),
    h('div', { class: 'chips' }, chip('★ Favorites only', studio.favorites, () => { studio.favorites = !studio.favorites; app.render(); }), info('Favorites only', 'Shows only the cards you have starred.')),
    h('details', {}, h('summary', {}, 'Change how it looks'),
      lead('Optional. These change the picture, not your saved cards.'),
      field('Layout', select([['auto', 'Card’s own layout'], ...Object.entries(LAYOUTS)], studio.layout, { id: 'layout', onchange: e => { studio.layout = e.target.value; app.render(); } }), 'The design of the picture, such as a shipping label or a certificate.'),
      studio.layout === 'photo' ? field('Photo', select(Object.entries(PHOTOS), studio.photo, { onchange: e => { studio.photo = e.target.value; app.render(); } })) : null,
      studio.layout === 'photo' && studio.photo === 'custom' ? field('Choose a photo', input('file', '', { accept: 'image/*', onchange: async e => { const img = new Image(); img.onload = () => { customImage = img; draw(); }; img.src = await shrinkImage(e.target.files[0], 1920, 0.85); } })) : null,
      field('Size', select([['square', 'Square'], ['portrait', 'Portrait'], ['story', 'Story']], studio.size, { id: 'size', onchange: e => { studio.size = e.target.value; draw(); } }), 'The shape of the picture. Square suits messages, Portrait is a bit taller, Story fills a phone screen.'),
      field('Subtitle (optional)', input('text', studio.subtitle, { maxlength: '60', oninput: e => { studio.subtitle = e.target.value; draw(); } }), 'Replaces the small heading at the top of the picture, for example with a pet name.'),
      explained('Show emoji', 'Keeps or removes little pictures such as hearts from the wording.', check('Show emoji', studio.emoji, v => { studio.emoji = v; draw(); })),
      explained('Show ClearPath name', 'Prints the app’s name at the bottom. Turn it off so a lock-screen preview does not show where the picture came from.', check('Show ClearPath name', studio.brand, v => { studio.brand = v; draw(); })),
      explained('Write a one-off message', 'Types your own words onto this picture just this once. To keep a card and reuse it, use “Make your own card” below instead.', check('Write a one-off message', studio.custom, v => { studio.custom = v; app.render(); })),
      studio.custom ? field('Your wording', textarea(studio.text, { maxlength: '260', id: 'customText', oninput: e => { studio.text = e.target.value; draw(); } })) : null),
    explained('Include my numbers', 'Off: the picture says things like “A few to go”. On: it uses your real number left (your target minus your logged entries), such as “Seventeen to go”, and adds a status line underneath. Private entries are never counted.', check('Include my numbers', studio.numbers, v => { studio.numbers = v; app.render(); }, 'Puts your real count on the picture.')),
    studio.numbers ? field('Status line', select([['facts', 'Just the facts'], ['friendly', 'Friendly'], ['flirty', 'Flirty']], studio.stats, { onchange: e => { studio.stats = e.target.value; draw(); } }), 'The wording of the small line under the joke that shows your progress.') : null,
    explained('Two-part reveal', 'Sends two pictures: a teaser that says to open the next one, then the card itself.', two),
    h('p', { class: 'mini' }, 'Share only with a willing adult partner. Nothing is sent automatically.'));
  draw();
  return element;
}

const quick = (title, text, layout) => async () => {
  const canvas = drawCard({ layout, title, message: text, brand: studio.brand, emoji: studio.emoji }).canvas;
  await shareFiles([await toFile(canvas, 'card.png')]);
};

function repliesCard() {
  return card(titled('Reply cards', 'Quick answers your partner can send back. Tapping one opens the share menu with a picture of that reply. They need it on their own phone, or you can hand them yours. The partner link under “More” gives them these buttons too.'), lead('Tap one to send it as an answer.'),
    h('div', { class: 'chips' }, replies.map(([title, text]) => h('button', { type: 'button', class: 'chip', onclick: quick(title, text, 'courier') }, title))));
}

function couponCard() {
  const s = store.state;
  return card(titled('Coupon book', 'Little promises you can give your partner. Send shares a picture of the coupon. Redeem marks it as used today, and Reset makes it available again.'), lead('Send a coupon, then mark it used.'), h('ul', { class: 'list' }, coupons.map(([id, title, text]) => h('li', {},
    h('span', {}, h('b', {}, title), h('small', {}, s.redeemed[id] ? `Redeemed ${niceDay(s.redeemed[id])}` : text)),
    h('span', { class: 'actions' }, button('Send', quick(title, `${text} Either of us can say no.`, 'coupon'), 'quiet small', { 'aria-label': `Send coupon ${title}`, disabled: inRecovery() }),
      button(s.redeemed[id] ? 'Reset' : 'Redeem', () => { if (s.redeemed[id]) delete s.redeemed[id]; else s.redeemed[id] = today(); save(); app.render(); }, 'quiet small', { 'aria-label': `${s.redeemed[id] ? 'Reset' : 'Redeem'} coupon ${title}` }))))));
}

function bingoSheet() {
  const vetoed = new Set();
  return sheet('Weekend bingo', close => [
    h('p', { class: 'mini' }, 'Either of you can tap a square to veto it, then share the card.'),
    h('div', { class: 'bingo' }, bingo.map((t, i) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: e => { const on = !vetoed.has(i); if (on) vetoed.add(i); else vetoed.delete(i); e.currentTarget.setAttribute('aria-pressed', String(on)); } }, t))),
    button('Share card', async () => {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#123e49'; ctx.fillRect(0, 0, 1080, 1080);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 60px system-ui'; ctx.fillText('WEEKEND BINGO', 540, 90);
      const { wrap } = await import('./render.js');
      bingo.forEach((t, i) => {
        const x = 40 + (i % 5) * 200, y = 130 + Math.floor(i / 5) * 184;
        ctx.fillStyle = vetoed.has(i) ? '#54717a' : '#eef7f6'; ctx.fillRect(x + 4, y + 4, 192, 176);
        ctx.fillStyle = '#16333d'; ctx.font = '600 25px system-ui';
        const lines = wrap(ctx, vetoed.has(i) ? 'Vetoed' : t, 172);
        lines.forEach((l, n) => ctx.fillText(l, x + 100, y + 94 - (lines.length - 1) * 16 + n * 32));
      });
      await shareFiles([await toFile(canvas, 'card.png')]);
    }, '', { disabled: inRecovery() }),
    button('Close', () => close(), 'quiet')]);
}

function recapSheet() {
  const s = store.state;
  const include = { days: true, logged: false, results: false };
  return sheet('Season finale recap', close => [
    h('p', { class: 'mini' }, 'Choose what appears. Private entries are never counted.'),
    [['days', 'Days since procedure'], ['logged', 'Shareable log count'], ['results', 'Number of tests']].map(([k, label]) => check(label, include[k], v => { include[k] = v; })),
    button('Share recap', async () => {
      const lines = [include.days ? `${diffDays(s.procedure, today())} days since the big snip` : '', include.logged ? `${s.entries.length} deliveries on the record` : '', include.results ? `${s.tests.length} samples of pure drama` : '', 'Thanks for watching.'].filter(Boolean);
      await quick('The Season Finale', lines.join('\n'), 'advert')();
      close();
    }, '', { disabled: inRecovery() }),
    button('Close', () => close(), 'quiet')]);
}

function certificate() {
  return quick('Graduation day', 'Awarded for patience, follow-through and a clinician’s confirmation.', 'certificate')();
}

function comfortFields(target, onChange) {
  return [
    field('Highest spice level', select([[1, 'Sweet'], [2, 'Flirty'], [3, 'Suggestive'], [4, 'Dirty'], [5, 'Filthy']], target.maxLevel, { class: 'input max-level', onchange: e => { target.maxLevel = Number(e.target.value); onChange(); } })),
    h('p', { class: 'label' }, 'Leave out these themes'),
    Object.entries(themes).map(([k, label]) => check(label, target.blockedThemes.includes(k), v => { target.blockedThemes = v ? [...target.blockedThemes, k] : target.blockedThemes.filter(x => x !== k); onChange(); }))
  ];
}

function cappedNote() {
  const { max } = limits();
  return store.state.couple.a && max < prefs().maxLevel ? h('p', { class: 'warning' }, `Your couple’s deck is limiting cards to “${LEVELS[max]}”. Redo or turn off the deck under Comfort limits to see more.`) : null;
}

function comfortCard() {
  const s = store.state;
  const change = () => { studio.level = null; studio.id = null; studio.theme = 'all'; save(); app.render(); };
  const couple = () => sheet('Couple’s deck', close => {
    const a = { maxLevel: 3, blockedThemes: [], ...s.couple.a }, b = { maxLevel: 3, blockedThemes: [], ...s.couple.b };
    const step = (title, target, next) => [h('h3', {}, title), ...comfortFields(target, () => {}).flat(), button('Done', next, '', { id: 'coupleNext' })];
    const box = h('div');
    const show = nodes => box.replaceChildren(...nodes);
    show(step('First partner', a, () => show([h('p', {}, 'Pass the phone over. Answers are not shown to each other.'), button('I am the second partner', () => show(step('Second partner', b, () => { s.couple = { a, b }; close(); change(); })))])));
    return [box, button('Cancel', () => close(), 'quiet')];
  });
  return card(titled('Comfort limits', 'Controls which cards can appear at all. My limits: your highest spice level, themes to leave out, and words you never want to see. Couple’s deck: each of you answers separately and only what you both allow is shown.'),
    lead('Set what is allowed to show up.'),
    cappedNote(),
    h('details', {}, h('summary', {}, 'My limits'), comfortFields(prefs(), change),
      field('Never show cards containing (words, separated by commas)', input('text', prefs().blockedWords || '', { id: 'blockedWords', onchange: e => { prefs().blockedWords = e.target.value; change(); } }))),
    h('p', { class: 'mini' }, s.couple.a ? 'Couple’s deck is on: only what you both allow appears.' : 'A couple’s deck keeps only what you both allow.'),
    button(s.couple.a ? 'Redo couple’s deck' : 'Set up couple’s deck', couple, 'quiet', { id: 'couple' }),
    s.couple.a ? button('Turn off couple’s deck', async () => { if (await ask('Turn off?', 'Both partners should agree.', 'Turn off')) { s.couple = {}; change(); } }, 'quiet') : null,
    prefs().hidden.length ? button(`Unhide ${prefs().hidden.length} card(s)`, () => { prefs().hidden = []; change(); }, 'quiet') : null);
}

function partnerLink() {
  return sheet('Partner countdown link', close => {
    const name = input('text', '', { maxlength: '20', placeholder: 'Optional nickname' });
    const make = () => {
      const data = { s: sampleDate(store.state), n: name.value, x: addDays(today(), 30) };
      const url = new URL('partner.html', location.href);
      url.hash = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data))));
      return url.href;
    };
    return [h('p', {}, 'Makes a link showing only your sample countdown and reply buttons. Anyone with the link can read the date and nickname. It stops working after 30 days.'),
      field('Name to show', name),
      button('Share link', async () => { const url = make(); if (navigator.share) { try { await navigator.share({ url }); } catch { /* cancelled */ } } else { const { copyText } = await import('./dom.js'); copyText(url); } close(); }, '', { id: 'makeLink' }),
      button('Close', () => close(), 'quiet')];
  });
}

const LEVELS = { 1: 'Sweet', 2: 'Flirty', 3: 'Suggestive', 4: 'Dirty', 5: 'Filthy' };

function cardForm(existing) {
  const s = store.state, builtIn = existing && !existing.own;
  return sheet(existing ? 'Edit card' : 'New card', close => {
    const title = input('text', existing?.title || '', { maxlength: '40', id: 'cardTitle' });
    const text = textarea(existing?.text, { maxlength: '260', id: 'cardText' });
    const counted = textarea(toTyped(existing?.counted), { maxlength: '260', id: 'cardCounted' });
    const level = select(Object.entries(LEVELS), existing?.level || 5, { id: 'cardLevel' });
    const error = h('p', { class: 'error', role: 'alert' });
    const submit = event => {
      event.preventDefault();
      if (!text.value.trim()) { error.textContent = 'Write the card first.'; return; }
      const data = { title: title.value.trim() || 'A note for you', text: text.value.trim(), counted: fromTyped(counted.value.trim()), level: Number(level.value) };
      if (builtIn) s.cardEdits[existing.id] = data;
      else s.myCards = [...s.myCards.filter(c => c.id !== existing?.id), { id: existing?.id || `mine-${uid()}`, ...data }];
      if (save()) close(true);
    };
    return h('form', { onsubmit: submit },
      field('Title (shown at the top of the card)', title),
      field('Card wording', text),
      field('Wording with your count (optional)', counted, 'Used when “Include my numbers” is on. Type {count} where the number should go, for example: {count} to go. A part like {left:it|them} says “it” when one is left and “them” otherwise.'),
      field('Spice level', level), error,
      h('div', { class: 'row' }, button('Cancel', () => close(false), 'quiet'), h('button', { type: 'submit', class: 'btn', id: 'saveCard' }, 'Save card')),
      builtIn && existing.edited ? button('Reset to original', () => { delete s.cardEdits[existing.id]; save(); close(true); }, 'quiet') : null,
      existing?.own ? button('Delete card', async () => { if (await ask('Delete card?', existing.text, 'Delete', true)) { s.myCards = s.myCards.filter(c => c.id !== existing.id); save(); close(true); } }, 'danger') : null);
  });
}

function librarySheet() {
  return sheet('All cards', close => {
    const list = h('div');
    const draw = () => {
      const all = deck(), hidden = new Set(prefs().hidden), { max } = limits();
      list.replaceChildren(...Object.entries(LEVELS).flatMap(([n, name]) => {
        const group = all.filter(c => c.level === Number(n));
        if (!group.length) return [];
        return [h('h3', {}, `${name} (${group.length})${Number(n) > max ? ' · above your spice limit' : ''}`),
          h('ul', { class: 'list library sensitive' }, group.map(c => h('li', { 'data-card': c.id },
            h('span', {}, c.text, h('small', {}, [c.own ? 'Yours' : c.edited ? 'Edited' : '', hidden.has(c.id) ? 'Hidden' : ''].filter(Boolean).join(' · '))),
            h('span', { class: 'actions' },
              button('Edit', async () => { if (await cardForm(c)) { draw(); app.render(); } }, 'quiet small', { 'aria-label': `Edit ${c.title}` }),
              button('Show', () => { if (!available(c)) return toast('This card is hidden or outside your comfort limits.'); selectCard(c.id); close(); app.render(); window.scrollTo(0, 0); }, 'quiet small', { 'aria-label': `Show ${c.title}` }),
              button(hidden.has(c.id) ? 'Unhide' : 'Hide', () => { remember('hidden', c.id, !hidden.has(c.id)); draw(); app.render(); }, 'quiet small', { 'aria-label': `${hidden.has(c.id) ? 'Unhide' : 'Hide'} ${c.title}` })))))];
      }));
    };
    draw();
    return [button('Make a new card', async () => { if (await cardForm()) { draw(); app.render(); } }, '', { id: 'newCard' }), list, button('Close', () => close(), 'quiet')];
  });
}

export function cardsView() {
  return [studioCard(),
    card(titled('Your cards', 'Every card lives here. You can reword any of them, hide ones you dislike, or write new ones. Your changes stay on this phone and are included in backups.'), lead('Read, edit or write cards.'), button('See and edit all cards', librarySheet, 'quiet', { id: 'library' }), button('Make your own card', async () => { if (await cardForm()) app.render(); }, 'quiet')), comfortCard(), repliesCard(), couponCard(),
    card(titled('More', 'Weekend bingo: a shared card of couple activities; tap squares to remove any you do not want. Recap card: a picture summing up your recovery, with only the facts you tick. Graduation certificate: appears after you record your clinician’s clearance. Partner countdown link: a web link showing days until your sample, with reply buttons.'),
      lead('Extras for the two of you.'),
      button('Weekend bingo', bingoSheet, 'quiet'), button('Recap card', recapSheet, 'quiet'),
      store.state.cleared ? button('Graduation certificate', certificate, 'quiet') : null,
      button('Partner countdown link', partnerLink, 'quiet'))];
}
export function selectCard(id) { Object.assign(studio, { id, theme: 'all', favorites: false, level: null, custom: false }); }
