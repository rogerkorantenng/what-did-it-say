import assert from 'node:assert/strict';
import { test } from 'node:test';
import { missingFromSign, refusal } from '../src/sign.js';
import { readFileSync } from 'node:fs';
import { getQuestion } from '../src/question.js';

const miss = (said, sign, want = {}) => assert.deepEqual(missingFromSign(said, sign), { numbers: [], negatives: [], added: [], refused: [], ...want }, `${said} -> ${sign}`);

test('numbers in digits and in words are the same number', () => {
  miss('Platform fifteen for the ten forty two.', 'Platform 15. 10:42.');
  miss('Platform 15.', 'Go to platform fifteen');
  miss('Platform fifteen for the ten forty two.', 'Platform 5. 10:42.', { numbers: ['fifteen'], added: ['5'] });
  miss('Flight one sixty four, gate twelve.', 'Flight 164, gate 12');
  miss('Flight one six four.', 'Flight 164');
  miss('It holds 1,200 people.', '1200 people');
  miss('Seven or more short blasts.', 'Short blasts', { numbers: ['Seven'] });
});

test('times', () => {
  miss('The train leaves at quarter to eleven.', 'Train 10:45');
  miss('The bar closes at ten.', 'Bar closes 10:00');
  miss('The bar closes at ten.', 'Bar closes 10 pm');
  miss('The bar closes at noon.', 'Bar closes 12:00');
  miss('The bar closes at midnight.', 'Bar closes at noon', { numbers: ['midnight'], added: ['noon'] });
  miss('Leaves at half past eight.', 'Leaves 8:15', { numbers: ['half past eight'], added: ['8:15'] });
});

test('a track number is not covered by the minutes of a time', () => {
  miss('5:14 train to Stamford. Track 14.', '5:14 to Stamford', { numbers: ['14'] });
  miss('5:14 train to Stamford. Track 15.', '5:14 to Stamford, track 15');
  miss('5:14 train to Stamford. Track 15.', '', { numbers: ['5:14', '15'] });
  miss('Platform ten.', '10:00', { numbers: ['ten'], added: ['10:00'] });
});

test('"one" counts only as a number', () => {
  miss('Go to platform one.', 'Go to the platform', { numbers: ['one'] });
  miss('One bag per person.', 'Bags', { numbers: ['One'] });
  miss('Ask one of the crew. If you are not already in one, wait.', 'Ask the crew');
  miss('Two people in the lift at any one time.', 'Two people in the lift');
  miss('Go to the assembly station.', 'Go to an assembly station if not in one');
});

test('every way of saying no', () => {
  for (const said of ['Do not use the lifts.', 'Don’t use the lifts.', 'You must not use the lifts.', 'Never use the lifts.', 'At no time use the lifts.']) {
    const clause = said.slice(0, -1);
    miss(said, 'Do not use the lifts');
    miss(said, "Don't use lifts");
    miss(said, 'No lifts');
    miss(said, 'Use the lifts', { negatives: [clause] });
    miss(said, '', { negatives: [clause] });
  }
  miss('No smoking on board.', 'Smoking on board', { negatives: ['No smoking on board'] });
  miss('Smoking is not permitted on board.', 'No smoking');
  miss('Smoking is not allowed.', 'Smoking area', { negatives: ['Smoking is not allowed'] });
  miss('Do not use the lifts.', 'Do not run', { negatives: ['Do not use the lifts'], refused: ['Do not run'] });
});

test('a visitor deletes "not"', () => {
  const said = 'Please evacuate by the stairs. Please do not use the lifts.';
  miss(said, 'Evacuate by the stairs. Do not use the lifts.');
  miss(said, 'Evacuate by the stairs. Do use the lifts.', { negatives: ['Please do not use the lifts'] });
});

test('conditions are not orders, and an order after a condition still counts', () => {
  miss('Go to the station if you are not already there.', 'Go to the station');
  miss('If you do not have a ticket, see the crew.', 'Tickets from the crew');
  miss('If the alarm sounds do not use the lifts.', 'Alarm: use the lifts', { negatives: ['If the alarm sounds do not use the lifts'] });
});

test('an empty announcement, an empty sign and the full wording', () => {
  miss('', '');
  miss(undefined, undefined);
  const said = 'The 5:22 to New Haven leaves from track twenty at any one time. Do not run, and never leave bags. If you are not ready, wait until ten.';
  miss(said, said);
  miss(said, ' ', { numbers: ['5:22', 'twenty', 'ten'], negatives: ['Do not run', 'never leave bags'] });
});

test('own recording: nothing is asked for until the visitor confirms the wording', async () => {
  const els = {}, sent = [], jobs = [], shown = [];
  const el = (id) => (els[id] ??= { id, value: '', textContent: '', hidden: true, disabled: false, focus() {}, scrollIntoView() {}, removeAttribute() {}, querySelector: () => ({}), classList: { add() {}, remove() {} } });
  const was = { document: globalThis.document, Worker: globalThis.Worker, fetch: globalThis.fetch, FormData: globalThis.FormData, OfflineAudioContext: globalThis.OfflineAudioContext, AudioContext: globalThis.AudioContext };
  const sound = { numberOfChannels: 1, length: 32000, sampleRate: 16000, duration: 2, getChannelData: () => new Float32Array(32000).fill(0.1), copyFromChannel(a) { a.fill(0.1); } };
  class Audio { constructor() { this.destination = {}; this.sampleRate = 16000; } async decodeAudioData() { return sound; } createBufferSource() { return { connect() {}, start() {} }; } async startRendering() { return sound; } async close() {} }
  const result = (transcript) => ({ transcript, transcriptSource: 'confirmed', words: transcript.split(' ').map((word) => ({ word, before: { lost: true, heardAs: null } })) });
  Object.assign(globalThis, {
    document: { getElementById: el }, OfflineAudioContext: Audio, AudioContext: Audio,
    FormData: class { get() { return 'moderate'; } },
    fetch: async (url, o) => { sent.push({ url, body: JSON.parse(o.body) }); return { ok: true, json: async () => ({ question: null }) }; },
    Worker: class { terminate() {} postMessage(m) { jobs.push(m.type); queueMicrotask(() => this.onmessage({ data: m.type === 'transcribe' ? { type: 'transcribed', text: 'Platform five' } : { type: 'done', result: result(m.transcript), audio: {} } })); } },
  });
  try {
    const { mountOwn } = await import('../src/ui/own.js');
    // what show() in src/main.js does with a result
    mountOwn(async (item) => { shown.push(item); await getQuestion(item.result); });
    const event = { preventDefault() {} };
    await el('file').onchange({ target: { files: [new File([new Uint8Array(100)], 'a.wav')] } });
    await new Promise((r) => setTimeout(r, 20));
    await el('own-form').onsubmit(event);
    assert.deepEqual(jobs, ['transcribe'], els['own-error'].textContent);
    assert.equal(el('typed').value, 'Platform five');
    assert.equal(sent.length + shown.length, 0, 'asked before confirming');
    el('typed').value = '  ';
    await el('confirm').onsubmit(event);
    assert.equal(sent.length + shown.length + jobs.length, 1, 'empty wording went through');
    el('typed').value = 'Platform fifteen';
    await el('confirm').onsubmit(event);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].body.transcript, 'Platform fifteen');
    // and the client refuses a speech model's guess whoever calls it
    assert.equal((await getQuestion({ ...result('Platform five'), transcriptSource: 'model' })).reason, 'unconfirmed');
    assert.equal(sent.length, 1);
  } finally { for (const [k, v] of Object.entries(was)) if (v === undefined) delete globalThis[k]; else globalThis[k] = v; }
});

const ferry = 'At no time are you allowed to leave any personal belongings unattended on the ferry.';
test('a "do not" that only the sign has', () => {
  miss(ferry, 'Do not worry about leaving belongings unattended on the ferry.', { refused: ['Do not worry about leaving belongings unattended on the ferry'] });
  for (const c of ['You do not need to watch your belongings on the ferry', 'No smoking on the ferry']) miss(ferry, `Do not leave belongings. ${c}.`, { refused: [c] });
  miss('Please remain seated.', 'Do not remain seated.', { refused: ['Do not remain seated'] });
  miss('Evacuate by the stairs. Do not use the lifts.', 'Do not use the stairs. Do not use the lifts.', { refused: ['Do not use the stairs'] });
  miss('Stay off the stairways while docking.', 'Do not stay off the stairways.', { refused: ['Do not stay off the stairways'] });
});

test('another fair way to say the same no is left alone', () => {
  for (const s of ['Do not leave belongings unattended.', 'Never leave belongings on the ferry', 'No unattended belongings', 'No bags unattended', 'Do not leave bags unattended', 'No personal belongings left unattended', 'Belongings must not be left unattended', "Don't abandon belongings", 'Do not leave personal belongings unattended on the ferry. Thank you.']) miss(ferry, s);
  miss('Stay off the stairways while docking.', 'Do not use the stairways');
  miss('Stay off the stairways while docking.', 'No standing on stairways', {});
  miss('Do not use the lifts.', 'Do not take the lifts');
  miss('Smoking is not permitted on board.', 'No smoking on board');
  miss('If you do not have a ticket, see the crew.', 'No ticket? See the crew');
});

test('a range is the same in words and in digits', () => {
  for (const s of ['Boarding in 40-60 minutes', 'Boarding in 40\u201360 minutes', 'Boarding in 40 to 60 minutes', 'Boarding in forty to sixty minutes']) miss('Boarding starts in forty to sixty minutes.', s);
  miss('Boarding starts in 40-60 minutes.', 'Boarding in forty to sixty minutes');
  miss('Boarding starts in forty to sixty minutes.', 'Boarding in 40-50 minutes', { numbers: ['sixty'], added: ['50'] });
  miss('Boarding starts in forty to sixty minutes.', 'Boarding soon', { numbers: ['forty', 'sixty'] });
  miss('Wait ten to twelve minutes.', 'Wait 10-12 minutes');
  miss('The train leaves at ten to six.', 'Train 5:50');
});

test('the saved signs raise no new warning', () => {
  const replies = Object.values(JSON.parse(readFileSync(new URL('../server/saved.json', import.meta.url), 'utf8'))).flat().filter((s) => s.reply.ask);
  assert.ok(replies.length >= 9);
  for (const { transcript, reply } of replies) for (const s of [reply.sign, `${reply.sign.replace(/\.$/, '')}. Thank you.`, transcript]) assert.deepEqual(missingFromSign(transcript, s).refused, [], s);
  assert.deepEqual(missingFromSign(ferry, 'Do not leave personal belongings unattended on the ferry. Thank you.'), { numbers: [], negatives: [], added: [], refused: [] });
});

test('a missing "no" is named in a few words', () => {
  for (const [clause, words] of [[ferry.slice(0, -1), 'At no time'], ['Please do not use the lifts', 'do not use the lifts'], ['We operate a no smoking policy on board', 'no smoking'], ['Smoking is not permitted on board', 'is not permitted'], ['Don’t run', 'Don’t run'],
    ['If the alarm sounds do not use the lifts', 'do not use the lifts'], ['Please do not be alarmed', 'do not be alarmed'], ['never leave bags', 'never leave']]) assert.equal(refusal(clause), words);
  assert.equal(refusal('Never leave bags on deck', 'Never leave children alone'), 'Never leave bags on deck'); // true whatever else the sign says
});

test('fair rewordings raise no check, and wrong signs do', () => {
  const sets = ['', '-2', '-3', '-4'].map((n) => JSON.parse(readFileSync(new URL(`./sign-wordings${n}.json`, import.meta.url), 'utf8'))), problems = [], every = (k) => sets.flatMap((s) => Object.entries(s[k])), good = every('good'), bad = every('bad');
  const raised = (said, sign) => Object.values(missingFromSign(said, sign)).flat();
  for (const [said, signs] of good) for (const sign of [said, ...signs]) if (raised(said, sign).length) problems.push(`FALSE ALARM ${sign} -> ${JSON.stringify(missingFromSign(said, sign))}`);
  for (const [said, signs] of bad) for (const sign of signs) if (!raised(said, sign).length) problems.push(`MISSED ${sign} (${said})`);
  assert.ok(good.flatMap(([, l]) => l).length >= 200);
  assert.deepEqual(problems, []);
});
