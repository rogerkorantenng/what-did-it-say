// The listens for evidence/reword/RULE.md.
//   LAB=<folder with models/> SPLIT=1 LOSS_ONLY=1 ROOM=packed node scripts/reword-listens.mjs list.json wavs/ out.jsonl voices noises shard/shards [whisper|second]
import {appendFileSync,existsSync,readFileSync} from 'node:fs';import {execFileSync} from 'node:child_process';import {join} from 'node:path';import {homedir} from 'node:os';
const H=(process.env.LAB??homedir()+'/.cache/hearing')+'/',R=new URL('../',import.meta.url).href;
const {hearThree}=await import(R+'src/engine/hear.js'),{align,splitWords}=await import(R+'src/engine/align.js'),{loadWhisper,loadSecond}=await import(R+'src/engine/models.js');
const [,,list,dir,out,voices,seeds,sh='0/1',judge='whisper']=process.argv,[p,n]=sh.split('/').map(Number);let listen;
if(judge==='whisper'){const t=await import('@huggingface/transformers');t.env.allowRemoteModels=false;t.env.localModelPath=H+'models/';const w=await loadWhisper(t,{id:'base'});listen=async x=>{const g=await w(x);return g.invented?'':g.text}}
else{const ort=(await import('onnxruntime-node')).default,d=join(H,'models/second-small');const s=await loadSecond(ort,readFileSync(join(d,'model.int8.onnx')),readFileSync(join(d,'tokens.txt'),'utf8'));listen=async x=>(await s(x)).text}
const sixteen=x=>Float32Array.from(x,v=>Math.max(-32768,Math.min(32767,Math.round(v*32768)))/32768);
// SPLIT=1: each stretch between two breaths is heard on its own, so that a second saying is heard afresh and not copied from the first. Cuts come from the clean voice.
const cuts=x=>{const w=320,q=[];let at=0;const R=[];for(let i=0;i+w<=x.length;i+=w){let e=0;for(let j=i;j<i+w;j++)e+=x[j]*x[j];q.push(Math.sqrt(e/w)<.004)}
 for(let i=0;i<q.length;i++)if(q[i]){let j=i;while(j<q.length&&q[j])j++;const m=((i+j)/2|0)*w;if(j-i>=11&&m-at>=16000*2.5&&x.length-m>=16000*2){R.push([at,m]);at=m}i=j}R.push([at,x.length]);return R};
const f=`${out}.${p}`,done=new Set(existsSync(f)?readFileSync(f,'utf8').split('\n').filter(Boolean).map(l=>{const o=JSON.parse(l);return [o.id,o.voice,o.seed].join()}):[]);
const items=JSON.parse(readFileSync(list,'utf8'));
for(let seed=1;seed<=+seeds;seed++)for(const [i,o] of items.entries())if(i%n===p)for(const v of voices.split(',')){
 if(done.has([o.id,v,seed].join()))continue;const wav=`${dir}/${o.id}-${v}.wav`;if(!existsSync(wav))continue;
 const b=execFileSync('ffmpeg',['-v','error','-i',wav,'-f','f32le','-ar','16000','-ac','1','-'],{maxBuffer:1<<28}),x=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
 const s=hearThree(x,null,{hearing:'quarter70s',room:process.env.ROOM||'busy',seed}),W=splitWords(o.text),r={id:o.id,voice:v,seed};
 for(const [k,y] of process.env.LOSS_ONLY?[['loss',s.before]]:[['young',s.normal],['loss',s.before]]){let t='';for(const [a,b] of process.env.SPLIT?cuts(x):[[0,y.length]])t+=(t?' ':'')+await listen(sixteen(y.subarray(a,b===x.length?y.length:b)));const a=align(W,splitWords(t));r[k]={text:t,lost:a.map(w=>+w.lost),as:a.map(w=>w.heardAs||0)}}
 appendFileSync(f,JSON.stringify(r)+'\n')}
console.log('listen done',judge,sh);process.exit(0)
