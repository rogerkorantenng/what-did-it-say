"""Cuts the 313 Clarity clips the way the first test did (better ear, 16 kHz, peak 0.9) and writes
them OUTSIDE the repo, with three noise draws per clip shaped like that clip's own spectrum.
Usage: python prepare.py CLARITY_DATA_DIR PREVIOUS_DIR OUT_DIR
CLARITY_DATA_DIR = .../clarity_CPC2_data/clarity_data   PREVIOUS_DIR = folder with val_*.jsonl"""
import sys,json,glob,os,numpy as np,soundfile as sf
from scipy.signal import resample_poly
D,P,O=sys.argv[1:4];os.makedirs(O,exist_ok=True)
W={os.path.basename(p)[:-4]:p for p in glob.glob(D+'/HA_outputs/**/*.wav',recursive=True)}
L=json.load(open(D+'/metadata/listeners.json'))
R=[json.loads(l) for f in sorted(glob.glob(P+'/val_*.jsonl')) for l in open(f)]
out=open(O+'/clips.jsonl','w')
for n,r in enumerate(R):
    x,sr=sf.read(W[r['sig']]);l=L[r['lis']]
    a=[np.array(l['audiogram_levels_'+s],float) for s in 'lr'];i=int(np.mean(a[1][:5])<np.mean(a[0][:5]))
    y=resample_poly(x[:,i],16000,sr) if sr!=16000 else x[:,i]
    y=y/np.max(np.abs(y)+1e-9)*.9
    y.astype('<f4').tofile(f"{O}/{r['sig']}.f32")
    M=np.abs(np.fft.rfft(y));g=np.random.default_rng([2026,n]);N=[]
    for d in range(3):
        z=np.fft.irfft(M*np.exp(2j*np.pi*g.random(len(M))),len(y));N.append(z*np.sqrt(np.mean(y**2)/np.mean(z**2)))
    np.concatenate(N).astype('<f4').tofile(f"{O}/{r['sig']}.noise.f32")
    out.write(json.dumps(dict(sig=r['sig'],lis=r['lis'],sec=round(len(y)/16000,2)))+'\n')
print(len(R),'clips')
