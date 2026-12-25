// The route for the clearer wording, with a stand-in for Claude.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readInput, rewordLive, signFrom } from '../server/reword.mjs';
const text = 'The 10:42 train to Leeds leaves from platform 7. Do not use the lifts.', input = readInput({ text, atRisk: ['Leeds', 'not in it'] });
const good = { act: true, script: 'Passengers for Leeds. The 10:42 train to Leeds leaves from platform 7. Do not use the lifts.', facts: [{ said: 'platform 7', now: 'platform 7' }], sign: '10:42 to Leeds: platform 7. Do not use the lifts.' };
const wrong = { ...good, script: good.script.replace('platform 7', 'platform 11') }, badSign = { ...good, sign: '10:42 to Leeds: platform 7. Use the stairs.' };
const say = (reply, ms = 0) => async (_, { signal }) => { await new Promise((r, no) => { const t = setTimeout(r, ms); signal.addEventListener('abort', () => { clearTimeout(t); no(new Error('aborted')); }); }); if (reply instanceof Error) throw reply; return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(reply) }] }; };
const client = (...l) => { let n = 0; const c = { asked: [], messages: { create: (body, o) => { c.asked.push(body); return l[n++](body, o); } } }; return c; };

test('only words of the announcement are passed on as often lost', () => assert.deepEqual(input.atRisk, ['Leeds']));
test('the first sound draft is used without waiting for the other', async () => { const t = Date.now(), r = await rewordLive(input, client(say(good, 5), say(good, 3000))); assert.equal(r.reply.script, good.script); assert.ok(Date.now() - t < 1000); });
test('a draft that changes a fact is passed over', async () => { const r = await rewordLive(input, client(say(wrong, 1), say(good, 20))); assert.equal(r.reply.script, good.script); });
test('if both are refused, a third is asked for with the reasons', async () => { const c = client(say(wrong), say(wrong), say(good)), r = await rewordLive(input, c); assert.equal(r.reply.script, good.script); assert.match(c.asked[2].messages[0].content, /never said/); assert.equal(c.asked.length, 3); });
test('nothing is shown when a fact is lost every time, and it says why', async () => { await assert.rejects(rewordLive(input, client(say(wrong), say(wrong), say(wrong))), (e) => e.code === 'facts' && /11/.test(e.reasons.join())); });
test('when only the sign was refused, the script\'s own sentences are the sign', async () => { const r = await rewordLive(input, client(say(badSign), say(badSign))); assert.equal(r.reply.sign, good.script); assert.deepEqual(r.signProblems, []); });
test('a script too long for a sign is kept, and the sign is left out', async () => {
  const more = ' The next train is at noon.' + ' The cafe near the main door is open and sells hot tea.'.repeat(5), said = readInput({ text: text + more }), r = await rewordLive(said, client(...Array(2).fill(say({ ...badSign, script: good.script + more })))); assert.equal(r.reply.sign, ''); assert.ok(r.signProblems.length);
});
test('a sign may come as lines, and "platform 15, one five" is one number on it', async () => {
  const r = await rewordLive(input, client(say({ ...good, sign: ['10:42 to Leeds: platform 7', 'Do not use the lifts'] }), say(good, 50))); assert.equal(r.reply.sign, '10:42 to Leeds: platform 7. Do not use the lifts.');
  assert.equal(signFrom('Passengers for Leeds, this is for you. Go to platform 15, one five. I repeat: Go to platform 15, one five.'), 'Passengers for Leeds. Go to platform 15.');
});
test('one failed call does not matter if the other comes back', async () => { const r = await rewordLive(input, client(say(new Error('net')), say(good, 10))); assert.equal(r.reply.act, true); });
test('two failed calls give the failure itself', async () => { await assert.rejects(rewordLive(input, client(say(new Error('net')), say(new Error('net')))), /net/); });
test('"nothing to act on" needs both drafts to say so', async () => {
  const none = { act: false, script: '', facts: [], sign: '' }; assert.equal((await rewordLive(input, client(say(none), say(none)))).reply.act, false); assert.equal((await rewordLive(input, client(say(none), say(good, 10)))).reply.act, true);
});
