// Presses that come before the page is ready. BASE is a built copy: node test/browser/early.mjs [part]...
// The browser keeps its usual rule about sound here, unlike in the other tests.
import { chromium } from 'playwright-core';
import { BASE, SHOTS, exe } from './lib.mjs';
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--mute-audio'] }), only = process.argv.slice(2);
let good = 0, bad = 0; const ok = (n, v, x = '') => { v ? good++ : bad++; console.log(`${v ? 'ok  ' : 'FAIL'} ${n}${x === '' ? '' : ` (${x})`}`); };
const wait = ms => new Promise(r => setTimeout(r, ms)), MAIN = /\/assets\/index-[^/]*\.js/;
const IDS = { listen: 'play', read: 'read', own: 'open-own', about: 'open-trust' };
const there = { listen: () => document.body.dataset.view === 'play' && +document.querySelector('#play').dataset.at > 0, read: () => !document.querySelector('#act').hidden, own: () => document.querySelector('#own').open, about: () => document.querySelector('#trust').open };
async function open({ route, before, touch, w = 1366, h = 900 } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  if (before) await p.addInitScript(before); if (route) await route(p);
  await p.goto(BASE, { waitUntil: 'commit' }); await p.waitForSelector('#read', { timeout: 15000 }); return p;
}
const press = async (p, id, how) => { if (how === 'touch') await p.tap('#' + id); else if (how === 'mouse') await p.click('#' + id); else { await p.focus('#' + id); await p.keyboard.press(how === 'space' ? 'Space' : 'Enter'); } };
const reached = (p, k, ms) => p.waitForFunction(there[k], null, { timeout: ms }).then(() => true, () => false);
const slow = ms => p => p.route(MAIN, async r => { await wait(ms); await r.continue().catch(() => {}); });
const line = p => p.evaluate(() => { const e = document.querySelector('#wait'); return e && !e.hidden ? e.textContent : ''; });
const inside = p => p.evaluate(() => ['#wait', '#reload'].every(s => { const e = document.querySelector(s); if (e.hidden) return true; const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; }));

const parts = {
  async slow() {
    for (const how of ['mouse', 'touch', 'enter', 'space']) for (const k in IDS) {
      const p = await open({ route: slow(5000), touch: how === 'touch' }), n = `${k}, ${how}, script 5 s late`; await press(p, IDS[k], how); await wait(80);
      ok(n + ': taken at once', await p.evaluate(id => document.getElementById(id).className.includes('taken') && document.getElementById(id).getAttribute('aria-busy') === 'true', IDS[k])); await wait(700);
      ok(n + ': says it is loading', /still loading/.test(await line(p)));
      if (how === 'mouse' || how === 'touch') await p.screenshot({ path: `${SHOTS}early-${k}-${how}.png` });
      ok(n + ': carried out by itself', await reached(p, k, 12000)); ok(n + ': nothing left over', !(await line(p)) && !(await p.locator('.taken').count()) && !p.errs.length, p.errs[0] ?? ''); await p.context().close();
    }
  },
  async slower() {
    for (const [k, w, h] of [['listen', 1366, 900], ['read', 390, 844], ['own', 320, 640], ['about', 844, 390]]) {
      const p = await open({ route: slow(20000), w, h }), n = `${k}, script 20 s late, ${w}x${h}`; await press(p, IDS[k], 'mouse'); await wait(13000);
      ok(n + ': offers a reload', /slowly/.test(await line(p)) && await p.isVisible('#reload'), await line(p)); ok(n + ': the line and button are on screen', await inside(p)); await p.screenshot({ path: `${SHOTS}early-slow-${k}.png` });
      ok(n + ': carried out by itself', await reached(p, k, 15000)); ok(n + ': nothing left over', !(await line(p)) && !(await p.isVisible('#reload')) && !p.errs.length, p.errs[0] ?? ''); await p.context().close();
    }
  },
  async fails() {
    for (const k in IDS) { let n = 0; const p = await open({ route: p => p.route(MAIN, r => n++ ? r.continue() : r.abort()) }); await press(p, IDS[k], 'mouse'); ok(k + ': the script fails once, is fetched again, and the press counts', await reached(p, k, 12000), `${n} tries`); await p.context().close(); }
    let n = 0, off = true; const p = await open({ route: p => p.route(MAIN, r => { n++; return off ? r.abort() : r.continue(); }) }); await press(p, 'read', 'mouse'); await wait(5000);
    ok('the script never loads: a plain message and a reload button', /did not load completely/.test(await line(p)) && await p.isVisible('#reload') && n === 3, `${n} tries`); ok('and no button left looking busy', !(await p.locator('.taken').count())); await p.screenshot({ path: SHOTS + 'early-failed.png' });
    off = false; await p.click('#reload'); await p.waitForFunction(() => window.early && document.querySelector('#picker').children.length); await p.click('#read'); ok('the reload button brings the page back', await reached(p, 'read', 12000)); await p.context().close();
    const m = await open({ route: p => p.route(MAIN, r => r.fulfill({ status: 404, body: '' })) }); await wait(5000); ok('the script is gone from the server: the same message', /did not load completely/.test(await line(m))); await m.context().close();
    let s = 0; const q = await open({ route: p => p.route(/\/assets\/index-[^/]*\.css/, r => s++ ? r.continue() : r.abort()) }); await wait(3500); ok('the styles fail once and are fetched again', s === 2 && await q.evaluate(() => getComputedStyle(document.querySelector('#play')).borderRadius === '38px')); await q.context().close();
  },
  async parts() {
    for (const [what, route] of [['announcements', /samples\/index\.json/], ['typefaces', /\.woff2/], ['picture of the dusk', /dusk\.jpg/], ['paint for the sign', /steel.*\.webp/]]) for (const k of ['read', 'about']) {
      const p = await open({ route: p => p.route(route, async r => { await wait(9000); await r.continue().catch(() => {}); }) }); const t = Date.now(); await press(p, IDS[k], 'mouse'); const got = await reached(p, k, 14000), s = (Date.now() - t) / 1000;
      ok(`${k} with the ${what} 9 s late`, got && !p.errs.length && (s < 5.5 || (what === 'announcements' && k === 'read')), s.toFixed(1) + ' s'); await p.context().close();
    }
    let n = 0; const p = await open({ route: p => p.route(/samples\/index\.json/, r => n++ ? r.continue() : r.abort()) }); await press(p, 'read', 'mouse'); ok('the announcements fail once and are fetched again', await reached(p, 'read', 9000)); await p.context().close();
    const q = await open({ route: p => p.route(/samples\/index\.json/, async r => { await wait(3000); await r.abort(); }) }); await press(q, 'read', 'mouse'); await q.waitForFunction(() => /did not load/.test(document.querySelector('#sound-state').textContent), null, { timeout: 20000 }); ok('the announcements never load: a message and a reload button', await q.isVisible('#reload') && !(await q.locator('.taken').count())); await q.context().close();
  },
  async mind() {
    let p = await open({ route: slow(4000) }); await press(p, 'play', 'mouse'); await press(p, 'read', 'mouse'); ok('a second choice replaces the first', await p.locator('.taken').count() === 1 && await reached(p, 'read', 12000) && !(await p.evaluate(() => +document.querySelector('#play').dataset.at > 0))); await p.context().close();
    p = await open({ route: p => p.route(/samples\/index\.json/, async r => { await wait(4000); await r.continue().catch(() => {}); }) }); await wait(1500); await press(p, 'play', 'mouse'); await press(p, 'open-trust', 'mouse'); await wait(6000);
    ok('About stays open while the page finishes behind it, and nothing starts to play', await p.evaluate(() => document.querySelector('#trust').open && document.body.classList.contains('away') && document.body.dataset.view === 'open')); await p.screenshot({ path: SHOTS + 'early-about-after.png' });
    await p.keyboard.press('Escape'); await wait(400); await p.click('#read'); ok('and the opening screen works after it is closed', await reached(p, 'read', 9000) && !p.errs.length, p.errs[0] ?? ''); await p.context().close();
    p = await open({ route: p => p.route(/samples\/index\.json/, async r => { await wait(6000); await r.continue().catch(() => {}); }) }); await wait(1500); await press(p, 'open-own', 'mouse'); await wait(300); await p.keyboard.press('Escape'); await wait(300); await press(p, 'read', 'enter');
    ok('Your own opened and closed before the announcements, then Read instead', await reached(p, 'read', 12000) && !p.errs.length, p.errs[0] ?? ''); await p.context().close();
  },
  // A browser that plays sound only when asked during a press, and never answers otherwise.
  async refused() {
    const strict = () => { const A = window.AudioContext, on = () => navigator.userActivation.isActive && !window.deaf; window.AudioContext = class extends A { constructor(...a) { super(...a); if (!on()) super.suspend(); } resume() { return on() ? super.resume() : new Promise(() => {}); } }; };
    let p = await open({ route: slow(8000), before: strict }); await press(p, 'play', 'mouse'); ok('strict browser: Listen pressed 8 s too early still plays', await reached(p, 'listen', 14000)); await p.context().close();
    p = await open({ route: slow(8000), before: `window.deaf = true; (${strict})()` }); await press(p, 'play', 'mouse'); await p.waitForFunction(() => /one more press/.test(document.querySelector('#sound-state').textContent), null, { timeout: 16000 }).catch(() => {});
    ok('sound refused: the page asks for one more press', await p.evaluate(() => /one more press/.test(document.querySelector('#sound-state').textContent) && document.body.dataset.view === 'open' && document.activeElement.id === 'play')); await p.screenshot({ path: SHOTS + 'early-refused.png' });
    await p.setViewportSize({ width: 390, height: 844 }); await wait(400); ok('the message is on screen on a phone too', await p.evaluate(() => { const r = document.querySelector('#sound-state').getBoundingClientRect(); return r.height > 0 && r.bottom < document.querySelector('.approx').getBoundingClientRect().top && r.bottom < innerHeight; })); await p.screenshot({ path: SHOTS + 'early-refused-390.png' });
    await p.evaluate(() => { window.deaf = false; }); await p.click('#play'); ok('and that press plays', await reached(p, 'listen', 8000) && !(await p.textContent('#sound-state')) && !p.errs.length); await p.context().close();
  },
  async usual() {
    for (const k in IDS) { const p = await open(); await p.waitForFunction(() => document.querySelector('#picker').children.length); await wait(300); ok(`${k}: a usual load shows no loading line`, !(await line(p)) && !(await p.isVisible('#reload'))); await press(p, IDS[k], 'mouse'); ok(`${k}: works`, await reached(p, k, 8000) && !p.errs.length); await p.context().close(); }
  },
};
for (const [k, f] of Object.entries(parts)) if (!only.length || only.includes(k)) { console.log('\n== ' + k); try { await f(); } catch (e) { ok(k + ' ran to the end', false, e.message.split('\n')[0]); } for (const c of b.contexts()) await c.close(); }
await b.close(); console.log(`\n${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
