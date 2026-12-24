// The question screen. STUB=1 answers the question route with a fixed test reply, so the screen can be tested without a saved question.
import { launch, open, shot, state, log, wait } from './lib.mjs';
const b = await launch();
const stub = { 'evacuate-stairs': { question: 'TEST: Which way out?', choices: ['The nearest exit staircase', 'The lifts', 'The main entrance'], answer: 'The nearest exit staircase', ifMissed: 'TEST: sentence about missing it.', sign: 'TEST SIGN\nUse the nearest exit staircase\nDo not use the lifts', source: 'saved' }, 'ferry-lifejackets': { question: 'TEST: Which track?', choices: ['5', '15', '50', '112'], answer: '15', ifMissed: 'TEST: sentence.', sign: 'TRACK 15\nUpper level', source: 'saved' } };
const before = process.env.STUB ? p => p.route('**/api/question', async r => { const t = JSON.parse(r.request().postData()).transcript; r.fulfill({ json: stub[/evacuate/.test(t) ? 'evacuate-stairs' : 'ferry-lifejackets'] }); }) : undefined;
const T = process.env.STUB ? 'stub-' : '';
const run = async (name, f) => { try { log('\n== ' + name); await f(); } catch (e) { log('FAILED', name, e.message.split('\n')[0]); } };
for (const [n, w, h] of [['d', 1366, 900], ['m', 390, 844], ['s', 320, 640]]) for (const i of [1, 2]) await run(`${n} announcement ${i}`, async () => {
  const p = await open(b, { w, h, before }); await p.click(`#picker button:nth-child(${i})`); await wait(p, 700);
  await p.click('#read-gaps'); await wait(p, 1300); await shot(p, `${T}q-${n}-${i}-ask`); let s = await state(p); log(JSON.stringify(s));
  if (!s.choices.length) return log('no question');
  await p.locator('.platform').last().click(); await wait(p, 900); await shot(p, `${T}q-${n}-${i}-wrong`); s = await state(p); log(JSON.stringify(s)); await shot(p, `${T}q-${n}-${i}-full`, true);
  log('picked stay marked', JSON.stringify(await p.$$eval('.platform', x => x.map(y => [y.textContent, y.className, y.disabled, getComputedStyle(y, '::after').content]))));
});
await run('each answer, then the other announcement', async () => {
  const p = await open(b, { before }); await p.click('#read-gaps'); await wait(p, 1300); const n = (await state(p)).choices.length;
  for (let i = 0; i < n; i++) { await p.reload(); await wait(p, 1500); await p.click('#read-gaps'); await wait(p, 1300); await p.locator('.platform').nth(i).click(); await wait(p, 600); const s = await state(p); log(i, s.reveal, '|', s.sub, '|', s.focus); }
  await p.reload(); await wait(p, 1500); await p.click('#read-gaps'); await wait(p, 1300); await p.click('#give-up'); await wait(p, 600); log("couldn't tell", JSON.stringify(await state(p)));
});
await run('question while playing, gaps opened mid-play', async () => {
  const p = await open(b, { before }); await p.click('#play-before'); await wait(p, 1200); await p.click('#read-gaps'); await wait(p, 1200); const s = await state(p); log(JSON.stringify(s));
  if (s.choices.length) { await p.locator('.platform').first().click(); await wait(p, 500); log('answered while playing', JSON.stringify(await state(p))); }
});
await run('switch while playing must not ask or reveal', async () => {
  const p = await open(b, { before }); await p.click('#play-before'); await wait(p, 1200); await p.click('#picker button:nth-child(2)'); await wait(p, 1800); log(JSON.stringify(await state(p)));
});
await run('sound file fails, must not reveal', async () => {
  const p = await open(b, { before: async p => { await before?.(p); await p.route('**/before.*', r => r.abort()); } }); await p.click('#play-before'); await wait(p, 1500); log(JSON.stringify(await state(p)));
});
await run('waiting for a slow question shows something', async () => {
  const p = await open(b, { before: p => p.route('**/api/question', () => {}) }); const nav = []; p.on('framenavigated', () => nav.push(Date.now()));
  await p.click('#read-gaps'); await wait(p, 4000); await shot(p, 'qslow'); log('4 s', JSON.stringify(await state(p))); await wait(p, 28500); log('32.5 s', JSON.stringify(await state(p)), 'reloads', nav.length);
});
await b.close();
