// The check that a clearer wording has kept every fact: good rewordings pass, and each way of losing or changing a fact is caught.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hello, narrower, onSign, promised, sayTwice, unconditional, unnamed, orderedNow, droppedParts, lostFacts, saidDifferently } from '../src/facts.js';
import { check, readInput } from '../server/reword.mjs';
const codes = (a, b, o) => lostFacts(a, b, o).map((x) => x.code);
const TRAIN = 'The 10:42 train to Leeds will now depart from platform 7. Please do not use the lifts.', ALARM = 'If you hear the alarm, leave by the north exit and do not return until the fire service says so.', SCHOOL = 'Parents must collect children from the gym by 3:30 today.';

test('good rewordings pass', () => {
  for (const [a, b] of [
    [TRAIN, 'Passengers for Leeds, this is for you. Go to platform 7 for the 10:42 train to Leeds. Do not use the lifts. I repeat: go to platform 7. Do not use the lifts.'],
    [ALARM, 'If you hear the alarm, leave by the north exit. Do not come back until the fire service says so. I repeat: leave by the north exit.'],
    [SCHOOL, 'Attention, parents. Collect your children from the gym today. Collect them by half past three.'],
    ['Go to platform 15.', 'Go to platform 15, one five. I repeat: platform fifteen, one five.'],
    ['Unattended bikes may be removed.', 'Bikes left alone may be removed.'],
    ['The shop closes in fifteen minutes. Thank you, and good night to you all.', 'The shop closes in 15 minutes. I repeat: the shop closes in 15 minutes.'],
  ]) assert.deepEqual(lostFacts(a, b), [], b);
});
test('a lost or changed fact is caught', () => {
  for (const [a, b, code] of [
    [TRAIN, 'Go to platform 7 for the train to Leeds. Do not use the lifts.', 'number-lost'], [TRAIN, 'Go to platform 11 for the 10:42 train to Leeds. Do not use the lifts.', 'number-new'],
    [TRAIN, 'Go to platform 7 for the 10:42 train to Leeds. Use the stairs.', 'no-lost'], [TRAIN, 'Go to platform 7 for the 10:42 train to York. Do not use the lifts.', 'name-new'], [TRAIN, 'Go to platform 7 for the 10:42 train. Do not use the lifts.', 'name-lost'],
    ['Go to platform 15.', 'Go to platform 15, five zero.', 'number-new'],
    [ALARM, 'Leave by the north exit. Do not return until the fire service says so.', 'word-lost'], [ALARM, 'If you hear the alarm, leave by the south exit. Do not return until the fire service says so.', 'word-new'],
    [SCHOOL, 'Parents, collect your children by 3:30 today.', 'word-lost'], [SCHOOL, 'Parents, collect your children from the gym by 3:30 tomorrow.', 'word-new'], ['Turn left at the gate.', 'Turn right at the gate.', 'word-lost'],
  ]) assert.ok(codes(a, b).includes(code), `${code}: ${b} gave ${codes(a, b)}`);
});
test('nothing at all is not a rewording, and nothing at all is not an announcement', () => {
  assert.ok(lostFacts(TRAIN, '').length); assert.ok(check({ act: true, script: '', facts: [], sign: '' }, TRAIN).length);
  for (const text of ['', '   ', 'ok', '...', null]) assert.throws(() => readInput({ text }), /Type the announcement first/);
});
test('an instruction left out is caught, unless it is listed as said in other words, and then the person is shown it', () => {
  const a = 'Switch off your machines immediately. Meet at the front gate.', b = 'Turn the power off at once. Meet at the front gate.', f = { said: 'Switch off your machines immediately', now: 'Turn the power off at once' };
  assert.deepEqual(droppedParts(a, 'Meet at the front gate.'), ['Switch off your machines immediately']); assert.deepEqual(droppedParts(a, b, [f.said]), []); assert.deepEqual(saidDifferently([f, { said: 'Meet at the front gate', now: 'Meet at the front gate' }]), [f]);
});
test('Claude cannot claim a fact it did not write', () => {
  const r = { act: true, script: 'Go to platform 7 for the 10:42 train to Leeds. Do not use the lifts.', facts: [{ said: 'platform 7', now: 'platform seven today' }], sign: '10:42 to Leeds: platform 7. Do not use the lifts.' };
  assert.deepEqual(check(r, TRAIN).map((x) => x.code), ['fact-not-kept']); r.facts = [{ said: 'platform 9', now: 'platform 7' }]; assert.deepEqual(check(r, TRAIN).map((x) => x.code), ['fact-not-said']);
});
test('a fact cannot be passed off as something that does not carry it', () => {
  const text = 'There is a flood warning for our street. Avoid the cellar.', r = { act: true, script: 'Attention please. Avoid the cellar.', facts: [{ said: 'There is a flood warning for our street', now: 'Attention please' }, { said: 'Avoid the cellar', now: 'Avoid the cellar' }], sign: 'Flood warning for our street. Avoid the cellar.' };
  assert.deepEqual(check(r, text).filter((x) => x.where !== 'sign').map((x) => x.code), ['fact-changed', 'sentence-lost']);
  assert.deepEqual(check({ ...r, script: 'Flood warning for our street. Avoid the cellar.', facts: [{ said: 'a flood warning for our street', now: 'Flood warning for our street' }, r.facts[1]] }, text), []);
});
test('a sign need not name the people standing in front of it', () => {
  assert.deepEqual(codes('Attention all drivers and cyclists, close the gate.', 'Close the gate.', { onSign: true }), []); assert.deepEqual(codes('Attention all drivers and cyclists, close the gate.', 'Close the gate.'), ['word-lost']);
});
test('a greeting may be kept', () => assert.deepEqual(lostFacts('Good evening. The pool is now open.', 'Good evening. The pool is now open.'), []));
test('a condition is not dropped from the repeat', () => {
  const a = 'If you cannot use the stairs, go to the refuge on level 2. Do not use the lifts.';
  assert.equal(orderedNow(a, 'If you cannot use the stairs, go to the refuge on level 2. Do not use the lifts. I repeat: go to the refuge on level 2.').length, 1);
  assert.deepEqual(orderedNow(a, 'If you cannot use the stairs, go to the refuge on level 2. Do not use the lifts. I repeat: do not use the lifts.'), []);
  assert.deepEqual(orderedNow(a, 'I repeat: if you cannot use the stairs, go to the refuge on level 2.'), []);
  assert.equal(orderedNow('If the bell rings you will be told to put on a helmet.', 'If the bell rings, put on a helmet. I repeat: put on a helmet.').length, 1);
  assert.equal(orderedNow('If the bell rings you will be told to put on a helmet.', 'If the bell rings, you will be told what to do. Put on a helmet. I repeat: if the bell rings, you will be told what to do.').length, 1);
  assert.deepEqual(orderedNow('If the bell rings you will be told to put on a helmet.', 'If the bell rings, you will be told to put on a helmet. I repeat: if the bell rings, you will be told to put on a helmet.'), []);
});
test('a fact is on the sign only with its number, name and "not"', () => {
  const on = (now, sign) => onSign({ said: now, now }, sign);
  assert.ok(on('leaves from track 15, one five', 'Leeds train: track 15.')); assert.ok(!on('track 15', 'Leeds train: track 5.')); assert.ok(!on('the train to Leeds', 'The train leaves from track 5.')); assert.ok(!on('Do not use the lifts', 'Use the lifts.')); assert.ok(!on('track 15', ''));
});
test('the second saying is the first, word for word, and never half of a condition', () => {
  assert.equal(sayTwice('x', ['Attention please.', 'The shop closes in 15 minutes.', 'Then pay at the till.']), 'Attention please. The shop closes in 15 minutes. Then pay at the till. I repeat: The shop closes in 15 minutes. Then pay at the till.');
  assert.ok(/I repeat: Inspector Sands/.test(sayTwice('x', ['Inspector Sands, this is for you.', 'Come to the front desk.'])));
  const long = ['Attention please.', 'Go to the hall.', 'Then ' + 'word '.repeat(45).trim() + '.'];
  assert.ok(sayTwice('Go to the hall.', long, [2, 3]).endsWith('I repeat: Go to the hall.')); assert.ok(!/repeat/.test(sayTwice('During an evacuation, go to the hall.', long, [2])));
});
test('a sign does not turn a condition into an order now', () => {
  const a = 'If there is a gas leak you will hear three whistles. On hearing them, you should walk to the bandstand.';
  assert.ok(unconditional(a, 'Three whistles. Walk to the bandstand.').length); assert.ok(!unconditional(a, 'When you hear three whistles: walk to the bandstand.').length); assert.ok(!unconditional('Go to platform 2.', 'Platform 2.').length);
});
test('the opening does not name a group when the first part is for everyone', () => {
  const a = 'The car park is flooded. Drivers and cyclists, please use the top gate.';
  assert.ok(narrower(a, 'Drivers and cyclists, listen please. The car park is flooded.').length); assert.ok(!narrower(a, 'Attention please. The car park is flooded.').length); assert.ok(!narrower('All drivers and cyclists, use the top gate.', 'Drivers and cyclists, this is for you. Use the top gate.').length);
});
test('a sentence that is part of another is dropped, a plan is not a promise, and a sign names the danger', () => {
  assert.equal(sayTwice('x', ['If you feel cold, ask for a blanket.', 'Ask for a blanket.']), 'If you feel cold, ask for a blanket. I repeat: If you feel cold, ask for a blanket.');
  assert.ok(promised('We expect to open once the ice melts.', 'We will open once the ice melts.')); assert.ok(!promised('We expect to open soon.', 'We expect to open soon.'));
  assert.deepEqual(unnamed('There is an armed man outside. Bolt the gate.', 'Bolt the gate.'), ['armed']); assert.deepEqual(unnamed('Tornado warning. Get indoors.', 'Tornado. Get indoors.'), []);
});

test('"Morning, everyone" is a greeting, not a time', () => {
  const said = 'Morning, everyone. The library shuts at four today.';
  assert.deepEqual(lostFacts(said, 'The library shuts at four today.', { onSign: true }), []);
  assert.notDeepEqual(lostFacts('The library shuts in the morning.', 'The library shuts.'), []);
  assert.equal(sayTwice(said, ['Morning, everyone.', 'The library shuts at four today.']), 'Morning, everyone. The library shuts at four today. I repeat: The library shuts at four today.');
});

test('a greeting before the first sentence hides nothing', () => {
  const a = 'Good afternoon. The gym shuts at four today. Parents picking up from judo should use the back door.', now = 'The gym shuts at four today. Use the back door.';
  assert.deepEqual(narrower(a, `Attention please. Parents picking up from judo, this is for you. ${now}`), ['parent']); assert.deepEqual(narrower(a, `Attention please. ${now}`), []);
  assert.deepEqual(narrower('Hello. Parents, please wait in the hall.', 'Attention please. Parents, wait in the hall.'), []);
  assert.equal(sayTwice('x', ['Hi, all.', 'The gym shuts at four.']), 'Hi, all. The gym shuts at four. I repeat: The gym shuts at four.');
});

test('each line of a sign keeps its own condition', () => {
  const a = 'If you feel sick, tell a steward. If you are under twelve, stay on the lower deck.';
  assert.ok(unconditional(a, 'If you feel sick, tell a steward. Under twelves: stay on the lower deck.').length); assert.deepEqual(unconditional(a, 'If you feel sick, tell a steward. If under twelve, stay on the lower deck.'), []);
  assert.deepEqual(unconditional('The deck is wet. If you feel sick, tell a steward.', 'Deck is wet. If you feel sick, tell a steward.'), []);
});

test('a sign line is held to a condition only if the condition was about it', () => {
  const a = "Swimming is still on for Year Four, but if you haven't handed in the slip, stay with Mrs Okafor.", b = "Use the footbridge, or the lift at the far end if you've got a pushchair.";
  assert.deepEqual(unconditional(a, "Swimming is still on for Year Four. If you haven't handed in the slip, stay with Mrs Okafor."), []); assert.ok(unconditional(a, 'If you swim, swimming is on for Year Four. Stay with Mrs Okafor.').length);
  assert.deepEqual(unconditional(b, 'Use the footbridge. If you have a pushchair, use the lift at the far end.'), []); assert.ok(unconditional(b, 'If in doubt, ask. Use the lift at the far end.').length);
  assert.ok(unconditional('Take the lift if you have bags. If you feel ill, sit down.', 'Take the lift. If you feel ill, sit down.').length);
});
test('a greeting is not a fact, and "I\'ll" is not a name', () => {
  assert.deepEqual(droppedParts("Hi there, folks. Hiya! Hi folks, lovely to see you. The lift is out.", 'The lift is out.'), []); assert.ok(droppedParts('Hi there, the lift is out.', 'Attention please.').length); assert.equal(hello('Over there.'), false); assert.equal(hello('There.'), false);
  assert.deepEqual(lostFacts("Ring me and I'll send the lift.", 'Ring me. I will send the lift.').filter((p) => p.code === 'name-lost'), []);
  assert.deepEqual(lostFacts('Good evening shoppers, the shop closes at nine.', 'Shoppers, the shop closes at nine.'), []); assert.ok(lostFacts('The shop is shut this evening.', 'The shop is shut.').length);
});

test('"you do not need to" may not become "do not"', () => {
  const a = "You don't need to leave unless the voice message plays.", codes = (t) => lostFacts(a, t).map((p) => p.code);
  assert.ok(codes('Do not leave unless the voice message plays.').includes('ban-new')); assert.ok(!codes('You do not need to leave unless the voice message plays.').includes('ban-new'));
  assert.ok(!lostFacts('Do not leave.', 'Do not leave.').length); assert.ok(lostFacts('There is no need to call us.', 'Do not call us.').some((p) => p.code === 'ban-new'));
});
