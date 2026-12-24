import numbers from '../../evidence/numbers.json';
import { small } from '../../evidence/real-lift/result.json';

const t = small, w = numbers.whisper, v = k => w[k].value, r = k => w[k].range95;

export function mountTrust(root, samples = []) {
  root.innerHTML = `
<div class="trust-cols">
<div>
  <h3>Does a speech model miss the words people miss?</h3>
  <p>Mostly. We checked the model used here, Whisper, against ${v('listeners')} people with hearing loss. They wore hearing aids and repeated ${v('recordings')} recorded sentences played in noise.</p>
  <p class="line"><b>${v('missed_when_whisper_missed_percent')} in 100</b> words the model missed were missed by the listener too.</p>
  <p class="line"><b>${v('missed_when_whisper_got_percent')} in 100</b> words the model caught were missed by the listener.</p>
  <p>The likely range is ${r('missed_when_whisper_missed_percent').join(' to ')} for the first and ${r('missed_when_whisper_got_percent').join(' to ')} for the second. Whisper followed the listeners’ scores about as closely as two standard measures, HASPI and STOI, and unlike them it needs no clean copy of the speech.</p>
  <p>Those were test sentences, not announcements. We have not measured the rate for announcements.</p>
</div>
<div>
  <h3>What is approximate here</h3>
  <p>The hearing loss is a simulation. It covers sounds with noise where a real hearing test, from a US health survey, says they would be too soft to hear. Real hearing loss changes sound in other ways too. This is not a hearing test or medical advice.</p>
  <p>The noise of a busy place is added by us, on top of whatever is in the recording. It is 6 decibels softer than the voice.</p>
  <p>No one with hearing loss has checked these results, and no person has yet checked the wording of the recordings by ear.</p>
  <h3>Raising the treble</h3>
  <p>We wrote the rules first, then ran ${t.lifted_minus_original.clips} clips from real announcements, eight times each with different noise. With the peaks held no higher than the original’s, which made ${t.quieter_by_over_half_a_db.clips} of the clips more than half a decibel quieter, the second speech model kept ${t.words_kept.original}% of the words before and ${t.words_kept.lifted}% after. The likely range for the change is a loss of ${-t.lifted_minus_original.by_recording[1]} to ${-t.lifted_minus_original.by_recording[0]} words in 100. On the ${t.level_within_half_a_db.clips} clips that stayed about as loud, we saw no clear change. So this is a result about our version of the filter, not about treble in general. No person judged it.</p>
  <h3>Who does what</h3>
  <p>Whisper base.en from OpenAI listens. A Conformer speech model from NVIDIA gives the second opinion. Claude Haiku from Anthropic writes the question and the sign. The treble is raised by a plain sound filter, not by AI.</p>
</div>
</div>
<h3>The recordings</h3>
<ul id="credits"></ul>`;
  for (const s of samples) {
    const li = document.createElement('li'), a = document.createElement('a'), l = document.createElement('a');
    a.href = s.page; a.textContent = s.credit; l.href = s.licenceUrl; l.textContent = s.licence;
    li.append(a, ` by ${s.by}, `, l, '. Shortened, with noise and simulated hearing loss added.');
    root.querySelector('#credits').append(li);
  }
}
