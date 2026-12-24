// Keyboard path, focus, names and roles, contrast, zoom, reduced motion, and axe-core.
// AXE=/path/to/axe.min.js node access.mjs
import fs from 'node:fs';
import { launch, open, shot, state, log, wait, openLift } from './lib.mjs';
const AXE = process.env.AXE;
if (!AXE || !fs.existsSync(AXE)) { console.error('Set AXE to the path of a copy of axe.min.js (npm package axe-core), then run this again.'); process.exit(2); }
const b = await launch();


const focusInfo = p => p.evaluate(() => {
  const e = document.activeElement; if (!e || e === document.body) return 'BODY';
  const s = getComputedStyle(e), r = e.getBoundingClientRect();
  return `${e.tagName}#${e.id} "${(e.innerText || e.getAttribute('aria-label') || e.name || '').trim().slice(0, 40).replace(/\n/g, '/')}" outline=${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} inView=${r.top >= 0 && r.bottom <= innerHeight}`;
});

log('== tab order, first load');
let p = await open(b);
for (let i = 0; i < 30; i++) { await p.keyboard.press('Tab'); const f = await focusInfo(p); log(i + 1, f); if (f === 'BODY') break; }

log('\n== keyboard only path');
p = await open(b);
const tabTo = async sel => { for (let i = 0; i < 90; i++) { if (await p.evaluate(s => document.activeElement?.matches(s), sel)) return i; await p.keyboard.press('Tab'); } log('NEVER REACHED', sel); return -1; };
log('tabs to Listen', await tabTo('#play-before')); await p.keyboard.press('Enter'); await wait(p, 700); log(JSON.stringify(await state(p)));
await p.keyboard.press('Enter'); await wait(p, 700); log('stopped with Enter', JSON.stringify(await state(p)));
log('tabs to gaps', await tabTo('#read-gaps')); await p.keyboard.press('Space'); await wait(p, 1500);
let s = await state(p); log('focus after question', s.focus, s.shown);
if (s.choices.length) { log('tabs to first choice', await tabTo('.platform')); log(await focusInfo(p)); await shot(p, 'kb-choice'); await p.keyboard.press('Enter'); await wait(p, 900); }
s = await state(p); log('focus after answer', s.focus, s.shown);
await p.keyboard.press('Tab'); log('next tab', await focusInfo(p)); await shot(p, 'kb-word');
log('tabs to the treble fold', await tabTo('#lift-h')); await p.keyboard.press('Enter'); await wait(p, 300);
log('tabs to lift', await tabTo('#do-lift')); await p.keyboard.press('Enter'); await wait(p, 1500); s = await state(p); log('focus after lift', s.focus, s.shown);
await shot(p, 'kb-lift');
log('tabs to file input', await tabTo('#file')); log(await focusInfo(p)); await shot(p, 'kb-file');
log('tabs to radio', await tabTo('input[name=hearing]')); await p.keyboard.press('ArrowUp'); log(await p.$eval('input[name=hearing]:checked', e => e.value));

log('\n== live regions');
log(JSON.stringify(await p.evaluate(() => ['sound-state', 'lift-state', 'board-note', 'lift-result', 'own-have', 'work', 'own-error'].map(i => { const e = document.getElementById(i); return [i, e.getAttribute('role'), e.getAttribute('aria-live'), e.closest('[aria-live],[role=status],[role=alert]')?.id]; }))));

const contrast = p => p.evaluate(() => {
  const parse = c => { const m = c.match(/[\d.]+/g)?.map(Number); return m && { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const L = c => { const f = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const out = new Map();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode.textContent.trim(), e = w.currentNode.parentElement; if (!t || !e.getClientRects().length || e.closest('.sr')) continue;
    const st = getComputedStyle(e); let fg = parse(st.color), bg = { r: 255, g: 255, b: 255 };
    if (fg.a === 0) fg = parse(st.webkitTextStrokeColor);
    for (let n = e; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > .99) { bg = c; break; } }
    const a = L(fg), z = L(bg), ratio = (Math.max(a, z) + .05) / (Math.min(a, z) + .05), px = parseFloat(st.fontSize);
    const need = px >= 24 || (px >= 18.66 && +st.fontWeight >= 700) ? 3 : 4.5;
    const k = [st.color, `rgb(${bg.r},${bg.g},${bg.b})`, need].join('|');
    if (!out.has(k) || out.get(k).px > px) out.set(k, { ratio: +ratio.toFixed(2), need, ok: ratio >= need, px, t: t.slice(0, 40), cls: e.className || e.id || e.tagName });
  }
  return [...out.values()].sort((a, b) => a.ratio - b.ratio);
});
log('\n== contrast'); for (const c of await contrast(p)) log(JSON.stringify(c));
log('\n== small targets (<24px)', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('button,a,input,textarea')].map(e => [e.id || e.className || e.textContent.slice(0, 20), e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.width < 24 || r.height < 24)).map(([n, r]) => [n, Math.round(r.width), Math.round(r.height)]))));

{
  await p.addScriptTag({ path: AXE });
  log('\n== axe, rules passed:', await p.evaluate(() => axe.run().then(r => r.passes.length))); for (const v of await p.evaluate(() => axe.run().then(r => r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, at: v.nodes.slice(0, 3).map(n => n.target.join(' ')) }))))) log(JSON.stringify(v));
}
log('\n== headings and names', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('h1,h2,h3')].filter(e => e.getClientRects().length).map(e => e.tagName + ' ' + e.textContent))));

log('\n== 200% zoom of a 1366 window (683 css px) and 400% (342)');
for (const [n, w, h] of [['zoom200', 683, 450], ['zoom400', 342, 225]]) {
  const q = await open(b, { w, h, deviceScaleFactor: 2 }); await q.click('#read-gaps'); await wait(q, 1200); if (await q.isVisible('#give-up')) await q.click('#give-up'); await wait(q, 700); await openLift(q); await q.click('#do-lift'); await wait(q, 1200);
  log(n, 'overflow', (await state(q)).overflow); await shot(q, n, true);
}
log('\n== text size doubled only'); {
  const q = await open(b); await q.click('#read-gaps'); await wait(q, 1200); if (await q.isVisible('#give-up')) await q.click('#give-up'); await wait(q, 700);
  await q.addStyleTag({ content: 'html{font-size:200%}' }); await wait(q, 400); log('overflow', (await state(q)).overflow); await shot(q, 'text200', true);
}
log('\n== reduced motion and forced colours'); {
  const q = await open(b, { reducedMotion: 'reduce' }); await q.click('#read-gaps'); await wait(q, 1200); if (await q.isVisible('#give-up')) await q.click('#give-up'); await wait(q, 300);
  log('scroll', await q.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'running animations', await q.evaluate(() => document.getAnimations().length));
  await openLift(q); await q.click('#do-lift'); await wait(q, 100); log('verdict at once', (await state(q)).verdict);
  const f = await open(b, { forcedColors: 'active' }); await f.click('#read-gaps'); await wait(f, 1200); if (await f.isVisible('#give-up')) await f.click('#give-up'); await wait(f, 700); await shot(f, 'forced-colours', true);
}
await b.close();
