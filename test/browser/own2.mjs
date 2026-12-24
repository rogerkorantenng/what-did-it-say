// The visitor's own clip in two steps: read it, confirm the wording, then results. Run make-clips.sh first.
import { launch, open, shot, log, wait, text, CLIPS as D } from './lib.mjs';
const b = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${D}clip.wav`]);
const run = async (name, f) => { try { log('\n== ' + name); await f(); } catch (e) { log('FAILED', name, e.message.split('\n')[0]); } };
const sent = [];
const watch = async p => p.on('request', r => { if (r.method() !== 'GET') sent.push(`${r.url().replace(/.*\/\/[^/]*/, '')} ${JSON.parse(r.postData() || '{}').transcript?.slice(0, 70)}`); });
const st = p => p.evaluate(() => { const v = i => !!document.getElementById(i).getClientRects().length, t = i => document.getElementById(i).textContent.trim(); return JSON.stringify({ shown: ['work', 'cancel', 'confirm', 'match', 'act', 'reveal', 'sign-wrap'].filter(v).join(' '), have: t('own-have'), err: t('own-error'), stopped: t('own-stopped'), go: !document.getElementById('go').disabled, yes: !document.getElementById('confirmed').disabled, rec: t('record'), focus: document.activeElement.id || document.activeElement.tagName, who: t('who').slice(0, 45) }); });
const idle = p => p.waitForFunction(() => document.querySelector('#work').hidden, null, { timeout: 120000, polling: 50 });
const fresh = async () => { const p = await open(b, { before: watch }); await wait(p, 800); sent.length = 0; return p; };
const pick = async (p, f) => { await p.setInputFiles('#file', D + f); await wait(p, 900); };
const step = async (p, sel, name) => { const t = Date.now(); await p.focus(sel); await p.keyboard.press('Enter'); await wait(p, 40); const f = await p.evaluate(() => document.activeElement.id); await idle(p); const s = ((Date.now() - t) / 1000).toFixed(1); await wait(p, 700); log(`${name}: ${s} s, focus while working ${f || 'BODY'}`, await st(p)); };

await run('start to finish, then a second clip', async () => {
  const p = await fresh(); await pick(p, 'ten.wav'); await step(p, '#go', 'read'); log('model read:', await p.inputValue('#typed')); log('sent before confirming:', sent.length, sent); await p.locator('#own').scrollIntoViewIfNeeded(); await shot(p, 'o2-confirm');
  await p.fill('#typed', 'Please evacuate by the nearest exit staircase and obey all instructions given by the fire wardens. Please do not use the lifts.');
  await step(p, '#confirmed', 'confirmed'); log('sent after:', sent); await shot(p, 'o2-results-top');
  log('order down the page:', await p.evaluate(() => ['own', 'listen', 'trust'].map(i => [i, Math.round(document.getElementById(i).getBoundingClientRect().top + scrollY)])), 'form left open:', await p.isVisible('#confirm'), 'title at', await p.evaluate(() => Math.round(document.getElementById('listen').getBoundingClientRect().top)));
  await p.click('#play-before'); await p.waitForSelector('#act:not([hidden]), #reveal:not([hidden])', { timeout: 40000 }); await wait(p, 700); if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 900);
  for (const s of ['#reveal-h', '#loss-count', '#young-count', '#noise-alone', '#many', '#sign-check']) log(s, await text(p, s)); await p.click('#hear-young'); await wait(p, 600); log(await text(p, '#board-note')); await shot(p, 'o2-full', true);
  await pick(p, 'one.wav'); log('second clip chosen', await st(p)); await step(p, '#go', 'second read'); log(await p.inputValue('#typed')); await p.fill('#typed', 'evacuate by'); await step(p, '#confirmed', 'second confirmed'); log(await text(p, '#full'), '|', sent.at(-1));
  await p.click('#picker button:nth-child(1)'); await wait(p, 900); log('back to a sample', await st(p), p.problems);
});
await run('wrong words, empty box, stale wording', async () => {
  const p = await fresh(); await pick(p, 'clip.mp3'); await step(p, '#go', 'read'); await p.fill('#typed', '   '); await step(p, '#confirmed', 'empty box');
  await p.fill('#typed', 'Something else entirely that nobody said in this clip'); await step(p, '#confirmed', 'wrong words'); await p.click('#read-gaps'); await p.waitForSelector('#reveal:not([hidden]), #act:not([hidden])', { timeout: 40000 }); await wait(p, 700); log('beside the boards:', await p.isVisible('#match') ? await text(p, '#match') : 'NO WARNING', '|', await text(p, '#reveal-h')); await shot(p, 'o2-mismatch');
});
await run('silence, noise', async () => { const p = await fresh(); await pick(p, 'silent.wav'); await step(p, '#go', 'silent'); await pick(p, 'noise.wav'); await step(p, '#go', 'noise'); log('typed box:', JSON.stringify(await p.inputValue('#typed')), await text(p, '#confirm-note')); log('sent', sent.length); });
await run('stop at each step', async () => {
  const p = await fresh(); await pick(p, 'clip.wav'); await p.click('#go'); await wait(p, 150); await p.keyboard.press('Enter'); await wait(p, 500); log('stop in first step', await st(p), 'colour', await p.$eval('#own-stopped', e => getComputedStyle(e).color));
  await step(p, '#go', 'read after stop'); await p.click('#confirmed'); await wait(p, 900); log('during second step', await st(p)); await p.click('#cancel', { timeout: 3000 }); await wait(p, 500); log('stop in second step', await st(p)); await step(p, '#confirmed', 'confirm after stop'); log('sent', sent.length);
});
await run('record again', async () => {
  const p = await fresh(); await p.click('#play-before'); await wait(p, 500); await p.click('#record'); await wait(p, 700); log('sound while recording:', await text(p, '#sound-state')); await wait(p, 4000); await p.click('#record'); await wait(p, 1000); log(await st(p));
  await step(p, '#go', 'read'); await p.click('#record'); await wait(p, 1000); log('recording again', await st(p)); await p.click('#play-before'); await wait(p, 500); log('Listen pressed while recording:', await text(p, '#sound-state')); await p.click('#record'); await wait(p, 1000); log(await st(p));
  await p.click('#go'); await wait(p, 200); await p.click('#record'); await wait(p, 700); log('Record pressed while reading', await st(p)); await idle(p); await wait(p, 500); log('reading ends while recording', await st(p)); await p.click('#record'); await wait(p, 800); log('recording ends', await st(p));
});
await b.close();
