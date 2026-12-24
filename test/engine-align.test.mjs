import test from 'node:test';
import assert from 'node:assert/strict';
import { align, alignDetailed } from '../src/engine/align.js';

const lost = (r, h) => align(r, h).filter((w) => w.lost).map((w) => w.word);
const same = (a, b) => { assert.deepEqual(lost(a, b), [], `${a} | ${b}`); assert.deepEqual(lost(b, a), [], `${b} | ${a}`); };
const differ = (a, b) => { assert.notDeepEqual(lost(a, b), [], `${a} | ${b}`); assert.notDeepEqual(lost(b, a), [], `${b} | ${a}`); };

test('numbers written or spoken are equal', () => {
  for (const [a, b] of [
    ['platform 15', 'platform fifteen'], ['the 10:42 to Leeds', 'the ten forty two to Leeds'], ['the 10:42 to Leeds', 'the ten forty-two to Leeds'],
    ['the 10:42', 'the 1042'], ['the 10.42 train', 'the ten forty two train'], ['at 10:05', 'at ten oh five'], ['at 09:15', 'at nine fifteen'],
    ['at 9:00', "at nine o'clock"], ['at 10:00', 'at ten'], ['the 17:00', 'the seventeen hundred'], ['105 people', 'one hundred and five people'],
    ['1,042 people', 'one thousand and forty two people'], ['2026', 'twenty twenty six'], ['2026', 'two thousand and twenty six'],
    ['flight BA2490', 'flight BA 2490'], ['BA 249', 'BA two four nine'], ['the A40', 'the a forty'], ['3.5 miles', 'three point five miles'],
    ['1st floor', 'first floor'], ['the 21st', 'the twenty first'], ['£5 each', 'five pounds each'], ['50% off', 'fifty percent off'],
    ['coach 1 and 2', 'coach one and two'], ['15 minutes', 'fifteen minutes'], ['three hundred thousand', '300,000'], ['5 thousand', '5000'],
  ]) same(a, b);
});

test('different numbers stay different', () => {
  for (const [a, b] of [['platform 15', 'platform 50'], ['platform fifteen', 'platform fifty'], ['platform 15', 'platform fifty'], ['10:42', 'ten fifty two'],
    ['10:42', '10:52'], ['platform 5', 'platform 9'], ['2nd', '2'], ['first', 'one'], ['£5', '5'], ['5', '5%'], ['1:05', '1:50'], ['3.5', '3'],
    ['platform 1, 5 minutes', 'platform 15 minutes'], ['twenty', 'twelve'], ['one hundred', 'one hundred and one']]) differ(a, b);
});

test('fifteen heard as fifty names the word', () => {
  assert.deepEqual(align('Platform 15 for London', 'platform fifty for London.')[1], { word: '15', lost: true, heardAs: 'fifty' });
  const w = align('the 10:42 to Leeds', 'the ten fifty two to Leeds');
  assert.deepEqual(w.map((x) => x.lost), [false, true, false, false]);
  assert.equal(w[1].heardAs, 'ten fifty two');
});

test('a number that grew is a different number', () => {
  assert.deepEqual(align('platform twenty please', 'platform twenty five please')[1], { word: 'twenty', lost: true, heardAs: 'twenty five' });
  assert.equal(align('platform five please', 'platform twenty five please')[1].heardAs, 'twenty five');
  assert.deepEqual(lost('platform 5', 'platform 5, 5'), []);
});

test('case, punctuation, contractions and spelling do not count', () => {
  for (const [a, b] of [['Please, MIND the gap!', 'please mind the gap'], ["We're sorry", 'we are sorry'], ["it's late", 'It is late'], ["don’t run", 'do not run'],
    ['colour', 'color'], ['we apologise', 'we apologize'], ['life jackets', 'lifejackets'], ['at 5 p.m. today', 'at five pm today'], ['Wi-Fi', 'wifi'],
    ['café', 'cafe'], ['familiarise yourself', 'familiarize yourself']]) same(a, b);
  differ('rise', 'rice');
  assert.equal(align('gap - mind', 'gap mind').length, 2, 'a lone dash is not a word');
});

test('empty and silent output', () => {
  assert.deepEqual(align('mind the gap', ''), ['mind', 'the', 'gap'].map((word) => ({ word, lost: true, heardAs: null })));
  assert.deepEqual(align('mind the gap', '...').map((w) => w.lost), [true, true, true]);
  assert.deepEqual(align('', 'thank you'), []);
  assert.deepEqual(align([], []), []);
});

test('repeated words', () => {
  assert.deepEqual(align('stop stop stop', 'stop stop').filter((w) => w.lost).length, 1);
  assert.deepEqual(align('the train at the platform', 'the platform').filter((w) => !w.lost).map((w) => w.word).at(-1), 'platform');
  const w = align('mind the gap please mind the gap', 'mind the cap please mind the gap');
  assert.deepEqual(w.map((x) => x.lost), [false, false, true, false, false, false, false]);
  assert.equal(w[2].heardAs, 'cap');
  assert.deepEqual(lost('mind the gap', 'mind the gap mind the gap mind the gap'), []);
});

test('insertions never make a heard word lost', () => {
  const r = alignDetailed('this train is late', 'uh this train is very late');
  assert.deepEqual(r.words.map((w) => w.lost), [false, false, false, false]);
  assert.deepEqual(r.extra, [{ before: 0, word: 'uh' }, { before: 3, word: 'very' }]);
});

test('extra words beside a misheard word are what was heard', () => {
  assert.equal(align('calling at Didcot next', 'calling at did cut next')[2].heardAs, 'did cut');
  assert.equal(align('go to Reading now', 'go to red ding now')[2].heardAs, 'red ding');
});

test('deletions have no heardAs', () => {
  assert.deepEqual(align('please stand clear of the doors', 'please stand of the doors')[2], { word: 'clear', lost: true, heardAs: null });
});

test('property: a text always matches itself, and lost + kept = words', () => {
  const pool = 'platform 15 fifty 10:42 the the to too five one hundred and Leeds, stop. stop A40 £3.50 first 2nd oh'.split(' ');
  let s = 7; const rnd = (k) => (s = (s * 1103515245 + 12345) % 2147483648) % k;
  for (let i = 0; i < 300; i++) {
    const a = Array.from({ length: 1 + rnd(14) }, () => pool[rnd(pool.length)]), b = Array.from({ length: rnd(14) }, () => pool[rnd(pool.length)]);
    assert.deepEqual(lost(a, a), []);
    const w = align(a, b);
    assert.equal(w.length, a.length);
    for (const x of w) if (!x.lost) assert.equal(x.heardAs, null);
  }
});
