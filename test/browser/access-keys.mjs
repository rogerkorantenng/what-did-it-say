// Keyboard only, focus, live regions, accessibility tree, own clip. BASE, TEST_OUT as in lib.mjs; CLIP=a sound file.
import { launch, open, shot, log, wait } from './lib.mjs';
const b = await launch();
const before = p => p.addInitScript(() => {
  window.said = [];
  addEventListener('DOMContentLoaded', () => {
    for (const e of document.querySelectorAll('[role=status],[role=alert],[aria-live]')) new MutationObserver(() => { const t = e.innerText.trim(), l = window.said.at(-1); if (t && l !== e.id + ': ' + t) window.said.push(e.id + ': ' + t); }).observe(e, { childList: true, subtree: true, characterData: true, attributes: true });
  });
});
const foc = p => p.evaluate(() => {
  const e = document.activeElement; if (!e || e === document.body) return 'BODY (lost)';
  const s = getComputedStyle(e), r = e.getBoundingClientRect();
  return `${e.tagName}#${e.id}.${e.className} "${(e.innerText || e.name || '').trim().slice(0, 40).replace(/\n/g, '/')}" outline=${s.outlineStyle} ${s.outlineWidth} top=${Math.round(r.top)} bottom=${Math.round(r.bottom)} of ${innerHeight}`;
});
const said = async (p, n) => log('  announced after', n, JSON.stringify(await p.evaluate(() => window.said.splice(0))));
const tabTo = async (p, sel) => { for (let i = 0; i < 90; i++) { if (await p.evaluate(s => document.activeElement?.matches(s), sel)) return i; await p.keyboard.press('Tab'); } log('NEVER REACHED', sel); return -1; };
async function tree(p, n) {
  const c = await p.context().newCDPSession(p), { nodes } = await c.send('Accessibility.getFullAXTree');
  log('\n== tree', n);
  for (const x of nodes) { const r = x.role?.value; if (!x.ignored && ['button', 'link', 'textbox', 'radio', 'group', 'heading', 'mark', 'image', 'img', 'status', 'alert', 'progressbar', 'region'].includes(r)) log(' ', r, (x.properties || []).filter(q => ['level', 'disabled', 'pressed', 'expanded'].includes(q.name)).map(q => q.name + '=' + q.value.value).join(' '), JSON.stringify(x.name?.value || ''), x.description?.value ? 'desc=' + JSON.stringify(x.description.value.slice(0, 120)) : ''); }
}
async function main() {
  const p = await open(b, { before });
  for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); log('tab', i + 1, await foc(p)); }
  await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); });
  await tabTo(p, '#play-before'); await p.evaluate(() => window.said.splice(0)); await p.keyboard.press('Enter'); await wait(p, 2500); await said(p, 'Listen +2.5s');
  await p.waitForSelector('#act:not([hidden]),#reveal:not([hidden])', { timeout: 40000 }); await wait(p, 700); log('after listening', await foc(p)); await said(p, 'end'); await shot(p, 'kb-question');
  await tabTo(p, '.platform'); log('choice', await foc(p)); await shot(p, 'kb-choice'); await p.keyboard.press('Enter'); await wait(p, 900);
  log('after answer', await foc(p)); await said(p, 'answer'); await shot(p, 'kb-reveal');
  for (let i = 0; i < 4; i++) { await p.keyboard.press('Tab'); log(' next', await foc(p)); }
  await tabTo(p, '#hear-young'); await p.keyboard.press('Enter'); await wait(p, 1500); log('hear young', await foc(p)); await said(p, 'Hear young'); await p.keyboard.press('Enter'); await wait(p, 300); await said(p, 'stop');
  await tabTo(p, '#sign'); log('sign', await foc(p)); await shot(p, 'kb-sign'); await p.keyboard.press('Control+A'); await p.keyboard.type('Hello'); await wait(p, 300); await said(p, 'editing sign');
  await tree(p, 'after answer, sign changed');
  log('full wording html', (await p.innerHTML('#full')).slice(0, 500)); log('outline', await p.locator('#full').ariaSnapshot());
  await p.locator('#sign-wrap').screenshot({ path: process.env.TEST_OUT + '/shots/kb-sign-marked.png' });
}
async function own() {
  const p = await open(b, { before }), L = (...a) => log('[own]', ...a);
  await p.setInputFiles('#file', { name: 'bad.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('not sound') }); await wait(p, 900); await said(p, 'own: bad file');
  await p.focus('#file'); await p.setInputFiles('#file', process.env.CLIP); await wait(p, 1500); await said(p, 'own: file');
  L('tabs to go', await tabTo(p, '#go')); await shot(p, 'own-go'); await p.keyboard.press('Enter'); await wait(p, 300); L('running', await foc(p));
  await p.waitForFunction(() => !document.querySelector('#confirm').hidden || document.querySelector('#own-error').textContent, null, { timeout: 90000 }); await wait(p, 400);
  L('after read', await foc(p)); await said(p, 'own: read'); await shot(p, 'own-confirm');
  if (!await p.isVisible('#confirm')) return;
  await tabTo(p, '#typed'); L('typed', await foc(p)); const words = await p.inputValue('#typed');
  await p.keyboard.press('Control+A'); await p.keyboard.press('Delete'); await tabTo(p, '#confirmed'); await p.keyboard.press('Enter'); await wait(p, 300); L('empty wording', await foc(p)); await said(p, 'own: empty');
  await p.keyboard.type(words || 'Hello'); await tabTo(p, '#confirmed'); await p.keyboard.press('Enter'); await wait(p, 300); L('analysing', await foc(p));
  await p.waitForFunction(() => /own announcement/.test(document.querySelector('#who').textContent) || document.querySelector('#own-error').textContent, null, { timeout: 90000 }); await wait(p, 900);
  L('results', await foc(p), await p.textContent('#own-error')); await said(p, 'own: results'); await shot(p, 'own-results');
}
const out = await Promise.allSettled([main(), own()]);
for (const o of out) if (o.reason) log('FAILED', o.reason.message);
await b.close();
