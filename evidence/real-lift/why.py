"""Scores the extra run. Usage, from the project folder: python evidence/real-lift/why.py"""
import json
import numpy as np

D = 'evidence/real-lift/'
clips = json.load(open(D + 'frozen.json'))['clips']
ids = [c['id'] for c in clips]
rec = [c['source'] for c in clips]
T = {}
for r in [json.loads(l) for l in open(D + 'raw-why.jsonl')]:
    T.setdefault((r['id'], r['version']), []).append(1 - np.mean(r['lost']))
louder = {r['id']: r['louder_db'] for r in map(json.loads, open(D + 'raw-why.jsonl'))}
for r in [json.loads(l) for l in open(D + 'raw-small-default.jsonl')]:
    if r['seed']:
        T.setdefault((r['id'], r['version']), []).append(1 - np.mean(r['lost']))
assert all(len(v) == 8 for v in T.values())
m = lambda v: np.array([np.mean(T[i, v]) for i in ids])
g = np.random.default_rng(0)
names = sorted(set(rec))
by_clip = g.integers(0, len(ids), (10000, len(ids)))
by_rec = [np.concatenate([[k for k, x in enumerate(rec) if x == names[j]] for j in g.integers(0, len(names), len(names))]) for _ in range(10000)]


def diff(a, b):
    d = m(a) - m(b)
    q = lambda s: [round(float(v) * 100, 1) for v in np.percentile(s, [2.5, 97.5])]
    return dict(points=round(float(d.mean()) * 100, 1), by_clip=q(d[by_clip].mean(1)), by_recording=q([d[i].mean() for i in by_rec]), better=int((d > 1e-9).sum()), worse=int((d < -1e-9).sum()))


R = dict(kept={v: round(float(m(v).mean()) * 100, 1) for v in ('original', 'lifted', 'lift, no peak limit', 'lift, same RMS', 'flat, as loud as same-RMS lift', 'louder')},
         same_rms_lift_is_louder_by_db=dict(mean=round(float(np.mean(list(louder.values()))), 1), least=min(louder.values()), most=max(louder.values())),
         no_peak_limit_minus_original=diff('lift, no peak limit', 'original'), same_rms_minus_original=diff('lift, same RMS', 'original'),
         same_rms_minus_equally_loud_flat=diff('lift, same RMS', 'flat, as loud as same-RMS lift'))
json.dump(R, open(D + 'why.json', 'w'), indent=1)
print(json.dumps(R, indent=1))
