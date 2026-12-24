"""Extra look, made after the result: how much of it comes from listens where Whisper gave up entirely?
Usage, from the project folder: python evidence/noise-or-hearing/collapses.py"""
import glob, json
import numpy as np

clips = [json.load(open(p)) for p in sorted(glob.glob('evidence/listens/paired/*.json'))]
kept = {k: [np.array([1 - np.mean(p[k]['lost']) for p in c['pairs']]) for c in clips] for k in ('young', 'loss')}
few = {k: [np.array([len(c['words']) - sum(p[k]['lost']) <= 1 for p in c['pairs']]) for c in clips] for k in ('young', 'loss')}
blank = {k: sum(not p[k]['text'].strip() for c in clips for p in c['pairs']) for k in ('young', 'loss')}
both = [~(a | b) for a, b in zip(few['young'], few['loss'])]
use = [i for i, b in enumerate(both) if b.any()]
R = dict(listens_per_setting=20 * len(clips), blank=blank, one_word_or_none={k: int(sum(f.sum() for f in few[k])) for k in few},
         pairs_where_neither_gave_up=int(sum(b.sum() for b in both)), clips_with_such_pairs=len(use),
         kept_percent_in_those_pairs={k: round(float(np.mean([kept[k][i][both[i]].mean() for i in use])) * 100, 1) for k in kept})
R['added_by_hearing_loss_in_those_pairs'] = round(R['kept_percent_in_those_pairs']['young'] - R['kept_percent_in_those_pairs']['loss'], 1)
R['collapsed_with_loss_by_clip'] = {c['id']: int(f.sum()) for c, f in zip(clips, few['loss'])}
json.dump(R, open('evidence/noise-or-hearing/collapses.json', 'w'), indent=1)
print(json.dumps(R, indent=1))
