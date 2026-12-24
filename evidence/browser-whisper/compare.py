"""Share of word verdicts (kept or lost) that differ between two transcript files.
Usage: python compare.py A.jsonl B.jsonl PREVIOUS_DIR"""
import sys, json, glob, re
import jiwer

A, B, P = sys.argv[1:4]
norm = lambda s: re.sub(r"[^a-z' ]", ' ', s.lower()).split()


def hits(ref, hyp):
    h = [0] * len(ref)
    for a in jiwer.process_words(' '.join(ref), ' '.join(hyp) or 'xx').alignments[0]:
        if a.type == 'equal':
            for i in range(a.ref_start_idx, a.ref_end_idx):
                h[i] = 1
    return h


read = lambda p: {r['sig']: r for r in map(json.loads, open(p))}
a, b = read(A), read(B)
differ = total = 0
for f in sorted(glob.glob(P + '/val_*.jsonl')):
    for r in map(json.loads, open(f)):
        x, y = hits(r['ref'], norm(a[r['sig']]['text'])), hits(r['ref'], norm(b[r['sig']]['text']))
        differ += sum(p != q for p, q in zip(x, y))
        total += len(x)
print('clips with the same text:', sum(a[k]['text'].strip() == b[k]['text'].strip() for k in a), 'of', len(a))
print(f'word verdicts that differ: {differ} of {total} = {differ / total:.2%}')
print('looped:', [k for k in a if a[k].get('looped')], '\nblanked as invented:', [(k, a[k]['raw']) for k in a if a[k].get('invented')])
