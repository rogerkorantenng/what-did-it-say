// POST /api/question. Used by server/index.mjs, the vite middleware and the Vercel function.
import { createHash } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import savedReplies from './saved.json' with { type: 'json' };
import { check } from './check.mjs';
import { MODEL, SCHEMA, SYSTEM, retryNote, userMessage } from './prompt.mjs';
import { contains, isNumber, normalise, tokens } from './words.mjs';

export const MAX_CHARS = 600;
const MAX_BODY = 32_000, MAX_WORDS = 200;
const CALL_MS = 12_000, TOTAL_MS = 25_000;
const PER_ADDRESS = 8, EVERYONE = 60, WINDOW_MS = 60_000;

export class Refused extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

/** Check and trim what the browser sent. */
export function readInput(body) {
  const t = typeof body?.transcript === 'string' ? body.transcript.normalize('NFC').replace(/\s+/g, ' ').trim() : '';
  if (!t) throw new Refused(400, 'no-transcript', 'Send the announcement as "transcript".');
  if (t.length > MAX_CHARS) throw new Refused(413, 'too-long', `That announcement is over ${MAX_CHARS} characters, so no question was written.`);
  const list = body.words ?? [];
  if (!Array.isArray(list) || list.length > MAX_WORDS) throw new Refused(400, 'bad-words', '"words" must be a list.');
  const words = list
    .filter((w) => typeof w?.word === 'string' && w.word.length <= 60 && contains(t, w.word))
    .map((w) => ({ word: w.word, lost: w.lost === true, heardAs: typeof w.heardAs === 'string' && w.heardAs.trim() ? w.heardAs.slice(0, 80) : null }));
  return { transcript: t, words, prepared: body.prepared === true };
}

const NOTES = {
  'nothing-to-act-on': 'There is nothing to act on in this one, so there is no question.',
  'live-off': 'Live question writing is off here, and there is no saved question for this announcement.',
};
const none = (reason, source = null) => ({ question: null, choices: [], answer: null, sign: null, source, reason, message: NOTES[reason] });
// The model tends to list the right answer first. Numbers go in order; anything else in an
// order that depends only on the words, so the same question always looks the same.
const scramble = (s) => createHash('sha256').update(s).digest('hex');
export const inOrder = (choices) => {
  const n = choices.map((c) => tokens(c));
  const by = n.every((t) => t.length && t.every(isNumber)) ? (c) => tokens(c).map((t) => t.padStart(6, '0')).join() : (c) => scramble(choices.length + c);
  return [...choices].sort((a, b) => (by(a) < by(b) ? -1 : 1));
};
const shape = (r, source) => r.ask
  ? { question: r.question, choices: inOrder(r.choices), answer: r.answer, sign: r.sign, source }
  : none('nothing-to-act-on', source);

const lostSet = (words) => new Set(words.filter((w) => w.lost).map((w) => normalise(w.word)));

/** A saved reply for this announcement: the one whose lost words are closest. */
export function findSaved(input, saved = savedReplies) {
  const key = normalise(input.transcript);
  const options = Object.hasOwn(saved, key) ? saved[key] : [];
  const now = lostSet(input.words);
  const distance = (e) => { const then = lostSet(e.words); return [...now].filter((w) => !then.has(w)).length + [...then].filter((w) => !now.has(w)).length; };
  return options.filter((e) => !check(e.reply, input.transcript, e.words).length)
    .sort((a, b) => distance(a) - distance(b))[0]?.reply ?? null;
}

export const liveIsOn = (env = process.env) => env.QUESTION_MODE !== 'saved' && Boolean(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN);

let shared;
const defaultClient = () => (shared ??= new Anthropic()); // reads its key from the environment

/** Ask the model, check the reply, retry once. Returns {reply, attempts}. */
export async function askLive(input, client = defaultClient(), outer) {
  const signal = AbortSignal.any([AbortSignal.timeout(TOTAL_MS), ...(outer ? [outer] : [])]);
  const attempts = [];
  for (let n = 0; n < 2; n++) {
    const message = await client.messages.create({
      model: MODEL,
      max_tokens: 4000, // thinking counts towards this
      system: SYSTEM + (n ? retryNote(attempts[0].problems) : ''),
      messages: [{ role: 'user', content: userMessage(input) }],
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    }, { timeout: CALL_MS, maxRetries: 1, signal });
    let reply = null, problems;
    if (message.stop_reason === 'refusal') throw new Refused(502, 'declined', 'The question writer declined this announcement.');
    if (message.stop_reason !== 'end_turn') problems = [{ code: 'stopped', detail: String(message.stop_reason) }];
    else {
      try { reply = JSON.parse(message.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); } catch { /* fails the check */ }
      problems = check(reply, input.transcript, input.words);
    }
    attempts.push({ reply, problems });
    if (!problems.length) return { reply, attempts };
  }
  // A sound question is kept when only the short sign was refused: the page then starts the sign from the full wording.
  const kept = attempts.find((a) => a.reply?.ask && a.problems.length && a.problems.every((p) => p.code.startsWith('sign-')));
  if (kept) return { reply: { ...kept.reply, sign: null }, attempts };
  const e = new Refused(502, 'failed-checks', 'The question that came back did not match the announcement, so it is not shown.');
  e.attempts = attempts;
  throw e;
}

/** Sliding one-minute limit, held in memory (so per server process). */
export function limiter({ each = PER_ADDRESS, all = EVERYONE, windowMs = WINDOW_MS, now = Date.now } = {}) {
  const seen = new Map();
  let everyone = [];
  return (address) => {
    const t = now(), fresh = (l) => l.filter((x) => t - x < windowMs);
    everyone = fresh(everyone);
    if (seen.size > 5000) for (const [k, l] of seen) if (!fresh(l).length) seen.delete(k);
    const mine = fresh(seen.get(address) ?? []);
    const wait = mine.length >= each ? mine[0] : everyone.length >= all ? everyone[0] : null;
    if (wait !== null) { seen.set(address, mine); return Math.max(1, Math.ceil((windowMs - (t - wait)) / 1000)); }
    mine.push(t); everyone.push(t); seen.set(address, mine);
    return 0;
  };
}

// Forwarded addresses can be made up by the sender, so they count only behind a known proxy.
export function addressOf(req, env) {
  if (env.VERCEL || env.TRUST_PROXY === '1') {
    const f = req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1).trim();
    if (f) return String(f);
  }
  return req.socket?.remoteAddress ?? 'unknown';
}

export async function readBody(req) {
  let b;
  try { b = req.body; } catch { throw new Refused(400, 'bad-json', 'Send JSON.'); } // Vercel's body getter throws on bad JSON
  if (b !== undefined) {
    if (typeof b !== 'string' && !Buffer.isBuffer(b)) return b;
    return parse(String(b));
  }
  let size = 0; const parts = [];
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw new Refused(413, 'too-long', 'That request is too large.');
    parts.push(c);
  }
  return parse(Buffer.concat(parts).toString('utf8'));
}
const parse = (s) => { try { return JSON.parse(s); } catch { throw new Refused(400, 'bad-json', 'Send JSON.'); } };

export function makeHandler({ client, saved = savedReplies, env = process.env, limit = limiter(), log = console.error } = {}) {
  return async function handler(req, res) {
    const send = (status, body, headers = {}) => {
      if (res.writableEnded || res.destroyed) return;
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
      res.end(JSON.stringify(body));
    };
    try {
      if (req.method !== 'POST') { send(405, { error: 'method', message: 'Use POST.' }, { Allow: 'POST' }); return; }
      if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) throw new Refused(415, 'not-json', 'Send JSON.');
      const input = readInput(await readBody(req));
      const kept = findSaved(input, saved);
      // The page's own announcements always get their saved reply. The live model is for visitors' own clips.
      if (kept && (input.prepared || !liveIsOn(env))) return send(200, shape(kept, 'saved'));
      if (!liveIsOn(env)) return send(200, none('live-off'));

      const wait = limit(addressOf(req, env));
      if (wait) {
        if (kept) return send(200, shape(kept, 'saved'));
        return send(429, { error: 'too-many', message: `Too many questions just now. Try again in ${wait} seconds.` }, { 'Retry-After': String(wait) });
      }
      const gone = new AbortController();
      res.on?.('close', () => { if (!res.writableEnded) gone.abort(); });
      try {
        const { reply } = await askLive(input, client, gone.signal);
        send(200, reply.ask && !reply.sign && kept ? shape(kept, 'saved') : shape(reply, 'live'));
      } catch (e) {
        if (gone.signal.aborted) return;
        // Codes only in the log: no visitor text, no headers.
        log('question failed:', e.code ?? e.name, e.status ?? '', (e.attempts ?? []).flatMap((a) => a.problems.map((p) => p.code)).join(','));
        if (kept) return send(200, shape(kept, 'saved'));
        if (e instanceof Refused) throw e;
        if (e instanceof Anthropic.RateLimitError) throw new Refused(503, 'busy', 'The question writer is busy. Try again in a minute.');
        if (e instanceof Anthropic.APIUserAbortError || e instanceof Anthropic.APIConnectionTimeoutError) throw new Refused(504, 'timeout', 'The question took too long to write.');
        throw new Refused(502, 'unavailable', 'The question writer could not be reached.');
      }
    } catch (e) {
      if (e instanceof Refused) send(e.status, { error: e.code, message: e.message });
      else { log('question route error:', e.name); send(500, { error: 'server', message: 'Something went wrong writing the question.' }); }
    }
  };
}
