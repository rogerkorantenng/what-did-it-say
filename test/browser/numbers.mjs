// Every figure in "Can I trust this?" and on the opening clips, worked out again here from the evidence files and looked for on the page.
import fs from 'node:fs';
import { launch, open, log, wait, text } from './lib.mjs';
const read = f => JSON.parse(fs.readFileSync(new URL('../../' + f, import.meta.url)));
const b = await launch(), p = await open(b); await wait(p, 800);
const trust = (await text(p, '#trust-body')).replace(/\s+/g, ' ');
let bad = 0; const has = (what, s, where = trust) => { const ok = where.includes(s); bad += !ok; log(ok ? 'ok   ' : 'WRONG', what, '|', s); };

const N = read('evidence/noise-or-hearing/result.json'), mean = k => N.per_clip.reduce((s, c) => s + c[k], 0) / N.per_clip.length;
log('mean over clips: untouched', mean('kept_untouched').toFixed(2), 'noise', mean('kept_noise_only').toFixed(2), 'noise and loss', mean('kept_with_loss').toFixed(2), 'added', mean('added_by_hearing_loss').toFixed(2), '| file', JSON.stringify(N.words_kept_percent), '| clips', N.per_clip.length, 'recordings', new Set(N.per_clip.map(c => c.recording)).size);
has('clips', `${N.per_clip.length} real announcements to Whisper ${N.listens_per_setting / N.per_clip.length} times`);
has('noise only', `${Math.round(mean('kept_noise_only'))} in 100 words reached`); has('with loss', `${Math.round(mean('kept_with_loss'))} in 100 reached`); has('added', `took ${Math.round(mean('added_by_hearing_loss'))} more of every 100`);
const [lo, hi] = N.parts.added_by_hearing_loss.by_recording; has('range', `${Math.round(lo)} to ${Math.round(hi)}`);
const two = read('evidence/noise-or-hearing/both.json').words_kept_percent.second_model; has('second model', `caught ${Math.round(two.young)} in 100 with typical young hearing and ${Math.round(two.loss)} in 100 with`);
const w = read('evidence/numbers.json').whisper;
has('listeners', `${w.listeners.value} people`); has('recordings', `${w.recordings.value} recordings of sentences`); has('missed', `${w.missed_when_whisper_missed_percent.value} in 100 words the model missed`); has('caught', `${w.missed_when_whisper_got_percent.value} in 100 words the model caught`);
has('ranges', `${w.missed_when_whisper_missed_percent.range95.join(' to ')} for the first and ${w.missed_when_whisper_got_percent.range95.join(' to ')} for the second`);
const opening = read('evidence/listens/opening.json'), clips = Array.isArray(opening) ? opening : opening.clips; has('opening clips played', `${clips?.length ?? '?'} real announcements 20 times`);

for (const m of read('public/samples/index.json')) {
  const r = read(`public/samples/${m.id}/result.json`), e = read(`evidence/listens/paired/${m.id}.json`);
  await p.click(`#picker [data-id="${m.id}"]`); await wait(p, 700); await p.click('#read-gaps'); await p.waitForSelector('#act:not([hidden]), #reveal:not([hidden])'); if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 600);
  const n = k => r.words.filter(x => x[k].lost).length, all = (await text(p, '#reveal')).replace(/\s+/g, ' ');
  has(m.id + ' loss', `${n('before')} of ${r.words.length} words lost`, await text(p, '#loss-count')); has(m.id + ' young', `${n('normal')} of ${r.words.length} words lost`, await text(p, '#young-count'));
  for (const k of ['loss', 'young']) { const sums = e.words.map((_, i) => e.pairs.reduce((s, q) => s + q[k].lost[i], 0)), per = e.pairs.map(q => q[k].lost.reduce((a, c) => a + c, 0)).sort((a, c) => a - c); const same = JSON.stringify(sums) === JSON.stringify(m.listens[k]); bad += !same; log(same ? 'ok   ' : 'WRONG', m.id, k, 'word counts over 20 listens; true median', (per[9] + per[10]) / 2, 'page uses', k === 'loss' ? m.listens.middleLoss : m.listens.middleYoung); }
  const shown = e.pairs[m.listens.shown - 1], same = shown.loss.text === r.heard.before && shown.young.text === r.heard.normal; bad += !same; log(same ? 'ok   ' : 'WRONG', m.id, 'the pair shown is seed', shown.seed, 'of the 20');
  log('      ', await text(p, '#many')); if (all.includes('undefined') || all.includes('NaN')) { bad++; log('WRONG undefined or NaN on the page'); }
}
log(bad ? `${bad} wrong` : 'all agree'); await b.close(); process.exit(bad ? 1 : 0);
