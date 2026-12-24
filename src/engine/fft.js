// Complex FFT in double precision. Any length: radix-2 when possible, Bluestein otherwise.
const plans = new Map();

function plan(n) {
  let p = plans.get(n);
  if (p) return p;
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), rev = new Uint32Array(n);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
  const bits = Math.log2(n);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); rev[i] = r; }
  plans.set(n, p = { cos, sin, rev });
  return p;
}

function radix2(re, im) {
  const n = re.length;
  if (n < 2) return;
  const { cos, sin, rev } = plan(n);
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2, step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let j = 0, k = 0; j < half; j++, k += step) {
        const a = i + j, b = a + half, c = cos[k], s = -sin[k];
        const xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
}

/** Forward transform in place, e^(-2*pi*i*k*n/N), unscaled. */
export function fft(re, im) {
  const n = re.length;
  if ((n & (n - 1)) === 0) return radix2(re, im);
  let m = 1; while (m < 2 * n) m *= 2;
  const ar = new Float64Array(m), ai = new Float64Array(m), br = new Float64Array(m), bi = new Float64Array(m);
  const wr = new Float64Array(n), wi = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.PI * ((i * i) % (2 * n)) / n;
    wr[i] = Math.cos(a); wi[i] = Math.sin(a);
    ar[i] = re[i] * wr[i] + im[i] * wi[i]; ai[i] = im[i] * wr[i] - re[i] * wi[i];
    br[i] = wr[i]; bi[i] = wi[i];
    if (i) { br[m - i] = wr[i]; bi[m - i] = wi[i]; }
  }
  radix2(ar, ai); radix2(br, bi);
  for (let i = 0; i < m; i++) { const r = ar[i] * br[i] - ai[i] * bi[i]; ai[i] = -(ar[i] * bi[i] + ai[i] * br[i]); ar[i] = r; }
  radix2(ar, ai);
  for (let i = 0; i < n; i++) {
    const r = ar[i] / m, q = -ai[i] / m;
    re[i] = r * wr[i] + q * wi[i]; im[i] = q * wr[i] - r * wi[i];
  }
}

/** Inverse transform in place, scaled by 1/N. */
export function ifft(re, im) {
  const n = re.length;
  for (let i = 0; i < n; i++) im[i] = -im[i];
  fft(re, im);
  for (let i = 0; i < n; i++) { re[i] /= n; im[i] = -im[i] / n; }
}
