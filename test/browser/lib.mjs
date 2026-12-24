// Shared set-up for the browser tests. BASE=http://127.0.0.1:5190/ by default.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const BASE = process.env.BASE || 'http://127.0.0.1:5190/';
// Screenshots, test clips and other output. Set TEST_OUT to put them somewhere else.
export const OUT = path.resolve(process.env.TEST_OUT || fileURLToPath(new URL('./out', import.meta.url))) + '/';
export const SHOTS = OUT + 'shots/', CLIPS = OUT + 'clips/';
fs.mkdirSync(SHOTS, { recursive: true });
const C = process.env.HOME + '/.cache/ms-playwright/';
export const exe = process.env.CHROME || [C + 'chromium-1259/chrome-linux64/chrome', C + 'chromium-1259/chrome-linux/chrome'].find(fs.existsSync);

export const launch = (args = []) => chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...args] });

export async function open(b, { w = 1366, h = 900, tag = '', before, ...ctx } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, ...ctx });
  const p = await c.newPage();
  p.problems = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) p.problems.push(m.text()); });
  p.on('pageerror', e => p.problems.push('PAGEERROR ' + e.message));
  await p.routeWebSocket(/.*/, () => {}); // other people's edits must not reload the page under test
  if (before) await before(p);
  await p.goto(BASE);
  await p.waitForFunction(() => document.querySelector('#who').textContent || /did not load/.test(document.querySelector('#sound-state').textContent), null, { timeout: 20000 });
  p.tag = tag;
  return p;
}
export const openLift = p => p.evaluate(() => { const d = document.querySelector("#treble"); if (d) d.open = true; }); // the treble part is folded away at first
export const shot = (p, name, full = false) => p.screenshot({ path: SHOTS + name + '.png', fullPage: full });
export const log = (...a) => console.log(...a);
export const wait = (p, ms) => p.waitForTimeout(ms);
export const text = (p, s) => p.textContent(s).then(t => t.trim());

// What a visitor can see now.
export const state = p => p.evaluate(() => {
  const t = s => document.querySelector(s)?.textContent.trim(), vis = s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; };
  const f = document.activeElement;
  return {
    shown: ['#gaps', '#act', '#reveal', '#lift', '#lift-result', '#sign-wrap'].filter(vis),
    listen: t('#play-before'), sound: t('#sound-state'), act: t('#act-h'), choices: [...document.querySelectorAll('.platform')].map(x => x.textContent),
    reveal: t('#reveal-h'), sub: t('#reveal-sub'), note: t('#board-note'), lift: t('#do-lift'), liftState: t('#lift-state'), verdict: t('#lift-verdict'), sign: t('#sign'),
    focus: f ? f.tagName + '#' + f.id : null, overflow: document.documentElement.scrollWidth - innerWidth,
  };
});
