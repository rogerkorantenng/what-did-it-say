// Plays one or two sounds from the explore set, one after the other, through the page's own player so the loudness stays safe.
import { play, stop, toBuffer } from '../ui/player.js';
const kept = new Map(); let turn = 0, now = null;
export function hush() { turn++; stop(); now?.(); now = null; }
/** Turns a button into listen and stop. files() gives the sounds to play. */
export function soundButton(button, files, done = () => {}) {
  const label = button.querySelector('.label') || button, idle = label.textContent;
  button.onclick = async () => {
    const mine = button.classList.contains('on'); hush(); if (mine) return;
    const me = ++turn; button.classList.add('on'); label.textContent = 'Stop'; now = () => { button.classList.remove('on'); label.textContent = idle; };
    try { for (const f of files()) { if (!kept.has(f)) kept.set(f, await toBuffer(`/explore/${f}.mp3`)); if (me !== turn) return; if (!await play(kept.get(f), { key: f })) break; if (me !== turn) return; } done(); }
    catch { if (me === turn) label.textContent = idle; button.classList.remove('on'); now = null; done('The sound did not load. Check your connection and press again.'); return; }
    if (me === turn) { now?.(); now = null; }
  };
}
