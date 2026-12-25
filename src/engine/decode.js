// Any sound file the browser can play, to mono at 16 kHz. Runs on the page, not in the worker: workers have no audio decoder.
const LIMIT = 20;

export async function decode(source, limit = LIMIT) {
  const bytes = source instanceof ArrayBuffer ? source.slice(0) : await source.arrayBuffer();
  if (bytes.byteLength > 60e6) throw new Error(`That file is too big. Use a clip of up to ${limit} seconds.`);
  let sound;
  try { sound = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(bytes); }
  catch { throw new Error('That file could not be read as sound. Try an mp3, wav or m4a.'); }
  if (sound.duration > limit + 0.5) throw new Error(`That clip is ${Math.round(sound.duration)} seconds long. The limit is ${limit} seconds.`);
  const out = new Float32Array(sound.length);
  for (let c = 0; c < sound.numberOfChannels; c++) { const d = sound.getChannelData(c); for (let i = 0; i < d.length; i++) out[i] += d[i] / sound.numberOfChannels; }
  return out;
}
