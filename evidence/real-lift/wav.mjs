import fs from 'node:fs'
// 16-bit mono 16 kHz PCM only; anything else stops the run rather than being converted quietly.
export function readWav(p) {
  const b = fs.readFileSync(p); let at = 12, fmt, data
  while (at + 8 <= b.length) { const id = b.toString('latin1', at, at + 4), n = b.readUInt32LE(at + 4); if (id === 'fmt ') fmt = b.subarray(at + 8, at + 8 + n); if (id === 'data') { data = b.subarray(at + 8, at + 8 + n); break } at += 8 + n + (n & 1) }
  if (fmt.readUInt16LE(2) !== 1 || fmt.readUInt32LE(4) !== 16000 || fmt.readUInt16LE(14) !== 16) throw new Error(`${p}: not 16-bit mono 16 kHz`)
  return Float32Array.from({ length: data.length >> 1 }, (_, i) => data.readInt16LE(i * 2) / 32768)
}
export function writeWav(p, x, fs_ = 16000) { // 32-bit float, so nothing clips
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + x.length * 4, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(1, 22)
  h.writeUInt32LE(fs_, 24); h.writeUInt32LE(fs_ * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(x.length * 4, 40)
  fs.writeFileSync(p, Buffer.concat([h, Buffer.from(Float32Array.from(x).buffer)]))
}
