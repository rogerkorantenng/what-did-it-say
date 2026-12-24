// For each visible text: take its colour, hide all text, photograph what lies behind, and measure the worst 2% of that.
//   BASE=http://127.0.0.1:5191/ node test/browser/contrast.mjs [1440|1920|390]
import { BASE, launch } from './lib.mjs';
const b=await launch(['--mute-audio','--use-angle=gl-egl','--ignore-gpu-blocklist','--enable-gpu']);
const only=process.argv[2];
for(const [w,h] of [[1440,900],[1920,1080],[390,844]].filter(v=>!only||only==v[0])){const c=await b.newContext({viewport:{width:w,height:h}}),p=await c.newPage(),d=await c.newPage();
const m=async name=>{ await p.bringToFront();
 const T=await p.evaluate(()=>{const top=document.querySelector('dialog[open]')||document.body,out=[];const tw=document.createTreeWalker(top,NodeFilter.SHOW_TEXT);
  const add=(e,r,t)=>{const s=getComputedStyle(e);if(e.closest('svg,#lettering')||s.visibility==='hidden'||r.width<3||r.height<6||e.closest('.sr,.skip,[hidden]'))return;let o=1;for(let q=e;q;q=q.parentElement)o*=+getComputedStyle(q).opacity;const x=Math.max(0,r.left),y=Math.max(0,r.top),X=Math.min(innerWidth,r.right),Y=Math.min(innerHeight,r.bottom);if(X-x<3||Y-y<6||o<.05)return;const at=document.elementFromPoint((x+X)/2,(y+Y)/2);if(at&&!at.contains(e)&&!e.contains(at)&&!e.closest('#words,#notes,#line,h1'))return;out.push({t:t.trim().slice(0,28),c:s.color,o,size:parseFloat(s.fontSize)*(e.currentCSSZoom||1),bold:+s.fontWeight>=700,x,y,w:X-x,h:Y-y,k:e.className||e.id||e.tagName})};
  while(tw.nextNode()){const n=tw.currentNode;if(!n.data.trim())continue;const g=document.createRange();g.selectNodeContents(n);add(n.parentElement,g.getBoundingClientRect(),n.data)}
  for(const e of top.querySelectorAll('textarea'))if(e.getClientRects().length)add(e,e.getBoundingClientRect(),e.value);return out});
 const st=await p.addStyleTag({content:'*{color:transparent!important;-webkit-text-fill-color:transparent!important;caret-color:transparent!important;text-decoration-color:transparent!important}#lettering{opacity:0!important}'});
 await p.waitForTimeout(700);const img=(await p.screenshot()).toString('base64');await st.evaluate(e=>e.remove());
 const R=await d.evaluate(async({img,T})=>{const i=new Image();i.src='data:image/png;base64,'+img;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);const q=document.createElement('canvas').getContext('2d',{willReadFrequently:true});q.canvas.width=q.canvas.height=1;
  const L=(r,g,b)=>{const f=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(r)+.7152*f(g)+.0722*f(b)};
  return T.map(t=>{q.clearRect(0,0,1,1);q.fillStyle=t.c;q.fillRect(0,0,1,1);const f=q.getImageData(0,0,1,1).data,a=t.o*f[3]/255,D=g.getImageData(t.x,t.y,Math.max(1,t.w),Math.max(1,t.h)).data,v=[];for(let j=0;j<D.length;j+=28){const k=j-j%4,bg=[D[k],D[k+1],D[k+2]],fg=bg.map((z,n)=>f[n]*a+z*(1-a)),A=L(...bg),B=L(...fg);v.push((Math.max(A,B)+.05)/(Math.min(A,B)+.05))}v.sort((x,y)=>x-y);return{...t,r:+v[Math.floor(v.length*.02)].toFixed(2)}})},{img,T});
 const need=t=>t.size>=24||t.bold&&t.size>=18.6?3:4.5;R.sort((x,y)=>x.r-y.r);console.log(w,name,R.length,'texts, lowest',R[0]?.r,'| below:',R.filter(t=>t.r<need(t)).map(t=>`${t.r} ${t.t} [${t.k}] ${Math.round(t.size)}px`).join(' ; ')||'none');
 };
await p.goto(BASE);await p.waitForTimeout(3000);await m('opening');await p.click('#play');await p.waitForTimeout(2500);await m('listening');await p.waitForSelector('#choices button',{timeout:30000});await p.waitForTimeout(1200);await m('question');
await p.click('#choices button:nth-child(2)');await p.waitForTimeout(2300);await m('loss');await p.click('#hear-young');await p.waitForTimeout(9500);await m('young');
await p.click('#to-sign');await p.waitForTimeout(3500);await m('sign');
for(const k of ['own','all','trust']){if(k==='own')await p.click('#open-own');else await p.click(`dialog[open] [data-to=${k}]`);await p.waitForTimeout(1800);await m(k);}
await c.close();}
await b.close();
