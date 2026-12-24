import numbers from '../../evidence/numbers.json';
import { parts } from '../../evidence/noise-or-hearing/result.json';
import { clips, words_kept_percent as models } from '../../evidence/noise-or-hearing/both.json';

const n = Math.round, added = parts.added_by_hearing_loss, w = numbers.whisper, one = models.whisper, two = models.second_model, v = k => w[k].value, r = k => w[k].range95;

export function mountTrust(root, samples = []) {
  root.innerHTML = `
<div class="trust-cols">
<div>
  <h3>Is it the noise, or the hearing loss?</h3>
  <p>Both take words away, so we measured them apart. We played ${clips} real announcements to Whisper 20 times each way. Each time, both kinds of hearing got the same noise.</p>
  <p class="line"><b>${n(one.young)} in 100</b> words reached Whisper with typical young hearing.</p>
  <p class="line"><b>${n(one.loss)} in 100</b> reached it with the simulated hearing loss.</p>
  <p>So in our simulation the hearing loss took ${n(added.points)} more of every 100 words from Whisper than the noise alone, with a likely range of ${n(added.by_recording[0])} to ${n(added.by_recording[1])}.</p>
  <p>A second speech model, from NVIDIA, heard the same sounds. It caught ${n(two.young)} in 100 with typical young hearing and ${n(two.loss)} in 100 with the hearing loss.</p>
  <h3>Does a speech model miss the words people miss?</h3>
  <p>Mostly. We compared the model used here, Whisper, with ${v('listeners')} people with hearing loss. They heard ${v('recordings')} recordings of sentences in noise, already processed by hearing aids, and repeated what they heard.</p>
  <p class="line"><b>${v('missed_when_whisper_missed_percent')} in 100</b> words the model missed were missed by the listener too.</p>
  <p class="line"><b>${v('missed_when_whisper_got_percent')} in 100</b> words the model caught were missed by the listener.</p>
  <p>The likely range is ${r('missed_when_whisper_missed_percent').join(' to ')} for the first and ${r('missed_when_whisper_got_percent').join(' to ')} for the second. Whisper followed the listeners’ scores about as closely as two standard measures, HASPI and STOI, and unlike them it needs no clean copy of the speech. This tested the speech model on other recordings, not our simulation.</p>
</div>
<div>
  <h3>What you are hearing</h3>
  <p>An approximate simulation, not a hearing test or medical advice. Sounds that would be too soft to hear are covered with noise. How soft is too soft comes from real hearing tests in a US health survey.</p>
  <p>Both listeners stand in the same place: the same recording with the same background noise, 6 decibels softer than the voice. Only the hearing changes. The page plays both to you at one comfortable loudness.</p>
  <h3>How we chose the example</h3>
  <p>We played 26 real announcements 20 times each, with and without the hearing loss, and a rule written beforehand picked the one that opens the page.</p>
  <h3>Who does what</h3>
  <p>Whisper, a speech model from OpenAI, listens and writes down what it catches. It runs in your browser. Claude Haiku from Anthropic writes the question and the short sign.</p>
</div>
</div>
<h3>The recordings</h3>
<ul id="credits"></ul>`;
  for (const s of samples.filter((x, i) => samples.findIndex(y => y.page === x.page) === i)) { // several clips can come from one recording
    const li = document.createElement('li'), a = document.createElement('a'), l = document.createElement('a');
    a.href = s.page; a.textContent = s.credit; l.href = s.licenceUrl; l.textContent = s.licence;
    li.append(a, ` by ${s.by}, `, l, '. Shortened, with noise and simulated hearing loss added.');
    root.querySelector('#credits').append(li);
  }
}
