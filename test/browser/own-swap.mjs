// Changing the clip while the page is still working on the last one, and choosing a file while recording. Run make-clips.sh first.
import { launch, open, log, wait, text, CLIPS as D } from './lib.mjs';
const b = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${D}clip.wav`]);
const idle = p => p.waitForFunction(() => document.querySelector('#work').hidden, null, { timeout: 120000, polling: 30 });
const say = async (p, n) => log(n, JSON.stringify({ have: await text(p, '#own-have'), confirm: await p.isVisible('#confirm'), wording: await p.inputValue('#typed'), who: (await text(p, '#who')).slice(0, 40), err: await text(p, '#own-error'), reveal: await p.isVisible('#reveal') }));
const run = async (name, f) => { try { log('\n== ' + name); await f(); } catch (e) { log('FAILED', name, e.message.split('\n')[0]); } };
const fresh = async () => { const p = await open(b); await wait(p, 700); return p; };

await run('another file while the first is being read', async () => {
  const p = await fresh(); await p.setInputFiles('#file', D + 'ten.wav'); await wait(p, 700); await p.click('#go'); await wait(p, 500);
  await p.setInputFiles('#file', D + 'one.wav'); await wait(p, 200); await idle(p); await wait(p, 500); await say(p, 'after reading (chosen now: one.wav, 1 second)');
  if (await p.isVisible('#confirm')) { await p.click('#confirmed'); await wait(p, 200); await idle(p); await wait(p, 900); await say(p, 'after confirming'); log('length played:', await p.click('#play-before').then(() => wait(p, 400)).then(() => text(p, '#sound-state'))); }
});
await run('another file while the results are being worked out', async () => {
  const p = await fresh(); await p.setInputFiles('#file', D + 'ten.wav'); await wait(p, 700); await p.click('#go'); await p.waitForSelector('#confirm:not([hidden])', { timeout: 60000 }); await p.click('#confirmed'); await wait(p, 500);
  await p.setInputFiles('#file', D + 'one.wav'); await wait(p, 200); await idle(p); await wait(p, 900); await say(p, 'after');
});
await run('a file chosen while recording', async () => {
  const p = await fresh(); await p.click('#record'); await wait(p, 1500); await p.setInputFiles('#file', D + 'ten.wav'); await wait(p, 900); await say(p, 'file chosen'); log('button:', await text(p, '#record')); await p.click('#record'); await wait(p, 900); await say(p, 'recording stopped');
});
await run('hearing setting changed after the results', async () => {
  const p = await fresh(); await p.setInputFiles('#file', D + 'one.wav'); await wait(p, 700); await p.click('#go'); await p.waitForSelector('#confirm:not([hidden])', { timeout: 60000 }); await p.fill('#typed', 'evacuate by the nearest'); await p.check('input[value=typical60s]'); await p.check('input[value=quiet]'); await p.click('#confirmed'); await wait(p, 200); await idle(p); await wait(p, 900); log(await text(p, '#who'));
  await p.click('#read-gaps'); await p.waitForSelector('#reveal:not([hidden]), #act:not([hidden])', { timeout: 40000 }); await wait(p, 500); if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 500); for (const s of ['#board-loss-h', '#board-young-h', '#loss-count', '#young-count', '#noise-alone', '#many']) log(s, await text(p, s));
});
await b.close();
