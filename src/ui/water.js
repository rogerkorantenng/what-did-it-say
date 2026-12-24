// The scene: dusk over open water, with the words of the announcement written on it.
// Two layers. The water is drawn soft and small; the lettering is drawn sharp above it.
const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;
const HEAD = '#version 300 es\nprecision highp float;\n';
const WATER = HEAD + `
uniform vec2 R; uniform float T,hz,calm,dim; uniform vec4 rings[8]; uniform sampler2D sky0; uniform float photo,boat; out vec4 o;` + NOISE + `
const float SX=.7;
// The sky is a photograph, graded down to dusk. The water below reflects the same picture.
float SOFT=0.;
vec3 sky(float e,float x){
 e=max(e,0.);
 if(photo>.5){ float A=R.x/R.y; vec2 u=vec2(.735+(x-SX)*A*.46,1.-min(e*1.10,.985));
  u.x=1.-abs(1.-abs(u.x)); vec3 t=textureLod(sky0,u,SOFT).rgb; float l=dot(t,vec3(.3,.5,.2));
  t=pow(t,vec3(1.95,2.15,2.05))*vec3(.80,.66,.70); float g=l*l; t=mix(vec3(g*.62,g*.70,g*.80),t,.70+.18*smoothstep(.45,.85,l)); t.g=min(t.g,t.r*.66+t.b*.34);
  t*=mix(1.,.34,smoothstep(.06,.80,e)); float dx=x-SX; t*=mix(.62,1.,exp(-dx*dx*3.5)); t+=vec3(1.,.46,.17)*.26*exp(-dx*dx*9.-e*13.);
  return max(t,0.); }
 vec3 c=mix(vec3(.98,.56,.27),vec3(.78,.50,.38),smoothstep(0.,.07,e));
 c=mix(c,vec3(.34,.43,.45),smoothstep(.04,.22,e));
 c=mix(c,vec3(.075,.17,.235),smoothstep(.16,.52,e));
 c=mix(c,vec3(.02,.055,.095),smoothstep(.45,1.1,e));
 float dx=(x-SX);
 c*=mix(.62,1.,exp(-dx*dx*2.4));
 c+=vec3(1.,.5,.2)*.75*exp(-dx*dx*16.-e*17.);
 return c;}
// Height and slope of the swell together, so that each octave is worked out once.
vec3 noised(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),du=6.*f*(1.-f);
 float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+vec2(1,1)),k=a-b-c+d;
 return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,du*(vec2(b-a,c-a)+k*u.yx));}
vec2 slope(vec2 p,float d){float a=.5,fr=1.;vec2 s=vec2(0);mat2 m=mat2(.8,.6,-.6,.8),r=mat2(1.);
 for(int i=0;i<5;i++){vec3 n=noised(p+T*vec2(.10,.34)*(1.+float(i)*.35));float fade=1./(1.+pow(fr*d*.045,2.));
  s+=a*fr*fade*(n.yz*r);p=m*p*2.03+7.;r=m*r;fr*=2.03;a*=.5;}return s;}
void main(){
 vec2 uv=gl_FragCoord.xy/R; float y=1.-uv.y, asp=R.x/R.y, x=uv.x; vec3 c;
 if(y<hz){
  float e=(hz-y)*1.7; c=sky(e,x);
  float cl=noise(vec2(x*asp*2.+T*.006,e*26.))*.6+noise(vec2(x*asp*5.-T*.004,e*60.))*.4;
  if(photo<.5) c=mix(c,c*vec3(.55,.56,.66)+vec3(.09,.03,.01)*exp(-e*8.),smoothstep(.5,.78,cl)*.75*smoothstep(.015,.07,e));
  // Two ridges, far and near, each paler where the haze lies on the water.
  float lx0=x*asp, px1=1.4/R.y, up=hz-y;
  float far=(.012+.030*noise(vec2(lx0*2.3+4.,3.))+.010*noise(vec2(lx0*7.,5.))+.003*noise(vec2(lx0*24.,6.)))*smoothstep(.66,.12,x);
  float near=(.004+.022*noise(vec2(lx0*3.7,8.))+.007*noise(vec2(lx0*13.,2.))+.003*noise(vec2(lx0*41.,6.)))*smoothstep(.40,.05,x)+.017*noise(vec2(lx0*4.+9.,1.))*smoothstep(.84,1.04,x);
  vec3 hazy=sky(.02,x)*.62;
  c=mix(c,mix(hazy,vec3(.13,.17,.21),.45+.25*smoothstep(0.,.03,up)),smoothstep(-px1,px1,far-up)*.8);
  c=mix(c,mix(hazy,vec3(.05,.075,.10),.62+.3*smoothstep(0.,.02,up)),smoothstep(-px1,px1,near-up)*.95);
  c+=vec3(.9,.46,.2)*.10*exp(-up*70.);
  float gx=lx0*34., id=floor(gx), lx=(fract(gx)-.5-.6*(hash(vec2(id,2.))-.5))/34., on=step(.62,hash(vec2(id,4.)))*smoothstep(.40,.08,x)*(.35+.65*hash(vec2(id,7.)));
  float ly=up-.003-.007*hash(vec2(id,9.)), r2=(lx*lx+ly*ly)*810000.;
  on*=.85+.15*sin(T*1.3+id*2.);
  c+=on*vec3(1.,.70,.38)*(exp(-r2*.55)*.8+exp(-r2*.05)*.22);
 } else {
  SOFT=2.;
  float v=(y-hz)/(1.-hz), d=1./(v+.045);
  vec2 p=vec2((x-.5)*asp*d*1.5,d*3.4);
  float amp=calm*(.35+.65*smoothstep(0.,.25,v));
  vec2 n=slope(p,d)*amp*.72;
  for(int i=0;i<8;i++){ vec4 r=rings[i]; if(r.w<=0.)continue;
   vec2 q=(vec2(x,y)-r.xy)*vec2(asp,3.4); float l=length(q), w=l-r.z*.26;
   float f=sin(w*60.)*exp(-w*w*170.)*r.w*exp(-r.z*.75)*smoothstep(0.,.3,r.z); n+=normalize(q+1e-4)*f*.95; }
  float e=.015+v*.62+n.y*(.10+.34*v), rx=x+n.x*(.05+.16*v);
  float fr=mix(.92,.52,smoothstep(0.,.8,v));
  vec3 deep=mix(vec3(.014,.075,.095),vec3(.016,.075,.105),v);
  c=sky(abs(e),rx)*fr+deep;
  float path=exp(-pow((rx-SX)/(.05+.20*v),2.));
  c+=vec3(1.,.55,.24)*path*pow(clamp(.5-n.y*1.1+n.x*.3,0.,1.),4.)*(1.5-v*.7)*(1.-dim*.75);
  c*=mix(1.,.90,smoothstep(.0,.35,v));
  c=mix(c,sky(0.,x)*.8,exp(-v*60.)*.6);
  float bw=(x+n.x*.02-boat)*asp; c*=1.-.65*exp(-bw*bw*320.-v*34.); c+=vec3(1.,.66,.32)*exp(-bw*bw*700.-v*11.)*smoothstep(.45,.85,.5-n.y*.8)*.8;
  c*=1.-dim*.22*smoothstep(.45,1.,v);
 }
 vec2 q=uv-.5; c*=1.-dot(q,q)*.55;
 c+=(hash(gl_FragCoord.xy+fract(T))-.5)*.012;
 o=vec4(pow(c,vec3(.92)),1.);
}`;
const WORD_V = HEAD + `
layout(location=0) in vec2 a; uniform vec4 quad,tex; uniform vec2 V,tilt; out vec2 t,q; out float sy;
void main(){ q=a; vec2 p=quad.xy+a*quad.zw; t=tex.xy+a*tex.zw; sy=p.y/V.y;
 float s=mix(.925,1.04,clamp((p.y-tilt.x)/tilt.y,-.2,1.2)); p.x=V.x*.5+(p.x-V.x*.5)*s;
 float w=1./s; gl_Position=vec4((p.x/V.x*2.-1.)*w,(1.-p.y/V.y*2.)*w,0.,w); }`;
const WORD_F = HEAD + `
in vec2 t,q; in float sy; uniform sampler2D S; uniform vec2 px; uniform float mirror,run,light,T,z,vis,seed,lit,calm,lodk; out vec4 o;` + NOISE + `
void main(){
 vec2 p=q*vec2(px.x/px.y,1.)*3.;
 vec2 w=vec2(noise(p*1.7+vec2(seed,T*.55))+.5*noise(p*4.1-T*.5+seed),noise(p*1.9-vec2(T*.5,seed))+.5*noise(p*4.3+T*.45))-.75;
 float str=(.010*calm+.17*z*z);
 vec2 d=w*str; d.x+=z*z*.10*(noise(vec2(q.y*22.,seed+T*.35))-.5);
 vec2 u=t+d*vec2(px.y/px.x,1.)*vec2(1.)*texScale();
 o=vec4(0);
}`;
// The final fragment shader for a word (kept in one place, with the texture scale passed in).
const WORD_FRAG = WORD_F.replace('out vec4 o;', 'uniform vec2 ts; out vec4 o; vec2 texScale(){return ts;}')
  .replace('vec2 u=t+d*vec2(px.y/px.x,1.)*vec2(1.)*texScale();\n o=vec4(0);', `vec2 u=t+d*texScale();
 float ex=min(q.x,1.-q.x)*px.x/(px.y*.5), ey=min(q.y,1.-q.y)*2., edge=smoothstep(0.,.44,ex)*smoothstep(0.,.30,ey);
 float body=textureLod(S,u,max(0.,lodk-.4)+z*4.3).r;
 float tear=smoothstep(.30,.62,noise(p*vec2(3.,7.)+seed+T*.22)+(1.-z)*.75);
 float a=body*tear*mix(1.,.72,z);
 float halo=textureLod(S,u,lodk+4.).r, wide=textureLod(S,u+vec2(0.,-.006),lodk+5.).r;
 float glint=noise(p*vec2(5.,16.)+vec2(0.,T*1.1));
 vec3 top=mix(vec3(1.,.985,.95),vec3(1.,.93,.83),smoothstep(.35,.75,q.y));
 vec3 ink=mix(top,vec3(.40,.68,.72),smoothstep(0.,.75,z));
 float up=1.-smoothstep(0.,.45,z);
 vec3 glow=vec3(1.,.62,.30)*(wide*.16+halo*glint*.20)*up*(.35+lit);
 float shade=clamp(wide*.75+halo*.5,0.,.72)*up;
 float A=a+(1.-a)*shade;
 if(light>.999){ink=vec3(0);} vec4 letters=vec4(ink*a+glow*(1.-a),A)*edge;
 // Before the answer there are no letters here at all: only light, made from the place on the water, never from the word's shape.
 // A lamp's reflection: thin bars of light, laid down from left to right while the word is spoken.
 // A lost word starts the same way, then its bars snap into flecks and go out, leaving still, dark water.
 if(mirror>0.){ // The foot of the headline breaks on the swell and is thrown back by it.
  float base=.655, below=(q.y-base)*2.; float wob=(noise(vec2(p.x*1.2+seed*3.,q.y*46.-T*1.3))-.5);
  vec2 m2=vec2(t.x+wob*(.05+max(0.,below)*.40)*texScale().x*.5,t.y-(q.y-base)*2.35*ts.y);
  float back=below>0.?textureLod(S,m2,lodk+1.+below*3.).r:0.;
  back*=smoothstep(.50,.03,below)*(.30+.70*smoothstep(.34,.62,noise(vec2(p.x*.9+seed,q.y*62.-T*1.6))));
  float cut=smoothstep(-.10,.0,below)*smoothstep(.03,0.,below); float foot=textureLod(S,t+vec2(wob*.07,0.)*texScale()*smoothstep(-.12,0.,below),lodk).r;
  letters=vec4(mix(ink,ink*vec3(1.,.93,.84),cut)*foot,foot)+vec4(vec3(1.,.80,.58)*back,back)*.62*(1.-foot);
 }
 vec4 shape=vec4(0);
 if(light>.001){
 float X=(q.x-.5)*px.x/(px.y*.5), Y=(q.y-.5)*2.+z*.20, half_=max(.3,px.x/px.y-.52);
 float X0=X; Y+=(noise(vec2(X*2.2+seed,T*.9))-.5)*.09;
 float bars=0., broke=smoothstep(.12,.95,z);
 for(int k=-3;k<=3;k++){ float fk=float(k), y0=fk*.092, taper=1.-.075*fk*fk;
  float hw=half_*taper*(.66+.34*sin(fk*5.3+seed*3.+T*(.9+.13*fk))), off=sin(fk*2.9+seed*1.7+T*.8)*half_*.20;
  float u1=(X-off)/max(hw,.01), th=.032*sqrt(max(0.,1.-u1*u1))+.0001;
  float fleck=noise(vec2(X*7.+fk*13.+seed*5.,fk*3.+T*.25)), stay=1.-smoothstep(fleck*1.05,fleck*1.05+.12,broke*.98);
  float dy=(Y-y0-broke*(fleck-.5)*.16)/th;
  bars+=exp(-dy*dy)*smoothstep(1.,.75,abs(u1))*mix(.35,1.,.5+.5*sin(fk*4.1+seed*2.3+T*.6))*mix(.45,1.,smoothstep(.25,.6,noise(vec2(X*3.+T*.5,fk*9.+seed))))*stay; }
 bars=min(bars,1.);
 float head=mix(-half_-.3,half_+.4,run), lit_=smoothstep(head,head-.30,X0), front=exp(-pow((X0-head+.12)/.16,2.))*step(run,.995)*exp(-Y*Y*9.);
 float live=1.-broke;
 vec3 lc=mix(vec3(1.,.62,.30),vec3(1.,.96,.86),bars); lc=mix(vec3(.85,.34,.14),lc,live);
 float la=bars*lit_*mix(.55,1.,live), lh=exp(-Y*Y*5.-pow(X0/(half_+.05),2.)*1.7)*lit_*(.34+.4*lit)*live;
 float dark=exp(-Y*Y*11.-pow(X0/(half_+.12),2.)*1.6)*broke*.42;
 vec3 add=lc*la+vec3(1.,.54,.24)*(lh+front*.8*live)*(1.-la);
 shape=vec4(add,la+(1.-la)*max(dark,.22*lh))*edge;
 }
 o=mix(letters,shape,light)*vis;`);

function program(g, vs, fs) {
  const p = g.createProgram();
  for (const [k, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) {
    const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h);
    if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(h));
    g.attachShader(p, h);
  }
  g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
  const at = {}; return { p, u: n => at[n] ??= g.getUniformLocation(p, n) };
}
const FONT = '"Gloock"', PADX = .55, PADY = .5;
const meter = document.createElement('canvas').getContext('2d');
const ems = w => { meter.font = `200px ${FONT}, serif`; return meter.measureText(w).width / 200; };

/** The largest lettering that fits the box, broken into lines that are close to even. */
export function layout(widths, box, breaks = [], max = 190, LINE = 1.02) {
  const space = .25, parts = [[]]; widths.forEach((_, i) => { parts.at(-1).push(i); if (breaks[i] && i < widths.length - 1) parts.push([]); });
  const wrap = (part, size, W) => {
    const lines = [[]]; let x = 0;
    for (const i of part) { const w = widths[i]; if (x && (x + w) * size > W) { lines.push([]); x = 0; } lines.at(-1).push(i); x += w + space; }
    return lines;
  };
  const wide = Math.max(...widths), all = s => parts.reduce((n, p) => n + wrap(p, s, box.w).length, 0);
  let lo = 12, hi = max;
  for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (wide * m <= box.w && all(m) * LINE * m <= box.h) lo = m; else hi = m; }
  const size = lo, lines = parts.flatMap(p => {
    const count = wrap(p, size, box.w).length; let a = Math.max(...p.map(i => widths[i])) * size, b = box.w;
    for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (wrap(p, size, m).length <= count) b = m; else a = m; }
    return wrap(p, size, b);
  });
  const y0 = box.y + (box.h - lines.length * LINE * size) / 2, out = [];
  lines.forEach((l, r) => {
    const W = l.reduce((s, i) => s + widths[i], (l.length - 1) * space) * size; let x = box.x + (box.w - W) / 2;
    for (const i of l) { out[i] = { x, y: y0 + r * LINE * size, w: widths[i] * size, size }; x += (widths[i] + space) * size; }
  });
  return out;
}

export function scene(waterEl, wordsEl, { still = false } = {}) {
  const opt = { antialias: false, alpha: false, powerPreference: 'low-power' };
  const g1 = waterEl.getContext('webgl2', opt), g2 = wordsEl.getContext('webgl2', { ...opt, alpha: true, premultipliedAlpha: true });
  if (!g1 || !g2) throw new Error('no webgl2');
  const P1 = program(g1, HEAD + 'layout(location=0) in vec2 a;void main(){gl_Position=vec4(a*2.-1.,0.,1.);}', WATER), P2 = program(g2, WORD_V, WORD_FRAG);
  for (const g of [g1, g2]) { g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); }
  const tex = g2.createTexture();
  let words = [], breaks = [], W = 1, H = 1, box = { x: 0, y: 0, w: 1, h: 1 }, calm = 1, calmTo = 1, dim = .3, quality = .8, sharp = 2, mirror = 0, slow = 0, light = 0, lightTo = 0, rings = [], horizon = 0, high = false, photo = 0, boat = .18, boatTo = .18, atlas = { w: 1, h: 1, px: 100 }, T = 40, last = 0, dirty = true;

  const seaLine = () => high ? (W < 700 ? .40 : .425) : W < 700 ? .15 : .195;
  function resize() {
    W = innerWidth; H = innerHeight; if (still || !horizon) horizon = seaLine();
    const d = Math.min(sharp, devicePixelRatio || 1);
    wordsEl.width = W * d; wordsEl.height = H * d; waterEl.width = W * quality; waterEl.height = H * quality; dirty = true;
  }
  function paint() {
    const px = words.length > 40 ? 90 : 170, MAX = 4096, c = document.createElement('canvas'); let x = 0, y = 0;
    const rh = Math.ceil(px * (1 + 2 * PADY));
    for (const w of words) { const ww = Math.ceil((w.em + 2 * PADX) * px); if (x + ww > MAX) { x = 0; y += rh; } w.at = [x, y, ww, rh]; x += ww; }
    c.width = MAX; c.height = Math.max(rh, y + rh);
    const k = c.getContext('2d'); k.fillStyle = '#000'; k.fillRect(0, 0, c.width, c.height); k.fillStyle = '#fff'; k.font = `${px}px ${FONT}, serif`; k.textBaseline = 'alphabetic';
    for (const w of words) k.fillText(w.text, w.at[0] + PADX * px, w.at[1] + (PADY + .80) * px);
    atlas = { w: c.width, h: c.height, px };
    g2.bindTexture(g2.TEXTURE_2D, tex); g2.texImage2D(g2.TEXTURE_2D, 0, g2.R8, g2.RED, g2.UNSIGNED_BYTE, c); g2.generateMipmap(g2.TEXTURE_2D);
    g2.texParameteri(g2.TEXTURE_2D, g2.TEXTURE_MIN_FILTER, g2.LINEAR_MIPMAP_LINEAR); g2.texParameteri(g2.TEXTURE_2D, g2.TEXTURE_WRAP_S, g2.CLAMP_TO_EDGE); g2.texParameteri(g2.TEXTURE_2D, g2.TEXTURE_WRAP_T, g2.CLAMP_TO_EDGE);
  }
  const ferry = document.getElementById('ferry');
  const img = new Image(); img.onload = () => { const t = g1.createTexture(); g1.bindTexture(g1.TEXTURE_2D, t); g1.texImage2D(g1.TEXTURE_2D, 0, g1.RGB8, g1.RGB, g1.UNSIGNED_BYTE, img); g1.generateMipmap(g1.TEXTURE_2D); g1.texParameteri(g1.TEXTURE_2D, g1.TEXTURE_MIN_FILTER, g1.LINEAR_MIPMAP_LINEAR); for (const w of [g1.TEXTURE_WRAP_S, g1.TEXTURE_WRAP_T]) g1.texParameteri(g1.TEXTURE_2D, w, g1.CLAMP_TO_EDGE); photo = 1; dirty = true; };
  const place = snap => { if (!words.length) return; layout(words.map(w => w.em), box, breaks, 190, mirror ? 1.28 : 1.02).forEach((p, i) => { words[i].to = p; if (snap || !words[i].now) words[i].now = { ...p }; }); dirty = true; };
  const squeeze = y => .925 + .115 * Math.max(-.2, Math.min(1.2, (y - box.y) / box.h));

  function frame(ms) {
    requestAnimationFrame(frame);
    const dt = Math.min(.25, (ms - last) / 1000 || .016); slow = slow * .96 + (ms - last > 25 ? .04 : 0); last = ms;
    // Under 40 frames a second: draw the water smaller, then the lettering, until it is smooth again.
    if (slow > .5 && !document.hidden) { slow = 0; if (quality > .36) { quality *= .78; resize(); } else if (sharp > 1.5) { sharp = 1.5; resize(); } }
    if (still && !dirty) return;
    if (!still) { T += dt; calm += (calmTo - calm) * dt * 1.2; } else calm = calmTo;
    light += (lightTo - light) * (still ? 1 : 1 - Math.exp(-dt * 3));
    let busy = false; const e = 1 - Math.exp(-dt * 5);
    g1.viewport(0, 0, waterEl.width, waterEl.height); g1.useProgram(P1.p);
    g1.uniform2f(P1.u('R'), waterEl.width, waterEl.height); g1.uniform1f(P1.u('T'), T); g1.uniform1f(P1.u('hz'), horizon); g1.uniform1f(P1.u('calm'), calm); g1.uniform1f(P1.u('dim'), dim);
    horizon += (seaLine() - horizon) * (still ? 1 : 1 - Math.exp(-dt * 2.4));
    boat += (boatTo - boat) * (still ? 1 : 1 - Math.exp(-dt * 1.6)); g1.uniform1f(P1.u('photo'), photo); g1.uniform1f(P1.u('boat'), boat); ferry.style.transform = `translate(${boat * W}px, ${horizon * H + 1}px) translate(-50%, -100%)`;
    if (high && !still && (beat -= dt) < 0) { beat = 3.4; for (const k of [0, .55, 1.1]) rings.push({ x: boat * W, y: horizon * H + 4, age: -k, k: 2 }); }
    rings = rings.filter(r => (r.age += dt) < 4.5).slice(-8);
    const rr = new Float32Array(32); rings.forEach((r, i) => rr.set([r.x / W, r.y / H, Math.max(0, r.age), still || r.age < 0 ? 0 : r.k], i * 4)); g1.uniform4fv(P1.u('rings'), rr);
    g1.drawArrays(g1.TRIANGLE_STRIP, 0, 4);

    g2.viewport(0, 0, wordsEl.width, wordsEl.height); g2.clearColor(0, 0, 0, 0); g2.clear(g2.COLOR_BUFFER_BIT); g2.enable(g2.BLEND); g2.blendFunc(g2.ONE, g2.ONE_MINUS_SRC_ALPHA); g2.useProgram(P2.p);
    g2.uniform2f(P2.u('V'), W, H); g2.uniform2f(P2.u('tilt'), mirror ? -1e6 : box.y, mirror ? 1.51e6 : box.h); g2.uniform1f(P2.u('T'), T); g2.uniform1f(P2.u('calm'), calm); g2.uniform1f(P2.u('light'), light); g2.uniform1f(P2.u('mirror'), mirror);
    words.forEach((w, i) => {
      const zt = w.fall > 0 ? w.zMid : w.zTo; if (w.fall > 0) w.fall -= dt;
      const ez = still ? 1 : 1 - Math.exp(-dt * (zt > w.z ? 1.9 : 5.5));
      w.z += (zt - w.z) * (lightTo && zt > w.z && !still ? 1 - Math.exp(-dt * 2.6) : ez); w.vis += (w.visTo - w.vis) * (still ? .35 : 1 - Math.exp(-dt * (w.visTo > w.vis ? 7 : 1.6))); w.lit *= Math.exp(-dt * 1.5);
      for (const k of ['x', 'y', 'w', 'size']) w.now[k] += (w.to[k] - w.now[k]) * (still ? 1 : lightTo ? 1 - Math.exp(-dt * 9) : e);
      if (Math.abs(w.visTo - w.vis) > .004 || w.fall > 0) busy = true;
      if (w.vis < .004) return;
      const n = w.now, s = n.size, bob = still ? 0 : Math.sin(T * .9 + n.x * .006 + n.y * .01) * s * .012 * calm;
      const qx = n.x - PADX * s, qy = n.y + bob + w.z * s * .20 - PADY * s, qw = w.at[2] / atlas.px * s, qh = w.at[3] / atlas.px * s;
      g2.uniform4f(P2.u('quad'), qx, qy, qw, qh);
      g2.uniform4f(P2.u('tex'), w.at[0] / atlas.w, w.at[1] / atlas.h, w.at[2] / atlas.w, w.at[3] / atlas.h);
      g2.uniform2f(P2.u('ts'), w.at[3] / atlas.w, w.at[3] / atlas.h); g2.uniform2f(P2.u('px'), qw, qh);
      g2.uniform1f(P2.u('lodk'), Math.max(0, Math.log2(atlas.px / (s * wordsEl.width / W)))); g2.uniform1f(P2.u('z'), w.z); g2.uniform1f(P2.u('run'), w.run = Math.min(1, w.run + (still ? 1 : dt / w.dur))); g2.uniform1f(P2.u('vis'), w.vis); g2.uniform1f(P2.u('seed'), i * 7.3 + 1); g2.uniform1f(P2.u('lit'), w.lit);
      g2.drawArrays(g2.TRIANGLE_STRIP, 0, 4);
    });
    dirty = busy;
  }
  img.src = '/dusk.jpg';
  resize(); addEventListener('resize', () => { resize(); place(true); });
  requestAnimationFrame(frame);
  // Each word leaves the ferry and travels down to its own place in the sentence.
  const come = w => { if (!still) w.now = { x: boat * W - w.to.w * .06, y: horizon * H - w.to.size * .05, w: w.to.w * .12, size: w.to.size * .12 }; };
  // Rings spread over the water from the ferry, where the voice comes from.
  const ring = k => rings.push({ x: boat * W, y: horizon * H + 4, age: 0, k }); let beat = 0;
  const info = g1.getExtension('WEBGL_debug_renderer_info'); waterEl.dataset.gpu = info ? g1.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  return {
    write(texts, split) { mirror = split ? 1 : 0; breaks = split ? texts.map(t => /[.?!]$/.test(t)) : []; words = texts.map(text => ({ text, em: ems(text), z: 1, zTo: 1, zMid: .5, vis: 0, visTo: 0, fall: 0, lit: 0, run: 1, dur: .3 })); if (words.length) paint(); place(true); },
    room(b, snap) { if (b.w > 0 && (b.x !== box.x || b.y !== box.y || b.w !== box.w || b.h !== box.h)) { box = b; place(!!snap); } },
    /** 'up' stands on the water; 'gone' sinks past reading; 'under' lies just below, after the answer is known; 'off' is not spoken yet. */
    set(i, how, quiet, dur = 0) {
      const w = words[i]; if (!w) return; dirty = true; if (dur) { w.run = 0; w.dur = dur; if (how === 'gone') { w.zTo = 1; w.visTo = 1; come(w); w.lit = .7; w.zMid = 0; w.z = 0; w.vis = .6; w.fall = Math.min(.45, dur); return; } if (how === 'up' && lightTo) { come(w); w.z = 0; w.vis = .6; } }
      if (how === 'up') { const back = w.zTo > 0 && !lightTo; w.zTo = 0; w.fall = 0; w.visTo = 1; w.lit = quiet ? .2 : back ? 5 : .6; if (!quiet && lightTo) ring(1); }
      if (how === 'gone') { if (!quiet) { w.fall = .42; w.zMid = .62; } w.zTo = 1; w.visTo = lightTo ? 1 : .5; }
      if (how === 'under') { w.zTo = .70; w.fall = 0; w.visTo = .56; }
      if (how === 'off') { w.zTo = 1; w.visTo = 0; w.fall = 0; }
    },
/** The middle of a run of words, which must share a line. */
    where(a, b = a) { const p = words[a].to, q = words[b].to, s = squeeze(p.y + p.size), l = p.x, r = q.x + q.w; return { x: W / 2 + ((l + r) / 2 - W / 2) * s, y: p.y + p.size * .60, w: (r - l) * s, size: p.size }; },
    sameLine: (a, b) => words[a].to.y === words[b].to.y,
    /** Light only, with no letters. `now` skips the change so that no letter is ever part-shown. */
    wordless(v, now) { lightTo = v ? 1 : 0; if (now) light = lightTo; dirty = true; },
    /** 0 to 1: how far the ferry has crossed. */
    sail(v) { boatTo = W < 700 ? .20 + .60 * v : .18 + .64 * v; if (!still || !v || v > .99) dirty = true; },
    /** Look out at the horizon, or down at the water. */
    lookUp(v) { high = v; dirty = true; },
    calm(v) { calmTo = v; dirty = true; }, dim(v) { dim = v; dirty = true; },
  };
}
