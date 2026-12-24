// The sound, drawn as a strip of tactile paving. Columns are time, rows are pitch.
// A raised dome is speech that gets through; a hollow ring is speech that was there but is lost.
const SLAB = '#f4bd1a', INK = '#13261f';

export function fold(strip, maxCols) {
  const by = Math.max(1, Math.ceil(strip.cols / Math.max(1, maxCols)));
  if (by === 1) return strip;
  const cols = Math.ceil(strip.cols / by), level = [], heard = [];
  for (let r = 0; r < strip.rows; r++) for (let c = 0; c < cols; c++) {
    let l = 0, h = 0;
    for (let k = c * by; k < Math.min(strip.cols, (c + 1) * by); k++) {
      const i = r * strip.cols + k;
      if (strip.level[i] > l) l = strip.level[i];
      if (strip.heard[i] > h) h = strip.heard[i];
    }
    level.push(l); heard.push(h);
  }
  return { ...strip, cols, level, heard, secondsPerCol: strip.secondsPerCol * by };
}

export function drawStrip(canvas, strip, { at = -1, from = null, mix = 1, against = null } = {}) {
  const w = canvas.clientWidth;
  if (!w || !strip) return;
  const s = fold(strip, Math.floor(w / (w > 700 ? 15 : 9))), f = from && fold(from, Math.floor(w / (w > 700 ? 15 : 9)));
  const was = against && fold(against, Math.floor(w / (w > 700 ? 15 : 9)));
  const cell = w / s.cols, size = Math.min(cell, 20), h = Math.round(size * s.rows + size);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + 'px';
  }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = SLAB; g.fillRect(0, 0, w, h);
  const head = at >= 0 ? at / s.secondsPerCol : -1;
  if (head >= 0) { g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(0, 0, Math.min(w, head * cell), h); }
  for (let r = 0; r < s.rows; r++) {
    const y = h - size / 2 - (r + .5) * size;
    for (let c = 0; c < s.cols; c++) {
      const i = r * s.cols + c, x = (c + .5) * cell;
      const o = f && i < f.heard.length ? f.heard[i] : s.heard[i];
      const heard = o + (s.heard[i] - o) * mix, level = s.level[i];
      if (was && was.level[i] >= .08 && was.heard[i] >= .05 && (heard < .05 || level < .08)) {
        const d = size * .26; g.strokeStyle = '#a81e16'; g.lineWidth = Math.max(1.4, size * .15);
        g.beginPath(); g.moveTo(x - d, y - d); g.lineTo(x + d, y + d); g.moveTo(x + d, y - d); g.lineTo(x - d, y + d); g.stroke(); continue;
      }
      if (level < .08) { g.fillStyle = 'rgba(19,38,31,.2)'; g.beginPath(); g.arc(x, y, size * .07, 0, 7); g.fill(); continue; }
      if (heard < .05) {
        g.strokeStyle = 'rgba(19,38,31,.62)'; g.lineWidth = Math.max(.8, size * .08);
        g.beginPath(); g.arc(x, y, size * .24, 0, 7); g.stroke(); continue;
      }
      const R = size * (.26 + .2 * heard);
      if (was && was.heard[i] < .05) {
        g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = Math.max(1, size * .12);
        g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.stroke(); continue;
      }
      g.fillStyle = INK; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
      if (size > 7) { g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(x - R * .3, y - R * .34, R * .26, 0, 7); g.fill(); }
    }
  }
  if (head >= 0) { g.fillStyle = INK; g.fillRect(Math.min(w - 2, head * cell), 0, 2, h); }
}

export function describeStrip(strip) {
  const part = (a, b) => {
    let said = 0, got = 0;
    for (let r = 0; r < strip.rows; r++) if (strip.hz[r] >= a && strip.hz[r] < b)
      for (let c = 0; c < strip.cols; c++) { const i = r * strip.cols + c; if (strip.level[i] >= .08) { said++; if (strip.heard[i] >= .05) got++; } }
    return said ? Math.round(100 * got / said) : null;
  };
  const t = (n, p) => p === null ? '' : `${n}: ${p}% of the spoken sound gets through. `;
  return 'Picture of the sound. ' + t('Below 1,000 hertz', part(0, 1000)) + t('From 1,000 to 2,000 hertz', part(1000, 2000)) + t('Above 2,000 hertz', part(2000, 9000));
}
