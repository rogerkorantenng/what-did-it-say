// The end of the visit: the short sign, which can be changed, and always the full wording under it.
import { el, enter } from './index.js';
import { notOnSign } from '../ui/words.js';

export function mountSign(root, app) {
  root.innerHTML = `
<h2 id="sign-h" class="sr" tabindex="-1">The announcement as a sign</h2>
<div class="placard"><i></i><i></i><i></i><i></i>
  <label class="sr" for="sign">Short sign. You can change the words.</label>
  <textarea id="sign" rows="1" maxlength="600" spellcheck="false" aria-describedby="sign-check"></textarea>
  <div class="rest"><h3>Full wording</h3><p id="full"></p></div>
</div>
<p id="sign-check"></p>
<div class="act"><button id="sign-print" class="main" type="button">Print the sign</button><button id="sign-edit" class="second" type="button">Change the words</button><button id="sign-more" class="second" type="button">All 27 announcements</button><button id="restart" class="text" type="button">Start again</button></div>`;
  const sign = root.querySelector('#sign'), full = root.querySelector('#full');
  const mark = () => {
    const words = app.item()?.result.words ?? [], off = notOnSign(words, sign.value);
    full.replaceChildren(...words.flatMap((w, i) => [off[i] ? el('mark', {}, w.word, el('span', { className: 'sr', textContent: ' (lost in the listening, not on the sign)' })) : w.word, ' ']));
  };
  sign.addEventListener('input', mark);
  new MutationObserver(() => { if (!root.hidden) mark(); }).observe(root, { attributes: true, attributeFilter: ['hidden'] });
  root.querySelector('#sign-edit').onclick = () => { sign.focus(); sign.setSelectionRange(sign.value.length, sign.value.length); };
  root.querySelector('#sign-print').onclick = () => print();
  root.querySelector('#sign-more').onclick = () => enter('all');
}
