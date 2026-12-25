// Everything the finished page must do, as pass or fail. One browser, one page at a time.
//   sh test/browser/make-clips.sh; BASE=http://127.0.0.1:5191/ TEST_OUT=<folder> node test/browser/accept.mjs [part ...]
import { BASE, CLIPS, SHOTS, launch } from './lib.mjs';
import { readFileSync } from 'node:fs';
import { loudness } from '../../src/engine/lift.js';

const only = process.argv.slice(2), b = await launch(['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl-egl', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']);
let bad = 0, good = 0;
const ok = (name, pass, got = '') => { pass ? good++ : bad++; console.log(pass ? 'pass ' : 'FAIL ', name, pass ? '' : '-> ' + (typeof got === 'string' ? got : JSON.stringify(got)).slice(0, 400)); };
const wait = (p, ms) => p.waitForTimeout(ms), get = async f => (await fetch(new URL(f, BASE))).json();
// SIZES=1280x720,390x844 keeps a part to those sizes, so that one part can be shared between several browsers.
const sizes = all => process.env.SIZES ? all.filter(([w, h]) => process.env.SIZES.split(',').includes(`${w}x${h}`)) : all;
const list = await get('/samples/index.json'), first = await get(`/samples/${list[0].id}/result.json`), data = await get('/explore/index.json');
const words = first.words.length, lost = k => first.words.filter(w => w[k].lost).length;

async function page(o = {}) {
  const { w = 1440, h = 900, before, ...ctx } = o, c = await b.newContext({ viewport: { width: w, height: h }, ...ctx }), p = await c.newPage();
  p.errors = []; p.asked = [];
  p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => m.type() === 'error' && p.errors.push(m.text()));
  p.on('request', r => { if (r.method() !== 'GET') p.asked.push({ url: r.url(), body: r.postData() }); });
  await p.addInitScript(() => { // keeps a copy of what goes to the speakers
    const go = AudioNode.prototype.connect; window.__out = []; let sink;
    AudioNode.prototype.connect = function (to, ...r) {
      if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) { if (!sink) { sink = this.context.createScriptProcessor(4096, 1, 1); sink.onaudioprocess = e => window.__out.push(new Float32Array(e.inputBuffer.getChannelData(0))); go.call(sink, to); window.__rate = this.context.sampleRate; } go.call(this, sink); }
      return go.call(this, to, ...r);
    };
  });
  if (before) await before(p);   await p.goto(BASE); await p.waitForFunction(() => !document.querySelector('#play').disabled, null, { timeout: 20000 }); await wait(p, 1500);
  return p;
}
const txt = (p, s) => p.locator(s).first().innerText().catch(() => '(missing)');
const focus = p => p.evaluate(() => { const e = document.activeElement; return !e || e === document.body ? 'LOST' : e.id || e.tagName; });
const heard = async p => { const { a, rate } = await p.evaluate(() => { const a = window.__out.flatMap(x => [...x]); window.__out = []; return { a, rate: window.__rate }; }); const i = a.findIndex(v => v), j = a.findLastIndex(v => v), x = a.slice(i, j + 1); return i < 0 ? null : { lufs: loudness(x, rate), peak: x.reduce((m, v) => Math.max(m, Math.abs(v)), 0), seconds: x.length / rate }; };
const toQuestion = async p => { await p.click('#read'); await p.waitForSelector('#act:not([hidden])', { timeout: 20000 }); await wait(p, 300); };
const layout = async (p, name) => {
  await p.screenshot({ path: `${SHOTS}accept-${name}.png` });
  const r = await p.evaluate(() => {
    const seen = e => { const r = e.getBoundingClientRect(); return e.getClientRects().length && r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.sr,.skip'); };
    const top = document.querySelector('dialog[open]') || document;
    const small = [...top.querySelectorAll('button,input:not([type=radio]):not([type=file]),label.file,label.pick,textarea')].filter(seen).map(e => [e.id || e.textContent.trim().slice(0, 24), Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < 44);
    const cut = [...top.querySelectorAll('h1,h2,h3,p,button,label,span,textarea')].filter(seen).filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map(e => e.id || e.textContent.trim().slice(0, 30));
    return { over: document.documentElement.scrollWidth - innerWidth, small, cut };
  });
  ok(`${name}: no sideways scroll`, r.over <= 0, r.over); ok(`${name}: nothing cut off at the sides`, !r.cut.length, r.cut); ok(`${name}: every control at least 44 px high`, !r.small.length, r.small);
};
// Presses a control the way a mouse does: at its middle, on whatever lies on top there.
const press = async (p, sel, name) => {
  const e = p.locator(sel).first(), r = await e.boundingBox(); if (!r) return ok(`${name}: can be seen`, false);
  const x = r.x + r.width / 2, y = r.y + r.height / 2, top = await p.evaluate(([x, y, s]) => { const t = document.elementFromPoint(x, y), e = document.querySelector(s); return t && (t === e || e.contains(t)) ? '' : t ? t.tagName + '#' + t.id + '.' + t.className : 'nothing'; }, [x, y, sel]);
  ok(`${name}: nothing covers it`, !top, top); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.up(); await wait(p, 700);
};
// An announcement the page has no saved question for, as a visitor's own is.
const unsaved = p => p.route('**/samples/*/result.json', async r => { const j = await (await r.fetch()).json(); j.transcript += ' Thank you.'; await r.fulfill({ json: j }); });
const parts = {
  async mouse() {
    for (const [w, h] of [[1440, 900], [1920, 1080], [390, 844]]) {
      const p = await page({ w, h });
      const top = async where => { for (const o of ['own', 'trust']) { await press(p, '#open-' + o, `${w}, ${where}, ${o}`); ok(`${w}, ${where}: ${o} opens`, await p.locator(`dialog#${o}[open]`).count() === 1); await p.keyboard.press('Escape'); await wait(p, 500); } };
      await top('opening'); await press(p, '#play', `${w}, Listen`); await wait(p, 600); ok(`${w}: Listen starts`, await p.evaluate(() => document.body.dataset.view) === 'play'); await top('playing');
      if (await p.isVisible('#read')) await press(p, '#read', `${w}, Read instead`); await p.waitForSelector('#act:not([hidden])', { timeout: 20000 }); await wait(p, 400); await top('question'); await press(p, '#give-up', `${w}, I couldn't tell`); await wait(p, 3200); await top('comparison');
      for (const k of ['before', 'normal']) await press(p, '#ear-' + k, `${w}, ${k}`); await press(p, '#to-sign', `${w}, to the sign`); await wait(p, 2200); await top('sign'); await press(p, '#restart', `${w}, start again`); ok(`${w}: back at the opening`, await p.evaluate(() => document.body.dataset.view) === 'open'); await p.context().close();
    }
  },
  async sync() {
    const p = await page(); await p.evaluate(() => {
      window.__w = []; const go = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (t, ...r) { window.__t0 = t; window.__c = this.context; return go.call(this, t, ...r); };
      let last; const el = document.querySelector('#play'), loop = () => { if (window.__c && el.dataset.word !== last) { last = el.dataset.word; window.__w.push([+last, window.__c.currentTime - window.__t0]); } requestAnimationFrame(loop); }; loop();
    });
    for (const [k, sel] of [['Listen', '#play'], ['young hearing', '#ear-normal']]) {
      await p.evaluate(() => { window.__w = []; delete document.querySelector('#play').dataset.word; }); await p.click(sel); await wait(p, first.seconds * 1000 + 2500);
      const w = (await p.evaluate(() => window.__w)).filter(x => Number.isFinite(x[0])), late = w.map(([i, t]) => Math.round(1000 * (t - first.words[i].start)));
      ok(`${k}: strokes and sound within 0.15 s of each other`, w.length >= words - 3 && late.every(x => Math.abs(x) <= 150), late); console.log('       milliseconds after the word starts:', late.join(' ')); if (k === 'Listen') { await p.click('#give-up'); await wait(p, 10500); }
    }
    await p.context().close();
  },
  async listen() {
    const p = await page(); await layout(p, 'open'); await heard(p); await p.click('#play'); const told = []; for (let i = 0; i < 8; i++) { await wait(p, 600); const seen = await p.evaluate(() => { if (document.body.dataset.view !== 'play') return []; const show = e => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < .02) return false; } return true; };
      const eye = [...document.querySelectorAll('#words span,#notes span')].filter(show).map(e => e.textContent), ear = [...document.querySelectorAll('#sentence,#live,#cue,[aria-label]')].filter(e => !e.closest('[hidden],[aria-hidden=true],dialog')).map(e => e.textContent + ' ' + (e.getAttribute('aria-label') || '')).filter(t => /belongings|unattended|personal/i.test(t)); return [...eye, ...ear]; }); told.push(...seen); if (i === 4) await p.screenshot({ path: SHOTS + 'accept-playing.png' }); }
    await p.waitForSelector('#act:not([hidden])', { timeout: 30000 }); const a = await heard(p); ok('Listen plays the whole announcement', a && Math.abs(a.seconds - first.seconds) < .6, a); ok('the page says nothing of the wording while it plays', !told.length, told); ok('nothing on the page gives the answer away first', !(await p.evaluate(() => document.querySelector('main').innerText)).includes('words lost'));
    await layout(p, 'question'); ok('focus is on the question', await focus(p) === 'act-h', await focus(p));
    const q = Object.values(JSON.parse(readFileSync(new URL('../../src/page-questions.json', import.meta.url), 'utf8')))[0]; ok('the server is not asked about an announcement of the page', !p.asked.length, p.asked.length);
    ok('three choices', await p.locator('#choices button:not(#give-up)').count() === q.choices?.length, q); await p.locator('#choices button', { hasText: q.answer }).click(); await wait(p, 600);
    ok('right answer is called right', /yes/i.test(await txt(p, '#reveal-h')), await txt(p, '#reveal-h')); ok('focus moves to the result', await focus(p) !== 'LOST');
    ok('hearing-loss count matches the file', (await txt(p, '#loss-count')).includes(`${lost('before')} of ${words}`), await txt(p, '#loss-count')); ok('young count matches the file', (await txt(p, '#young-count')).includes(`${lost('normal')} of ${words}`), await txt(p, '#young-count'));
    await heard(p); await wait(p, 6000); await layout(p, 'compare'); ok('the lost words hold still, and nothing plays by itself', !(await heard(p)) && await p.locator('#ear-before').getAttribute('aria-pressed') === 'true' && await p.locator('#words .sunk').count() === lost('before')); ok('the main button offers young hearing', /young hearing/i.test(await txt(p, '#hear-young')) && !(await p.isVisible('#to-sign')));
    await p.click('#hear-young'); await wait(p, 1500); ok('while it plays, the button says Stop', /stop/i.test(await txt(p, '#ear-normal')), await txt(p, '#ear-normal')); await wait(p, first.seconds * 1000); ok('it plays, and the words rise with it', !!(await heard(p)) && await p.locator('#words .sunk').count() === lost('normal')); ok('then the main button is the sign', await p.isVisible('#to-sign') && !(await p.isVisible('#hear-young'))); const L = {};
    for (const k of ['before', 'normal']) { await p.click('#ear-' + k); await wait(p, first.seconds * 1000 + 1500); L[k] = await heard(p); const s = await p.locator('#sentence').textContent(); ok(`${k}: a screen reader is told which words were lost`, (s.match(/\(lost/g) || []).length === lost(k), s); }
    ok('both versions within 1 dB', L.before && L.normal && Math.abs(L.before.lufs - L.normal.lufs) < 1, L); ok('no peak over 0.9', Math.max(L.before?.peak, L.normal?.peak) <= .905, L);
    await p.click('#ear-before'); await wait(p, 1200); await p.click('#ear-normal'); await wait(p, 900); ok('pressing the other one while a sound plays starts it', await p.locator('#ear-normal').getAttribute('aria-pressed') === 'true' && !!(await heard(p)));
    await p.click('#to-sign'); await p.waitForSelector('#sign-wrap:not([hidden])'); await wait(p, 600); await layout(p, 'sign'); ok('the sign is the saved reply', (await p.inputValue('#sign')) === q.sign, await p.inputValue('#sign'));
    ok('the full wording is always shown', (await p.inputValue('#full')).replace(/\s+/g, ' ').trim() === first.words.map(w => w.word).join(' '), await p.inputValue('#full'));
    await p.fill('#sign', 'Leave personal belongings unattended on the ferry, deck 9.'); await wait(p, 300); const w = await p.locator('#sign-wrap').innerText();
    ok('a missing "no" is flagged', /check/i.test(w) && /no time|allowed/i.test(w.split(/full wording/i).pop()), w); ok('a number nobody said is flagged', /check[^.]*9|9[^.]*did|sign says 9/i.test(w), w); ok('never says a sign is correct', !/correct|all good/i.test(w), w);
    await p.click('#restart'); await wait(p, 1500); ok('start again goes back to the opening', await p.isVisible('#play')); ok('no errors', !p.errors.length, p.errors); await p.context().close();
  },
  async answers() {
    for (const which of ['wrong', 'could not tell']) { const p = await page(); await toQuestion(p); if (which === 'wrong') { ok('someone who reads is not shown the answers', !await p.isVisible('#choices') && !/unattended/i.test(await p.innerText('#act'))); await p.click('#fill .main'); ok('an empty answer is not taken', /Type an answer/.test(await txt(p, '#fill-note')) && await p.isVisible('#act')); await p.fill('#guess', 'personal warnings'); await p.click('#fill .main'); } else await p.click('#give-up'); await wait(p, 700); const h = await txt(p, '#reveal-h'); ok(`${which}: shows the answer, not "yes"`, /unattended/i.test(h) && !/^yes/i.test(h), h); ok(`${which}: no sound for someone who reads`, !(await heard(p))); ok(`${which}: no errors`, !p.errors.length, p.errors); await p.context().close(); }
    const p = await page(); await p.dblclick('#play'); await wait(p, 1500); ok('pressing Listen twice quickly leaves the page usable', await p.isVisible('#play') && !p.errors.length, p.errors); await p.context().close();
  },
  async second() {
    const p = await page(); await toQuestion(p); await p.click('#give-up'); await wait(p, 4200); await p.click('#hear-young'); await wait(p, 300); await p.click('#to-sign'); await wait(p, 2400); await press(p, '#sign-next', 'Another announcement'); await wait(p, 1200); ok('Another announcement brings the next one', await p.isVisible('#play'));
    const last = list.find(c => c.id === 'evacuate-emergency'); await p.evaluate(id => document.querySelector(`#picker [data-id="${id}"]`).click(), last.id); await wait(p, 1200); // the one with nothing to act on
    await p.click('#read'); await p.waitForSelector('#reveal:not([hidden])', { timeout: 20000 }); await wait(p, 4200); const two = await get(`/samples/${last.id}/result.json`);
    ok('its counts match its file', (await txt(p, '#loss-count')).includes(`${two.words.filter(w => w.before.lost).length} of ${two.words.length}`), await txt(p, '#loss-count')); ok('no question: goes to the comparison without an error', !(await p.isVisible('#act')) && !p.errors.length, p.errors); await layout(p, 'second'); await p.click('#hear-young'); await wait(p, 300); await p.click('#to-sign'); await wait(p, 2400); ok('its sign starts as the full wording', (await p.inputValue('#sign')) === two.words.map(w => w.word).join(' '), await p.inputValue('#sign')); await layout(p, 'second-sign'); await p.context().close();
  },
  async pointer() { // a pointer that was already resting there lights no answer; one that moves does, and so does the keyboard; a finger never does
    const lit = p => p.evaluate(() => [...document.querySelectorAll('#choices button')].map(b => getComputedStyle(b).backgroundColor));
    const at = async i => { const p = await page(); await p.click('#play'); await p.waitForSelector('#act:not([hidden])', { timeout: 30000 }); await wait(p, 900); const r = await p.locator('#choices button').nth(i).boundingBox(); await p.context().close(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const [x, y] = await at(0), p = await page(); await p.mouse.move(700, 300); await p.mouse.move(x, y, { steps: 4 }); await p.evaluate(() => document.querySelector('#play').click()); await p.waitForSelector('#act:not([hidden])', { timeout: 30000 }); await wait(p, 900);
    let c = await lit(p); ok('a resting pointer lights no answer', new Set(c).size === 1 && !await p.evaluate(() => document.body.classList.contains('pointing')), c); await layout(p, 'pointer-rest');
    await p.mouse.move(x + 6, y + 3); await wait(p, 500); c = await lit(p); ok('a pointer that moves lights the one under it', c[0] !== c[1] && c[1] === c[2], c);
    await p.mouse.move(700, 200); await wait(p, 400); await p.keyboard.press('Tab'); await wait(p, 300); const f = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return [document.activeElement.className, s.outlineStyle, parseFloat(s.outlineWidth)]; }); ok('the keyboard still shows where it is', /plate/.test(f[0]) && f[1] !== 'none' && f[2] >= 2, f); await p.context().close();
    const m = await page({ w: 390, h: 844, hasTouch: true, isMobile: true }); await m.tap('#play'); await m.waitForSelector('#act:not([hidden])', { timeout: 30000 }); await wait(m, 700); c = await lit(m); ok('on a phone no answer is lit', new Set(c).size === 1, c);
    await m.locator('#give-up').tap(); await m.waitForSelector('#reveal:not([hidden])'); ok('and a tap still answers', true); await m.context().close();
  },
  async signs() { // typed on the real sign: an added "do not", a range, and nothing for the sign as it was
    const p = await page(); await toQuestion(p); await p.click('#give-up'); await wait(p, 1200); await p.click('#hear-young'); await wait(p, 300); await p.click('#to-sign'); await wait(p, 2400); const flags = async t => { if (t) await p.fill('#sign', t); await wait(p, 250); return txt(p, '#sign-flags'); };
    ok('the saved sign raises no check', !(await flags())); await p.click('#sign-edit'); await p.keyboard.type(' Thank you.'); ok('nor with "Thank you." added', !(await flags()) && /Thank you\.$/.test(await p.inputValue('#sign')), await flags());
    const w = await flags('Do not worry about leaving belongings unattended on the ferry.'); ok('an added "do not" is flagged', /the sign says “Do not worry about leaving belongings unattended on the ferry”\. The announcement does not/.test(w), w); await layout(p, 'sign-added-not');
    const g = await flags('Leave personal belongings unattended on the ferry.'); ok('a missing "not" is named in a few words', g.trim() === 'Check: the announcement says “At no time”. The sign does not.', g); await layout(p, 'sign-missing-not'); await p.context().close();
  },
  async tour() { // every announcement, in order, by way of "Another announcement": its question, its counts and its sign match the files
    const saved = Object.values(JSON.parse(readFileSync(new URL('../../server/saved.json', import.meta.url), 'utf8'))).flat();
    for (const [w, h] of sizes([[1440, 900], [1280, 720], [390, 844], [320, 640]])) {
      const p = await page({ w, h });
      for (const [i, c] of list.entries()) {
        const r = await get(`/samples/${c.id}/result.json`), reply = saved.find(s => s.transcript === r.transcript)?.reply, name = `${w} ${c.id}`, none = r.words.every(x => x.before.lost && !x.before.heardAs), blank = `In the listen you can hear, Whisper wrote nothing. A second speech model caught ${Math.round(c.listens.second.kept.loss)} in 100 on average.`;
        ok(`${name}: opens in its turn`, await p.locator('#picker [aria-pressed=true]').getAttribute('data-id') === c.id); ok(`${name}: its own opening line`, !c.line || (await txt(p, '#line')).includes(c.line), await txt(p, '#line'));
        await p.click('#read');
        if (reply?.ask) {
          await p.waitForSelector('#act:not([hidden])', { timeout: 20000 }); await wait(p, 900); ok(`${name}: its saved question`, await txt(p, '#act-h') === reply.question, await txt(p, '#act-h'));
          if (none) ok(`${name}: says that nothing was caught`, /caught nothing/.test(await p.evaluate(() => document.querySelector('#flow').checkVisibility() ? document.querySelector('#flow').textContent : '')) && /caught nothing/.test(await p.locator('#sentence').textContent()));
          if (none) ok(`${name}: with the second model’s count`, (await p.locator('#flow').textContent()).endsWith(blank), await p.locator('#flow').textContent());
          await layout(p, `tour-${w}-${i}-ask`); await p.fill('#guess', reply.answer); await p.click('#fill .main');
        }
        await p.waitForSelector('#reveal:not([hidden])', { timeout: 20000 }); await wait(p, 4600);
        ok(`${name}: the result fits`, reply?.ask ? /^Yes/.test(await txt(p, '#reveal-h')) : /nothing/.test(await txt(p, '#reveal-h')), await txt(p, '#reveal-h'));
        ok(`${name}: its counts match its file`, (await txt(p, '#loss-count')).includes(`${r.words.filter(x => x.before.lost).length} of ${r.words.length}`), await txt(p, '#loss-count')); ok(`${name}: says when Whisper wrote nothing, and only then`, none ? await p.isVisible('#blank') && await txt(p, '#blank') === blank : !(await p.isVisible('#blank'))); await layout(p, `tour-${w}-${i}-compare`);
        await p.click('#hear-young'); await wait(p, 300); await p.click('#to-sign'); await wait(p, 2400);
        ok(`${name}: its sign`, await p.inputValue('#sign') === (reply?.ask ? reply.sign : r.transcript), await p.inputValue('#sign')); await layout(p, `tour-${w}-${i}-sign`);
        if (h >= 700) ok(`${name}: the line about the simulation is on the first screen`, await p.evaluate(() => { const r = document.querySelector('#dock .approx').getBoundingClientRect(); return r.height > 0 && r.bottom <= innerHeight && document.querySelector('main').scrollTop === 0 && scrollY === 0; }));
        await p.click('#sign-next'); await wait(p, 1300);
      }
      ok(`${w}: after the last one, the first comes back`, await p.locator('#picker [aria-pressed=true]').getAttribute('data-id') === list[0].id); ok(`${w}: no errors on the way round`, !p.errors.length, p.errors); await p.context().close();
    }
  },
  // "Check my announcement", from its first press to the paper. The writer is answered here, so that no words are sent out.
  async check() {
    const mine = 'The 9:20 bus to Hull leaves from stand 4. Do not leave bags unattended.';
    const good = { act: true, script: 'Passengers for Hull, this is for you. The 9:20 bus to Hull leaves from stand 4. Do not leave bags unattended. I repeat: the 9:20 bus to Hull leaves from stand 4.', facts: [{ said: 'The 9:20 bus to Hull', now: 'the 9:20 bus to Hull' }, { said: 'stand 4', now: 'stand 4' }, { said: 'Do not leave bags unattended', now: 'Do not leave bags unattended' }], sign: '9:20 bus to Hull: stand 4. Do not leave bags unattended.', signNote: null, source: 'live' };
    for (const [w, h] of sizes([[1440, 900], [1280, 720], [820, 1180], [390, 844], [360, 740], [320, 640], [844, 390]])) {
      const n = `${w}x${h}`, p = await page({ w, h, hasTouch: w < 900, isMobile: w < 900 }), answer = async (body, status = 200, ms = 0) => { await p.unroute('**/api/reword').catch(() => {}); await p.route('**/api/reword', async (r) => { await new Promise((k) => setTimeout(k, ms)); await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }); }); };
      ok(`${n}: the choice is on the first screen`, await p.evaluate(() => { const r = document.querySelector('#open-check').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height >= 44; }));
      await p.click('#open-check'); await wait(p, 900); await layout(p, `check-write-${n}`);
      await p.click('#make'); await wait(p, 200); ok(`${n}: nothing typed gives a message and no script`, /Type the announcement/.test(await txt(p, '#check-error')) && !await p.isVisible('#script'));
      const tries = p.locator('#check [data-example]'), count = await tries.count(); ok(`${n}: four to try`, count === 4, count);
      for (let i = 0; i < count; i++) {
        const t = Date.now(); await tries.nth(i).click(); await p.waitForSelector('#script', { state: 'visible' }); const took = Date.now() - t; await wait(p, 500); if (!i) await layout(p, `check-example-${n}`);
        ok(`${n}: example ${i + 1} is there at once, with counts both ways and the whole result`, /34 to 49 in 100: 19 did better, 2 the same and 6 worse/.test(await txt(p, '#score')) && took < 1500 && await p.locator('#score .big-count').count() === 3, took); ok(`${n}: example ${i + 1} has no "Check:"`, !/Check:/.test(await txt(p, '#script-flags') + await txt(p, '#plate-note')), await txt(p, '#script-flags') + await txt(p, '#plate-note'));
        ok(`${n}: example ${i + 1}: the texts are not cut off`, await p.evaluate(() => ['#script', '#plate'].every((q) => { const e = document.querySelector(q); return e.scrollHeight <= e.clientHeight + 4; })));
        if (!i) { await p.locator('#hear-before').scrollIntoViewIfNeeded(); await p.click('#hear-before'); await wait(p, 1500); ok(`${n}: the before sound plays`, await p.locator('#hear-before').innerText() === 'Stop'); await p.click('#hear-before'); await heard(p); }
        if (await p.locator('#keep').count()) { const mine = await p.inputValue('#plan'); await p.click('#keep'); await wait(p, 200); ok(`${n}: example ${i + 1}: a script heard no better can be put back to the first wording`, (await p.inputValue('#script')).replace(/\s+/g, ' ').trim() === mine.trim() && !await p.locator('#keep').count(), await p.inputValue('#script')); }
        await p.click('#another'); await wait(p, 300);
      }
      await answer(good, 200, 1200); await p.fill('#plan', mine); await p.click('#make'); await wait(p, 400); ok(`${n}: the words are marked while Claude writes`, await p.isVisible('#planned') && /9:20/.test(await txt(p, '#planned'))); await layout(p, `check-busy-${n}`);
      await p.waitForSelector('#script', { state: 'visible' }); await wait(p, 400); await layout(p, `check-done-${n}`); const sent = JSON.parse(p.asked.at(-1).body); ok(`${n}: only the words are sent`, Object.keys(sent).sort().join() === 'atRisk,text' && sent.text === mine, sent);
      ok(`${n}: says what was checked`, /Checked against your wording/.test(await txt(p, '#script-flags')));
      await p.fill('#script', good.script.replaceAll('stand 4', 'stand 14')); await wait(p, 200); ok(`${n}: a changed number is said`, /Check:.*4/.test(await txt(p, '#script-flags')), await txt(p, '#script-flags'));
      await p.fill('#script', ''); await p.fill('#plate', ''); await wait(p, 200); ok(`${n}: empty boxes give nothing to show, print or copy`, await p.isDisabled('#show-sign') && await p.isDisabled('#print-both') && await p.isDisabled('#copy') && /empty/.test(await txt(p, '#script-flags')) && /empty/.test(await txt(p, '#plate-note')));
      await p.fill('#script', good.script); await p.fill('#plate', good.sign); await p.click('#show-sign'); await wait(p, 500); await layout(p, `check-poster-${n}`); ok(`${n}: the sign fills the screen and fits`, await p.evaluate(() => { const r = document.querySelector('#poster .enamel').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > innerWidth * .7; })); await p.click('#put-away'); await wait(p, 300); ok(`${n}: focus comes back`, await focus(p) === 'show-sign', await focus(p));
      const paper = await p.evaluate(() => { let seen = ''; window.print = () => { seen = document.querySelector('#paper').innerText; }; document.querySelector('#print-both').click(); dispatchEvent(new Event('afterprint')); return seen; }); ok(`${n}: the paper has the sign and the script`, paper.replace(/\s+/g, '').includes(good.sign.replace(/\s+/g, '')) && /Read this out/.test(paper), paper); ok(`${n}: the paper is put away`, !await p.locator('#paper').count());
      await p.click('#another'); await wait(p, 300); ok(`${n}: another starts clean`, await p.inputValue('#plan') === '');
      await answer({ error: 'facts', message: 'The clearer version did not keep every fact, so it is not shown.', reasons: ['“4” would be lost.'] }, 502); await p.fill('#plan', mine); await p.click('#make'); await wait(p, 700); await layout(p, `check-refused-${n}`); ok(`${n}: a refusal says why and shows no script`, /did not keep every fact.*“4” would be lost/.test(await txt(p, '#check-error')) && !await p.isVisible('#script'));
      await p.click('#another'); await wait(p, 300); ok(`${n}: the wording is still there to change`, await p.inputValue('#plan') === mine);
      await answer({ act: false, script: '', facts: [], sign: '' }); await p.click('#make'); await wait(p, 700); ok(`${n}: nothing to act on makes no script and no sign`, /nothing, so there is no script/.test(await txt(p, '#check-error')) && !await p.isVisible('#script') && !await p.isVisible('#show-sign'));
      await p.unroute('**/api/reword'); await p.route('**/api/reword', (r) => r.abort()); await p.click('#another'); await wait(p, 300); await p.click('#make'); await wait(p, 700); ok(`${n}: no connection gives a message`, /could not be reached/.test(await txt(p, '#check-error')));
      await p.keyboard.press('Escape'); await wait(p, 600); ok(`${n}: Escape goes back to the ferry`, !await p.locator('dialog[open]').count() && await focus(p) === 'open-check', await focus(p));
      const bad = p.errors.filter((e) => !/502|ERR_FAILED/.test(e)); ok(`${n}: no errors`, !bad.length, bad); await p.context().close();
    }
  },
  async own() {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
    const p = await page({ w, h }); await p.click('#open-own'); await wait(p, 900); await layout(p, 'own'); const before = p.asked.length;
    await p.setInputFiles('#file', CLIPS + 'silent.wav'); await wait(p, 900); if (await p.isEnabled('#go')) await p.click('#go'); await wait(p, 4000); ok('silence gives a message', (await txt(p, '#own-error')).length > 5 || await p.isVisible('#confirm'), await txt(p, '#own-error'));
    await p.setInputFiles('#file', CLIPS + 'notsound.mp3'); await wait(p, 900); ok('a file that is not sound gives a message', (await txt(p, '#own-error')).length > 5);
    await p.setInputFiles('#file', CLIPS + 'ten.wav'); await wait(p, 900); await p.click('#go'); await wait(p, 300); await layout(p, 'own-working'); await p.setInputFiles('#file', CLIPS + 'one.wav'); await wait(p, 6000); ok('changing the clip drops the old reading', !(await p.isVisible('#confirm')));
    await p.setInputFiles('#file', CLIPS + 'ten.wav'); await wait(p, 900); await p.click('#go'); await p.waitForSelector('#confirm:not([hidden])', { timeout: 90000 }); await wait(p, 400); await layout(p, 'own-confirm'); ok('nothing is sent before the wording is confirmed', p.asked.length === before, p.asked);
    await p.fill('#typed', ''); await p.click('#confirmed'); await wait(p, 400); ok('empty wording is refused', (await txt(p, '#own-error')).length > 5 && p.asked.length === before);
    const mine = 'Please evacuate by the nearest exit staircase and obey the fire wardens. Do not use the lifts.'; await p.fill('#typed', mine); await p.click('#confirmed'); await p.waitForFunction(() => !document.querySelector('dialog#own')?.open, null, { timeout: 120000 }); await wait(p, 1500);
    ok('one request, with the confirmed words and no sound', p.asked.length === before + 1 && p.asked.at(-1).body.includes('obey the fire wardens') && p.asked.at(-1).body.length < 20000, p.asked.slice(before).map(x => x.body?.length)); ok('the announcement is ready to hear', await p.isVisible('#play')); ok(`${w}: focus is on Listen`, await p.evaluate(() => document.activeElement?.id === 'play'), await focus(p)); const top = await p.evaluate(() => [scrollY, document.querySelector('main').scrollTop, Math.round(document.querySelector('main').getBoundingClientRect().top)]); ok(`${w}: the page has not jumped`, top.every(v => v === 0), top); await p.screenshot({ path: SHOTS + `accept-own-ready-${w}.png` });
    await p.click('#read'); await p.waitForSelector('#act:not([hidden]),#reveal:not([hidden])', { timeout: 30000 }); if (await p.isVisible('#give-up')) await p.click('#give-up'); await wait(p, 3500); await layout(p, 'own-compare'); await heard(p);
    const L = {}; for (const k of ['before', 'normal']) { await p.click('#ear-' + k); await wait(p, 11500); L[k] = await heard(p); } ok('own clip: both versions within 1 dB', L.before && L.normal && Math.abs(L.before.lufs - L.normal.lufs) < 1, L); ok('own clip: no errors', !p.errors.filter(e => !/decode/i.test(e)).length, p.errors); await p.context().close(); }
  },
  async record() {
    const p = await page(); await p.click('#open-own'); await wait(p, 700); await p.click('#record'); await wait(p, 2500); await layout(p, 'recording'); await heard(p); await p.evaluate(() => document.querySelector('#play').click()); await wait(p, 1200); const h = await heard(p); ok('nothing plays while recording', !h, h); await p.click('#record'); await wait(p, 1500); ok('the recording is ready', /seconds/.test(await p.locator('#own-have').textContent()), await p.locator('#own-have').textContent()); await p.context().close();
  },
  async all() {
    const p = await page(); await p.click('#open-own'); await wait(p, 500); await p.locator('dialog[open] [data-to=all]').click(); await wait(p, 3500); await layout(p, 'all'); const rows = p.locator('#all ol > li'); ok('all 27 are shown', await rows.count() === 27, await rows.count());
    const t = await p.locator('#all').innerText(); ok('overall numbers match the file', ['young', 'loss'].every(k => t.includes(`${Math.round(data.all.whisper[k])} in 100`)), t.slice(0, 300)); ok('the smallest gap is listed too', (await rows.last().innerText()).length > 20);
    await rows.first().locator('button').first().click(); await wait(p, 500); await heard(p); await rows.first().locator('button.hear').click(); await wait(p, 4000); ok('a row can be heard', !!(await heard(p))); ok('a row credits its recording', /CC|Public Domain/.test(await rows.first().innerText())); await layout(p, 'all-open');
    const way = p.locator('dialog[open] [data-to=help]'); if (data.help) { await way.click(); await wait(p, 1200); await layout(p, 'help'); const h = await p.locator('#help').innerText(); ok('every option shows its number', Object.values(data.help.judges.whisper).every(j => h.includes(String(Math.round(j.key_caught)))), h); ok('verdicts are the file’s', Object.values(data.help.verdict).every(v => h.includes(v)), h); ok('says no people took part', /no people/i.test(h)); } else ok('no way in to the key-words screen before there is a result', !(await way.isVisible())); ok('no errors', !p.errors.length, p.errors); await p.context().close();
  },
  async words() {
    const p = await page(); await p.click('#open-trust'); await wait(p, 900); await layout(p, 'trust'); const all = await p.evaluate(() => document.body.textContent.replace(/\s+/g, ' '));
    for (const s of ['71 in 100', '30 in 100', 'approximate simulation', 'not a hearing test', 'processed by hearing aids']) ok(`says "${s}"`, all.toLowerCase().includes(s.toLowerCase())); ok('gives the second model’s 56 and 40', /\b56 in 100\b.*\b40 in 100\b/.test(all));
    for (const r of [/wore hearing aids/i, /72 in 100/, /same drop/i, /most of the (loss|words)/i, /no one with hearing loss has/i, /we have not/i, /nobody has/i, /limitation/i, /feel good/i, /undefined|NaN|null\b/]) ok(`does not say ${r}`, !r.test(all), all.match(r)?.[0]); await p.context().close();
  },
  async zoomed() { // 400% zoom of a 1440 by 900 window: every step can still be reached by scrolling
    const p = await page({ w: 360, h: 225 }), can = async (s, n) => { let e = null; try { await p.click(s, { timeout: 5000 }); } catch (x) { e = x.message.slice(0, 80); } ok(`400% zoom: ${n} can be pressed`, !e, e); };
    await can('#read', 'Read instead'); await p.waitForSelector('#act:not([hidden])'); await wait(p, 1200); await can('#give-up', 'I couldn\'t tell'); await wait(p, 4300); await can('#ear-normal', 'Young hearing'); await can('#to-sign', 'See it written down'); await wait(p, 2400); await can('#sign-next', 'Another announcement'); await p.context().close();
  },
  async reading() { // "Read instead": every word and label is above the panel, none on top of another, and the panel can be reached
    for (const [w, h] of sizes([[1440, 900], [1366, 768], [1280, 720], [1920, 1080], [820, 1180], [390, 844], [390, 664], [360, 740], [320, 640], [844, 390]])) {
      const p = await page({ w, h }); await p.click('#read'); await p.waitForSelector('#act:not([hidden])'); await wait(p, 1500);
      const look = () => p.evaluate(() => { const box = e => e.getBoundingClientRect(), d = box(document.querySelector('#dock')), flat = document.body.classList.contains('flat'), seen = flat ? [document.querySelector('#flow')] : [...document.querySelectorAll('#words .up,#words .sunk,#notes span')];
        const on = flat ? [] : [...document.querySelectorAll('#notes span')].filter(n => { const a = box(n); return [...document.querySelectorAll('#words .up')].some(x => { const b = box(x); return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > (n.className.includes('in') ? 6 : 22); }); }).map(n => n.textContent);
        return { flat, top: Math.min(...seen.map(e => box(e).top)), low: Math.max(...seen.map(e => box(e).bottom)), panel: d.top, end: d.bottom, on, reach: d.bottom <= innerHeight + 1 || (document.scrollingElement.scrollHeight >= d.bottom - 1 && getComputedStyle(document.documentElement).overflowY !== 'hidden') }; });
      const good = r => r.top >= 40 && r.low <= r.panel + 1 && !r.on.length && r.reach; let r = await look(); ok(`${w}x${h}: the words can all be read at the question`, good(r), r); if (w === 390 || w === 1280) await p.screenshot({ path: SHOTS + `accept-read-${w}x${h}.png` });
      await p.click('#give-up'); await wait(p, 4600); r = await look(); ok(`${w}x${h}: and at the comparison`, good(r), r); await p.context().close();
    }
  },
  async unwritten() { // the question writer is off: the visitor is told, and still gets the comparison and the sign
    const p = await page({ before: unsaved }); await p.route('**/api/question', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ question: null, choices: [], answer: null, sign: null, source: 'live', reason: 'live-off' }) })); await p.click('#name', { force: true }).catch(() => {}); await p.evaluate(() => document.querySelector('#restart').click()); await wait(p, 800);
    await p.click('#read'); await p.waitForSelector('#reveal:not([hidden])', { timeout: 20000 }); await wait(p, 600); ok('no question writer: the page says so', /could not write a question/.test(await txt(p, '#reveal-h')), await txt(p, '#reveal-h')); await layout(p, 'unwritten'); await p.context().close();
  },
  async about() {
    const p = await page(); await toQuestion(p); await p.click('#open-trust'); await wait(p, 900); await p.keyboard.press('Escape'); await wait(p, 900); ok('coming back from About returns to the question', await p.isVisible('#act')); await p.click('#give-up'); await wait(p, 4200); await p.click('#open-trust'); await wait(p, 900);
    const n = await p.locator('#trust .asks section').count(); ok('About has its questions', n >= 6, n);
    for (let i = 0; i < n; i++) { const s = p.locator('#trust .asks section').nth(i), b = s.locator('button').first(); if (await b.getAttribute('aria-expanded') !== 'true') await b.click(); await wait(p, 200); const t = (await s.locator('.reply').innerText()).trim(); ok(`About, "${(await b.innerText()).trim().slice(0, 40)}" has an answer`, t.length > 40, t); }
    await p.context().close();
  },
  async keys() {
    const p = await page(), seen = []; for (let i = 0; i < 8; i++) { await p.keyboard.press('Tab'); seen.push(await p.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e); return { id: e.id || e.className || e.tagName, ring: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== 'none' }; })); }
    ok('first Tab is the skip link', /skip/.test(seen[0].id), seen[0]); ok('Listen can be reached', seen.some(x => x.id === 'play'), seen); ok('every stop shows its focus', seen.every(x => x.ring || x.id === 'BODY'), seen.filter(x => !x.ring));
    await p.focus('#read'); await p.keyboard.press('Enter'); await p.waitForSelector('#act:not([hidden])'); await wait(p, 300); await p.keyboard.press('Tab'); ok('Tab goes from the question to the answer box', await p.evaluate(() => document.activeElement.id === 'guess')); await p.keyboard.type('bags'); await p.keyboard.press('Enter'); await wait(p, 900); ok('focus follows to the result', await focus(p) !== 'LOST', await focus(p));
    await p.focus('#hear-young'); await p.keyboard.press('Enter'); await wait(p, 300); ok('focus stays on a button that is there', await focus(p) === 'ear-normal', await focus(p)); await p.focus('#to-sign'); await p.keyboard.press('Enter'); await wait(p, 2500); ok('focus follows to the sign', await focus(p) !== 'LOST', await focus(p));
    await p.focus('#open-own'); await p.keyboard.press('Enter'); await wait(p, 700); ok('focus goes into the opened screen', await p.evaluate(() => !!document.activeElement.closest('dialog[open]'))); await p.keyboard.press('Escape'); await wait(p, 500); ok('Escape closes it and focus comes back', !(await p.locator('dialog[open]').count()) && await focus(p) !== 'LOST', await focus(p));
    const names = await p.evaluate(() => [...document.querySelectorAll('button,textarea,input')].filter(e => !(e.getAttribute('aria-label') || e.textContent.trim() || e.labels?.length || e.getAttribute('aria-labelledby') || e.title)).map(e => e.outerHTML.slice(0, 90))); ok('every control has a name', !names.length, names); await p.context().close();
  },
  async sizes() {
    for (const [w, h] of [[390, 844], [360, 740], [1920, 1080], [720, 450]]) { const p = await page({ w, h, deviceScaleFactor: w < 500 ? 2 : 1 }), n = w + 'x' + h; await layout(p, n + '-open'); const y = await p.evaluate(() => { const r = document.querySelector('#play').getBoundingClientRect(); return r.bottom <= innerHeight + 1; }); ok(`${n}: Listen is on the first screen`, y); await toQuestion(p); await layout(p, n + '-question'); await p.click('#give-up'); await wait(p, 3400); await layout(p, n + '-compare'); await p.click('#hear-young'); await wait(p, 300); await p.click('#to-sign'); await wait(p, 2400); await layout(p, n + '-sign'); if (w < 500) for (const o of ['own', 'trust']) { await p.click('#open-' + o).catch(() => ok(`${n}: ${o} opens`, false)); await wait(p, 800); await layout(p, `${n}-${o}`); await p.keyboard.press('Escape'); await wait(p, 400); } await p.context().close(); }
  },
  async quiet() {
    const p = await page(); await toQuestion(p); await p.click('#give-up'); await wait(p, 1500); await heard(p); await p.click('#hear-young'); await wait(p, 2500); ok('Read instead: young hearing is shown without sound', !(await heard(p)) && await p.locator('#words .sunk').count() === lost('normal')); await p.context().close();
  },
  async still() {
    const p = await page({ reducedMotion: 'reduce' }); await p.click('#read'); await p.waitForSelector('#act:not([hidden])'); await p.click('#give-up'); await wait(p, 5500); const a = await p.screenshot(); await wait(p, 1500); const c = await p.screenshot({ path: SHOTS + 'accept-still.png' }); ok('reduced motion: the picture holds still', a.equals(c)); ok('reduced motion: both versions still offered', await p.isVisible('#ear-normal') && await p.isVisible('#ear-before')); await p.context().close();
  },
  async broken() {
    const p = await page(); await p.context().setOffline(true); await p.reload().catch(() => {}); await p.context().close();
    const c = await b.newContext(), q = await c.newPage(); await q.route('**/samples/index.json', r => r.fulfill({ status: 500, body: '' })); await q.goto(BASE); await wait(q, 5000); ok('samples that do not load give a message', /did not load/i.test(await q.evaluate(() => document.body.innerText))); await c.close();
    const d = await b.newContext(), r = await d.newPage(); await r.route('**/api/question', x => x.abort()); await unsaved(r); await r.goto(BASE); await wait(r, 2500); await r.click('#read'); await r.waitForSelector('#reveal:not([hidden]),#act:not([hidden])', { timeout: 20000 }).catch(() => {}); ok('no question service: still goes on to the comparison', await r.isVisible('#reveal')); await d.close();
    const e = await b.newContext(), v = await e.newPage(); await v.route('**/api/question', () => {}); await v.goto(BASE); await wait(v, 2500);
    for (let i = 0; i < list.length; i++) { const id = list[i].id; await v.evaluate(i => document.querySelectorAll('#picker button')[i].click(), i); await wait(v, 900); await v.click('#read'); const t = Date.now(); await v.waitForSelector('#reveal:not([hidden]),#act:not([hidden])', { timeout: 9000 }).catch(() => {}); ok(`${id}: ready at once with a server that never answers`, Date.now() - t < 1500 && !/could not write/.test(await v.textContent('#reveal-h')), Date.now() - t); } await e.close();
  },
};
for (const [k, f] of Object.entries(parts)) if (!only.length || only.includes(k)) { console.log('\n== ' + k); try { await f(); } catch (e) { ok(k + ' ran to the end', false, e.message.split('\n')[0]); } for (const c of b.contexts()) await c.close(); }
await b.close(); console.log(`\n${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
