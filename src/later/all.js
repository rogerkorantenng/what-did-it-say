// All 27 announcements at once. A word sits as deep in the water as it was often lost, over 20 listens.
import { el, frame, still } from './index.js';
import { explore } from './data.js';
import { hush, soundButton } from './sound.js';

const NAME = { young: 'Young hearing', loss: 'Hearing loss' };

export function mountAll() {
  let who = 'young', timer = 0, built = false; const rows = [];
  const list = el('ol', { className: 'field' }), say = el('p', { className: 'say' }), oops = el('p', { className: 'error', hidden: true }); oops.setAttribute('role', 'alert');
  const button = k => { const b = el('button', { type: 'button', onclick: () => { clearTimeout(timer); hush(); hear(k); } }, el('b', { textContent: NAME[k] }), el('span')); b.dataset.who = k; return b; };
  const ears = el('div', { className: 'ears', role: 'group', ariaLabel: 'Show the words caught with' }, button('young'), button('loss'));
  const room = frame('all', 'The deeper a word, the more often it was lost.', [say, oops, list], [ears]);

  function build(d) {
    if (built) return; built = true;
    say.textContent = `${d.clips.length} real announcements, each played ${d.clips[0].draws} times to Whisper, a speech model. Press one to read and hear it.`;
    for (const b of ears.children) b.lastChild.replaceChildren(`${Math.round(d.all.whisper[b.dataset.who])} in 100`, el('span', { className: 'unit', textContent: ' words' }), ' caught');
    for (const c of d.clips) {
      const words = c.words.map((w, i) => { const s = el('span', { className: 'w', textContent: w }); s.style.setProperty('--i', i); return s; });
      const share = el('b'), more = el('div', { className: 'more', hidden: true });
      // Where Whisper wrote nothing in the listen that is played, the row says so, with what the second model caught.
      const blank = ['young', 'loss'].some(k => !c.listens[k].text.trim()), second = el('b'), note = el('span', { className: 'blank', hidden: !blank }, 'In the listen you can hear, Whisper wrote nothing. A second speech model caught ', second, ' on average.');
      const line = el('button', { type: 'button', className: 'line' }, el('span', { className: 'words' }, ...words.flatMap(w => [w, ' '])), note, el('span', { className: 'share' }, share, el('span', { textContent: c.place })));
      line.setAttribute('aria-expanded', 'false');
      const row = { c, words, share, note, second, wrote: el('p', { className: 'wrote' }) };
      line.onclick = () => { const open = more.hidden; if (open && !more.children.length) fill(row, more); more.hidden = !open; if (!open) hush(); line.setAttribute('aria-expanded', String(open)); };
      rows.push(row); list.append(el('li', {}, line, more));
    }
  }
  // The announcement in full, the sound of it, the words lost most, and where it was recorded.
  function fill({ c, wrote }, box) {
    const b = el('button', { type: 'button', className: 'second hear' }, el('span', { className: 'glyph', ariaHidden: 'true' }), el('span', { className: 'label', textContent: 'Listen' }));
    soundButton(b, () => [`${c.id}-${who}`], bad => { oops.hidden = !bad; oops.textContent = bad || ''; });
    box.append(el('p', { className: 'whole', textContent: c.words.join(' ') }), el('div', { className: 'heard' }, b, wrote),
      el('table', {}, el('caption', { className: 'sr', textContent: 'The words lost most often' }), el('thead', {}, el('tr', {}, ...['Lost most', NAME.loss, NAME.young].map(t => el('th', { scope: 'col', textContent: t })))),
        el('tbody', {}, ...c.mostLost.map(x => el('tr', {}, el('th', { scope: 'row', textContent: x.word }), el('td', { textContent: `${x.loss} of ${c.draws} times` }), el('td', { textContent: `${x.young} of ${c.draws} times` }))))),
      el('p', { className: 'from' }, el('a', { href: c.page, textContent: 'The recording' }), ` by ${c.by}, `, el('a', { href: c.licenceUrl, textContent: c.licence }), '. Shortened, with noise added and hearing simulated.'));
  }
  function hear(k) {
    who = k; for (const b of ears.children) b.setAttribute('aria-pressed', String(b.dataset.who === k));
    for (const { c, words, share, note, second, wrote } of rows) {
      const n = Math.round(c.kept.whisper[k]), t = c.listens[k].text.trim(); share.textContent = `${n} in 100`;
      second.textContent = `${Math.round(c.kept.second[k])} in 100`; note.classList.toggle('told', !t);
      wrote.textContent = t ? `Whisper wrote “${t}”` : 'Whisper wrote nothing.';
      words.forEach((s, i) => s.classList.toggle('cut', c.lost.whisper[k][i] * 2 > c.draws)); words.forEach((s, i) => s.style.setProperty('--d', (c.lost.whisper[k][i] / c.draws).toFixed(2)));
    }
  }
  room.addEventListener('enter', async () => {
    clearTimeout(timer);
    try { build(await explore()); oops.hidden = true; } catch { oops.textContent = 'The announcements did not load. Check your connection, then open this again.'; oops.hidden = false; return; }
    hear(still.matches ? 'loss' : 'young'); if (!still.matches) timer = setTimeout(() => room.open && hear('loss'), 1500);
  });
  room.addEventListener('close', () => { clearTimeout(timer); hush(); });
}
