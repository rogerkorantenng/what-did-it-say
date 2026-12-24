"""Compare the wav files of each sample: format, peak and K-weighted loudness (BS.1770, whole and gated). Standard library only."""
import array, glob, math, os, struct, sys

def read(path):
    d = open(path, 'rb').read(); i = 12
    while i < len(d):
        k, n = d[i:i+4], struct.unpack('<I', d[i+4:i+8])[0]
        if k == b'fmt ': code, ch, sr, _, _, bits = struct.unpack('<HHIIHH', d[i+8:i+24])
        if k == b'data': raw = d[i+8:i+8+n]
        i += 8 + n + n % 2
    assert (code, bits) in ((1, 16), (3, 32)), (code, bits)
    x = array.array('h' if code == 1 else 'f'); x.frombytes(raw)
    return [v / 32768 for v in x] if code == 1 else list(x), sr, ch

def shelf(f0, q, sr, gain):
    k = math.tan(math.pi * f0 / sr); vh = 10 ** (gain / 20); vb = vh ** .4996667741545416; a0 = 1 + k / q + k * k
    return (vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0

def highpass(f0, q, sr):
    k = math.tan(math.pi * f0 / sr); a0 = 1 + k / q + k * k
    return 1, -2, 1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0

def run(x, c):
    b0, b1, b2, a1, a2 = c; y = []; x1 = x2 = y1 = y2 = 0.
    for v in x:
        w = b0*v + b1*x1 + b2*x2 - a1*y1 - a2*y2
        x2, x1, y2, y1 = x1, v, y1, w; y.append(w)
    return y

db = lambda p: -.691 + 10 * math.log10(p + 1e-20)
def loud(x, sr):
    y = [v * v for v in run(run(x, shelf(1681.974450955533, .7071752369554196, sr, 3.999843853973347)), highpass(38.13547087602444, .5003270373238773, sr))]
    n, h = int(.4 * sr), int(.1 * sr)
    e = [sum(y[i:i+n]) / n for i in range(0, len(y) - n + 1, h)]
    keep = [v for v in e if db(v) > -70]; rel = db(sum(keep) / len(keep)) - 10
    keep = [v for v in keep if db(v) > rel]
    return db(sum(y) / len(y)), db(sum(keep) / len(keep)), db(max(e))

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/samples')
bad = 0
for d in sorted(glob.glob(root + '/*/')):
    r = {}
    for v in ('original', 'lifted', 'before', 'normal', 'after'):
        if not os.path.exists(d + v + '.wav'): continue
        x, sr, ch = read(d + v + '.wav'); w, g, m = loud(x, sr); r[v] = (w, g, m, 20 * math.log10(max(map(abs, x))))
        print(f"{os.path.basename(d[:-1]):24}{v:9} {sr}Hz {ch}ch {len(x)/sr:.2f}s peak {r[v][3]:.2f} dBFS  whole {w:.2f}  gated {g:.2f}  loudest 0.4s {m:.2f} LUFS")
    for a, b in (('original', 'lifted'), ('before', 'after'), ('before', 'normal')):
        if a not in r or b not in r: continue
        diff = [q - p for p, q in zip(r[a], r[b])]; over = max(diff) > .1; bad += over
        print(f"   {b} minus {a}: whole {diff[0]:+.2f}, gated {diff[1]:+.2f}, loudest 0.4s {diff[2]:+.2f}, peak {diff[3]:+.2f} dB {'  LOUDER' if over else ''}")
sys.exit(bool(bad))
