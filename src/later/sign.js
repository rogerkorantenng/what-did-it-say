// The end of the visit: the short sign, which can be changed, and always the full wording under it.
import { el, enter } from './index.js';
import { notOnSign } from '../ui/words.js';
import { missingFromSign } from '../sign.js';

export function mountSign(root, app) {
  root.innerHTML = `
<h2 id="sign-h" class="sr" tabindex="-1">The announcement as a sign</h2>
<div class="hang"><div class="placard"><i></i><i></i><i></i><i></i>
  <label class="sr" for="sign">Short sign. You can change the words.</label>
  <textarea id="sign" rows="1" maxlength="600" spellcheck="false" aria-describedby="sign-check"></textarea>
  <div class="rest"><h3>Full wording</h3><p id="full"></p></div>
</div><div class="glow" aria-hidden="true"></div></div>
<div id="sign-flags" role="status"></div>
<p id="sign-check"></p>
<div class="act"><div class="edge" aria-hidden="true"></div>
  <div class="row"><button id="sign-own" class="main" type="button">Try your own announcement</button><button id="restart" class="second" type="button">Start again</button></div>
  <div class="row small"><button id="sign-edit" class="text" type="button">Change the words</button><button id="sign-print" class="text" type="button">Print the sign</button><button id="sign-more" class="text" type="button">All 27 announcements</button></div>
</div>`;
  const sign = root.querySelector('#sign'), full = root.querySelector('#full');
  const flags = root.querySelector('#sign-flags'), quote = l => l.map(x => `“${x}”`).join(' and ');
  // It can be wrong when an order is said another way, so it asks for a look and never passes judgement.
  const check = () => {
    const m = missingFromSign(app.item()?.result.transcript ?? '', sign.value), out = [];
    if (m.numbers.length) out.push(`Check: the announcement says ${m.numbers.join(' and ')}. The sign does not.`);
    if (m.negatives.length) out.push(`Check: ${quote(m.negatives)} ${m.negatives.length > 1 ? 'are' : 'is'} not on the sign.`);
    if (m.added.length) out.push(`Check: the sign says ${m.added.join(' and ')}. The announcement does not.`);
    if (out.join() !== flags.dataset.now) { flags.dataset.now = out.join(); flags.replaceChildren(...out.map(t => el('p', { textContent: t }))); }
  };
  const mark = () => {
    check();
    const words = app.item()?.result.words ?? [], off = notOnSign(words, sign.value);
    full.replaceChildren(...words.flatMap((w, i) => [off[i] ? el('mark', {}, w.word, el('span', { className: 'sr', textContent: ' (lost in the listening, not on the sign)' })) : w.word, ' ']));
  };
  sign.addEventListener('input', mark);
  new MutationObserver(() => { if (!root.hidden) mark(); }).observe(root, { attributes: true, attributeFilter: ['hidden'] });
  root.querySelector('#sign-edit').onclick = () => { sign.focus(); sign.setSelectionRange(sign.value.length, sign.value.length); };
  root.querySelector('#sign-print').onclick = () => print();
  root.querySelector('#sign-own').onclick = () => enter('own');
  root.querySelector('#sign-more').onclick = () => enter('all');
}
