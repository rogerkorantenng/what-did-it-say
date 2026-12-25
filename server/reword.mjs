// POST /api/reword {text, atRisk} -> {act, script, facts, sign, signNote, source} or {error, message, reasons}.
// Claude writes the clearer script. The code in src/facts.js decides whether anyone sees it.
import Anthropic from '@anthropic-ai/sdk';
import { carries, droppedParts, hello, lostFacts, narrower, orderedNow, promised, readOut, sayTwice, sentences, unconditional, unnamed } from '../src/facts.js';
import examples from '../src/announcements.json' with { type: 'json' };
import { MODEL, SCHEMA, SYSTEM, retryNote, userMessage } from './reword-prompt.mjs';
import { MAX_CHARS, Refused, addressOf, limiter, liveIsOn, readBody } from './question.mjs';
import { countWords } from './check.mjs';
import { normalise } from './words.mjs';

const CALL_MS = 18_000, TOTAL_MS = 27_000;
export const SCRIPT_MAX = 100, SIGN_MAX = 52; // the prompt asks for less

export function readInput(body) {
  const text = typeof body?.text === 'string' ? body.text.normalize('NFC').replace(/\s+/g, ' ').trim() : '';
  if (countWords(text || ' ') < 3 || !/\p{L}{2}/u.test(text)) throw new Refused(400, 'no-text', 'Type the announcement first, all of it, as you would say it.');
  if (text.length > MAX_CHARS) throw new Refused(413, 'too-long', `That is over ${MAX_CHARS} characters. Check one announcement at a time.`);
  const list = Array.isArray(body.atRisk) ? body.atRisk.slice(0, 40) : [], said = ` ${normalise(text)} `;
  return { text, atRisk: list.filter((w) => typeof w === 'string' && w.length < 40 && normalise(w) && said.includes(` ${normalise(w)} `)) };
}

/** Everything wrong with a reply, as {code, words, say, where: 'script' | 'sign' | 'facts'}. */
export function check(reply, text) {
  const p = [], bad = (where, code, say = '', words = []) => p.push({ where, code, say, words });
  if (typeof reply?.act !== 'boolean') return [{ where: 'script', code: 'shape', say: '', words: [] }];
  if (!reply.act) return [];
  if (typeof reply.script !== 'string' || !reply.script.trim()) bad('script', 'missing');
  if (typeof reply.sign !== 'string' || !reply.sign.trim()) bad('sign', 'missing');
  if (!Array.isArray(reply.facts) || !reply.facts.length || reply.facts.some((f) => typeof f?.said !== 'string' || typeof f?.now !== 'string')) bad('facts', 'missing');
  if (p.length) return p;
  const { script, sign, facts } = reply, inside = (t, q) => ` ${normalise(t)} `.includes(` ${normalise(q)} `);
  for (const f of facts) {
    if (!normalise(f.said) || !inside(text, f.said)) bad('facts', 'fact-not-said', '', [f.said]);
    else if (inside(script, f.now) && !carries(f.now, f.said)) bad('facts', 'fact-changed', `“${f.said}” would be lost.`, [f.said]);
    else if (!normalise(f.now) || !inside(script, f.now)) bad('facts', 'fact-not-kept', `“${f.said}” would be lost.`, [f.said]);
  }
  for (const x of lostFacts(text, script)) p.push({ ...x, where: 'script' });
  const kept = facts.filter((f) => inside(text, f.said) && inside(script, f.now) && carries(f.now, f.said)).map((f) => f.said);
  for (const s of droppedParts(text, script, kept)) bad('script', 'sentence-lost', `“${s}” would be left out.`, [s]);
  if (narrower(text, script).length) bad('script', 'audience');
  for (const part of orderedNow(text, script)) bad('script', 'order-now', `“${part}” would sound like an order to everyone now.`);
  if (countWords(script) > Math.max(SCRIPT_MAX, 1.7 * countWords(text) + 10)) bad('script', 'long', 'The clearer version came out too long to read out.');
  for (const x of lostFacts(text, sign, { onSign: true })) p.push({ ...x, where: 'sign' });
  if (unconditional(text, sign).length) bad('sign', 'condition', 'The short sign would leave out when, or for whom, it applies.');
  for (const w of unnamed(text, sign)) bad('sign', 'danger', `“${w}” would be missing from the sign.`, [w]);
  if (promised(text, script)) bad('script', 'promise', 'A plan would become a promise.'); if (promised(text, sign)) bad('sign', 'promise', 'A plan would become a promise.');
  if (countWords(sign) > SIGN_MAX) bad('sign', 'sign-long');
  return p;
}

/** The script itself as a sign: said once, without the opening words and without a number's digits. It has already kept every fact. */
export const signFrom = (script) => sentences(readOut(script.split(/\s*\bI repeat:/)[0]).replace(/,? this is for you\./i, '.')).filter((s) => !hello(s)).join(' ');
/** The lines of a sign as one text, each a sentence, so that the checks see where one ends. */
const joined = (l) => l.map((x) => String(x).trim()).filter(Boolean).map((x) => (/[.!?:]$/.test(x) ? x : `${x}.`)).join(' ');

let shared;
const defaultClient = () => (shared ??= new Anthropic()); // reads its key from the environment

/**
 * Two drafts are asked for at once, and the first that passes every check is used, so that nobody waits for a second try.
 * If neither passes, a third is asked for with the reasons. Returns {reply, signProblems, attempts}.
 */
export async function rewordLive(input, client = defaultClient(), outer, log) {
  const settled = new AbortController(), signal = AbortSignal.any([AbortSignal.timeout(TOTAL_MS), settled.signal, ...(outer ? [outer] : [])]), attempts = [];
  const draft = async (before) => {
    const message = await client.messages.create({
      model: MODEL, max_tokens: 5000, // thinking counts towards this
      system: SYSTEM + (before ? retryNote(before.problems) : ''),
      messages: [{ role: 'user', content: userMessage(input, before) }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    }, { timeout: CALL_MS, maxRetries: 1, signal });
    if (message.stop_reason === 'refusal') throw new Refused(502, 'declined', 'The writer declined this announcement. Your own wording is unchanged.');
    let reply = null;
    if (message.stop_reason === 'end_turn') try { reply = JSON.parse(message.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); if (Array.isArray(reply?.sign)) reply.sign = joined(reply.sign); if (Array.isArray(reply?.script)) reply = { ...reply, script: sayTwice(input.text, reply.script, reply.again) }; } catch { /* fails the check */ }
    const a = { reply, problems: check(reply, input.text), usage: message.usage }; attempts.push(a);
    if (a.problems.length) log?.('reword sent back:', a.problems.map((p) => `${p.where}/${p.code}`).join(',')); // codes only
    return a;
  };
  const passed = async (drafts) => { try { return await Promise.any(drafts.map((d) => d.then((a) => { if (a.problems.length || !a.reply?.act) throw new Error('sent back'); return a; }))); } catch { return null; } };
  // A script is what is read out, so it must be sound. If its sign was refused, the script's own sentences are the sign, if they pass the same checks.
  // If they do not, the page shows the full wording and says so.
  const sound = () => attempts.find((a) => a.reply?.act && a.reply.script && a.problems.every((p) => p.where === 'sign'));
  try {
    const first = [draft(), draft()], good = await passed(first); if (good) return { reply: good.reply, signProblems: [], attempts };
    if (!attempts.length) await Promise.any(first).catch((e) => { throw e.errors?.find((x) => x instanceof Refused) ?? e.errors?.[0] ?? e; }); // neither came back: say why
    if (attempts.length && attempts.every((a) => a.reply?.act === false)) return { reply: { act: false }, signProblems: [], attempts }; // both drafts found nothing to act on
    if (!sound()) { const last = await draft(attempts.reduce((a, b) => (b.problems.length < a.problems.length ? b : a))).catch((e) => { if (outer?.aborted) throw e; return null; }); if (last && !last.problems.length && last.reply.act) return { reply: last.reply, signProblems: [], attempts }; }
  } finally { settled.abort(); }
  for (const a of attempts) if (a.reply?.act && a.reply.script && a.problems.every((p) => p.where === 'sign')) { const reply = { ...a.reply, sign: signFrom(a.reply.script) }; if (!check(reply, input.text).length) return { reply, signProblems: [], attempts }; }
  const kept = sound(); if (kept) return { reply: { ...kept.reply, sign: '' }, signProblems: kept.problems, attempts };
  const e = new Refused(502, 'facts', 'The clearer version did not keep every fact, so it is not shown.');
  e.attempts = attempts; e.reasons = [...new Set(attempts.at(-1).problems.filter((p) => p.where !== 'sign').map((p) => p.say).filter(Boolean))].slice(0, 4);
  throw e;
}
const shape = (reply, signProblems, source) => reply.act
  ? { act: true, script: reply.script, facts: reply.facts.every((f) => hello(f.said)) ? reply.facts : reply.facts.filter((f) => !hello(f.said)), sign: reply.sign || null, signNote: signProblems.map((p) => p.say).filter(Boolean)[0] ?? null, source }
  : { act: false, source };

export function makeRewordHandler({ client, saved = examples, env = process.env, limit = limiter(), log = console.error } = {}) {
  return async function handler(req, res) {
    const send = (status, body, headers = {}) => {
      if (res.writableEnded || res.destroyed) return;
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
      res.end(JSON.stringify(body));
    };
    try {
      if (req.method !== 'POST') return send(405, { error: 'method', message: 'Use POST.' }, { Allow: 'POST' });
      if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) throw new Refused(415, 'not-json', 'Send JSON.');
      const input = readInput(await readBody(req)), kept = env.REWORD_SAVED !== 'off' && saved.find((x) => normalise(x.text) === normalise(input.text));
      if (kept?.reply) return send(200, shape(kept.reply, [], 'saved'));
      if (!liveIsOn(env)) throw new Refused(503, 'live-off', 'The writer is not switched on here. The marks on your own wording still stand.');
      const wait = limit(addressOf(req, env));
      if (wait) return send(429, { error: 'too-many', message: `Too many announcements just now. Try again in ${wait} seconds.` }, { 'Retry-After': String(wait) });
      const gone = new AbortController(); res.on?.('close', () => { if (!res.writableEnded) gone.abort(); });
      try { const r = await rewordLive(input, client, gone.signal, log); send(200, shape(r.reply, r.signProblems, 'live')); }
      catch (e) {
        if (gone.signal.aborted) return;
        // Codes only in the log: no visitor text, no headers.
        log('reword failed:', e.code ?? e.name, e.status ?? '', (e.attempts ?? []).flatMap((a) => a.problems.map((p) => p.code)).join(','));
        if (e instanceof Refused) throw e;
        if (e instanceof Anthropic.RateLimitError) throw new Refused(503, 'busy', 'The writer is busy. Try again in a minute.');
        if (e instanceof Anthropic.APIUserAbortError || e instanceof Anthropic.APIConnectionTimeoutError) throw new Refused(504, 'timeout', 'The clearer version took too long to write. Try again.');
        throw new Refused(502, 'unavailable', 'The writer could not be reached. Try again.');
      }
    } catch (e) {
      if (e instanceof Refused) send(e.status, { error: e.code, message: e.message, ...(e.reasons ? { reasons: e.reasons } : {}) });
      else { log('reword route error:', e.name); send(500, { error: 'server', message: 'Something went wrong. Your own wording is unchanged.' }); }
    }
  };
}
