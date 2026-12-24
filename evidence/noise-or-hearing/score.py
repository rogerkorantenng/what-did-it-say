"""How many words go to the noise, and how many more to the simulated hearing loss? Rules: ../PASSMARKS.md D.
Usage, from the project folder: python evidence/noise-or-hearing/score.py LISTENS_DIR [LISTENS_DIR ...]
LISTENS_DIR is evidence/listens/paired, made by scripts/paired-listens.mjs. Also reads untouched.jsonl beside this file. Writes result.json."""
import glob, json, re, sys
import numpy as np
import jiwer

HERE = 'evidence/noise-or-hearing/'
FROZEN = json.load(open('evidence/real-lift/frozen.json'))['clips']
YOUNG, LOSS, SEEDS, B = 'young', 'quarter70s', list(range(1, 21)), 10000
plain = lambda s: re.sub(r"[^a-z0-9' ]", ' ', s.lower().replace('-', ' ').replace(':', ' ')).split()

runs, problems = {}, []
for folder in sys.argv[1:]:
    for path in sorted(glob.glob(folder + '/**/*.json', recursive=True)):
        d = json.load(open(path))
        if not isinstance(d, dict) or 'pairs' not in d or d['settings'] != {'young': YOUNG, 'loss': LOSS, 'room': 'busy'}:
            continue
        if (d['id'], YOUNG) in runs:
            sys.exit(f'two files for {d["id"]}')
        for side, key in ((YOUNG, 'young'), (LOSS, 'loss')):
            runs[d['id'], side] = dict(words=d['words'], listens=[dict(p[key], seed=p['seed']) for p in d['pairs']])
untouched = {r['id']: r for r in map(json.loads, open(HERE + 'untouched.jsonl'))}


def recount(ref, text):
    """words kept, counted from the raw text by separate code"""
    return jiwer.process_words(' '.join(ref), ' '.join(plain(text)) or 'xx').hits / len(ref)


clips = []
for c in FROZEN:
    words, why = c['words'].split(), None
    y, q = runs.get((c['id'], YOUNG)), runs.get((c['id'], LOSS))
    if not y or not q:
        why = 'no paired listens'
    elif c['id'] not in untouched:
        why = 'no listen to the untouched recording'
    elif y['words'] != words or q['words'] != words:
        why = 'words differ from the frozen list'
    elif [l['seed'] for l in y['listens']] != SEEDS or [l['seed'] for l in q['listens']] != SEEDS:
        why = 'not all 20 pairs'
    if why:
        problems.append(dict(id=c['id'], why=why))
        continue
    Y, Q = (1 - np.array([l['lost'] for l in r['listens']], float) for r in (y, q))
    assert Y.shape == Q.shape == (20, len(words)), c['id']
    u, ref = untouched[c['id']], plain(c['words'])
    clips.append(dict(id=c['id'], recording=c['source'], uploader=c['uploader'], words=words, Y=Y, Q=Q, U=1 - np.mean(u['lost']),
                      again=[recount(ref, u['text']), np.mean([recount(ref, l['text']) for l in y['listens']]), np.mean([recount(ref, l['text']) for l in q['listens']])]))

g = np.random.default_rng(0)
U, Y, Q = (np.array([f(c) for c in clips]) for f in (lambda c: c['U'], lambda c: c['Y'].mean(), lambda c: c['Q'].mean()))


def ranges(d):
    out = {}
    for by in ('recording', 'uploader'):
        names = sorted({c[by] for c in clips})
        member = np.array([[c[by] == n for c in clips] for n in names], float)
        total, count = member @ d, member.sum(1)
        pick = g.integers(0, len(names), (B, len(names)))
        m = total[pick].sum(1) / count[pick].sum(1)
        out['by_' + by] = [round(float(v) * 100, 1) for v in np.percentile(m, [2.5, 97.5])]
    return dict(points=round(float(d.mean()) * 100, 1), **out)


recordings = len({c['recording'] for c in clips})
parts = dict(lost_before_anything_added=ranges(1 - U), taken_by_noise=ranges(U - Y), added_by_hearing_loss=ranges(Y - Q), noise_minus_hearing_loss=ranges((U - Y) - (Y - Q)))
again = np.array([c['again'] for c in clips]).mean(0)
gaps = [abs(float(a - b)) * 100 for a, b in zip(again, (U.mean(), Y.mean(), Q.mean()))]
enough, checked = len(clips) >= 12 and recordings >= 6, max(gaps) <= 2
above = lambda k: all(parts[k][b][0] > 0 for b in ('by_recording', 'by_uploader'))
below = lambda k: all(parts[k][b][1] < 0 for b in ('by_recording', 'by_uploader'))
a = parts['added_by_hearing_loss']
if not checked:
    say = ['Nothing yet: the two word counts disagree by more than 2 points.']
elif not enough:
    say = ['Nothing general: too few clips or recordings.']
else:
    say = [f"In our simulation, the hearing loss takes {a['points']} more of every 100 words than the noise alone ({a['by_recording'][0]} to {a['by_recording'][1]})."
           if above('added_by_hearing_loss') else 'The page must not say its gaps show the effect of hearing loss.',
           'Most of the loss comes from the noise.' if above('noise_minus_hearing_loss') else 'Most of the loss comes from the hearing loss.' if below('noise_minus_hearing_loss') else 'Neither is shown to be the larger.']

per_clip = []
for c in clips:
    d = c['Y'].mean(1) - c['Q'].mean(1)
    r = np.percentile(d[g.integers(0, 20, (B, 20))].mean(1), [2.5, 97.5]) * 100
    ky, kq = c['Y'].sum(0), c['Q'].sum(0)
    per_clip.append(dict(id=c['id'], recording=c['recording'], words=len(c['words']), kept_untouched=round(c['U'] * 100, 1), kept_noise_only=round(c['Y'].mean() * 100, 1),
                         kept_with_loss=round(c['Q'].mean() * 100, 1), added_by_hearing_loss=round(float(d.mean()) * 100, 1), range_over_pairs=[round(float(v), 1) for v in r],
                         hearing_loss_made_the_difference=bool(d.mean() >= .10 and r[0] > 0),
                         lost_to_hearing_loss=[w for w, a_, b_ in zip(c['words'], ky, kq) if a_ >= 15 and b_ <= 5], lost_to_noise=[w for w, a_, b_ in zip(c['words'], ky, kq) if a_ <= 5 and b_ <= 5]))
R = dict(clips=len(clips), recordings=recordings, left_out=problems, listens_per_setting=20 * len(clips),
         words_kept_percent=dict(untouched=round(U.mean() * 100, 1), noise_only=round(Y.mean() * 100, 1), noise_and_hearing_loss=round(Q.mean() * 100, 1)),
         parts=parts, recount_by_jiwer_percent=[round(float(v) * 100, 1) for v in again], largest_gap_between_counts=round(max(gaps), 2), may_say=say, per_clip=per_clip)
json.dump(R, open(HERE + 'result.json', 'w'), indent=1)
print(json.dumps({k: v for k, v in R.items() if k != 'per_clip'}, indent=1))
for p in sorted(per_clip, key=lambda p: -p['added_by_hearing_loss']):
    print(p['id'], p['kept_untouched'], p['kept_noise_only'], p['kept_with_loss'], '| added', p['added_by_hearing_loss'], p['range_over_pairs'], p['hearing_loss_made_the_difference'], p['lost_to_hearing_loss'])
