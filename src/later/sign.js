// The end of the visit: the short sign, which can be changed, and always the full wording under it.
import { el, enter } from './index.js';
import { missingFromSign, refusal } from '../sign.js';

export function mountSign(root, app) {
  root.innerHTML = `
<div class="edge" aria-hidden="true"></div>
<h2 id="sign-h" class="sr" tabindex="-1">The announcement as a sign</h2>
<div class="lamplight" aria-hidden="true"></div>
<div class="enamel"><i></i><i></i><i></i><i></i>
  <label class="sr" for="sign">Short sign. You can change the words.</label>
  <textarea id="sign" rows="1" maxlength="600" spellcheck="false" aria-describedby="sign-flags sign-check"></textarea>
  <div class="rest"><label for="full">Full wording</label><textarea id="full" rows="1" maxlength="1200" spellcheck="false"></textarea></div>
</div>
<div class="notes"><div id="sign-flags" role="status"></div><p id="sign-check"></p></div>
<div class="row"><button id="sign-next" class="main" type="button">Another announcement</button><button id="sign-own" class="second" type="button">Use your own recording</button></div>
<div class="row small"><button id="restart" class="text" type="button">Start again</button><button id="sign-edit" class="text" type="button">Change words</button><button id="sign-print" class="text" type="button">Print</button><button id="sign-more" class="text" type="button">All 27</button></div>`;
  const sign = root.querySelector('#sign'), full = root.querySelector('#full');
  const flags = root.querySelector('#sign-flags'), quote = l => l.map(x => `“${x}”`).join(' and ');
  // It can be wrong when an order is said another way, so it asks for a look and never passes judgement.
  const check = () => {
    const m = missingFromSign(app.item()?.result.transcript ?? '', sign.value), out = [];
    if (m.numbers.length) out.push(`Check: the announcement says ${m.numbers.join(' and ')}. The sign does not.`);
    if (m.negatives.length) out.push(`Check: the announcement says ${quote(m.negatives.map(c => refusal(c, sign.value)))}. The sign does not.`);
    if (m.added.length) out.push(`Check: the sign says ${m.added.join(' and ')}. The announcement does not.`);
    for (const c of m.refused) out.push(`Check: the sign says “${c}”. The announcement does not.`);
    if (out.join() !== flags.dataset.now) { flags.dataset.now = out.join(); flags.replaceChildren(...out.map(t => el('p', { textContent: t }))); }
  };
  // How far the last line, about the simulation, falls past the bottom of the window. Taken from the wall down, so neither scrolling nor the wall's rise changes it.
  const over = () => { const dock = root.closest('#dock'), last = dock.querySelector('.approx'); return document.getElementById('space').offsetHeight + last.getBoundingClientRect().bottom - dock.getBoundingClientRect().top - innerHeight + 6; };
  // The words are set as large as the sign allows: three lines on a wide screen, four on a phone.
  const fit = () => {
    if (root.hidden) return; const phone = innerWidth < 700; let size = 0;
    root.classList.remove('snug');
    pick: for (const [most, least, lines] of phone ? [[36, 28, 3], [30, 22, 5]] : [[84, 56, 3], [56, 36, 5]]) for (size = most; size >= least; size--) {
      sign.style.setProperty('--size', size + 'px'); if (sign.scrollHeight <= size * 1.08 * lines + 8 && (phone || sign.scrollHeight <= (innerHeight < 800 ? 172 : 252))) break pick;
    }
    // Everything belongs on the first screen: closer spacing first, then smaller lettering. In a window too short for both, the page scrolls.
    if (over() <= 0 || innerHeight <= 340) return;
    root.classList.add('snug'); const large = size, floor = phone ? 24 : 40;
    while (over() > 0 && size > floor) sign.style.setProperty('--size', --size + 'px');
    if (over() > 0) sign.style.setProperty('--size', large + 'px');
  };
  addEventListener('resize', fit); document.fonts?.ready.then(fit);
  sign.addEventListener('input', () => { check(); fit(); requestAnimationFrame(fit); }); // again once the page has listed the words that are missing
  new MutationObserver(() => { if (!root.hidden) { full.value = app.item()?.result.transcript ?? ''; check(); fit(); root.closest('main').scrollTop = 0; } }).observe(root, { attributes: true, attributeFilter: ['hidden'] });
  root.querySelector('#sign-edit').onclick = () => { sign.focus(); sign.setSelectionRange(sign.value.length, sign.value.length); };
  root.querySelector('#sign-print').onclick = () => print();
  // The announcements that can be answered are the buttons the page keeps in #picker. They come round in order, so none is skipped.
  root.querySelector('#sign-next').onclick = () => { const all = [...document.querySelectorAll('#picker button')], next = all[(all.findIndex(b => b.getAttribute('aria-pressed') === 'true') + 1) % all.length]; next ? next.click() : enter('all'); };
  root.querySelector('#sign-own').onclick = () => enter('own');
  root.querySelector('#sign-more').onclick = () => enter('all');
}
