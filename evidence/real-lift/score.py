"""Scores the treble lift on real recordings. Rules: ../PASSMARKS.md C and its dated notes.
Usage, from the project folder: python evidence/real-lift/score.py
Reads frozen.json, levels.json and every raw-JUDGE-SETTINGS.jsonl that exists; writes result.json and per-clip.json."""
import json, os, re, sys
import numpy as np

D = 'evidence/real-lift/'
F = json.load(open(D + 'frozen.json'))
LEVELS = {r['id']: r for r in json.load(open(D + 'levels.json'))}
CLIPS = F['clips']
IDS = [c['id'] for c in CLIPS]
SOURCE = [c['source'] for c in CLIPS]
UPLOADER = [c['uploader'] for c in CLIPS]
SEEDS = range(1, 9)
B = 10000


def load(judge, which):
    p = f'{D}raw-{judge}-{which}.jsonl'
    if not os.path.exists(p):
        return None
    T = {}
    for line in open(p):
        r = json.loads(line)
        T[r['id'], r['hearing'], r['room'], r['seed'], r['version']] = r
    return T


def kept(T, i, h, room, v):
    """words kept per draw: draws x words"""
    return 1 - np.array([T[i, h, room, s, v]['lost'] for s in SEEDS], float)


def interval(d, groups=None, seed=0):
    """95% interval of the mean over clips, resampling clips, or whole groups of clips"""
    d, g = np.asarray(d, float), np.random.default_rng(seed)
    if groups is None:
        m = d[g.integers(0, len(d), (B, len(d)))].mean(1)
    else:
        names = sorted(set(groups))
        s = np.array([d[[x == n for x in groups]].sum() for n in names])
        k = np.array([sum(x == n for x in groups) for n in names], float)
        ix = g.integers(0, len(names), (B, len(names)))
        m = s[ix].sum(1) / k[ix].sum(1)
    return [round(float(q) * 100, 1) for q in np.percentile(m, [2.5, 97.5])]


def summary(d, keep=None):
    j = [n for n in range(len(IDS)) if keep is None or keep(IDS[n])]
    x = [d[n] for n in j]
    return dict(clips=len(j), gain=round(float(np.mean(x)) * 100, 1), by_clip=interval(x),
                by_recording=interval(x, [SOURCE[n] for n in j]), by_uploader=interval(x, [UPLOADER[n] for n in j]),
                clips_better=int(sum(v > 1e-9 for v in x)), clips_worse=int(sum(v < -1e-9 for v in x)), clips_same=int(sum(abs(v) <= 1e-9 for v in x)))


ORDER = ['MAKES IT WORSE', 'FAIL', 'NOT SETTLED', 'SMALL HELP', 'PASS']  # least favourable first


def verdict(s, group, sources):
    a, b = s['by_clip'], s[group]
    if s['clips'] < 12 or sources < 6:
        return 'TOO FEW TO TELL'
    if a[0] > 0 and b[0] > 0:
        return 'PASS' if s['gain'] >= 5 else 'SMALL HELP'
    if a[1] < 0 and b[1] < 0:
        return 'MAKES IT WORSE'
    if a[1] < 5 and b[1] < 5:
        return 'FAIL'
    return 'NOT SETTLED'


def clip_means(T, h, room, v):
    return np.array([kept(T, i, h, room, v).mean() for i in IDS])


R, PER = {}, {}
for judge in ('small', 'large', 'whisper'):
    T = load(judge, 'default')
    if T is None:
        continue
    M = {v: clip_means(T, 'quarter70s', 'busy', v) for v in ('original', 'lifted', 'flat', 'louder')}
    main = summary(M['lifted'] - M['original'])
    flat = summary(M['lifted'] - M['flat'])
    r = dict(words_kept={v: round(float(m.mean()) * 100, 1) for v, m in M.items()}, lifted_minus_original=main, lifted_minus_flat=flat,
             louder_minus_original=summary(M['louder'] - M['original']), lifted_minus_louder=summary(M['lifted'] - M['louder']),
             without_stena_blasts=summary(M['lifted'] - M['original'], lambda i: i != 'stena-blasts'))
    clear = {i: 1 - float(np.mean(T[i, None, None, None, 'untouched']['lost'])) for i in IDS}
    r['reads_untouched_recording'] = round(float(np.mean(list(clear.values()))) * 100, 1)
    r['only_clips_it_can_read'] = summary(M['lifted'] - M['original'], lambda i: clear[i] >= .6)
    r['quieter_by_over_half_a_db'] = summary(M['lifted'] - M['original'], lambda i: LEVELS[i]['k_change'] < -.5)
    r['level_within_half_a_db'] = summary(M['lifted'] - M['original'], lambda i: LEVELS[i]['k_change'] >= -.5)
    r['already_noisy'] = summary(M['lifted'] - M['original'], lambda i: LEVELS[i]['already_noisy'])
    r['not_noisy'] = summary(M['lifted'] - M['original'], lambda i: not LEVELS[i]['already_noisy'])
    v1 = verdict(main, 'by_recording', len(set(SOURCE)))
    v2 = verdict(main, 'by_uploader', len(set(UPLOADER)))
    v = v1 if v1 == v2 else 'TOO FEW TO TELL' if 'TOO FEW TO TELL' in (v1, v2) else min(v1, v2, key=ORDER.index)
    holds = None
    if v in ('PASS', 'SMALL HELP'):
        holds = all(verdict(s, g, 9) in ('PASS', 'SMALL HELP') for s in (r['without_stena_blasts'], flat) for g in ('by_recording', 'by_uploader'))
        if not holds:
            v = 'NOT SETTLED'
    r.update(verdict=v, verdict_by_recording=v1, verdict_by_uploader=v2, holds_against_flat_and_without_stena_blasts=holds)
    P = []
    for n, c in enumerate(CLIPS):
        o, l = (kept(T, c['id'], 'quarter70s', 'busy', x).sum(0) for x in ('original', 'lifted'))
        words = c['words'].split()
        assert len(words) == len(o), c['id']
        P.append(dict(id=c['id'], words=len(words), lost_before=round(float((8 - o).sum() / 8), 2), lost_after=round(float((8 - l).sum() / 8), 2),
                      kept_before_percent=round(M['original'][n] * 100, 1), kept_after_percent=round(M['lifted'][n] * 100, 1), kept_louder_percent=round(M['louder'][n] * 100, 1),
                      change=round((M['lifted'][n] - M['original'][n]) * 100, 1), reads_untouched_percent=round(clear[c['id']] * 100, 1),
                      level_change_db=LEVELS[c['id']]['k_change'], already_noisy=LEVELS[c['id']]['already_noisy'],
                      newly_lost=[w for w, a, b in zip(words, o, l) if a >= 6 and b <= 2], won_back=[w for w, a, b in zip(words, o, l) if a <= 2 and b >= 6]))
    r['words_newly_lost'] = sum(len(p['newly_lost']) for p in P)
    r['words_won_back'] = sum(len(p['won_back']) for p in P)
    r['words_total'] = sum(p['words'] for p in P)
    PER[judge] = P
    try:  # second opinion on the word matching, with separate code
        import jiwer
        norm = lambda s: re.sub(r"[^a-z0-9' ]", ' ', s.lower().replace('-', ' ')).split()

        def share(i, ref, v):
            out = []
            for s in SEEDS:
                o = jiwer.process_words(' '.join(ref), ' '.join(norm(T[i, 'quarter70s', 'busy', s, v]['text'])) or 'xx')
                out.append(o.hits / len(ref))
            return np.mean(out)
        d = [share(c['id'], norm(c['words']), 'lifted') - share(c['id'], norm(c['words']), 'original') for c in CLIPS]
        r['gain_counted_by_jiwer'] = round(float(np.mean(d)) * 100, 1)
    except ImportError:
        r['gain_counted_by_jiwer'] = 'jiwer not installed'
    T2 = load(judge, 'rest')
    if T2:
        r['other_settings'] = {}
        for h in ('typical60s', 'typical70s', 'quarter70s'):
            for room in ('quiet', 'busy', 'packed'):
                if (h, room) == ('quarter70s', 'busy'):
                    continue
                N = {v: clip_means(T2, h, room, v) for v in ('original', 'lifted', 'flat', 'louder')}
                r['other_settings'][f'{h}, {room}'] = dict(kept={v: round(float(m.mean()) * 100, 1) for v, m in N.items()}, lifted_minus_original=summary(N['lifted'] - N['original']))
    R[judge] = r
json.dump(R, open(D + 'result.json', 'w'), indent=1)
json.dump(PER, open(D + 'per-clip.json', 'w'), indent=1)
for judge, r in R.items():
    print('==', judge, r['verdict'], '| by recording', r['verdict_by_recording'], '| by uploader', r['verdict_by_uploader'])
    for k, v in r.items():
        if k != 'other_settings':
            print('  ', k, v)
    for k, v in r.get('other_settings', {}).items():
        print('   ', k, v['kept'], v['lifted_minus_original'])
if '-v' in sys.argv:
    for judge, P in PER.items():
        print('==', judge)
        for p in sorted(P, key=lambda p: p['change']):
            print('  ', p['id'], p['kept_before_percent'], '->', p['kept_after_percent'], '| louder', p['kept_louder_percent'], '| dB', p['level_change_db'], '| untouched', p['reads_untouched_percent'], '| lost', p['newly_lost'], '| back', p['won_back'])
