// The screens that come after the first listen. Each is a full window over the same water.
import './later.css';
import steel from './steel.webp';
import { mountAll } from './all.js';
import { mountCheck } from './check.js';
import { mountHelp } from './help.js';
import { mountOwnRoom } from './own.js';
import { mountSign } from './sign.js';
import { mountTrustRoom } from './trust.js';

export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
export const still = matchMedia('(prefers-reduced-motion: reduce)');
const NAMES = { all: 'All 27', help: 'What helps', own: 'Your own', trust: 'About' }; // Your own and About stay where the first page has them
let app = null, from = null;

/** Opens one of the rooms: 'check', 'own', 'all', 'help' or 'trust'. Only one is open at a time. */
export function enter(name) {
  const room = document.getElementById(name); if (!room || room.open) return;
  const was = document.querySelector('dialog.later[open]');
  if (!was) { from = document.activeElement; app.stop(); }
  was?.classList.add('moving'); was?.close(); was?.classList.remove('moving');
  document.body.classList.add('away'); app.sea?.calm(.14); app.sea?.dim(.5); app.sea?.lookUp(false);
  room.classList.toggle('risen', was ? was.classList.contains('wall') : document.body.dataset.view === 'sign');
  room.showModal(); room.querySelector('.stage').scrollTop = 0; room.querySelector('h2')?.focus({ preventScroll: true });
  room.dispatchEvent(new Event('enter'));
}
/** The steel goes back down to the rail, and the water shows again. */
export function lower() {
  if (still.matches) return; const wall = el('div', { className: 'falling' }); wall.onanimationend = () => wall.remove(); document.body.append(wall);
}
export function leave(silent) {
  if (document.querySelector('dialog.wall[open]') && document.body.dataset.view !== 'sign') lower();
  document.querySelector('dialog.later[open]')?.close();
  if (!silent) { document.body.classList.remove('away'); app.back ? app.back() : app.show(app.item()); from?.isConnected && from.focus({ preventScroll: true }); }
}

/** The frame every room shares: the way back, the other rooms, a heading, a part that scrolls and a dock. */
export function frame(id, heading, stage, dock, wall) {
  let room = document.getElementById(id); if (!room) document.body.append(room = el('dialog', { id }));
  room.className = wall ? 'later wall' : 'later'; room.setAttribute('aria-labelledby', id + '-h');
  const nav = el('nav', { ariaLabel: 'More' }, ...Object.entries(NAMES).map(([k, t]) => { const b = el('button', { type: 'button', textContent: t, onclick: () => enter(k) }); b.dataset.to = k; if (k === id) b.setAttribute('aria-current', 'page'); return b; }));
  const back = el('button', { type: 'button', className: 'back', onclick: () => leave() }, el('span', { className: 'arrow', ariaHidden: 'true' }), 'Back'), name = el('button', { type: 'button', className: 'name', textContent: 'What Did It Say?', onclick: () => leave() });
  room.replaceChildren(el('div', { className: 'top' }, back, name, nav), ...(wall ? [el('div', { className: 'edge', ariaHidden: 'true' }, el('i'))] : []), el('div', { className: 'stage' }, el('div', { className: 'column' }, el('h2', { id: id + '-h', tabIndex: -1, textContent: heading }), ...stage)), ...(dock ? [el('div', { className: 'foot' }, ...(wall ? [] : [el('div', { className: 'edge', ariaHidden: 'true' })]), ...dock)] : []));
  room.addEventListener('cancel', e => { e.preventDefault(); leave(); });
  room.addEventListener('close', () => { if (!room.classList.contains('moving') && !document.querySelector('dialog.later[open]')) document.body.classList.remove('away'); });
  return room;
}

/** Call once, before mountOwn. app: { sea, show(item), item(), stop(), back() } */
export function mountLater(a) {
  // The paint on the wall, decoded before the wall first rises.
  const paint = new Image(); paint.src = steel; paint.decode?.().catch(() => {}); document.documentElement.style.setProperty('--worn', `url("${new URL(steel, location.href)}")`);
  app = a; mountOwnRoom(app); mountAll(app); mountTrustRoom(app); mountSign(document.getElementById('sign-wrap'), app); mountHelp(app); mountCheck(app);
}
