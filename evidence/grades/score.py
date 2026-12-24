"""Does counting misses over three noisy listens track the listeners better than yes/no? Rules: ../PASSMARKS.md B.
Usage: python score.py ../browser-whisper/whisper-raw.jsonl noisy-raw.jsonl PREVIOUS_DIR result.json"""
import sys,json,glob,re,numpy as np,jiwer
plain,noisy,P,out=sys.argv[1:5];norm=lambda s:re.sub(r"[^a-z' ]",' ',s.lower()).split()
def lost(ref,hyp):
    o=jiwer.process_words(' '.join(ref),' '.join(hyp) or 'xx');h=[1]*len(ref)
    for a in o.alignments[0]:
        if a.type=='equal':
            for i in range(a.ref_start_idx,a.ref_end_idx):h[i]=0
    return h
rd=lambda p:[json.loads(l) for l in open(p)]
V=[r for f in sorted(glob.glob(P+'/val_*.jsonl')) for r in rd(f)]
T={r['sig']:r['text'] for r in rd(plain)};N={(r['sig'],r['db'],r['draw']):r['text'] for r in rd(noisy)}
DB=(15,10,5);assert len(V)==313 and all((r['sig'],d,k) in N for r in V for d in DB for k in range(3))
cat=np.concatenate;y=1-cat([r['human'] for r in V]);lis=cat([[r['lis']]*len(r['ref']) for r in V]);U=sorted(set(lis))
X0=cat([lost(r['ref'],norm(T[r['sig']])) for r in V]);X={d:np.array([cat([lost(r['ref'],norm(N[r['sig'],d,k])) for r in V]) for k in range(3)]) for d in DB}
W0=np.ones(len(y))
def auc(s,w):  # grades are whole numbers, weights are resample counts
    k=int(s.max())+1;p=np.bincount(s,w*y,k);n=np.bincount(s,w*(1-y),k);return float((p*(np.cumsum(n)-n/2)).sum()/(p.sum()*n.sum()))
def oof(s,lev=None):
    q=np.zeros(len(y))
    for u in U:
        tr,te=lis!=u,lis==u
        for v in np.unique(s[te]):m=tr&(s==v);q[te&(s==v)]=(y[m].sum()+1)/(m.sum()+2)
    return q
def nested(f):  # level chosen on the other 14 listeners
    s=np.zeros(len(y),int);pick={}
    for u in U:
        w=(lis!=u).astype(float);b=max(DB,key=lambda d:auc(f(d),w));pick[u]=b;s[lis==u]=f(b)[lis==u]
    return s,pick
g,pk=nested(lambda d:X[d].sum(0));one,pk1=nested(lambda d:X[d][0]);mix,pkm=nested(lambda d:X0+X[d][:2].sum(0))
c={'yes/no, plain':X0,'yes/no, one noisy':one,'grade, 3 noisy':g,'grade, 1 plain + 2 noisy':mix,**{f'grade, 3 noisy at {d} dB below':X[d].sum(0) for d in DB}}
Q={k:oof(v) for k,v in c.items()};rg=np.random.default_rng(0);uid=np.searchsorted(U,lis);BW=[np.bincount(rg.integers(0,len(U),len(U)),minlength=len(U))[uid].astype(float) for _ in range(5000)]
br=lambda k,w:float((w*(Q[k]-y)**2).sum()/w.sum());ci=lambda b:[round(float(q),4) for q in np.percentile(b,[2.5,97.5])]
R=dict(words=len(y),levels_picked={d:list(pk.values()).count(d) for d in DB},scores={k:dict(auc=round(auc(v,W0),4),brier=round(br(k,W0),4),
   by_grade=[dict(grade=int(i),words=int((v==i).sum()),listener_missed=round(float(y[v==i].mean()),4)) for i in np.unique(v)]) for k,v in c.items()})
bar=max(('yes/no, plain','yes/no, one noisy'),key=lambda k:auc(c[k],W0));R['bar']=bar;G='grade, 3 noisy'
for k in(G,'grade, 1 plain + 2 noisy'):
    da=[auc(c[k],w)-auc(c[bar],w) for w in BW];db=[1-br(k,w)/br(bar,w) for w in BW]
    R['gain: '+k]=dict(auc=round(auc(c[k],W0)-auc(c[bar],W0),4),auc_by_listener=ci(da),brier_drop=round(1-br(k,W0)/br(bar,W0),4),brier_drop_by_listener=ci(db))
z=R['gain: '+G];b=R['scores'][G]['by_grade'];t1=z['auc']>=.03 and z['auc_by_listener'][0]>0;t2=z['brier_drop']>=.05 and z['brier_drop_by_listener'][0]>0
t3=len(b)==4 and all(q['words']>=100 for q in b) and all(b[i+1]['listener_missed']>b[i]['listener_missed'] for i in range(3))
R['checks']=dict(auc=t1,brier=t2,steps=t3);R['verdict']='WORTH IT' if t1 and t2 and t3 else 'NOT WORTH IT, keep yes/no'
json.dump(R,open(out,'w'),indent=1);print(json.dumps(R,indent=1))
