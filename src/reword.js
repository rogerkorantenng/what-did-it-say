// Browser client for POST /api/reword. Never throws: gives {act, script, facts, sign, signNote, source} or {error, message, reasons}.
export async function reword(text, atRisk = [], { signal } = {}) {
  const limit = AbortSignal.timeout(32_000);
  try {
    const res = await fetch('/api/reword', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, atRisk }), signal: signal ? AbortSignal.any([signal, limit]) : limit });
    const body = await res.json(); return res.ok ? body : { error: body.error ?? 'unavailable', message: body.message ?? 'The clearer version could not be written.', reasons: body.reasons ?? [] };
  } catch { return { error: signal?.aborted ? 'stopped' : 'unavailable', message: limit.aborted ? 'The clearer version took too long to write. Try again.' : 'The writer could not be reached. Check your connection and try again.', reasons: [] }; }
}
