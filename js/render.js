// Draws a card onto a canvas. Every layout has its own safe text box, and text is sized to fit it.
export const SIZES = { square: [1080, 1080], portrait: [1080, 1350], story: [1080, 1920] };
export const LAYOUTS = { classic: 'Classic', shipping: 'Shipping label', thread: 'Text thread', notice: 'Official notice', certificate: 'Certificate', advert: 'Vintage advert', courier: 'Courier slip', coupon: 'Coupon', photo: 'Photo' };
const FONT = '-apple-system, system-ui, "Segoe UI", sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Word wrap that also breaks words wider than the box.
export function wrap(ctx, text, width) {
  const lines = [];
  for (const paragraph of String(text).split('\n')) {
    let line = '';
    for (let word of paragraph.split(/\s+/).filter(Boolean)) {
      if (ctx.measureText(line ? `${line} ${word}` : word).width <= width) { line = line ? `${line} ${word}` : word; continue; }
      if (line) { lines.push(line); line = ''; }
      while (ctx.measureText(word).width > width) {
        const chars = [...word];
        let n = chars.length - 1;
        while (n > 1 && ctx.measureText(chars.slice(0, n).join('')).width > width) n--;
        lines.push(chars.slice(0, n).join(''));
        word = chars.slice(n).join('');
      }
      line = word;
    }
    if (line) lines.push(line);
  }
  return lines;
}

function fit(ctx, text, box, { max = 74, min = 22, weight = 700, family = FONT, centre = false } = {}) {
  let size = max, lines;
  for (;;) {
    ctx.font = `${weight} ${size}px ${family}`;
    lines = wrap(ctx, text, box.w);
    if (lines.length * size * 1.28 <= box.h || size <= min) break;
    size -= 2;
  }
  const step = size * 1.28, overflow = lines.length * step > box.h;
  let y = box.y + (centre ? Math.max(0, (box.h - lines.length * step) / 2) : 0) + size;
  ctx.textAlign = centre ? 'center' : 'left';
  for (const line of lines.slice(0, Math.floor(box.h / step))) { ctx.fillText(line, centre ? box.x + box.w / 2 : box.x, y); y += step; }
  ctx.textAlign = 'left';
  return overflow;
}

const label = (ctx, text, x, y, size, color, { weight = 700, family = FONT, centre = false, width = 900 } = {}) => {
  ctx.fillStyle = color;
  ctx.textAlign = centre ? 'center' : 'left';
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > width && s > 14) { s -= 1; ctx.font = `${weight} ${s}px ${family}`; }
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
};

function threadBubbles(ctx, messages, box) {
  let size = 46, layout;
  for (;;) {
    ctx.font = `500 ${size}px ${FONT}`;
    layout = messages.map((m, i) => { const lines = wrap(ctx, m, box.w * 0.72); return { lines, mine: i % 2 === 0, h: lines.length * size * 1.25 + size, w: Math.max(...lines.map(l => ctx.measureText(l).width)) + size * 1.2 }; });
    if (layout.reduce((n, b) => n + b.h + 18, 0) <= box.h || size <= 22) break;
    size -= 2;
  }
  let y = box.y;
  for (const b of layout) {
    const x = b.mine ? box.x + box.w - b.w : box.x;
    ctx.fillStyle = b.mine ? '#0b7a75' : '#e7ecee';
    rounded(ctx, x, y, b.w, b.h, size * 0.7); ctx.fill();
    ctx.fillStyle = b.mine ? '#ffffff' : '#16333d';
    ctx.font = `500 ${size}px ${FONT}`;
    b.lines.forEach((l, i) => ctx.fillText(l, x + size * 0.6, y + size * 1.3 + i * size * 1.25));
    y += b.h + 18;
  }
  return y - 18 > box.y + box.h;
}

/**
 * options: { layout, size, title, message, thread, stats, brand, emoji, subtitle, image }
 * Returns { canvas, overflow }.
 */
export function drawCard(options) {
  const { layout = 'classic', size = 'square', title = '', stats = '', brand = true, emoji = true, subtitle = '', image = null } = options;
  const clean = t => emoji ? t : String(t).replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, '');
  const message = clean(options.message || ''), thread = options.thread?.map(clean);
  const [W, H] = SIZES[size];
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const gradient = (a, b) => { const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
  const paper = (color, inset = 45) => { ctx.fillStyle = color; ctx.fillRect(inset, inset, W - inset * 2, H - inset * 2); };
  let overflow = false, footerColor = '#dcefeb';
  const bottom = H - 70 - (brand ? 50 : 0) - (stats ? 90 : 0);
  const box = (top, x = 90) => ({ x, y: top, w: W - x * 2, h: bottom - top - 20 });

  if (layout === 'shipping') {
    gradient('#123e49', '#3d3450'); paper('#f6f1e7'); footerColor = '#315b5e';
    ctx.fillStyle = '#164954'; ctx.fillRect(45, 45, W - 90, 135);
    label(ctx, brand ? 'CLEARPATH DISPATCH' : 'DISPATCH', 90, 133, 46, '#fff');
    label(ctx, clean(subtitle || title).toUpperCase(), 90, 250, 32, '#164954');
    ctx.fillStyle = '#294a51';
    for (let x = 90; x < W - 90; x += 9) if ((x * 13) % 19 > 5) ctx.fillRect(x, 290, 2 + (x % 5), 70);
    ctx.fillStyle = '#173d47'; overflow = fit(ctx, message, box(400), {});
  } else if (layout === 'thread') {
    gradient('#f7f9fa', '#eef2f3'); footerColor = '#47646c';
    label(ctx, clean(subtitle || title), W / 2, 110, 34, '#47646c', { centre: true });
    overflow = threadBubbles(ctx, thread || [message], box(170, 70));
  } else if (layout === 'notice') {
    gradient('#f4ecd8', '#eadfc4'); footerColor = '#4a3b22';
    ctx.strokeStyle = '#4a3b22'; ctx.lineWidth = 6; ctx.strokeRect(40, 40, W - 80, H - 80);
    label(ctx, 'BUREAU OF DOMESTIC AFFAIRS', W / 2, 135, 46, '#2f2616', { family: SERIF, centre: true });
    label(ctx, clean(subtitle || title).toUpperCase(), W / 2, 205, 30, '#8a2f24', { family: SERIF, centre: true });
    ctx.fillRect(90, 235, W - 180, 3);
    ctx.fillStyle = '#2f2616'; overflow = fit(ctx, message, box(280, 100), { family: SERIF, max: 66 });
    ctx.save(); ctx.globalAlpha = 0.28; ctx.translate(W - 250, bottom - 30); ctx.rotate(-0.25);
    ctx.strokeStyle = '#8a2f24'; ctx.lineWidth = 7; ctx.strokeRect(-150, -48, 300, 96);
    label(ctx, 'APPROVED', 0, 18, 50, '#8a2f24', { centre: true, width: 270 }); ctx.restore();
  } else if (layout === 'certificate') {
    gradient('#fdfaf0', '#f3ead0'); footerColor = '#5d4a17';
    ctx.strokeStyle = '#b7922f'; ctx.lineWidth = 14; ctx.strokeRect(40, 40, W - 80, H - 80); ctx.lineWidth = 3; ctx.strokeRect(68, 68, W - 136, H - 136);
    label(ctx, 'CERTIFICATE', W / 2, 170, 64, '#8a6b18', { family: SERIF, centre: true });
    label(ctx, clean(subtitle || title), W / 2, 240, 34, '#5d4a17', { family: SERIF, centre: true });
    ctx.fillStyle = '#322908'; overflow = fit(ctx, message, box(290, 110), { family: SERIF, centre: true, max: 68 });
    ctx.fillStyle = '#b7922f'; ctx.beginPath(); ctx.arc(155, bottom - 25, 48, 0, 7); ctx.fill();
  } else if (layout === 'advert') {
    gradient('#f6d58e', '#e8a86b'); paper('#fff4d9', 55); footerColor = '#6b2b1b';
    label(ctx, '★ NEW ★ LIMITED OFFER ★', W / 2, 145, 36, '#b2402a', { centre: true });
    label(ctx, clean(subtitle || title).toUpperCase(), W / 2, 240, 64, '#1f4d4a', { family: SERIF, centre: true });
    ctx.fillStyle = '#3a1d12'; overflow = fit(ctx, message, box(290, 110), { family: SERIF, centre: true });
  } else if (layout === 'courier') {
    gradient('#ffd94a', '#f4c521'); paper('#fffdf2', 55); footerColor = '#3b3200';
    label(ctx, 'SORRY WE MISSED YOU', 100, 150, 52, '#1d1a0a');
    label(ctx, clean(subtitle || title), 100, 210, 30, '#6d6438');
    ['You were out', 'You were distracting', 'You ignored me'].forEach((t, i) => {
      ctx.strokeStyle = '#1d1a0a'; ctx.lineWidth = 4; ctx.strokeRect(105, 252 + i * 62, 34, 34);
      if (i === 1) label(ctx, '✓', 108, 281 + i * 62, 38, '#b2402a');
      label(ctx, t, 160, 281 + i * 62, 30, '#1d1a0a', { weight: 500 });
    });
    ctx.fillStyle = '#1d1a0a'; overflow = fit(ctx, message, box(455, 100), { max: 62 });
  } else if (layout === 'coupon') {
    gradient('#0f4c55', '#17716d'); paper('#fffaf0', 60); footerColor = '#0f4c55';
    ctx.setLineDash([22, 16]); ctx.strokeStyle = '#0f4c55'; ctx.lineWidth = 5; ctx.strokeRect(85, 85, W - 170, H - 170); ctx.setLineDash([]);
    label(ctx, 'COUPON', W / 2, 205, 74, '#b2402a', { centre: true });
    label(ctx, clean(subtitle || title), W / 2, 280, 38, '#0f4c55', { centre: true });
    ctx.fillStyle = '#16333d'; overflow = fit(ctx, message, box(330, 130), { centre: true });
  } else {
    if (layout === 'photo' && image?.naturalWidth) {
      const scale = Math.max(W / image.naturalWidth, H / image.naturalHeight), w = image.naturalWidth * scale, h = image.naturalHeight * scale;
      ctx.drawImage(image, (W - w) / 2, (H - h) / 2, w, h);
      ctx.fillStyle = 'rgba(4,20,27,.58)'; ctx.fillRect(0, 0, W, H);
    } else {
      gradient('#123e49', '#2a5f72');
      ctx.fillStyle = 'rgba(255,255,255,.06)';
      for (const [x, y, r] of [[925, 105, 230], [120, H - 140, 260], [740, H - 280, 150]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    }
    label(ctx, clean(subtitle || title).toUpperCase(), 90, 150, 32, '#b8e6df');
    ctx.fillStyle = '#fff'; overflow = fit(ctx, message, box(220), { centre: size !== 'square' });
  }

  if (stats) {
    ctx.fillStyle = 'rgba(11,122,117,.92)'; rounded(ctx, 90, bottom + 5, W - 180, 70, 18); ctx.fill();
    label(ctx, clean(stats), W / 2, bottom + 51, 31, '#fff', { centre: true, width: W - 220, weight: 600 });
  }
  if (brand) label(ctx, 'ClearPath', W / 2, H - 90, 28, footerColor, { centre: true });
  return { canvas, overflow };
}

export const toFile = (canvas, name = 'card.png') => new Promise(resolve => canvas.toBlob(blob => resolve(new File([blob], name, { type: 'image/png' })), 'image/png'));
