// Phone layout, zoom, contrast. BASE and TEST_OUT as in lib.mjs.
import { launch, open, shot, state, log, wait } from './lib.mjs';
const b = await launch();
const audit = p => p.evaluate(() => {
  const vis = e => e.getClientRects().length > 0 && !e.closest('.sr,.skip'), nm = e => `${e.tagName}#${e.id}.${e.className} "${(e.innerText || e.name || '').slice(0, 30).replace(/\n/g, '/')}"`;
  const small = [], clipped = [], off = [];
  for (const e of document.querySelectorAll('button,a,input,textarea,summary')) {
    if (!vis(e)) continue; const t = e.type === 'radio' ? e.closest('label') : e, r = t.getBoundingClientRect();
    if (r.height < 44) small.push(nm(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height * 10) / 10);
  }
  for (const e of document.querySelectorAll('main *,header *')) {
    if (!vis(e)) continue; const r = e.getBoundingClientRect();
    if (r.right > innerWidth + 1 || r.left < -1) off.push(nm(e) + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
    if (e.innerText && (e.scrollWidth > e.clientWidth + 1 && e.clientWidth || e.tagName === 'TEXTAREA' && e.scrollHeight > e.clientHeight + 2)) clipped.push(nm(e) + ` ${e.scrollWidth}>${e.clientWidth} h${e.scrollHeight}>${e.clientHeight}`);
  }
  const words = [...document.querySelectorAll('.word,.platform,.plain,.play')].filter(vis), over = [];
  for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) { const a = words[i].getBoundingClientRect(), c = words[j].getBoundingClientRect(); if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1) over.push(nm(words[i]) + ' x ' + nm(words[j])); }
  return { overflow: document.documentElement.scrollWidth - innerWidth, small, clipped, off, over };
});
const contrast = p => p.evaluate(() => {
  const parse = c => { const m = c.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] ?? 1]; };
  const L = c => { const f = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const out = new Map(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode.textContent.trim(), e = w.currentNode.parentElement; if (!t || !e.getClientRects().length || e.closest('.sr')) continue;
    const st = getComputedStyle(e); let fg = parse(st.color), bg = [255, 255, 255, 1], op = 1; if (!fg[3]) fg = parse(st.webkitTextStrokeColor);
    for (let n = e; n; n = n.parentElement) op *= +getComputedStyle(n).opacity;
    for (let n = e; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c[3] > .99) { bg = c; break; } }
    const a = L(fg), z = L(bg), ratio = +((Math.max(a, z) + .05) / (Math.min(a, z) + .05)).toFixed(2), k = fg + '|' + bg + '|' + op;
    if (!out.has(k)) out.set(k, { ratio, op, px: st.fontSize, t: t.slice(0, 30), at: e.id || e.className || e.tagName });
  }
  return [...out.values()].sort((a, c) => a.ratio - c.ratio);
});
async function pass(w, h, n, opt = {}) {
  const p = await open(b, { w, h, deviceScaleFactor: 2, ...opt });
  log('\n==', n); log('first', JSON.stringify(await audit(p))); await shot(p, n + '-1first', true);
  await p.click('#read-gaps'); await p.waitForSelector('#act:not([hidden]),#reveal:not([hidden])', { timeout: 15000 });
  if (await p.isVisible('#act')) {
    log('focus', (await state(p)).focus, 'question', await p.textContent('#act-h')); await shot(p, n + '-2question');
    const wrong = await p.evaluate(async () => { const g = await (await fetch('/samples/index.json')).json(); const r = await (await fetch(`/samples/${g[0].id}/result.json`)).json(); const a = r.question?.answer; return [...document.querySelectorAll('.platform')].findIndex(x => x.textContent !== a); });
    await p.locator('.platform').nth(Math.max(0, wrong)).click(); await wait(p, 900);
    if (!await p.locator('.platform.wrong').count()) log('picked the right one; wrong label not shown');
    await p.locator('#act').screenshot({ path: process.env.TEST_OUT + '/shots/' + n + '-3answered.png' });
  }
  log('answered', JSON.stringify(await audit(p)));
  await p.locator('.boards').screenshot({ path: process.env.TEST_OUT + '/shots/' + n + '-4boards.png' });
  await p.locator('#sign-wrap').screenshot({ path: process.env.TEST_OUT + '/shots/' + n + '-5sign.png' });
  await p.locator('#own').screenshot({ path: process.env.TEST_OUT + '/shots/' + n + '-6own.png' });
  if (n === 'w360') { log('contrast'); for (const c of await contrast(p)) log(JSON.stringify(c)); }
  log('scroll', await p.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'animations', await p.evaluate(() => document.getAnimations().length), 'problems', p.problems);
  if (await p.locator('.picker button').count() > 1) {
    await p.locator('.picker button').nth(1).click(); await wait(p, 900); log('second: focus', (await state(p)).focus);
    await p.click('#read-gaps'); await wait(p, 2500); log('second', JSON.stringify((await state(p)).shown), JSON.stringify(await audit(p)));
    if (await p.isVisible('#act')) { await p.click('#give-up'); await wait(p, 500); }
    await shot(p, n + '-7second', true);
  }
}
const out = await Promise.allSettled([pass(360, 740, 'w360'), pass(390, 844, 'w390'), pass(683, 450, 'zoom200', { reducedMotion: 'reduce' })]);
for (const o of out) if (o.reason) log('FAILED', o.reason.message);
await b.close();
