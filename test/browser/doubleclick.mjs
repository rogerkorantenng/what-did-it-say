// Two fast presses on Listen, at several gaps, on a fresh page each time. The button must say Stop whenever sound is playing.
import { launch, open, state, log, wait } from './lib.mjs';
const b = await launch();
for (const gap of [0, 20, 60, 150, 400]) for (const again of [1, 2]) {
  const p = await open(b); await wait(p, 600);
  await p.evaluate(g => { const x = document.querySelector('#play-before'); x.click(); setTimeout(() => x.click(), g); }, gap); await wait(p, 1500);
  const s = await state(p); log(`gap ${gap} ms, try ${again}:`, 'button', s.listen, '| state', s.sound, '| shown', s.shown, s.sound.startsWith('Playing') !== (s.listen === 'Stop') ? 'WRONG' : 'ok');
  await p.context().close();
}
await b.close();
