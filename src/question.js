// Browser client for POST /api/question.
//
// getQuestion(result, {signal, prepared}) never throws, except AbortError when `signal` fires. It gives
//   {question, choices, answer, sign, source: 'live' | 'saved'}   or
//   {question: null, reason, message}
// reason: unconfirmed | nothing-to-act-on | live-off | too-long | too-many | unavailable
// prepared: one of the page's own announcements. It gets the reply Haiku wrote earlier, which comes with the page: no request is made.
// The page works without a question: show `message` and go on to the reveal.
// All of these are plain text. Put them on the page with textContent.

import pageQuestions from './page-questions.json' with { type: 'json' };
import { normalise } from '../server/words.mjs';

const MAX_CHARS = 600;
const none = (reason, message) => ({ question: null, choices: [], answer: null, sign: null, source: null, reason, message });

/** The Result from analyse(), cut down to what the route needs. */
export const requestFor = (result) => ({
  transcript: result.transcript,
  words: result.words.map((w) => ({ word: w.word, lost: w.before.lost, heardAs: w.before.heardAs ?? null })),
});

export async function getQuestion(result, { signal, timeoutMs = 30_000, prepared = false } = {}) {
  signal?.throwIfAborted();
  // Wording a speech model guessed is never sent: a person has to confirm it first.
  if (result.transcriptSource === 'model') return none('unconfirmed', 'Check the words first. Then a question can be written.');
  const text = result.transcript?.trim() ?? '';
  if (!text) return none('nothing-to-act-on', 'No words were found, so there is no question.');
  if (text.length > MAX_CHARS) return none('too-long', 'This announcement is too long for a question.');
  const kept = prepared && pageQuestions[normalise(text)];
  if (kept) return structuredClone(kept);
  const limit = AbortSignal.timeout(timeoutMs);
  try {
    const res = await fetch('/api/question', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...requestFor(result), ...(prepared && { prepared }) }),
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
    });
    const body = await res.json();
    if (res.ok) return body;
    const reason = { 'too-long': 'too-long', 'too-many': 'too-many' }[body.error] ?? 'unavailable';
    return none(reason, body.message ?? 'The question could not be written.');
  } catch {
    if (signal?.aborted) throw signal.reason;
    return none('unavailable', limit.aborted ? 'The question took too long to write.' : 'The question writer could not be reached.');
  }
}
