"""Scores the browser Whisper's words against what listeners repeated, and against the earlier version, HASPI and STOI.
Usage: python score.py whisper-raw.jsonl PREVIOUS_DIR result.json"""
import sys,json,glob,re,numpy as np,jiwer
raw,P,out=sys.argv[1:4];norm=lambda s:re.sub(r"[^a-z' ]",' ',s.lower()).split()
def hits(ref,hyp):
    o=jiwer.process_words(' '.join(ref),' '.join(hyp) or 'xx');h=[0]*len(ref)
    for a in o.alignments[0]:
        if a.type=='equal':
            for i in range(a.ref_start_idx,a.ref_end_idx):h[i]=1
    return h
rd=lambda g:[json.loads(l) for f in sorted(glob.glob(g)) for l in open(f)]
V=rd(P+'/val_*.jsonl');G={r['sig']:r for r in rd(P+'/g1_?.jsonl')};T={r['sig']:r['text'] for r in rd(raw)}
assert len(V)==313 and all(r['sig'] in T and r['sig'] in G for r in V)
hum=[np.array(r['human']) for r in V];new=[np.array(hits(r['ref'],norm(T[r['sig']]))) for r in V];old=[np.array(r['plain']) for r in V]
h=np.array([x.mean() for x in hum]);S={'browser':np.array([x.mean() for x in new]),'earlier':np.array([x.mean() for x in old]),
 **{k:np.array([max(G[r['sig']][k]) for r in V]) for k in('haspi','stoi','estoi')}}
lis=np.array([r['lis'] for r in V]);U=sorted(set(lis));ix=[np.where(lis==u)[0] for u in U];g=np.random.default_rng(0);B=10000
by_clip=[g.integers(0,313,313) for _ in range(B)];by_lis=[np.concatenate([ix[j] for j in g.integers(0,len(U),len(U))]) for _ in range(B)]
c=lambda a,i:float(np.corrcoef(h[i],a[i])[0,1]);ci=lambda b:[round(float(q),4) for q in np.percentile(b,[2.5,97.5])];al=np.arange(313)
bc={k:np.array([c(v,i) for i in by_clip]) for k,v in S.items()};bl={k:np.array([c(v,i) for i in by_lis]) for k,v in S.items()}
R=dict(clips=313,listeners=len(U),words=int(sum(map(len,hum))),listener_missed_share=float(np.mean(np.concatenate(hum)==0)),
 correlation={k:dict(r=round(c(v,al),4),by_clip=ci(bc[k]),by_listener=ci(bl[k])) for k,v in S.items()},lead={})
for b in('earlier','haspi','stoi','estoi'):
    R['lead'][b]=dict(diff=round(c(S['browser'],al)-c(S[b],al),4),by_clip=ci(bc['browser']-bc[b]),by_listener=ci(bl['browser']-bl[b]))
def rates(M):
    q=np.array([[((m==0)&(x==0)).sum(),(m==0).sum(),((m==1)&(x==0)).sum(),(m==1).sum()] for m,x in zip(M,hum)],float)
    f=lambda i:(lambda t:(t[0]/t[1],t[2]/t[3]))(q[i].sum(0));p=f(al);b=np.array([f(i) for i in by_lis])
    return dict(missed_when_model_missed=dict(p=round(p[0],4),by_listener=ci(b[:,0])),missed_when_model_got=dict(p=round(p[1],4),by_listener=ci(b[:,1])),gap_by_listener=ci(b[:,0]-b[:,1]),
      words_model_missed=int(q[:,1].sum()),words_model_got=int(q[:,3].sum()))
R['word_rates']=dict(browser=rates(new),earlier=rates(old))
R['same_word_verdict_as_earlier']=round(float(np.mean(np.concatenate(new)==np.concatenate(old))),4)
r=R['correlation']['browser']['r'];d=R['lead']['earlier'];w=R['word_rates'];x,y=w['browser'],w['earlier'];pp=[abs(x[k]['p']-y[k]['p']) for k in('missed_when_model_missed','missed_when_model_got')]
gap=x['missed_when_model_missed']['p']-x['missed_when_model_got']['p']
R['verdict']='SAME' if abs(r-.773)<=.03 and d['by_listener'][0]>-.06 and d['by_listener'][1]<.06 and max(pp)<=.05 else 'USABLE BUT DIFFERENT' if r>=.7 and gap>=.4 else 'FAIL'
json.dump(R,open(out,'w'),indent=1);print(json.dumps(R,indent=1))
