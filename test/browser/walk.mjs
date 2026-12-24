// Main path for every announcement at three widths, plus awkward orders of clicking.
import { launch, open, shot, state, log, wait, text, openLift } from './lib.mjs';
const b = await launch();
const only = process.argv[2];
const run = async (name, f) => { if (only && only !== name) return; try { log('\n== ' + name); await f(); } catch (e) { log('FAILED', name, e.message.split('\n')[0]); } };

for (const [n, w, h] of [['d', 1366, 900], ['m', 390, 844], ['s', 320, 640]]) await run('main-' + n, async () => {
  const p = await open(b, { w, h });
  const ids = await p.$$eval('#picker button', x => x.map(y => y.dataset.id));
  log('ids', ids);
  await shot(p, n + '-0-top'); await shot(p, n + '-0-full', true);
  for (const id of ids) {
    await p.click(`#picker [data-id="${id}"]`); await wait(p, 600);
    await p.click('#read-gaps'); await wait(p, 1200);
    log(id, 'gaps:', await text(p, '#gaps')); await shot(p, `${n}-${id}-1-gaps`);
    let s = await state(p); log(JSON.stringify(s));
    const c = await p.$$('.platform'); if (c.length) { await c[c.length - 1].click(); await wait(p, 900); }
    await shot(p, `${n}-${id}-2-reveal`);
    await openLift(p); await p.click('#do-lift'); await wait(p, 1500); await shot(p, `${n}-${id}-3-lift`);
    await openLift(p); await p.click('#do-lift'); await wait(p, 300);
    s = await state(p); log(JSON.stringify(s)); log('second:', await text(p, '#second'), '| notes:', await text(p, '#lift-notes'));
    await shot(p, `${n}-${id}-4-full`, true);
  }
  log('problems', [...new Set(p.problems)]);
});

await run('play-stop', async () => {
  const p = await open(b);
  await p.click('#play-before'); await wait(p, 1500); log('playing', JSON.stringify(await state(p)));
  await p.click('#play-before'); await wait(p, 800); log('stopped', JSON.stringify(await state(p)));
});
await run('play-to-end', async () => {
  const p = await open(b);
  await p.click('#play-before'); await wait(p, 12000); log('ended', JSON.stringify(await state(p)));
});
await run('double-play', async () => {
  const p = await open(b);
  await p.dblclick('#play-before'); await wait(p, 1500); log('dbl', JSON.stringify(await state(p)));
  await wait(p, 10500); log('dbl end', JSON.stringify(await state(p)));
});
await run('switch-while-playing', async () => {
  const p = await open(b);
  await p.click('#play-before'); await wait(p, 1000);
  await p.click('#picker button:nth-child(2)'); await wait(p, 1500); log('switched', JSON.stringify(await state(p)));
  await p.click('#play-before'); await p.click('#picker button:nth-child(3)'); await p.click('#picker button:nth-child(1)'); await wait(p, 1500);
  log('quick', JSON.stringify(await state(p)));
});
await run('replay-after-answer', async () => {
  const p = await open(b);
  await p.click('#read-gaps'); await wait(p, 1200);
  if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 800); log('give up', JSON.stringify(await state(p)));
  await p.click('#play-before'); await wait(p, 600); await p.click('.word:nth-of-type(3)'); await wait(p, 120); log('word during play', JSON.stringify(await state(p)));
  await wait(p, 2500); log('after word', JSON.stringify(await state(p)));
  await p.click('.word:nth-of-type(1)'); await p.click('.word:nth-of-type(4)'); await p.click('.word:nth-of-type(6)'); await wait(p, 2500); log('words quickly', JSON.stringify(await state(p)));
});
await run('lift-twice', async () => {
  const p = await open(b);
  await p.click('#read-gaps'); await wait(p, 1200); if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 800);
  await openLift(p); await p.dblclick('#do-lift'); await wait(p, 1500); log('dbl lift', JSON.stringify(await state(p)));
  await p.click('#replay-before'); await wait(p, 700); log('without', JSON.stringify(await state(p)));
  await openLift(p); await p.click('#do-lift'); await wait(p, 700); log('with', JSON.stringify(await state(p)));
  await p.click('#play-before'); await wait(p, 700); log('top play while lift', JSON.stringify(await state(p)));
});
await run('resize-reload', async () => {
  const p = await open(b);
  await p.click('#play-before'); await wait(p, 800); await p.setViewportSize({ width: 390, height: 844 }); await wait(p, 800);
  await shot(p, 'resize-playing'); log('resized', JSON.stringify(await state(p)));
  await p.reload(); await wait(p, 1500); log('reloaded', JSON.stringify(await state(p)));
});
await b.close();
