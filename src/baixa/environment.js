// Relevo, calçada, rio, céu, árvores, candeeiros, elétrico e transeuntes.
import * as THREE from 'three';
import { LEVE } from '../ue5/render/leve';
import { relogio } from './monumentos.js';
import { BUMP_GLSL } from '../ue5/render/shade';
import { rng, hash, pick, canvas, texture, Batch, merge, boxAt } from './util.js';
import { night } from './facades.js';

export function makeGround(G) {
  const raw = (x, z) => {
    const u = Math.min(G.nx - 1.001, Math.max(0, (x - G.x) / G.s)), v = Math.min(G.nz - 1.001, Math.max(0, (z - G.z) / G.s)), i = u | 0, j = v | 0, a = u - i, b = v - j, h = G.h, o = j * G.nx + i;
    return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + G.nx] * (1 - a) + h[o + G.nx + 1] * a) * b;
  };
  // rampa do Cais das Colunas: desce do cais até à água entre os dois pilares
  return (x, z) => {
    const h = raw(x, z), s = (x - 78) * .295 + (z - 478) * .955, l = Math.abs((x - 78) * .955 - (z - 478) * .295);
    if (s < 0 || l > 26) return h;
    const k = Math.min(1, s / 34) * (1 - Math.max(0, (l - 18) / 8));
    return h * (1 - k) + .35 * k;
  };
}

const EXT = 1360, X0 = -720, Z0 = -720;      // área coberta pelas máscaras
const poly = (g, p, sc) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo']((p[i] - X0) * sc, (p[i + 1] - Z0) * sc); };

/** a faixa de rodagem nunca encosta às casas: onde a rua é estreita sobra sempre passeio dos dois lados. Muda `data.roads` uma vez só */
export function fitRoads(data) {
  if (data.fitted) return; data.fitted = true;
  const segs = []; for (const b of data.buildings) for (let i = 0, q = b.p; i < q.length; i += 2) segs.push([q[i], q[i + 1], q[(i + 2) % q.length], q[(i + 3) % q.length]]);
  for (const r of data.roads) if (/footway|steps|path|pedestrian/.test(r.k)) r.w = 0;  // são passeio, não estrada
  for (const r of data.roads) if (r.w > 4) {
    const xs = r.p.filter((_, i) => !(i & 1)), zs = r.p.filter((_, i) => i & 1), x0 = Math.min(...xs) - 12, x1 = Math.max(...xs) + 12, z0 = Math.min(...zs) - 12, z1 = Math.max(...zs) + 12, close = segs.filter(s => Math.max(s[0], s[2]) > x0 && Math.min(s[0], s[2]) < x1 && Math.max(s[1], s[3]) > z0 && Math.min(s[1], s[3]) < z1);
    const gaps = []; for (let i = 0; i < r.p.length - 2; i += 2) { const [ax, az, bx, bz] = r.p.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 6));
      for (let k = 0; k < n; k++) { const x = ax + (bx - ax) * (k + .5) / n, z = az + (bz - az) * (k + .5) / n; let d = 1e9; for (const [px, pz, qx, qz] of close) { const ex = qx - px, ez = qz - pz, t = Math.min(1, Math.max(0, ((x - px) * ex + (z - pz) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(px + ex * t - x, pz + ez * t - z)); } gaps.push(d); } }
    gaps.sort((a, b) => a - b); const g = gaps[Math.floor(gaps.length * .2)] ?? 9; r.w = Math.max(3.4, Math.min(r.w, (g - 1.55) * 2));
  }
}

function masks(data) {
  fitRoads(data);
  const N = LEVE === 2 ? 1024 : LEVE ? 2048 : 4096, s = N / EXT, [c, g] = canvas(N), [d, k] = canvas(2048), t = 2048 / EXT;
  g.fillStyle = '#00f'; g.fillRect(0, 0, N, N);                     // R asfalto, G relva, B água
  g.fillStyle = '#000'; poly(g, data.land, s); g.fill();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = '#0f0'; for (const p of data.grass) { poly(g, p, s); g.fill(); }
  g.globalCompositeOperation = 'source-over'; g.lineCap = g.lineJoin = 'round';
  const order = { service: 0, residential: 1, tertiary: 2, secondary: 3, primary: 4 };
  for (const r of [...data.roads].sort((a, b) => (order[a.k] ?? 0) - (order[b.k] ?? 0))) if (r.w) { g.strokeStyle = '#f00'; g.lineWidth = r.w * s; poly(g, r.p, s); g.stroke(); }
  // meio píxel de esbatimento: a máscara passa a dizer a distância à berma e o lancil sai direito em vez de aos degraus
  { const [o, q] = canvas(N); q.globalCompositeOperation = 'lighter'; for (const [x, y] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [1.4, 1.4], [-1.4, 1.4], [1.4, -1.4], [-1.4, -1.4]]) { q.globalAlpha = 1 / 9; q.drawImage(c, x, y); } g.drawImage(o, 0, 0); o.width = o.height = 1; }
  k.fillStyle = '#000'; k.fillRect(0, 0, 2048, 2048);               // R ondas, G terreiro, B motivos da Rua Augusta
  for (const q of data.squares) if (q.n === 'Praça Dom Pedro IV') { k.fillStyle = '#f00'; poly(k, q.p, t); k.fill(); }
  k.fillStyle = '#0f0'; poly(k, [-35, 344, 87, 311, 126, 433, 8.7, 466], t); k.fill();
  k.strokeStyle = '#00f'; k.lineWidth = 19 * t; k.lineCap = 'butt'; poly(k, [-139.7, -226.5, -22.5, 156.3, 12.6, 271], t); k.stroke();
  return [texture(c, { srgb: false }), texture(d, { srgb: false })];
}

function cobbles() {
  const n = 1024, k = 30, q = n / k, [c, g] = canvas(n), R = rng(21);
  g.fillStyle = '#8d8474'; g.fillRect(0, 0, n, n);
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
    const v = 186 + R() * 62, e = () => (R() - .5) * q * .42; g.fillStyle = `rgb(${v},${v - 4 - R() * 6},${v - 12 - R() * 16})`;
    const x = i * q + q * .08, y = j * q + q * .08, w = q * .9;
    g.beginPath(); g.moveTo(x + Math.abs(e()), y + Math.abs(e())); g.lineTo(x + w - Math.abs(e()), y + Math.abs(e())); g.lineTo(x + w - Math.abs(e()), y + w - Math.abs(e())); g.lineTo(x + Math.abs(e()), y + w - Math.abs(e())); g.fill();
    g.fillStyle = `rgba(90,80,65,${R() * .16})`; g.fill();
  }
  return texture(c, { repeat: true, aniso: 16 });
}
/** arabesco das bandas laterais da Rua Augusta: volutas de basalto em calcário, um módulo de 2,4 × 4,8 m espelhado ao meio */
function scroll() {
  const w = 256, h = 512, [c, g] = canvas(w, h); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round';
  const spiral = (x, y, r, a, dir, turns, lw) => { let p = null; for (let i = 0; i <= 60; i++) { const t = i / 60, R = r * (1 - t * .86), b = a + dir * turns * 6.2832 * t, q = [x + Math.cos(b) * R, y + Math.sin(b) * R]; if (p) { g.lineWidth = lw * (1 - t * .45); g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); } p = q; } };
  const leaf = (x, y, a, l, b) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .5, -b, l, 0); g.quadraticCurveTo(l * .5, b, 0, 0); g.fill(); g.restore(); };
  for (const m of [0, 1]) { g.save(); if (m) { g.translate(0, h); g.scale(1, -1); }
    spiral(84, 92, 62, 1.6, 1, 1.35, 17); spiral(188, 178, 50, -1.5, -1, 1.25, 15); g.lineWidth = 15; g.beginPath(); g.moveTo(84, 154); g.bezierCurveTo(130, 158, 150, 128, 188, 128); g.stroke();
    leaf(146, 92, -.5, 74, 20); leaf(150, 70, -1.15, 62, 16); leaf(110, 178, 2.5, 74, 18); leaf(120, 206, 2.0, 58, 14); leaf(30, 30, .7, 40, 12); leaf(228, 232, -2.2, 44, 13);
    g.restore(); }
  g.save(); g.translate(128, 256); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); leaf(6, 0, 0, 30, 10); } g.restore();
  return texture(c, { srgb: false, repeat: true, aniso: 16 });
}
/** paralelepípedo de basalto em fiadas desencontradas */
function setts() {
  const n = 1024, k = 16, q = n / k, [c, g] = canvas(n), R = rng(77); g.fillStyle = '#4b4741'; g.fillRect(0, 0, n, n);
  for (let j = 0; j < k * 1.5; j++) for (let i = -1; i <= k * .75; i++) { const h = q / 1.5, w = q * 4 / 3, x = i * w + (j % 2) * w * .5 + 2, y = j * h + 2, v = 120 + R() * 78, e = () => R() * 5; for (const ox of x + w > n ? [0, -n] : [0]) { g.fillStyle = `rgb(${v},${v * .985},${v * .95})`; g.beginPath(); g.roundRect ? g.roundRect(x + ox + e(), y + e() * .6, w - 5 - e(), h - 5 - e() * .6, 7) : g.rect(x + ox, y, w - 6, h - 6); g.fill(); g.fillStyle = `rgba(255,250,240,${R() * .12})`; g.fillRect(x + ox + 10, y + 5, w * .5, h * .3); } }
  return texture(c, { repeat: true, aniso: 16 });
}
function noiseTex(seed, base, amp) {
  const [c, g] = canvas(512), R = rng(seed), im = g.createImageData(512, 512);
  for (let i = 0; i < im.data.length; i += 4) { const v = base + (R() - .5) * amp; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return texture(c, { repeat: true });
}

// pesadas de pintar e iguais em todos os cenários da cidade
const kept = {};
export function buildGround(data, H, scene, wet = null) {
  const [mA, mB] = kept.masks ??= masks(data), step = 5, nx = 236, nz = 260, P = [], N = [];
  const gx0 = data.grid.x, gz0 = data.grid.z;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = gx0 + i * step, z = gz0 + j * step; const sr = (x - 78) * .295 + (z - 478) * .955, lr = Math.abs((x - 78) * .955 - (z - 478) * .295); P.push(x, H(x, z) - (sr > 0 && lr < 19 ? .45 : 0), z); const a = H(x + 3, z) - H(x - 3, z), b = H(x, z + 3) - H(x, z - 3), l = Math.hypot(a, 6, b); N.push(-a / l, 6 / l, -b / l); }
  // em talhões: só se desenham os que estão à vista, cada um com o pormenor da sua distância
  const tiles = [], TX = 47, TZ = 52;
  for (let tz = 0; tz < nz - 1; tz += TZ) for (let tx = 0; tx < nx - 1; tx += TX) {
    const x1 = Math.min(tx + TX, nx - 1), z1 = Math.min(tz + TZ, nz - 1), w = x1 - tx + 1, p = [], n = [], I = [];
    for (let j = tz; j <= z1; j++) for (let i = tx; i <= x1; i++) { const o = (j * nx + i) * 3; p.push(P[o], P[o + 1], P[o + 2]); n.push(N[o], N[o + 1], N[o + 2]); }
    for (let j = 0; j < z1 - tz; j++) for (let i = 0; i < w - 1; i++) { const o = j * w + i; I.push(o, o + w, o + 1, o + 1, o + w, o + w + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(I); g.userData.borda = true; tiles.push(g);
  }
  const mat = new THREE.MeshStandardMaterial({ roughness: .9 });
  const U = { mA: { value: mA }, mB: { value: mB }, cob: { value: kept.cob ??= cobbles() }, set: { value: kept.set ??= setts() }, scr: { value: kept.scr ??= scroll() }, noi: { value: kept.noise ??= noiseTex(5, 128, 150) }, uPud: wet?.puddles ?? { value: 0 }, uT: wet?.time ?? { value: 0 }, uRip: wet?.ripples ?? { value: 0 }, uCube: { value: wet?.cube ?? null }, uFlip: { value: -1 } };
  mat.addEventListener('dispose', () => { mA.dispose(); mB.dispose(); });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;uniform sampler2D mA,mB,cob,noi,set,scr;uniform float uPud,uT,uRip;uniform samplerCube uCube;uniform float uFlip;float wetR;float gPud;${BUMP_GLSL}
      float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      // anéis da chuva: gradiente de ondas circulares em células
      vec2 rip(vec2 p,float t){vec2 g=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(k==0?1.7:2.9)+float(k)*7.3,i=floor(q),f=fract(q)-.5;float r=hs(i),a=fract(t*(.7+.5*r)+r*9.);vec2 o=f-(vec2(hs(i+3.1),hs(i+5.7))-.5)*.5;float d=length(o);g+=o/(d+.001)*sin((d-a*.5)*62.)*smoothstep(.09,.0,abs(d-a*.5))*(1.-a);}return g;}`)
      .replace('#include <color_fragment>', `
      vec2 q=(vW.xz-vec2(${X0}.,${Z0}.))/${EXT}.;q.y=1.-q.y;
      vec4 a=texture2D(mA,q),b=texture2D(mB,q);
      if(a.b>.5)discard;
      // eixos da malha pombalina
      vec2 e=vec2(dot(vW.xz,vec2(.955,-.295)),dot(vW.xz,vec2(.295,.955)));
      // pedra miúda assente em diagonal
      vec2 cu=vec2(e.x+e.y,e.y-e.x)*.7071/1.85+(texture2D(noi,e/7.).rg-.5)*.012;vec3 st=texture2D(cob,cu).rgb;float big=texture2D(noi,vW.xz/90.).r*.5+texture2D(noi,vW.xz/23.).r*.5;
      // ao longe as juntas fundem-se: menos contraste, como nas fotografias
      float lj0=smoothstep(9.,46.,length(vViewPosition));st=mix(st,vec3(.80,.775,.73),lj0*.75);
      vec3 col=pow(st,vec3(1.15))*vec3(1.08,1.01,.90)*(.93+.14*texture2D(noi,e/1.3).r);
      float dark=0.;
      // mar largo do Rossio: ondas estreitas e desencontradas, de basalto cinzento
      float amp=1.15+.75*sin(e.x*.61+e.y*.19),wv=sin(e.y*6.2832/1.22+sin(e.x*6.2832/3.7+sin(e.y*.42)*.7)*amp*1.5),wf=max(fwidth(wv),.1);
      float onda=smoothstep(-wf,wf,wv);onda=mix(onda,.5,smoothstep(1.2,2.6,fwidth(e.y*6.2832/1.22)));
      dark=max(dark,step(.5,b.r)*onda);
      // Rua Augusta: grelha de losangos entre duas cercaduras e bandas de volutas junto às casas
      float ax=dot(vW.xz-vec2(-139.7,-226.5),vec2(.9563,-.2925)),ay=dot(vW.xz,vec2(.2925,.9563));
      float r=abs(ax),fw=max(fwidth(ax),.012);
      #define FITA(d,w) (1.-smoothstep((w)-fw,(w)+fw,abs(d)))
      vec2 lz=vec2(ax/3.45,ay/3.45);float l1=abs(fract((lz.x+lz.y)*.5+.5)-.5)*2.*3.45*.7071,l2=abs(fract((lz.x-lz.y)*.5+.5)-.5)*2.*3.45*.7071;
      float mot=max(FITA(l1,.13),FITA(l2,.13))*step(r,3.45);
      mot=max(mot,max(FITA(r-3.45,.13),FITA(r-3.95,.05)));mot=max(mot,FITA(r-6.15,.09));
      if(r>4.05&&r<6.05)mot=max(mot,smoothstep(.35,.6,texture2D(scr,vec2((r-4.05)/2.,ay/4.)).r));
      dark=max(dark,step(.5,b.b)*mot*step(r,6.3));
      col=mix(col,st*mix(vec3(.17,.172,.178),vec3(.235,.232,.226),step(.5,b.r))*(.8+.4*texture2D(noi,e/.9).r),dark);
      // lajeado claro do Terreiro do Paço
      vec2 sl=fract(e/vec2(1.6,.8)+vec2(floor(e.y/.8)*.5,0.));float jo=smoothstep(0.,.02,sl.x)*smoothstep(0.,.03,sl.y);
      col=mix(col,vec3(.56,.50,.405)*(.84+.16*jo)*(.86+.28*texture2D(noi,e/6.).r),smoothstep(.45,.55,b.g));
      // placa central do Terreiro: chão cor de areia cortado por linhas claras em diagonal, que lembram as rotas das cartas de marear
      vec2 tp=e-vec2(-69.6,384.4);float bd=min(min(78.-abs(tp.x),tp.y+76.),52.-tp.y),tf=max(fwidth(tp.x)+fwidth(tp.y),.01);
      if(bd>0.){vec2 dg=vec2(tp.x+tp.y,tp.x-tp.y)*.7071;float d1=(.5-abs(fract(dg.x/15.)-.5))*15.,d2=(.5-abs(fract(dg.y/15.)-.5))*15.;
        float ln=max(1.-smoothstep(.17-tf,.17+tf,d1),1.-smoothstep(.17-tf,.17+tf,d2))*step(1.2,bd);ln=max(ln,1.-smoothstep(.6-tf,.6+tf,abs(bd-.6)));
        float lj=smoothstep(0.,.02,sl.x)*smoothstep(0.,.03,sl.y),pl=hs(floor(e/vec2(1.6,.8)+vec2(floor(e.y/.8)*.5,0.)));
        vec3 pc=mix(vec3(.47,.385,.285)*(.9+.2*pl),vec3(.70,.65,.555),ln)*mix(1.,.8+.2*lj,1.-smoothstep(20.,60.,length(vViewPosition)))*(.86+.28*texture2D(noi,e/6.).r);col=mix(col,pc,smoothstep(0.,tf,bd));st=mix(st,vec3(.8),smoothstep(0.,tf,bd));}
      float as=smoothstep(.5-fwidth(a.r),.5+fwidth(a.r),a.r);
      vec3 par=texture2D(set,e/2.6+.37).rgb;
      col=mix(col,par*vec3(.36,.355,.34)*(.8+.45*texture2D(noi,vW.xz/3.).r),as);
      float kw=max(fwidth(a.r),.02),kerb=smoothstep(.3-kw,.3+kw,a.r)*(1.-as);
      float kj=smoothstep(.0,.012,abs(fract(max(abs(e.x),abs(e.y))/.9)-.5)*.9);col=mix(col,vec3(.42,.385,.32)*(.85+.3*texture2D(noi,vW.xz/1.7).r)*mix(.6,1.,kj),kerb);
      // a sombra do degrau do lado da estrada, e a sujidade que lá se junta
      col*=1.-.55*smoothstep(.80,.5,a.r)*as;
      vec3 gr=mix(vec3(.13,.21,.07),vec3(.25,.31,.12),texture2D(noi,vW.xz/2.).r);col=mix(col,gr,smoothstep(.4,.6,a.g));
      col*=.70+.6*big;
      diffuseColor.rgb=col;wetR=mix(.78,.93,as);
      float low=texture2D(noi,vW.xz/37.+.13).r*.45+texture2D(noi,vW.xz/11.).r*.35+texture2D(noi,vW.xz/3.7).r*.2;
      gPud=smoothstep(.565,.50,low+.05*(1.-as)-.055*as-.03*kerb)*(1.-smoothstep(.4,.6,a.g))*step(.001,uPud);
      gPud=clamp(gPud*smoothstep(0.,.5,uPud)*(.55+uPud*.7),0.,1.);
      diffuseColor.rgb*=mix(1.,mix(mix(.86,.55,as),.30,gPud),step(.001,uPud));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.06,.045),gPud*.55);
      wetR=mix(mix(wetR,.66,step(.001,uPud)),.5,gPud);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal=relief(normal,vViewPosition,(st.r*(1.-as)+par.r*as*.7)*.016*(1.-gPud)*smoothstep(24.,8.,length(vViewPosition)));
      if(uPud>.001){vec2 w=rip(vW.xz,uT)*uRip*.16*smoothstep(26.,3.,length(vViewPosition));
      vec2 wq=vW.xz+(texture2D(noi,vW.xz/19.+uT*.004).rg-.5)*6.;w+=vec2(sin(wq.x*3.1+wq.y*1.7+uT*1.3),cos(wq.y*2.7-wq.x*1.9+uT*1.1))*.011*smoothstep(38.,4.,length(vViewPosition));
      normal=normalize(mix(normal,normalize((viewMatrix*vec4(w.x,1.,w.y,0.)).xyz),gPud));}`)
      .replace('#include <opaque_fragment>', `if(uPud>.001){vec3 nw=inverseTransformDirection(normal,viewMatrix),vd=inverseTransformDirection(normalize(-vViewPosition),viewMatrix),rr=reflect(vd,normalize(mix(vec3(0.,1.,0.),nw,.75)));rr.y=abs(rr.y);
        float fr=.05+.95*pow(1.-max(dot(-vd,nw),0.),4.);vec3 mir=textureCube(uCube,vec3(uFlip*rr.x,rr.yz)).rgb;if(any(isnan(mir))||any(isinf(mir)))mir=vec3(.03,.04,.045);outgoingLight=mix(outgoingLight,mir,clamp(fr*(gPud*.92+(1.-gPud)*.26),0.,.95));}
      #include <opaque_fragment>`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=wetR;');
  };
  for (const g of tiles) { const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); m.userData.wet = U; m.userData.rank = 6; }

  // muro do cais e carris
  const q = new Batch(), wall = new THREE.Color('#a89f8c'), steel = new THREE.Color('#5d6164'), sulco = new THREE.Color('#15140f'), L = data.land;
  const ex = v => Math.abs(v - gx0) < 1 || Math.abs(v - gx0 - (data.grid.nx - 1) * 10) < 1;
  for (let i = 0; i < L.length - 2; i += 2) { const [a, b, c, d] = [L[i], L[i + 1], L[i + 2], L[i + 3]]; if (b < 300 && d < 300 || ex(a) && ex(c)) continue; for (const [p, r, s, t] of [[a, b, c, d], [c, d, a, b]]) q.quad([p, -2, r], [s, -2, t], [s, H(s, t) + .02, t], [p, H(p, r) + .02, r], wall); }
  scene.add(q.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 })));
  // catenária: fio de contacto por cima de cada via e, de vez em quando, um cabo de parede a parede
  { const f = new Batch(), k = new THREE.Color('#1b1d1f'), fio = (a, b, w) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, ox = -dz / l * w, oz = dx / l * w; f.quad([a[0], a[1] - w, a[2]], [b[0], b[1] - w, b[2]], [b[0], b[1] + w, b[2]], [a[0], a[1] + w, a[2]], k); f.quad([a[0] - ox, a[1], a[2] - oz], [b[0] - ox, b[1], b[2] - oz], [b[0] + ox, b[1], b[2] + oz], [a[0] + ox, a[1], a[2] + oz], k); };
    // os cabos só se esticam onde há paredes dos dois lados a que os prender
    const casa = (x, z) => data.buildings.some(b => { const p = b.p; let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; });
    const parede = (x, z, a, b) => { for (let d = 2.5; d < 13; d += .5) if (casa(x + a * d, z + b * d)) return d; return 0; };
    for (const t of data.trams) { let run = 9; for (let i = 0; i < t.length - 2; i += 2) { const dx = t[i + 2] - t[i], dz = t[i + 3] - t[i + 1], l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / 9)); for (let j = 0; j < n; j++) { const p = u => [t[i] + dx * u / n, H(t[i] + dx * u / n, t[i + 1] + dz * u / n) + 5.35, t[i + 1] + dz * u / n]; fio(p(j), p(j + 1), .011); } for (; run < l; run += 27) { const u = run / l, x = t[i] + dx * u, z = t[i + 1] + dz * u, y = H(x, z) + 5.42, ea = parede(x, z, dz / l, -dx / l), eb = parede(x, z, -dz / l, dx / l), q = (s, e) => [x - dz / l * e * s, y + .1 * e, z + dx / l * e * s]; if (ea && eb) { fio(q(-1, ea), [x, y, z], .008); fio([x, y, z], q(1, eb), .008); } } run -= l; } }
    scene.add(f.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }), false)); }
  const rl = new Batch();
  for (const t of data.trams) for (let i = 0; i < t.length - 2; i += 2) {
    const dx = t[i + 2] - t[i], dz = t[i + 3] - t[i + 1], l = Math.hypot(dx, dz), n = Math.ceil(l / 8);
    for (let k = 0; k < n; k++) for (const o of [-.45, .45]) { const p = f => { const x = t[i] + dx * f / n - dz / l * o, z = t[i + 1] + dz * f / n + dx / l * o; return [x, z]; }, [ax, az] = p(k), [bx, bz] = p(k + 1), ox = -dz / l * .032, oz = dx / l * .032; { const s = Math.sign(o) * -2.6; rl.quad([ax + ox * (s + 1), H(ax, az) + .028, az + oz * (s + 1)], [bx + ox * (s + 1), H(bx, bz) + .028, bz + oz * (s + 1)], [bx + ox * (s - 1), H(bx, bz) + .028, bz + oz * (s - 1)], [ax + ox * (s - 1), H(ax, az) + .028, az + oz * (s - 1)], sulco); } rl.quad([ax + ox, H(ax, az) + .03, az + oz], [bx + ox, H(bx, bz) + .03, bz + oz], [bx - ox, H(bx, bz) + .03, bz - oz], [ax - ox, H(ax, az) + .03, az - oz], steel); }
  }
  scene.add(rl.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .42, side: THREE.DoubleSide }), false));
}

export function buildWater(scene) {
  const n = 256, [c, g] = canvas(n), im = g.createImageData(n, n), R = rng(9), W = [];
  for (let i = 0; i < 26; i++) W.push([Math.round((R() - .5) * 14), Math.round((R() - .5) * 14), R() * 6.28, .3 + R()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 0, b = 0; for (const [u, v, p, h] of W) { const k = Math.cos((u * x + v * y) / n * 6.2832 + p) * h; a += k * u; b += k * v; } const o = (y * n + x) * 4; im.data[o] = 128 + a * 1.3; im.data[o + 1] = 128 + b * 1.3; im.data[o + 2] = 255; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0);
  const t = texture(c, { srgb: false, repeat: true }); t.repeat.set(420, 420);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3c6a70', roughness: .16, metalness: .1, normalMap: t, normalScale: new THREE.Vector2(.5, .5) }));
  m.position.set(0, .05, 4800); scene.add(m);
  // margem sul, Ponte 25 de Abril e Cristo Rei, em posição aproximada
  const far = new THREE.Group(), hill = new THREE.MeshStandardMaterial({ color: '#7c8a78', roughness: 1 });
  const s = new THREE.Shape(); s.moveTo(-5200, 0); const r = rng(4); for (let x = -5200; x <= 4200; x += 130) s.lineTo(x, x < 900 ? 55 + 34 * Math.sin(x / 340) + r() * 16 : Math.max(8, 60 - (x - 900) / 20) + r() * 8); s.lineTo(4200, 0);
  const b = new THREE.Mesh(new THREE.ShapeGeometry(s), hill); b.position.set(0, 0, 2500); b.rotation.y = Math.PI; b.scale.x = -1; b.material.side = THREE.DoubleSide; far.add(b);
  const br = new Batch(), red = new THREE.Color('#a3483c'), wh = new THREE.Color('#cfcac0');
  const A = [-3440, 1640], Z = [-3440, 2650]; for (const [x, z] of [A, Z]) { for (const o of [-12, 12]) br.box(x + o, 95, z, 1, 0, 6, 190, 8, red); for (const y of [70, 120, 185]) br.box(x, y, z, 1, 0, 24, 6, 6, red); }
  br.box(-3440, 70, 2100, 1, 0, 22, 9, 2300, red);
  for (let i = 0; i < 40; i++) { const f = i / 40, y = f => 78 + 110 * (2 * f - 1) ** 2, z0 = A[1] + f * 1010, z1 = z0 + 25.4; br.box(-3440, (y(f) + y(f + 1 / 40)) / 2, (z0 + z1) / 2, 1, 0, 5, 5 + Math.abs(y(f) - y(f + 1 / 40)), 26, red); }
  br.box(-3050, 110, 2900, 1, 0, 14, 82, 14, wh); br.box(-3050, 165, 2900, 1, 0, 7, 28, 6, wh); br.box(-3050, 170, 2900, 1, 0, 28, 4, 4, wh);
  const mm = br.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), false); far.add(mm); scene.add(far);
  scene.userData.agua = { mesh: m, normal: t };
  return dt => { t.offset.x += dt * .012; t.offset.y += dt * .02; };
}

export function buildSky(scene) {
  const U = { sun: { value: new THREE.Vector3(0, 1, 0) }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, cl: { value: 1 }, star: { value: 0 }, t: { value: 0 }, solo: { value: new THREE.Color() }, env: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 sun,top,hor,glow;uniform float cl,star,t,env;uniform vec3 solo;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      const mat2 RT=mat2(.8,.6,-.6,.8);
      float nuv(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=RT*p*2.07+3.1;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(y,.55));float s=max(dot(v,sun),0.);
      c+=glow*(pow(s,6.)*.35+pow(s,60.)*.5);c+=glow*smoothstep(.9994,.9997,s)*12.*(1.-star);
      vec2 p=v.xz/(y+.14)*1.15+t*.004;p+=.35*vec2(nuv(p*.6+7.),nuv(p*.6+2.));float f=nuv(p);
      // relevo: compara a espessura aqui com a um passo na direção do sol
      vec2 sd=normalize(sun.xz+1e-4)*.16;float g=nuv(p+sd),k=smoothstep(.47,.66,f)*smoothstep(.0,.16,v.y)*cl,luz=clamp(.55+(f-g)*4.2,0.,1.),bd=1.-smoothstep(.5,.66,f);
      vec3 cs=mix(hor*.62+top*.12,vec3(1.03)*max(hor.r,.12)+glow*.30,luz)+glow*(bd*pow(s,3.)*.8);
      if(star>.5)cs=vec3(.095,.07,.06)*(.6+.8*luz);c=mix(c,cs,k*.86);
      c+=star*step(.9995,h(floor(v.xz/(y+.3)*260.)))*smoothstep(.2,.6,y)*.5+star*vec3(.16,.085,.035)*smoothstep(.42,.0,y);
      // para a luz ambiente: chão claro por baixo e, à altura das casas, fachadas que devolvem o sol
      if(env>.5){c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.03,1.,.95),.62);float lit=.55+.75*max(dot(normalize(v.xz+1e-4),-normalize(sun.xz+1e-4)),0.);c=mix(c,solo*lit,smoothstep(.42,.12,v.y)*.75);c=mix(c,solo*.8,smoothstep(.02,-.1,v.y));}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat); m.frustumCulled = false; m.userData.rank = 9; scene.add(m);
  return { U, mesh: m };
}

/** casca fendida ao alto, com manchas de líquenes */
function casca() {
  const [c, g] = canvas(256), R = rng(9); g.fillStyle = '#8d8378'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { const x = R() * 256, y = R() * 256, l = 14 + R() * 46, v = 60 + R() * 110; g.strokeStyle = `rgba(${v},${v * .94},${v * .86},.55)`; g.lineWidth = 1 + R() * 3.4; for (const o of [0, -256]) { g.beginPath(); g.moveTo(x, y + o); g.quadraticCurveTo(x + (R() - .5) * 9, y + o + l / 2, x + (R() - .5) * 6, y + o + l); g.stroke(); } }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(150,156,128,${R() * .25})`; g.beginPath(); g.ellipse(R() * 256, R() * 256, 6 + R() * 16, 5 + R() * 10, 0, 0, 7); g.fill(); }
  const t = texture(c, { repeat: true }); t.repeat.set(3, 2); return t;
}
export function buildStreetLife(data, H, scene, wallLamps, { people = null, tramStop = null, traffic = null, colliders = null } = {}) {
  // o mapa põe alguns candeeiros e árvores em cima da faixa: vão para a borda do passeio
  for (const l of [...data.lamps, ...data.trees]) for (let v = 0; v < 3; v++) { let b = null; for (const r of data.roads) if (r.w > 2) for (let i = 0; i < r.p.length - 2; i += 2) { const [ax, az, bx, bz] = r.p.slice(i, i + 4), dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((l[0] - ax) * dx + (l[1] - az) * dz) / (dx * dx + dz * dz || 1))), ox = l[0] - ax - dx * t, oz = l[1] - az - dz * t, d = Math.hypot(ox, oz), f = r.w / 2 + .55 - d; if (f > .01 && (!b || f > b[0])) b = [f, d > .05 ? ox / d : dz / Math.hypot(dx, dz), d > .05 ? oz / d : -dx / Math.hypot(dx, dz)]; } if (!b) break; l[0] += b[1] * b[0]; l[1] += b[2] * b[0]; }
  const figueira = []; if (people) { // Praça da Figueira: árvores a norte e a poente, esplanada à sombra delas
    const at = (u, v) => [-70 + u * .295 + v * .955, -297 + u * .955 - v * .295], ok = ([x, z]) => data.roads.every(r => r.w < 2 || distVia(r.p, x, z) > r.w / 2 + 1.6) && Math.hypot(x + 55.9, z + 287.5) > 9;
    const ar = [...[-17, -9.5, -2, 5.5, 13, 20].map(v => at(-21, v)), ...[-12, -4, 4, 12].map(u => at(u, -19)), ...[-17, -9.5, -2].map(v => at(20, v))].filter(ok); data.trees.push(...ar.map(p => p.map(q => +q.toFixed(2))));
    for (let u = -9; u <= 13; u += 3.3) for (const v of [-14.5, -11.2]) { const p = at(u, v); if (ok(p)) figueira.push([...p, .3, 2]); }
  }
  const O = new THREE.Object3D(), STRIDE = 1.42; // metros por ciclo de dois passos: é o que impede os pés de patinar
  // árvores: tufos de folhas com normais esféricas
  const [c, g] = canvas(512), R = rng(31);
  // cada cartão é um raminho: haste e folíolos aos pares, como os das tipuanas e dos lódãos das praças
  g.lineCap = 'round'; for (let i = 0; i < 34; i++) { const x = 256 + (R() - .5) * 330, y = 256 + (R() - .5) * 330, a = R() * 6.283, l = 60 + R() * 60, v = .55 + R() * .6; g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = `rgb(${70 * v},${62 * v},${36 * v})`; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.stroke(); for (let k = 0; k < 9; k++) for (const e of [-1, 1]) { const w = v * (.85 + R() * .3); g.fillStyle = `rgb(${78 * w},${104 * w},${44 * w})`; g.save(); g.translate(l * (k + .8) / 9, 0); g.rotate(e * (.95 + R() * .3)); g.beginPath(); g.ellipse(11, 0, 11, 4.6, 0, 0, 7); g.fill(); g.restore(); } g.restore(); }
  const cards = [], tufos = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, u = i < 3 ? .55 : i < 7 ? .1 : -.3, r = i < 3 ? .3 : .68; return [Math.cos(a) * r, u + (R() - .5) * .2, Math.sin(a) * r, .42 + R() * .16]; });
  for (let i = 0; i < 132; i++) { const [tx, ty, tz, tr] = tufos[i % 11], u = R() * 2 - 1, a = R() * 6.283, s = Math.sqrt(1 - u * u), r = tr * (.55 + .45 * R()), o = [s * Math.cos(a), u * .8, s * Math.sin(a)], p = [tx + o[0] * r, ty + o[1] * r, tz + o[2] * r], q = new THREE.PlaneGeometry(.62, .62).rotateX(R() * 3).rotateY(R() * 6).translate(...p), nn = q.attributes.normal; for (let k = 0; k < 4; k++) { const v = [o[0] * .7 + p[0] * .5, o[1] * .7 + p[1] * .5 + .3, o[2] * .7 + p[2] * .5], l = Math.hypot(...v); nn.setXYZ(k, v[0] / l, v[1] / l, v[2] / l); } cards.push(q); }
  const leaf = merge(cards), ramo = (a, b, r0, r1, n = 7) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); return new THREE.CylinderGeometry(r1, r0, l, n, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
  // tronco até 0,62 e pernadas que entram na copa
  // fuste contínuo, de raiz alargada e ligeiramente torto; as pernadas nascem dentro dele
  const fuste = () => { const R = [[-.02, .3], [.012, .235], [.04, .2], [.1, .178], [.22, .16], [.36, .148], [.5, .138], [.6, .13], [.68, .1], [.74, .02]], N = 10, p = [], uv = [], ix = []; R.forEach(([y, r], j) => { const cx = Math.sin(y * 4.2) * .025, cz = Math.sin(y * 3.1 + .6) * .02; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, k = r * (1 + (y < .06 ? .2 : .05) * Math.sin(a * 5 + 1)); p.push(cx + Math.cos(a) * k, y, cz + Math.sin(a) * k); uv.push(i / N, y); if (j && i < N) { const u = (j - 1) * (N + 1) + i, v = u + N + 1; ix.push(u, v, u + 1, v, v + 1, u + 1); } } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const n = g.attributes.normal; for (let j = 0; j < R.length; j++) { const u = j * (N + 1), v = u + N, q = [0, 1, 2].map(k => n.array[u * 3 + k] + n.array[v * 3 + k]), l = Math.hypot(...q); for (const w of [u, v]) n.setXYZ(w, q[0] / l, q[1] / l, q[2] / l); } return g; };
  const trunk = merge([fuste(), ...tufos.slice(0, 9).map(([x, y, z], i) => ramo([-.02 + x * .06, .54 + (i % 3) * .03, z * .06], [x * 1.5, .82 + y * .22 + (i % 3) * .03, z * 1.5], .075, .02, 5))]);
const FM = new THREE.MeshStandardMaterial({ map: texture(c), alphaTest: .42, side: THREE.DoubleSide, roughness: .75 }), TM = new THREE.MeshStandardMaterial({ map: casca(), color: '#8b7f72', roughness: 1 }), bosques = new Map(); data.trees.forEach(([x, z], i) => { const k = Math.floor(x / 70) + ',' + Math.floor(z / 70); (bosques.get(k) || bosques.set(k, []).get(k)).push([x, z, i]); });
  for (const lote of bosques.values()) {
    const lm = new THREE.InstancedMesh(leaf, FM, lote.length), tm = new THREE.InstancedMesh(trunk, TM, lote.length);
    lote.forEach(([x, z, i], j) => { const G = Math.hypot(x + 205, z + 308) < 75 || Math.hypot(x + 60, z + 295) < 45, r = hash(i + 5), h = (G ? 4.4 : 3) + r * 2.2, w = (2.3 + hash(i + 77) * 1.5) * (G ? 1.35 : 1), y = H(x, z); O.rotation.set(0, r * 6.3, 0); O.position.set(x, y + h + w * .65, z); O.scale.set(w * 1.1, w, w * 1.1); O.updateMatrix(); lm.setMatrixAt(j, O.matrix); lm.setColorAt(j, new THREE.Color().setHSL(.17 + r * .07, .16 + r * .18, .80 + hash(i + 31) * .16)); O.position.y = y - .2; O.scale.set(w * .42, h + w * .75, w * .42); O.updateMatrix(); tm.setMatrixAt(j, O.matrix); });
    for (const m of [lm, tm]) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); }
  }
  // candeeiros de pé (OSM) e de parede (regra de 7 em 7 vãos)
  const lantern = [new THREE.CylinderGeometry(.2, .127, .47, 6)], iron = new THREE.MeshStandardMaterial({ color: '#1d2422', roughness: .5, metalness: .4 });
  const glow = new THREE.MeshStandardMaterial({ color: '#e8e2cf', emissive: '#ffb765', emissiveIntensity: 0 });
  // lanterna sextavada de caixilho, coroa e pinha; a mesma no poste e na parede
  const tubo = (P, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p))), P.length * 3, r, 5), volta = (cy, cz, r, a0, t, w, x = 0) => tubo(Array.from({ length: 12 }, (_, i) => { const k = i / 11, q = r * (1 - k * .78), a = a0 + t * k; return [x, cy + Math.sin(a) * q, cz + Math.cos(a) * q]; }), w);
  const frame = [...Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3 + Math.PI / 6; return tubo([[Math.sin(a) * .135, -.24, Math.cos(a) * .135], [Math.sin(a) * .172, 0, Math.cos(a) * .172], [Math.sin(a) * .212, .24, Math.cos(a) * .212]], .011); }),
    new THREE.CylinderGeometry(.225, .225, .025, 6).translate(0, .245, 0), new THREE.CylinderGeometry(.15, .13, .03, 6).translate(0, -.245, 0), new THREE.CylinderGeometry(.09, .24, .13, 6).translate(0, .32, 0), new THREE.CylinderGeometry(.075, .06, .07, 6).translate(0, .42, 0), new THREE.CylinderGeometry(.03, .1, .06, 6).translate(0, .485, 0), new THREE.SphereGeometry(.028, 6, 5).translate(0, .53, 0), new THREE.CylinderGeometry(.05, .015, .1, 6).translate(0, -.31, 0)];
  const post = merge([new THREE.LatheGeometry([[.24, 0], [.24, .1], [.19, .14], [.17, .5], [.2, .54], [.2, .6], [.1, .7], [.085, .8], [.075, 1.9], [.1, 1.94], [.1, 2], [.066, 2.06], [.05, 3.3], [.085, 3.36], [.05, 3.42], [.04, 3.52], [.09, 3.58], [0, 3.6]].map(p => new THREE.Vector2(...p)), 10), boxAt(0, 3.22, 0, .56, .035, .035), new THREE.SphereGeometry(.035, 6, 5).translate(.28, 3.22, 0), new THREE.SphereGeometry(.035, 6, 5).translate(-.28, 3.22, 0), ...frame.map(g => g.clone().translate(0, 3.86, 0))]);
  const arm = merge([...frame.map(g => g.clone()), tubo([[0, .53, 0], [0, .64, -.02], [0, .68, -.12], [0, .66, -.4], [0, .64, -.76]], .02), volta(.42, -.36, .2, 1.5, 7.2, .013), volta(.22, -.62, .15, 1.2, -6.6, .012), tubo([[0, -.12, -.74], [0, .1, -.72], [0, .3, -.6], [0, .56, -.24]], .015), boxAt(0, .3, -.755, .13, .95, .03), new THREE.SphereGeometry(.05, 6, 5).translate(0, -.2, -.75), new THREE.SphereGeometry(.05, 6, 5).translate(0, .8, -.75), volta(.78, -.1, .09, -1.4, 6, .011)]);
  const put = (geo, mat, list, f) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((v, i) => { O.rotation.set(0, 0, 0); O.scale.set(1, 1, 1); f(v, i); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m; };
  const praca = (x, z) => Math.hypot(x + 205, z + 308) < 80 || Math.hypot(x + 56, z + 287) < 48 || Math.hypot(x - 40, z - 390) < 95 ? 1.42 : 1, extra = []; if (people) for (const [cx, cz, U, V] of [[-207.5, -307, [-66, -44, -22, 22, 44, 62], [-17, 17]], [-55.9, -287.5, [-24, 0, 24], [-24, 24]]]) for (const u of U) for (const v of V) { const x = cx + u * .295 + v * .955, z = cz + u * .955 - v * .295; if (data.lamps.every(l => Math.hypot(l[0] - x, l[1] - z) > 12) && data.trees.every(l => Math.hypot(l[0] - x, l[1] - z) > 2) && data.roads.every(r => r.w < 6 || distVia(r.p, x, z) > r.w / 2 + .8)) extra.push([x, z]); }
  const posts = [...data.lamps, ...extra].map(([x, z]) => [x, H(x, z), z, praca(x, z)]), all = [...posts.map(p => [p[0], p[1] + 3.86 * p[3], p[2], p[3]]), ...wallLamps.map(l => l.slice(0, 3))];
  // a lanterna trabalhada só existe à volta de quem passa; ao longe fica a silhueta
  const caixa = y => [new THREE.CylinderGeometry(.225, .225, .03, 6).translate(0, y + .245, 0), new THREE.CylinderGeometry(.05, .24, .2, 6).translate(0, y + .36, 0), new THREE.CylinderGeometry(.14, .05, .1, 6).translate(0, y - .27, 0)];
  const perto = (geo, far, list, f) => { const a = new THREE.InstancedMesh(geo, iron, Math.min(list.length, 48)), b = new THREE.InstancedMesh(far, iron, list.length), mats = list.map(v => { O.rotation.set(0, 0, 0); O.scale.set(1, 1, 1); f(v); O.updateMatrix(); return O.matrix.clone(); }); let ox = 1e9, oz = 1e9; for (const m of [a, b]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
    return p => { if (Math.hypot(p.x - ox, p.z - oz) < 4) return; ox = p.x; oz = p.z; let i = 0, j = 0; list.forEach((v, k) => { const d = Math.hypot(v[0] - ox, v[2] - oz); if (d < 34 && i < 48) a.setMatrixAt(i++, mats[k]); else if (d < 260) b.setMatrixAt(j++, mats[k]); }); a.count = i; b.count = j; a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true; }; };
  const refaz = [perto(post, merge([new THREE.CylinderGeometry(.05, .08, 3.4, 6).translate(0, 1.9, 0), new THREE.CylinderGeometry(.16, .24, .7, 6).translate(0, .35, 0), boxAt(0, 3.22, 0, .56, .04, .04), ...caixa(3.86)]), posts, v => { O.position.set(v[0], v[1], v[2]); O.scale.setScalar(v[3]); }), perto(arm, merge([...caixa(0), boxAt(0, .62, -.38, .04, .05, .76), boxAt(0, .3, -.755, .1, .9, .03), boxAt(0, .2, -.6, .03, .5, .03)]), wallLamps, v => { O.position.set(v[0], v[1], v[2]); O.rotation.y = v[3]; })]; put(lantern[0], glow, all, v => O.position.set(...v));
  // halos de luz no chão, só visíveis à noite
  const [hc, hg] = canvas(128), gr = hg.createRadialGradient(64, 64, 2, 64, 64, 64); for (let i = 0; i <= 8; i++) gr.addColorStop(i / 8, `rgba(255,192,120,${(.62 * (1 - i / 8) ** 2 * (1 + i / 8)).toFixed(3)})`); hg.fillStyle = gr; hg.fillRect(0, 0, 128, 128);
  const pool = put(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texture(hc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .5, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), all, v => O.position.set(v[0], H(v[0], v[2]) + .07, v[2])); pool.castShadow = false; pool.visible = false;

  // esplanadas onde o OSM indica lugares sentados no exterior
  // nunca na faixa de rodagem nem nos carris
  function distVia(p, x, z) { let d = 1e9; for (let i = 0; i < p.length - 2; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = Math.min(1, Math.max(0, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - p[i] - dx * t, z - p[i + 1] - dz * t)); } return d; }
  const livre = ([x, z]) => data.trams.every(t => distVia(t, x, z) > 3) && data.roads.every(r => r.w < 4 || distVia(r.p, x, z) > r.w / 2 + 1);
  const spots = data.tables.flatMap(([x, z, r], i) => [-2.6, 0, 2.6].map(o => [x + Math.cos(r) * o, z - Math.sin(r) * o, r, i]));
  if (people) { // esplanadas ao longo das arcadas do Terreiro, de guarda-sol branco, e ao meio da Rua Augusta
    const ex = (a, b) => [a * .955 + b * .295, -a * .295 + b * .955];
    for (const [a, b0, b1] of [[19.5, 316, 344], [19.5, 366, 392], [-155.5, 322, 350], [-155.5, 372, 398]]) for (let b = b0; b < b1; b += 3.3) for (const o of [0, a < 0 ? 3.1 : -3.1]) spots.push([...ex(a + o, b), .3, 0]);
    for (const k of [.2, .42, .63, .82]) for (let j = 0; j < 4; j++) { const f = k + j * 3.2 / 400, x = -139.7 + 117.2 * f, z = -226.5 + 382.8 * f; spots.push([x, z, .3 + Math.PI / 2, 0]); }
  }
  spots.push(...figueira);
  spots.splice(0, spots.length, ...spots.filter(livre));
  if (people && colliders) for (const [x, z] of spots) colliders.push([x - .4, z - .4, x + .4, z - .4], [x + .4, z - .4, x + .4, z + .4], [x + .4, z + .4, x - .4, z + .4], [x - .4, z + .4, x - .4, z - .4]);
  const chair = o => [boxAt(o, .45, 0, .42, .04, .42), boxAt(o + Math.sign(o) * .2, .7, 0, .04, .5, .42), ...[-.18, .18].flatMap(a => [-.18, .18].map(b => boxAt(o + a, .22, b, .03, .45, .03)))];
  const poeMesa = v => { O.position.set(v[0], H(v[0], v[1]), v[1]); O.rotation.y = v[2]; };
  const mesas = put(merge([new THREE.CylinderGeometry(.36, .36, .03, 24).translate(0, .73, 0), new THREE.CylinderGeometry(.03, .03, .7, 10).translate(0, .37, 0), ...chair(.72), ...chair(-.72)]), new THREE.MeshStandardMaterial({ color: '#6c665c', roughness: .6 }), spots, poeMesa);
  // guarda-sol: pano esticado entre oito varas, folho a toda a volta, mastro com base de betão
  const pano = (() => { const N = 48, P = [], I = [], prof = [[.03, 2.86], [.5, 2.74], [1, 2.56], [1.5, 2.36], [1.515, 2.33], [1.5, 2.16]]; for (const [r, y] of prof) for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, k = Math.abs(Math.sin(a * 4)), q = r * (1 - .055 * k * (r / 1.5)); P.push(Math.cos(a) * q, y - .05 * k * (r / 1.5) - (y < 2.2 ? .035 * Math.sin(a * 32) : 0), Math.sin(a) * q); }
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g; })();
  const vara = (a) => { const c = Math.cos(a), q = Math.sin(a), d = new THREE.Vector3(c * 1.44, -.44, q * 1.44), l = d.length(); return new THREE.CylinderGeometry(.009, .009, l, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(c * .74, 2.59, q * .74); };
  put(merge([new THREE.CylinderGeometry(.024, .024, 2.86, 12).translate(0, 1.43, 0), new THREE.SphereGeometry(.035, 10, 8).translate(0, 2.89, 0), new THREE.CylinderGeometry(.045, .045, .09, 12).translate(0, 2.3, 0), new THREE.CylinderGeometry(.24, .27, .08, 24).translate(0, .04, 0), new THREE.CylinderGeometry(.035, .035, .3, 12).translate(0, .2, 0), ...Array.from({ length: 8 }, (_, i) => vara(i * Math.PI / 4))]), new THREE.MeshStandardMaterial({ color: '#a9a498', roughness: .5, metalness: .2 }), spots, poeMesa);
  const par = put(pano, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), spots, poeMesa); spots.forEach((v, i) => par.setColorAt(i, new THREE.Color(['#efe6d2', '#a8362c', '#2d5747'][v[3] % 3])));

  // elétrico
  const tram = tramModel(); scene.add(tram);
  const route = data.trams.map(p => { let near = 1e9, l = 0; for (let i = 0; i < p.length; i += 2) { near = Math.min(near, Math.hypot(p[i] + 20, p[i + 1] - 155)); if (i) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); } return [near < 40 ? l : 0, p]; }).sort((a, b) => b[0] - a[0])[0][1];
  const cum = [0]; for (let i = 2; i < route.length; i += 2) cum.push(cum.at(-1) + Math.hypot(route[i] - route[i - 2], route[i + 1] - route[i - 1]));
  const along = s => { let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const f = Math.min(1, Math.max(0, (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1))); return [route[2 * i - 2] + (route[2 * i] - route[2 * i - 2]) * f, route[2 * i - 1] + (route[2 * i + 1] - route[2 * i - 1]) * f]; };
  let ts = 0; { let best = 1e9; for (let s = 0; s < cum.at(-1); s += 4) { const [x, z] = along(s), d = tramStop ? Math.hypot(x - tramStop[0], z - tramStop[1]) : Math.hypot(x + 60, z - 168); if (d < best) { best = d; ts = s; } } } let dir = 1;

  // transeuntes nos percursos pedonais
  const paths = [[[-139.7, -226.5], [-22.5, 156.3], [14.2, 276.6]], [[-215, -345], [-172, -238]], [[-233, -318], [-190, -240]], [[-30, 325], [70, 440]], [[80, 325], [10, 440]], [[22, -194], [-190, -128]], [[-10, 300], [60, 470]]];
  const n = people ? 170 : 1, ppl = []; for (let i = 0; i < n; i++) { const p = paths[i < 84 ? 0 : 1 + i % 6], L = p.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - p[k][0], q[1] - p[k][1]), 0); ppl.push({ p, L, s: hash(i * 3) * L, d: hash(i * 5) < .5 ? 1 : -1, o: i < 84 ? (hash(i * 7) < .5 ? -1 : 1) * (2 + hash(i * 23) * 2.9) : (hash(i * 7) - .5) * 5.4, v: 1 + hash(i * 11) * .5, h: .92 + hash(i * 13) * .14 }); }
  // e quem está parado: pares e trios à conversa, gente ao telemóvel
  const quietos = []; if (people) for (const [cx, cz, r, m] of [[-196, -290, 26, 12], [-215, -335, 14, 5], [40, 372, 42, 12], [16, 296, 9, 5], [80, 474, 13, 6], [-70, -10, 3, 2], [-104, -118, 3, 2], [-40, 88, 3, 2], [-8, 200, 3, 2], [-125, -190, 4, 3], [-62, -280, 13, 4], [112, 372, 4, 4], [-198, -112, 7, 3]]) for (let i = 0; i < m; i++) { const h = hash(cx * 3 + i * 7), a = h * 6.283, R = r * Math.sqrt(hash(cz + i * 13)), x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R, g = 1 + Math.floor(hash(i * 5 + cx) * 3); if (!livre([x, z]) || !data.land || data.fountains?.some(f => Math.hypot((f[0] ?? f.x) - x, (f[1] ?? f.z) - z) < 7) || Math.hypot(x - 47, z - 388) < 9 || Math.hypot(x + 207.5, z + 307) < 6) continue; for (let k = 0; k < g; k++) { const b = a + k * 6.283 / g, d = g > 1 ? .52 : 0, q = [x + Math.cos(b) * d, z + Math.sin(b) * d]; quietos.push({ x: q[0], z: q[1], a: g > 1 ? Math.atan2(x - q[0], z - q[1]) + (hash(k + i) - .5) * .5 : h * 40, f: g === 1 || hash(i * 3 + k) < .2 ? -2 : -1, h: .93 + hash(i * 17 + k) * .13 }); } }
  const crowd = people ? people(scene, n + quietos.length) : null, gente = [...ppl.map(() => ({ x: 1e6, z: 0 })), ...quietos];
  const cars = traffic ? traffic(data, H, scene, colliders) : null;

  let time = 0;
  function update(dt, pos) {
    for (const f of refaz) f(pos);
    time += dt; relogio.value = time % 1000;
    if (!tramStop) ts += dir * dt * 4.5; if (ts > cum.at(-1) - 12) dir = -1; if (ts < 12) dir = 1;
    const [ax, az] = along(ts + 2.6), [bx, bz] = along(ts - 2.6); tram.position.set((ax + bx) / 2, (H(ax, az) + H(bx, bz)) / 2, (az + bz) / 2); tram.rotation.set(0, Math.atan2((ax - bx) * dir, (az - bz) * dir), 0); tram.rotateX(-Math.atan2((H(ax, az) - H(bx, bz)) * dir, 5.2));
    if (!people) return;
    crowd.begin(); ppl.forEach((q, i) => {
      q.s += q.d * q.v * dt; if (q.s > q.L) q.d = -1; if (q.s < 0) q.d = 1;
      let s = q.s, k = 0; while (k < q.p.length - 2) { const l = Math.hypot(q.p[k + 1][0] - q.p[k][0], q.p[k + 1][1] - q.p[k][1]); if (s <= l) break; s -= l; k++; }
      const [x0, z0] = q.p[k], [x1, z1] = q.p[k + 1], l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, w = q.s * .07 + i * 2.4, des = q.o + Math.sin(w) * .55, vira = Math.atan(Math.cos(w) * .0385) * q.d; let x = x0 + dx * s - dz * des, z = z0 + dz * s + dx * des;
      const px = x - pos.x, pz = z - pos.z, pd = Math.hypot(px, pz); if (pd < 1.1 && pd > .01) { x += px / pd * (1.1 - pd); z += pz / pd * (1.1 - pd); }
      q.dir ??= q.d; q.dir += (q.d - q.dir) * Math.min(1, dt * 4); q.ph = (q.ph ?? hash(i * 19)) + q.v * dt / (STRIDE * q.h);
      gente[i].x = x; gente[i].z = z; crowd.put(i, x, H(x, z), z, Math.atan2(dx, dz) - vira * q.d + (1 - q.dir) * Math.PI / 2, q.h, q.ph, pos);
    });
    quietos.forEach((q, i) => crowd.put(n + i, q.x, H(q.x, q.z), q.z, q.a + Math.sin(time * .35 + i * 2) * .09, q.h, q.f, pos));
    crowd.end(); cars?.update(dt, pos, gente, tram);
  }
  /** troca as mesas de caixas pelas digitalizadas; `caos` (0 a 1) é quanto ficou por arrumar */
  const senta = (pecas, caos = 0) => {
    mesas.visible = false;
    spots.forEach(([x, z, r], i) => { const y = H(x, z), q = k => hash(i * 7 + k), cai = q(1) < caos * .35; pecas.add('mesaEsplanada', cai ? [x + .5, y + .34, z, q(2) * 6, 1, 0, 1.45] : [x, y, z, r]);
      for (const e of [-1, 1]) { const tomba = q(3 + e) < caos * .55, d = .72 + caos * q(6 + e) * .7, a = r + caos * (q(9 + e) - .5) * 1.4; pecas.add('cadeiraEsplanada', [x + Math.cos(a) * d * e, y + (tomba ? .2 : 0), z - Math.sin(a) * d * e, tomba ? q(12 + e) * 6 : a - e * Math.PI / 2 + caos * (q(14 + e) - .5), 1, tomba ? -1.5 : 0]); } });
  };
  return { senta, update, cars, perto: p => { for (const f of refaz) f(p); }, lamps: all, setNight(v) { glow.emissiveIntensity = v * 5; pool.visible = v > 0 && !people; cars?.setNight(v); tram.userData.light.emissiveIntensity = v * 1.4; }, tram };
}

export function tramModel() {
  const g = new THREE.Group(), M = o => new THREE.MeshStandardMaterial(o), y = M({ color: '#f2b61c', roughness: .35 }), w = M({ color: '#f4eedd', roughness: .4 }), d = M({ color: '#23211f', roughness: .6 }), gl = M({ color: '#39464a', roughness: .08, metalness: .3, emissive: '#ffc37a', emissiveIntensity: 0 });
  const add = (mat, ...l) => { const m = new THREE.Mesh(merge(l), mat); m.castShadow = true; m.receiveShadow = true; g.add(m); };
  const hullS = (W, L, r) => { const s = new THREE.Shape(); s.moveTo(-W, -L + r); s.quadraticCurveTo(-W, -L, 0, -L - .25); s.quadraticCurveTo(W, -L, W, -L + r); s.lineTo(W, L - r); s.quadraticCurveTo(W, L, 0, L + .25); s.quadraticCurveTo(-W, L, -W, L - r); return s; };
  const ex = (W, L, h, y0) => new THREE.ExtrudeGeometry(hullS(W, L, .9), { depth: h, bevelEnabled: false, curveSegments: 18 }).rotateX(-Math.PI / 2).translate(0, y0, 0);
  add(d, ex(1.02, 3.6, .3, .32), ...[-.55, .55].flatMap(x => [-1.4, 1.4].map(z => new THREE.CylinderGeometry(.34, .34, .12, 16).rotateZ(Math.PI / 2).translate(x, .34, z))), boxAt(0, 3.55, 0, .08, .5, .08), new THREE.CylinderGeometry(.025, .025, 3.6, 6).rotateX(-1.15).translate(0, 4.3, -1.6));
  add(y, ex(1.14, 4, 1.0, .6)); add(gl, ex(1.07, 3.93, .85, 1.6)); add(w, ex(1.16, 4.02, .12, 1.55), ex(1.16, 4.02, .42, 2.45), ex(1.02, 3.8, .16, 2.87), ex(.7, 3.2, .16, 3.03));
  add(w, ...[-1.09, 1.09].flatMap(x => [-3, -2.1, -1.2, -.3, .6, 1.5, 2.4, 3.1].map(z => boxAt(x, 2.02, z, .08, .9, .12))), ...[-3.98, 3.98].flatMap(z => [-.42, .42].map(x => boxAt(x, 2.02, z, .09, .9, .1))));
  const [c, k] = canvas(256, 64); k.fillStyle = '#111'; k.fillRect(0, 0, 256, 64); k.fillStyle = '#ffd98a'; k.font = '600 34px Figtree, sans-serif'; k.textAlign = 'center'; k.fillText('28E  Graça', 128, 44);
  const t = texture(c), s = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: .7 });
  for (const r of [0, Math.PI]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1, .26), s); p.position.set(0, 2.66, r ? -4.3 : 4.3); p.rotation.y = r; g.add(p); const hl = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffe2ad', emissiveIntensity: 1.2 })); hl.position.set(0, 1.1, r ? -4.24 : 4.24); g.add(hl); }
  // o que o olho procura num elétrico: filete, almofadas, ventiladores, limpa-vias, estribos, pegas e para-choques
  const k2 = M({ color: '#1a1816', roughness: .5 }), wd = M({ color: '#5a3a22', roughness: .6 }), br = M({ color: '#a98544', roughness: .35, metalness: .4 }), red = M({ color: '#7a1d14', roughness: .3 });
  add(k2, ex(1.147, 4.007, .018, 1.5), ex(1.147, 4.007, .012, .84), ex(1.146, 4.006, .03, .6));
  add(wd, ...[-1.085, 1.085].flatMap(x => [-2.55, -1.65, -.75, .15, 1.05, 1.95, 2.75].flatMap(z => [boxAt(x, 2.05, z, .05, .035, .78), boxAt(x, 2.42, z, .06, .05, .8), boxAt(x, 1.64, z, .06, .05, .8)])));
  add(k2, ...[-.62, .62].flatMap(x => [-2.4, -1.6, -.8, 0, .8, 1.6, 2.4].map(z => boxAt(x, 3.12, z, .2, .1, .5))));                                   // lanternim
  add(d, ...[-1, 1].flatMap(s => [...Array.from({ length: 9 }, (_, i) => boxAt(-.8 + i * .2, .2, s * (4.18 - Math.abs(i - 4) * .03), .045, .3, .05)), boxAt(0, .36, s * 4.16, 1.8, .06, .07), boxAt(0, .07, s * 4.16, 1.8, .05, .07)]));   // limpa-vias
  add(d, ...[-1, 1].flatMap(s => [-3.35, 3.35].flatMap(z => [boxAt(s * 1.16, .34, z, .26, .045, .8), boxAt(s * 1.12, .5, z, .03, .34, .04)])));                                                     // estribos
  add(br, ...[-1, 1].flatMap(s => [-3.72, -2.96, 2.96, 3.72].map(z => new THREE.CylinderGeometry(.016, .016, 1.1, 8).translate(s * 1.17, 1.6, z))), ...[-1, 1].map(s => new THREE.TorusGeometry(.17, .03, 8, 28).translate(0, 1.1, s * 4.255)));
  add(d, ...[-1, 1].flatMap(s => [new THREE.CylinderGeometry(.05, .07, .26, 12).rotateX(Math.PI / 2).translate(0, .5, s * 4.34), boxAt(0, .56, s * 4.28, .9, .1, .1)]));
  add(red, ...[-1, 1].flatMap(s => [-.72, .72].map(x => new THREE.CylinderGeometry(.055, .055, .05, 14).rotateX(Math.PI / 2).translate(x, .92, s * 4.12))));
  add(k2, ...[-1, 1].flatMap(s => [0, 1, 2, 3, 4].flatMap(i => [boxAt(s * 1.145, .7 + i * .05, -1.7, .012, .018, .7), boxAt(s * 1.145, .7 + i * .05, 1.7, .012, .018, .7)])), ...[-1, 1].map(s => new THREE.CylinderGeometry(.012, .012, .6, 6).rotateZ(.5).translate(.2, 1.95, s * 4.2)));
  add(d, ex(.95, 3.4, .05, .92 + 2.26), boxAt(0, 3.3, 1.9, .5, .16, .9), ...[-1, 1].map(s => new THREE.CylinderGeometry(.018, .018, 6, 6).rotateX(Math.PI / 2).translate(s * .82, 3.13, 0)));
  // interior: bancos de palhinha e varões
  add(wd, ...[-.68, .68].flatMap(x => [-2.4, -1.5, -.6, .3, 1.2, 2.1].flatMap(z => [boxAt(x, 1.62, z, .7, .06, .42), boxAt(x, 1.86, z - .2, .7, .46, .05)])));
  g.userData.light = gl; return g;
}
