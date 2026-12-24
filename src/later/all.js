// All 27 announcements at once. A word sits as deep in the water as it was often lost, over 20 listens.
import { el, enter, frame, leave, still } from './index.js';
import clips from './all.json';
import { words_kept_percent as models } from '../../evidence/noise-or-hearing/both.json';

const bare = w => w.replace(/[.,!?;:]+$/, '');
const kept = (c, who) => Math.round(100 * (1 - c[who].reduce((a, b) => a + b, 0) / c.words.length / c.draws));
const EARS = { young: ['Young hearing', models.whisper.young], loss: ['Hearing loss', models.whisper.loss] };

export function mountAll(app) {
  let who = 'young', timer = 0; const rows = [], ready = {};
  const list = el('ol', { className: 'field' }); let place = '';
  for (const c of clips) {
    if (c.place !== place) list.append(el('li', { className: 'place' }, el('h3', { textContent: place = c.place })));
    const words = c.words.map((w, i) => { const s = el('span', { className: 'w', textContent: w }); s.style.setProperty('--i', i); return s; });
    const share = el('span', { className: 'share' }), more = el('div', { className: 'more', hidden: true });
    const line = el('button', { type: 'button', className: 'line' }, el('span', { className: 'words' }, ...words.flatMap(w => [w, ' '])), share);
    line.setAttribute('aria-expanded', 'false');
    line.onclick = () => { const open = more.hidden; if (open && !more.children.length) fill(c, more); more.hidden = !open; line.setAttribute('aria-expanded', String(open)); };
    rows.push({ c, words, share }); list.append(el('li', {}, line, more));
  }
  // The announcement in full, the three words lost most, and where it was recorded.
  function fill(c, box) {
    const top = c.words.map((w, i) => ({ w: bare(w), l: c.loss[i], y: c.young[i] })).sort((a, b) => b.l - a.l || a.y - b.y).slice(0, 3).filter(x => x.l);
    box.append(el('p', { className: 'whole', textContent: c.words.join(' ') }),
      el('table', {}, el('caption', { className: 'sr', textContent: 'The words lost most often' }), el('thead', {}, el('tr', {}, el('th', { scope: 'col', textContent: 'Lost most' }), el('th', { scope: 'col', textContent: 'Hearing loss' }), el('th', { scope: 'col', textContent: 'Young hearing' }))),
        el('tbody', {}, ...top.map(x => el('tr', {}, el('th', { scope: 'row', textContent: x.w }), el('td', { textContent: `${x.l} of ${c.draws}` }), el('td', { textContent: `${x.y} of ${c.draws}` }))))));
    const foot = el('p', { className: 'from' }, el('a', { href: c.page, textContent: 'The recording' }), ` by ${c.by}, `, el('a', { href: c.licenceUrl, textContent: c.licence }), '.');
    if (ready[c.id]) foot.prepend(el('button', { type: 'button', className: 'second', textContent: 'Listen to this one', onclick: () => ready[c.id]() }));
    box.append(foot);
  }
  const button = k => { const b = el('button', { type: 'button', onclick: () => { clearTimeout(timer); hear(k); } }, el('b', { textContent: EARS[k][0] }), el('span', { textContent: `${Math.round(EARS[k][1])} in 100 words caught` })); b.dataset.who = k; return b; };
  const ears = el('div', { className: 'ears', role: 'group', ariaLabel: 'Show the words caught with' }, button('young'), button('loss'));
  const room = frame('all', 'One word in the water for every word lost.', [el('p', { className: 'say', textContent: `${clips.length} real announcements, each played ${clips[0].draws} times to a speech model. The deeper a word lies, the more often it was lost. Press one to read it.` }), list], [ears]);
  room.querySelector('h2').textContent = 'The deeper a word, the more often it was lost.';
  room.querySelector('.say').textContent = `${clips.length} real announcements, each played ${clips[0].draws} times to a speech model. Press one to read it in full.`;
  function hear(k) {
    who = k; for (const b of ears.children) b.setAttribute('aria-pressed', String(b.dataset.who === k));
    for (const { c, words, share } of rows) { const n = kept(c, k); share.textContent = `${n} in 100`; share.setAttribute('aria-label', `, ${n} in 100 words caught`); words.forEach((s, i) => s.style.setProperty('--d', (c[k][i] / c.draws).toFixed(2))); }
  }
  room.addEventListener('enter', () => { clearTimeout(timer); hear(still.matches ? 'loss' : 'young'); if (!still.matches) timer = setTimeout(() => room.open && hear('loss'), 1500); });
  room.addEventListener('close', () => clearTimeout(timer));
  hear('young');
  fetch('/samples/index.json').then(r => r.json()).then(l => { for (const m of l) ready[m.id] = async () => { const result = await (await fetch(`/samples/${m.id}/result.json`)).json(); leave(true); document.body.classList.remove('away'); app.show({ ...m, result, audio: { before: `/samples/${m.id}/before.wav`, normal: `/samples/${m.id}/normal.wav` } }); }; }).catch(() => {});
}
