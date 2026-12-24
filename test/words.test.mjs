import test from 'node:test';
import assert from 'node:assert/strict';
import { liftGroups, verdict, secondOpinion, gaps, phrases, answerLine, manyListens, noiseAlone, notOnSign, wroteNothing } from '../src/ui/words.js';
const w = (word, b, a, h = '', s) => ({ word, before: { lost: b, heardAs: h }, after: { lost: a, heardAs: '' }, second: s && { before: { lost: s[0] }, after: { lost: s[1] } } });

test('sorts words by what the lift did', () => {
  assert.deepEqual(liftGroups([w('a', true, false), w('b', true, true), w('c', false, true), w('d', false, false)]), { back: ['a'], still: ['b'], newly: ['c'] });
});
test('verdict never calls a loss a win', () => {
  const v = (b, s, n) => verdict({ back: Array(b).fill('x'), still: Array(s).fill('x'), newly: Array(n).fill('x') });
  assert.equal(v(3, 2, 0), '3 of 5 lost words came back.');
  assert.equal(v(3, 2, 1), '3 of 5 lost words came back, and 1 went missing.');
  assert.match(v(1, 0, 2), /got worse/);
  assert.match(v(1, 1, 1), /No better/);
  assert.match(v(0, 4, 0), /did not help/);
  assert.match(v(0, 1, 0), /The lost word is still lost/);
  assert.match(v(0, 2, 1), /got worse/);
  assert.match(v(0, 0, 0), /Nothing was lost/);
  assert.match(v(0, 0, 1), /1 word went missing/);
});
test('second opinion says when the models disagree', () => {
  assert.match(secondOpinion([w('a', true, false, '', [true, false])]), /agree on the direction/);
  assert.match(secondOpinion([w('a', true, false, '', [false, true])]), /do not agree/);
  assert.equal(secondOpinion([w('a', true, false)]), null);
});
test('second opinion ignores words it never understood', () => {
  const bad = x => ({ ...x, second: { ...x.second, clear: { lost: true } } });
  const ok = w('a', true, false, '', [true, false]);
  assert.match(secondOpinion([ok, ok, bad(ok)]), /Of the 2 words/);
  assert.match(secondOpinion([ok, bad(ok), bad(ok)]), /cannot check/);
});
test('misheard words are shown as the phrase they became', () => {
  const p = phrases([w('Please', true, true, 'The U.S is'), w('evacuate', true, true, 'activated'), w('by', false, false), w('wardens.', true, true, 'order'), w('Please', true, true, 'They'), w('use', true, true, null)]);
  assert.deepEqual(p.map(x => [x.text, x.lost, x.heardAs, x.count]), [['Please evacuate', true, 'The U.S is activated', 2], ['by', false, '', 1], ['wardens.', true, 'order', 1], ['Please use', true, 'They', 2]]);
});
test('the line about the answer comes from the lost phrase', () => {
  const x = [w('do', false, false), w('not', false, false), w('use', true, true, null), w('the', true, true, 'feel'), w('lifts.', true, true, 'good')];
  assert.equal(answerLine(x, 'Lifts'), 'The announcement said “use the lifts”. Through the simulation, the speech model wrote “feel good”.');
  assert.equal(answerLine(x, 'Stairs'), '');
});
test('repeat listens are reported for the words the answer rests on', () => {
  const x = [w('use', true, true), w('the', true, true), w('lifts.', true, true)];
  const l = { draws: 20, shown: 1, loss: [12, 4, 20], young: [0, 0, 3], middleLoss: 2, middleYoung: 0, nearlyAll: 9 };
  assert.equal(manyListens(x, l, 'Lifts'), 'We played it to the model 20 times each way, with fresh noise every time. This is a typical one. Over all 20, “lifts” was lost 20 times with the hearing loss and 3 times without it. In 9 of them the model caught almost nothing with the hearing loss.');
  assert.match(manyListens(x, l, ''), /2 of 3 words lost with the hearing loss and 0 without/);
  assert.match(manyListens(x, undefined, 'Lifts'), /can come out differently/);
});
test('the noise gets its share of the blame', () => {
  const y = (young, loss) => ({ word: 'x', normal: { lost: young }, before: { lost: loss } });
  assert.equal(noiseAlone([y(true, true), y(false, true), y(false, true)]), 'The noise alone cost 1 word. The simulated hearing loss cost 2 more.');
  assert.match(noiseAlone([y(true, true), y(false, false)]), /the noise did the damage, not the hearing loss/);
  assert.match(noiseAlone([y(true, false), y(true, true)]), /no extra harm/);
  assert.match(noiseAlone([y(false, false)]), /Neither/);
});
test('the sign check marks lost words the sign leaves out, and only those', () => {
  const x = [w('Please', true, true), w('do', false, false), w('not', true, true), w('use', false, false), w('lifts.', true, true)];
  assert.deepEqual(notOnSign(x, 'Do NOT use lifts'), [true, false, false, false, false]);
  assert.deepEqual(notOnSign(x, 'Stairs only'), [true, false, true, false, true]);
  assert.deepEqual(notOnSign(x, 'Please do not use lifts.'), [false, false, false, false, false]);
});
test('neighbouring lost words make one gap', () => {
  assert.deepEqual(gaps([w('to', false, false), w('platform', false, false), w('fifteen', true, true, 'fifty'), w('for', true, true), w('Leeds', false, false)]),
    [{ gap: false, text: 'to platform' }, { gap: true, count: 2, heardAs: 'fifty' }, { gap: false, text: 'Leeds' }]);
});

test('in a quiet place the noise is not blamed', () => {
  const w = (l, y) => ({ word: 'x', start: 0, end: 1, before: { lost: l, heardAs: null }, normal: { lost: y, heardAs: null } });
  assert.doesNotMatch(noiseAlone([w(true, true), w(true, false)], 'quiet'), /noise/i);
  assert.match(noiseAlone([w(true, true), w(true, false)], 'quiet'), /missed 1 word .* cost 1 more/);
});

test('the announcements on the page: the second model\'s counts come from its listens, and the order puts what was caught first', async () => {
  const { readFileSync } = await import('node:fs'), json = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
  const list = json('public/samples/index.json'), all = json('public/explore/index.json').clips, none = [];
  for (const c of list) {
    const x = all.find(a => a.id === c.id), words = json(`public/samples/${c.id}/result.json`).words, s = c.listens.second;
    assert.deepEqual({ loss: s.loss, young: s.young }, x.lost.second, c.id); assert.deepEqual(s.kept, x.kept.second, c.id);
    assert.equal(wroteNothing(c.listens), `In the listen you can hear, Whisper wrote nothing. A second speech model caught ${Math.round(x.kept.second.loss)} in 100 on average.`);
    none.push(words.every(w => w.before.lost && !w.before.heardAs));
  }
  assert.equal(list[0].id, 'ferry2-belongings'); assert.deepEqual(none, [...none].sort()); assert.equal(none.filter(Boolean).length, 3);
  const words = json('public/samples/ferry2-belongings/result.json').words, said = manyListens(words, list[0].listens, 'Personal belongings unattended');
  assert.match(said, /“belongings” was lost 20 times with the hearing loss and 4 times without it/);
  assert.match(said, /it lost “belongings” 17 times with the hearing loss and 10 times without it.*\.$/); console.log(said);
});
