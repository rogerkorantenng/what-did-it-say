// The labels under the answer buttons after a wrong answer, at phone widths. BASE, TEST_OUT as in lib.mjs.
import { launch, open, shot, log, wait } from './lib.mjs';
const b = await launch();
for (const w of [360, 390]) {
  const p = await open(b, { w, h: 740, deviceScaleFactor: 2 });
  await p.click('#read-gaps'); await p.waitForSelector('#act:not([hidden])', { timeout: 15000 });
  const n = await p.locator('.platform').count();
  await p.locator('.platform').nth(1).click(); await wait(p, 800);
  log(w, 'choices', n, 'wrong', await p.locator('.platform.wrong').count(), 'right', await p.locator('.platform.right').count());
  log(await p.evaluate(() => JSON.stringify([...document.querySelectorAll('.platform')].map(e => { const r = e.getBoundingClientRect(); return [e.className, e.textContent, Math.round(r.top + scrollY), Math.round(r.bottom + scrollY), 'label ends', Math.round(r.bottom + scrollY + 35)]; }))));
  await p.evaluate(() => document.querySelector('#act').scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(p, 200);
  await shot(p, `wrong-${w}`);
}
await b.close();
