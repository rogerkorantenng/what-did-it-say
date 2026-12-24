// K-weighted level (ITU-R BS.1770 filters, re-derived for any sample rate), written apart from src/engine on purpose.
const biquad = (x, [b0, b1, b2, a1, a2]) => {
  const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v }
  return y
}
export function kLevel(x, fs = 16000) { // dB, whole signal, no gating
  let f = 1681.974450955533, Q = 0.7071752369554196, K = Math.tan(Math.PI * f / fs), Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416, a = 1 + K / Q + K * K
  let y = biquad(x, [(Vh + Vb * K / Q + K * K) / a, 2 * (K * K - Vh) / a, (Vh - Vb * K / Q + K * K) / a, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a])
  f = 38.13547087602444; Q = 0.5003270373238773; K = Math.tan(Math.PI * f / fs); a = 1 + K / Q + K * K
  y = biquad(y, [1, -2, 1, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a])
  let s = 0; for (const v of y) s += v * v
  return -0.691 + 10 * Math.log10(s / y.length + 1e-20)
}
