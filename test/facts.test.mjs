// The measured figures live in one file. The page, the README and the submission must all say the same, rounded once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const root = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8'), json = f => JSON.parse(read(f));
const { whisper, second_model: second } = json('evidence/noise-or-hearing/both.json').words_kept_percent;
const W = { young: Math.round(whisper.young), loss: Math.round(whisper.loss) }, T = { young: Math.round(second.young), loss: Math.round(second.loss) };
const docs = ['README.md', 'DEMO.md', ...(existsSync(new URL('docs/submission/', root)) ? readdirSync(new URL('docs/submission/', root)).filter(f => f.endsWith('.md')).map(f => 'docs/submission/' + f) : [])];

test('the page reads the figures from the one file, or its copy', () => {
  assert.match(read('src/ui/trust.js'), /noise-or-hearing\/both\.json/);
  const all = json('public/explore/index.json').all;
  assert.deepEqual([all.whisper, all.second], [whisper, second]);
});
test('no page file has a figure typed in by hand', () => {
  for (const f of ['index.html', 'src/main.js', 'src/ui/trust.js', ...readdirSync(new URL('src/later/', root)).filter(f => f.endsWith('.js')).map(f => 'src/later/' + f)])
    assert.doesNotMatch(read(f), new RegExp(`\\b(${[W.young, W.young + 1, W.loss, T.young, T.loss, T.loss - 1].join('|')}) (in|of every) 100`), f);
});
test('README and submission text agree with it', () => {
  for (const f of docs) for (const p of read(f).split(/\n+/)) if (/27 (real )?announcements/.test(p) && /young hearing/.test(p) && /\d+ (in|of every) 100/.test(p)) {
    assert.match(p, new RegExp(`\\b${W.young}\\b`), `${f} should say ${W.young}`); assert.match(p, new RegExp(`\\b${W.loss}\\b`), `${f} should say ${W.loss}`);
    if (/second (speech )?model|two speech models/i.test(p)) { assert.match(p, new RegExp(`\\b${T.young}\\b`), `${f}: second model ${T.young}`); assert.match(p, new RegExp(`\\b${T.loss}\\b`), `${f}: second model ${T.loss}`); }
    assert.doesNotMatch(p, new RegExp(`\\b(${W.young + 1}|${T.loss - 1})\\b`), f);
  }
  assert.match(read('README.md'), new RegExp(`caught ${W.young} in 100 .* and ${W.loss} in 100`)); assert.match(read('README.md'), new RegExp(`caught ${T.young} and ${T.loss}`));
});
