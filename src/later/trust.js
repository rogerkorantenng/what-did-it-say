// How far to trust it. The words and numbers come from src/ui/trust.js; here they become questions that open.
import { el, frame } from './index.js';

export function mountTrustRoom(app) {
  const many = el('p', { id: 'many' }), body = el('div', { id: 'trust-body' }), list = el('div', { className: 'asks' });
  body.hidden = true;
  const room = frame('trust', 'How far to trust it', [el('p', { className: 'say', textContent: 'An approximate simulation, not a hearing test or medical advice. The misheard words are a speech model’s, not a person’s.' }), list, body], null, true);
  // Every heading of the original text is a question, and what follows it is the answer.
  const build = () => {
    const parts = []; for (const n of body.querySelectorAll('h3, p, ul')) { if (n.matches('h3')) parts.push([n.textContent, []]); else if (!n.closest('ul p')) parts.at(-1)?.[1].push(n.cloneNode(true)); }
    if (many.textContent) parts.unshift(['How typical is the one I heard?', [many.cloneNode(true)]]);
    list.replaceChildren(...parts.map(([q, a], i) => {
      const id = 'ask-' + i, box = el('div', { id, className: 'reply', hidden: true }, ...a.map(x => { x.removeAttribute('id'); x.hidden = false; return x; }));
      const b = el('button', { type: 'button' }, el('span', { textContent: q }), el('i', { ariaHidden: 'true' })); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', id);
      b.onclick = () => { box.hidden = !box.hidden; b.setAttribute('aria-expanded', String(!box.hidden)); };
      return el('section', {}, el('h3', {}, b), box);
    }));
  };
  body.before(many); many.hidden = true;
  room.addEventListener('enter', () => { build(); list.querySelector('button')?.click(); });
}
