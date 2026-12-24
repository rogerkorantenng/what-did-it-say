// What brings the key words back. Every number and verdict comes from public/explore/index.json;
// until the test has a result there is no way in to this screen.
import { el, frame } from './index.js';
import { explore } from './data.js';
import { hush, soundButton } from './sound.js';

const WAYS = [['asItIs', 'As it is', c => [`${c}-loss`]], ['louder', 'Louder', c => [`${c}-louder`]], ['slower', 'Slower', c => [`${c}-slower`]], ['twice', 'Said twice', c => [`${c}-loss`, `${c}-again`]], ['louderTwice', 'Louder, twice', c => [`${c}-louder`, `${c}-louderAgain`]]];
const NOTE = { louder: 'The voice stands further above the noise.', slower: 'Stretched by a computer to 80% speed.' };

export function mountHelp() {
  const posts = el('ol', { className: 'posts' }), about = el('p', { className: 'say', textContent: 'Out of 100 words a passenger must act on. A speech model listened to a simulation. No people took part.' }), second = el('p', { className: 'second-model' });
  const room = frame('help', 'What brings the key words back?', [about, posts, second]);
  const ways = document.querySelectorAll('[data-to=help]'); for (const b of ways) b.hidden = true;
  explore().then(d => {
    if (!d.help) return;
    const { judges, verdict } = d.help, one = judges.whisper, two = judges.second, clip = d.clips.find(c => c.listens.louderAgain) || d.clips[0];
    posts.replaceChildren(...WAYS.map(([k, name, files]) => {
      const n = Math.round(one[k].key_caught), b = el('button', { type: 'button', className: 'second hear' }, el('span', { className: 'glyph', ariaHidden: 'true' }), el('span', { className: 'label', textContent: 'Listen' }));
      b.setAttribute('aria-label', `Listen: ${name}`); soundButton(b, () => files(clip.id));
      const post = el('li', { className: 'post' }, el('div', { className: 'rise' }, el('b', { textContent: n }), el('span', { className: 'pole', ariaHidden: 'true' })), el('h3', { textContent: name }), el('p', { className: 'verdict', textContent: verdict[k] || '' }), el('p', { textContent: NOTE[k] || '' }), b);
      post.style.setProperty('--h', n / 100); if (k === 'asItIs') post.classList.add('base'); return post;
    }));
    second.textContent = `A second speech model caught ${WAYS.map(([k, name]) => `${Math.round(two[k].key_caught)} (${name.toLowerCase()})`).join(', ')}.`;
    for (const b of ways) b.hidden = false;
  }).catch(() => {});
  room.addEventListener('close', hush);
}
