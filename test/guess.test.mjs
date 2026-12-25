import test from 'node:test';
import assert from 'node:assert/strict';
import { howMuch } from '../src/guess.js';
const words = (text, lost) => text.split(' ').map((word) => ({ word, before: { lost: lost.includes(word) } }));
const ferry = words('At no time are you allowed to leave any personal belongings unattended on the ferry', ['At', 'are', 'belongings', 'unattended', 'the', 'ferry']);
test('a typed answer is judged on the words that were lost', () => {
  const A = 'Personal belongings unattended';
  for (const t of ['personal belongings unattended', 'belongings unattended', 'my bags unattended', 'Unattended luggage']) assert.equal(howMuch(t, A, ferry), 'all', t);
  for (const t of ['personal belongings', 'bags', 'unattended children']) assert.equal(howMuch(t, A, ferry), 'some', t);
  for (const t of ['personal', 'personal warnings', 'a ten minute lockdown', 'no idea']) assert.equal(howMuch(t, A, ferry), 'none', t);
});
test('numbers and a lost "not" count', () => {
  const w = words('Go to platform fifteen', ['fifteen']); assert.equal(howMuch('15', 'Platform 15', w), 'all'); assert.equal(howMuch('platform 50', 'Platform 15', w), 'none');
  const n = words('Do not use the lifts', ['not', 'lifts']); assert.equal(howMuch('use the lifts', 'Do not use the lifts', n), 'some'); assert.equal(howMuch('dont use the elevators', 'Do not use the lifts', n), 'all');
});
