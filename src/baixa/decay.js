// A Baixa depois do abandono: tempestade, chuva, hera, carros parados, ervas, detritos e cabos.
import * as THREE from 'three';
import { BUMP_GLSL } from '../ue5/render/shade';
import { rng, hash, canvas, texture, merge, boxAt } from './util.js';

const O = new THREE.Object3D();
/** zona de jogo: Rossio e Figueira até ao cais */
const AREA = (x, z) => x > -270 && x < 175 && z > -385 && z < 480;

function instanced(scene, geo, mat, list, put, shadow = false) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length;
  list.forEach((v, i) => { O.position.set(0, 0, 0); O.rotation.set(0, 0, 0); O.scale.set(1, 1, 1); put(v, i, m); O.updateMatrix(); m.setMatrixAt(i, O.matrix); });
  m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m;
}
/** divide por quarteirões para que só se desenhe o que está perto */
function tiled(scene, geo, mat, list, put, size = 60) {
  const T = new Map(); for (const v of list) { const k = Math.floor(v[0] / size) + ',' + Math.floor(v[2] / size); (T.get(k) || T.set(k, []).get(k)).push(v); }
  return [...T.values()].map(l => instanced(scene, geo, mat, l, put));
}

/** suja as fachadas: escorridos da chuva, humidade junto ao chão e reboco caído */
export function weather(root) {
  root.traverse(o => { const m = o.isMesh && o.material; if (!m || !m.isMeshStandardMaterial || m.userData.gasto) return; m.userData.gasto = true;
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => { prev.call(m, s, r);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw;varying float vGu;').replace('#include <project_vertex>', `#include <project_vertex>
        {vec4 g=vec4(transformed,1.);vec3 gn=normal;
        #ifdef USE_INSTANCING
        g=instanceMatrix*g;gn=mat3(instanceMatrix)*gn;
        #endif
        vGw=(modelMatrix*g).xyz;vGu=normalize(gn).y;}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vGw;varying float vGu;float gH=0.,gR=0.;${BUMP_GLSL}
        float gh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
        float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}`)
        .replace('#include <roughnessmap_fragment>', `{float u=vGw.x+vGw.z*1.13,y=vGw.y;
        float big=gn(vec2(u*.16,y*.2))*.6+gn(vec2(u*.7,y*.6))*.4,run=gn(vec2(u*3.1,y*.16))*.65+gn(vec2(u*9.,y*.4))*.35,fine=gn(vec2(u*17.,y*17.));
        float d=smoothstep(.35,.85,big*.55+run*.5),lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
        vec3 c=mix(diffuseColor.rgb,vec3(lum),.28);c*=mix(1.,.38,d)*(.86+.24*fine);
        float moss=smoothstep(.55,.8,big*.7+fine*.18+run*.2)*(.35+.65*smoothstep(.2,.9,vGu));c=mix(c,vec3(.075,.1,.045)*(.7+fine*.6),moss*.6);
        float bare=smoothstep(.735,.75,gn(vec2(u*.42+7.,y*.5))*.72+gn(vec2(u*2.3,y*2.3))*.22+fine*.1);c=mix(c,vec3(.23,.17,.125)*(.6+.6*fine),bare*step(.12,lum)*.8);
        diffuseColor.rgb=c*.84;
        // relevo e brilho saem da mesma sujidade: reboco caído fica fundo, escorrido fica húmido
        gH=(lum*.010+fine*.004+run*.003-bare*step(.12,lum)*.014)*smoothstep(42.,14.,length(vViewPosition));gR=fine*.14-d*.26+moss*.2+bare*.1;}
        #include <roughnessmap_fragment>
        roughnessFactor=roughnessFactor>.25?clamp(roughnessFactor+gR,.3,1.):roughnessFactor;`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=relief(normal,vViewPosition,gH);'); };
    m.customProgramCacheKey = () => key + '|gasto'; m.needsUpdate = true; });
}

/** gotas em ciclo à volta da câmara, animadas na placa gráfica */
/** chuva em três profundidades: riscos desfocados junto à câmara, a chuva propriamente dita e cortinas ao longe. `dry` = [min, max] de uma caixa onde não chove */
export function buildRain(scene, n = 5200, dry = null) {
  const R = rng(3), p = new Float32Array(n * 12), e = new Float32Array(n * 12), ix = new Uint32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const x = R(), y = R(), z = R(), k = i / n, L = k < .035 ? 0 : k < .62 ? 1 : 2;
    for (let v = 0; v < 4; v++) { p.set([x, y, z], (i * 4 + v) * 3); e.set([v >> 1, (v & 1) * 2 - 1, L], (i * 4 + v) * 3); }
    ix.set([0, 1, 2, 2, 1, 3].map(v => v + i * 4), i * 6);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1));
  const U = { c: { value: new THREE.Vector3() }, t: { value: 0 }, o: { value: .3 }, lo: { value: new THREE.Vector3(...(dry ? dry[0] : [9e9, 9e9, 9e9])) }, hi: { value: new THREE.Vector3(...(dry ? dry[1] : [9e9, 9e9, 9e9])) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 e;uniform vec3 c,lo,hi;uniform float t;varying float a;varying vec2 q2;
      void main(){float L=e.z;vec3 S=L<.5?vec3(5.,5.,5.):L<1.5?vec3(24.,15.,24.):vec3(64.,26.,64.);
      float v=17.+position.x*5.,gust=sin(t*.37+position.z*3.)*.5+sin(t*.91)*.35;vec3 dir=normalize(vec3(1.7+gust,-v,.5*gust));
      vec3 q=position*S+dir*v*t;q.x+=sin(t*1.3+position.z*40.)*.04;
      vec3 w=mod(q-c+S*.5,S)-S*.5+c;float d=distance(w,c);
      float len=L<.5?.34:L<1.5?.42+.2*position.x:1.5,wd=L<.5?.0032:L<1.5?.0016+d*.00042:.007+d*.0004;
      a=L<.5?smoothstep(2.4,1.4,d)*smoothstep(.45,.9,d)*.34:L<1.5?smoothstep(12.,5.,d)*smoothstep(1.2,2.6,d):smoothstep(31.,20.,d)*smoothstep(9.,15.,d)*.5;
      if(all(greaterThan(w,lo))&&all(lessThan(w,hi)))a=0.;
      vec3 side=normalize(cross(dir,w-c));w+=-dir*len*e.x+side*wd*e.y;q2=e.xy;
      gl_Position=a<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: 'uniform float o;varying float a;varying vec2 q2;void main(){float f=max(0.,1.-q2.y*q2.y)*smoothstep(0.,.25,q2.x)*smoothstep(1.,.35,q2.x);gl_FragColor=vec4(.44,.55,.64,a*o*f*1.25);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  })); m.frustumCulled = false; scene.add(m);
  return (time, cam) => { U.t.value = time; U.c.value.copy(cam); };
}

function leafTexture() {
  const [c, g] = canvas(256), R = rng(12); g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 150; i++) {
    const v = R(), x = 18 + R() * 220, y = 18 + R() * 220, s = 9 + R() * 8; g.save(); g.translate(x, y); g.rotate(R() * 6.3); g.fillStyle = `rgb(${26 + v * 50},${44 + v * 62},${20 + v * 24})`;
    g.beginPath(); g.moveTo(0, -s); for (const [a, b] of [[.45, -.35], [1, -.2], [.55, .3], [.6, .9], [0, .55], [-.6, .9], [-.55, .3], [-1, -.2], [-.45, -.35]]) g.lineTo(a * s, b * s); g.closePath(); g.fill();
    g.strokeStyle = `rgba(150,170,110,${.25 + v * .2})`; g.beginPath(); g.moveTo(0, -s * .8); g.lineTo(0, s * .5); g.stroke(); g.restore();
  }
  return texture(c);
}
function grassTexture() {
  const [c, g] = canvas(128), R = rng(7);
  for (let i = 0; i < 70; i++) { const x = 14 + R() * 100, h = 40 + R() * 80, b = (R() - .5) * 46, v = R(); g.strokeStyle = `rgb(${50 + v * 60},${66 + v * 66},${28 + v * 26})`; g.lineWidth = 1.4 + R() * 2; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + b * .2, 128 - h * .6, x + b, 128 - h); g.stroke(); }
  return texture(c);
}

function carBody(kind) {
  const L = kind === 'bus' ? 10.6 : kind === 'van' ? 5.4 : 4.2, W = kind === 'bus' ? 2.5 : kind === 'van' ? 2 : 1.72;
  const side = (pts, w, bevel = .06) => { const s = new THREE.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); return new THREE.ExtrudeGeometry(s, { depth: w - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, -w / 2 + bevel).rotateY(-Math.PI / 2); };
  let body, glass, wheels, trim = [];
  const wheel = (x, z, r) => new THREE.CylinderGeometry(r, r, .22, 16).rotateZ(Math.PI / 2).translate(x, r - .03, z);
  if (kind === 'car') {
    body = [side([[-2.05, .28], [2.05, .28], [2.1, .62], [1.98, .8], [1.05, .93], [.95, .95], [-1.35, .97], [-1.98, .92], [-2.1, .66]], W), side([[.42, 1.36], [-.78, 1.39], [-.9, 1.33], [.36, 1.3]], W - .34, .05)];
    glass = [side([[.98, .93], [.4, 1.35], [-.84, 1.37], [-1.5, .95]], W - .28, .05)];
    trim = [.3, -.45, -1.18].map(z => boxAt(0, 1.13, z, W - .2, .44, .06)).concat(boxAt(0, .4, 2.12, W - .1, .16, .08), boxAt(0, .42, -2.12, W - .1, .18, .08));
    wheels = [-.76, .76].flatMap(x => [wheel(x, 1.28, .31), wheel(x, -1.3, .31)]);
  } else if (kind === 'van') {
    body = [side([[-2.6, .34], [2.6, .34], [2.66, .8], [2.45, 1.1], [1.75, 1.95], [1.55, 2.12], [-2.6, 2.16]], W)];
    glass = [boxAt(-.99, 1.5, 1.35, .05, .5, .7), boxAt(.99, 1.5, 1.35, .05, .5, .7), new THREE.BoxGeometry(1.66, .86, .04).rotateX(-.69).translate(0, 1.53, 2.13)];
    trim = [boxAt(0, .5, 2.66, 1.9, .2, .1), boxAt(0, .5, -2.66, 1.9, .16, .1), boxAt(0, 1.2, -2.67, .04, 1.6, .04)];
    wheels = [-.88, .88].flatMap(x => [wheel(x, 1.65, .36), wheel(x, -1.6, .36)]);
  } else {
    body = [side([[-5.25, .4], [5.25, .4], [5.3, 2.7], [5.1, 2.98], [-5.15, 2.98], [-5.3, 2.75]], W, .09)];
    glass = [-1.26, 1.26].map(x => boxAt(x, 1.95, 0, .04, .92, 9.4)).concat(boxAt(0, 1.8, 5.39, 2.1, 1.3, .05), boxAt(0, 2.1, -5.39, 1.9, .8, .05));
    trim = [-1.28, 1.28].flatMap(x => Array.from({ length: 8 }, (_, i) => boxAt(x, 1.95, -4.6 + i * 1.32, .05, .96, .09))).concat(boxAt(0, .55, 5.4, 2.3, .24, .1), boxAt(0, .55, -5.4, 2.3, .24, .1));
    wheels = [-1.1, 1.1].flatMap(x => [wheel(x, 3.3, .47), wheel(x, -2.9, .47)]);
  }
  const lights = kind === 'car' ? [-.62, .62].flatMap(x => [boxAt(x, .66, 2.09, .32, .13, .06), boxAt(x, .72, -2.09, .3, .14, .06)]) : [-.8, .8].flatMap(x => [boxAt(x, .8, L / 2 + .06, .28, .18, .05), boxAt(x, .95, -L / 2 - .06, .16, .4, .05)]);
  return { body: merge(body), glass: merge(glass), dark: merge([...wheels, ...trim]), lights: merge(lights), L, W };
}
/** tinta gasta: ferrugem nas zonas baixas, musgo em cima */
function paintMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .5, metalness: .35 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;varying vec3 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position+vec3(instanceMatrix[3].x*.37,0.,instanceMatrix[3].z*.21);vU=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vQ;varying vec3 vU;float hq(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      float nq(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hq(i),hq(i+vec3(1,0,0)),f.x),mix(hq(i+vec3(0,1,0)),hq(i+vec3(1,1,0)),f.x),f.y),mix(mix(hq(i+vec3(0,0,1)),hq(i+vec3(1,0,1)),f.x),mix(hq(i+vec3(0,1,1)),hq(i+vec3(1,1,1)),f.x),f.y),f.z);}float rst;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float fn=nq(vQ*2.3)*.6+nq(vQ*9.)*.3+nq(vQ*31.)*.1;rst=smoothstep(.54,.68,fn+.16*smoothstep(.8,.3,vQ.y));
      diffuseColor.rgb=mix(diffuseColor.rgb*(.55+.5*fn),vec3(.17,.075,.035)*(.6+fn),rst);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.085,.03)*(.6+fn),smoothstep(.45,.8,vU.y)*smoothstep(.42,.6,fn));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.34,.92,rst);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=.3*(1.-rst);');
  };
  return m;
}

/** um veículo abandonado, solto: carro, carrinha ou autocarro */
export function vehicle(kind, colour) {
  const g = new THREE.Group(), G = carBody(kind), one = [0], put = () => {};
  instanced(g, G.body, paintMaterial(), one, (v, i, q) => q.setColorAt(i, new THREE.Color(colour)), true);
  instanced(g, G.glass, new THREE.MeshStandardMaterial({ color: '#1b2326', roughness: .1, metalness: .2 }), one, put); instanced(g, G.dark, new THREE.MeshStandardMaterial({ color: '#141414', roughness: .85 }), one, put, true); instanced(g, G.lights, new THREE.MeshStandardMaterial({ color: '#8f7a64', roughness: .25 }), one, put);
  return g;
}
/**
 * Escolhe onde ficam os veículos e devolve também os seus colisores.
 * @param clear distância à parede mais próxima
 * @param avoid pontos da missão a deixar livres
 */
export function placeVehicles(data, clear, avoid) {
  const out = [], segs = [], inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
  const add = (x, z, a, kind) => {
    const L = kind === 'bus' ? 10.8 : kind === 'van' ? 5.5 : 4.3, W = kind === 'bus' ? 2.6 : kind === 'van' ? 2.05 : 1.75;
    if (!AREA(x, z) || !inside(data.land, x, z) || clear(x, z) < W / 2 + 1.1 || avoid.some(q => Math.hypot(q.x - x, q.z - z) < L / 2 + 3) || out.some(q => Math.hypot(q.x - x, q.z - z) < (q.L + L) / 2 + .7)) return false;
    const s = Math.sin(a), c = Math.cos(a); for (const f of [-1, -.5, .5, 1]) if (clear(x + s * f * L / 2, z + c * f * L / 2) < W / 2 + .9) return false;
    out.push({ x, z, a, kind, L, W });
    const P = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => [x + c * i * W / 2 + s * j * L / 2, z - s * i * W / 2 + c * j * L / 2]); P.forEach((p, i) => { const q = P[(i + 1) % 4]; segs.push([...p, ...q]); }); return true;
  };
  const roads = data.roads.filter(r => r.w && r.k !== 'service'); let bus = 0;
  roads.forEach((r, ri) => { for (let i = 0; i < r.p.length - 2; i += 2) { const [ax, az, bx, bz] = [r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l; for (let s = 5 + hash(ri * 31 + i) * 9; s < l - 4; s += 9 + hash(ri * 7 + i + s) * 15) { const h = hash(Math.round(ax * 7 + bz * 3 + s * 13)), h2 = hash(Math.round(az * 5 + s * 29)), o = (h2 < .5 ? -1 : 1) * Math.max(1.6, r.w / 2 - 1.1), a = Math.atan2(dx, dz) + (h > .8 ? (h2 - .5) * 1.5 : (h2 - .5) * .16) + (h2 < .5 ? Math.PI : 0); const kind = h < .06 && r.w > 6.5 && bus < 7 ? 'bus' : h < .2 ? 'van' : 'car'; if (add(ax + dx * s - dz * o, az + dz * s + dx * o, a, kind) && kind === 'bus') bus++; } } });
  return { vehicles: out, segs };
}

export function buildDecay(scene, { H, nav, walls, vehicles, soft, bounds }) {
  const R = rng(77), leaf = leafTexture(), sm = !soft;
  // veículos
  const pal = ['#5f6f78', '#7d2f28', '#c9c4b4', '#30383c', '#40586a', '#8b8d86', '#3f5141', '#b39a5e'];
  const paint = paintMaterial(), glass = new THREE.MeshStandardMaterial({ color: '#0d1214', roughness: .12, metalness: .4 }), dark = new THREE.MeshStandardMaterial({ color: '#141414', roughness: .85 }), lamp = new THREE.MeshStandardMaterial({ color: '#8f7a64', roughness: .25 });
  const roofs = [];
  for (const k of ['car', 'van', 'bus']) {
    const l = vehicles.filter(v => v.kind === k), G = carBody(k), put = v => { const s = Math.sin(v.a), c = Math.cos(v.a), f = H(v.x + s * v.L * .4, v.z + c * v.L * .4), b = H(v.x - s * v.L * .4, v.z - c * v.L * .4), h = hash(Math.round(v.x * 9)); O.position.set(v.x, (f + b) / 2 - h * .07, v.z); O.rotation.set(-Math.atan2(f - b, v.L * .8), v.a, (h - .5) * .05, 'YXZ'); };
    const m = instanced(scene, G.body, paint, l, (v, i, q) => { put(v); q.setColorAt(i, new THREE.Color(k === 'bus' ? '#c8a53a' : pal[Math.floor(hash(Math.round(v.z * 7)) * pal.length)])); }, sm);
    void m; instanced(scene, G.glass, glass, l, put); instanced(scene, G.dark, dark, l, put, sm); instanced(scene, G.lights, lamp, l, put);
    for (const v of l) if (k === 'bus' || hash(Math.round(v.x * 3)) < .3) for (let i = 0; i < (k === 'bus' ? 46 : 12); i++) { const a = (R() - .5) * v.L * .95, b = (R() - .5) * v.W * 1.05, s = Math.sin(v.a), c = Math.cos(v.a), top = k === 'bus' ? 3.05 : k === 'van' ? 2.2 : Math.abs(a) < 1 ? 1.42 : 1; const edge = Math.abs(b) > v.W * .4; roofs.push([v.x + s * a + c * b, H(v.x, v.z) + top - (edge ? R() * top * .55 : 0), v.z + c * a - s * b, edge ? v.a + Math.PI / 2 * Math.sign(b) : R() * 6, edge ? 0 : -Math.PI / 2, .8 + R() * .7]); }
  }
  // hera nas fachadas: manchas que sobem do chão ou pendem das varandas
  const ivy = roofs, weeds = [], trash = [], cables = [];
  const front = walls.filter(s => AREA(s[0], s[1]) && Math.hypot(s[2] - s[0], s[3] - s[1]) > 2.5);
  front.forEach((s, w) => {
    const l = Math.hypot(s[2] - s[0], s[3] - s[1]), dx = (s[2] - s[0]) / l, dz = (s[3] - s[1]) / l, mx = (s[0] + s[2]) / 2, mz = (s[1] + s[3]) / 2; let nx = -dz, nz = dx;
    if (!nav.reachable(mx + nx * 1.6, mz + nz * 1.6)) { nx = -nx; nz = -nz; if (!nav.reachable(mx + nx * 1.6, mz + nz * 1.6)) return; }
    const ry = Math.atan2(nx, nz);
    for (let c = 1.5; c < l; c += 5 + hash(w * 13 + c) * 9) {
      const h = hash(w * 3 + Math.round(c * 5)); if (h > .66) continue;
      const hang = h < .22, top = hang ? 11 + R() * 4 : 3 + R() * R() * 13, wid = 1 + R() * 2.4, n = Math.round((hang ? 5 : top) * wid * 1.15);
      for (let i = 0; i < n; i++) { const v = R(), y = hang ? top - v * 5 : v * top, spread = wid * (hang ? 1 : 1.15 - v * .75), u = c + (R() + R() - 1) * spread; if (u < .2 || u > l - .2) continue; const x = s[0] + dx * u + nx * (.1 + R() * .16), z = s[1] + dz * u + nz * (.1 + R() * .16); ivy.push([x, H(x, z) + y + .3, z, ry + (R() - .5) * .7, (R() - .5) * .5, .85 + R() * .65]); }
    }
    for (let u = .4; u < l; u += .55 + R() * 1.3) if (R() < .62) { const o = .15 + R() * R() * 1.2, x = s[0] + dx * u + nx * o, z = s[1] + dz * u + nz * o; weeds.push([x, H(x, z), z, R() * 6, .45 + R() * .65]); }
    for (let u = 0; u < l; u += 2.2) if (R() < .6) { const o = .4 + R() * 5, x = s[0] + dx * u + nx * o, z = s[1] + dz * u + nz * o; if (nav.reachable(x, z)) trash.push([x, H(x, z) + .055, z, R() * 6, .5 + R(), Math.floor(R() * 5)]); }
    // cabos caídos entre fachadas opostas
    if (l > 7 && hash(w * 17) < .3) { const x = mx + nx * .2, z = mz + nz * .2, d = nav.ray(x, z, nx, nz, 19); if (d > 6 && d < 18.5) cables.push([x, z, nx, nz, d, 6.5 + hash(w) * 4, .5 + hash(w + 5) * 1.6]); }
  });
  for (const v of vehicles) for (let i = 0; i < 16; i++) { const a = R() * 6.283, x = v.x + Math.sin(a) * (v.L / 2 + .25), z = v.z + Math.cos(a) * (v.L / 2 + .2); weeds.push([x, H(x, z), z, R() * 6, .35 + R() * .5]); }
  const cut = { alphaTest: .42, side: THREE.DoubleSide, roughness: .62 };
  const keep = soft ? .5 : 1, thin = l => l.filter((_, i) => i % 100 < keep * 100);
  tiled(scene, new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshStandardMaterial({ map: leaf, ...cut }), thin(ivy), v => { O.position.set(v[0], v[1], v[2]); O.rotation.set(v[4], v[3], 0, 'YXZ'); O.scale.setScalar(v[5]); });
  const tuft = merge([0, 1, 2].map(i => new THREE.PlaneGeometry(1, .8).translate(0, .38, 0).rotateY(i * 1.047))); { const n = tuft.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
  tiled(scene, tuft, new THREE.MeshStandardMaterial({ map: grassTexture(), ...cut, roughness: .85 }), thin(weeds), v => { O.position.set(v[0], v[1], v[2]); O.rotation.y = v[3]; O.scale.setScalar(v[4]); });
  const tc = ['#8d877a', '#6a4a2c', '#51402c', '#a39c8c', '#3b3a33'].map(c => new THREE.Color(c));
  tiled(scene, new THREE.PlaneGeometry(.3, .22, 2, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7 }), thin(trash), (v, i, m) => { O.position.set(v[0], v[1], v[2]); O.rotation.set((v[4] - 1) * .2, v[3], .08); O.scale.setScalar(v[4]); m.setColorAt(i, tc[v[5]]); });
  // barreiras de betão e rede onde a quarentena fecha as ruas
  const bar = [], { x0, x1, z0, z1 } = bounds;
  for (let x = x0; x < x1; x += 2.1) for (const z of [z0, z1]) if (nav.reachable(x, z + (z === z0 ? 1.6 : -1.6))) bar.push([x, z, 0]);
  for (let z = z0; z < z1; z += 2.1) for (const x of [x0, x1]) if (nav.reachable(x + (x === x0 ? 1.6 : -1.6), z)) bar.push([x, z, 1]);
  const prof = new THREE.Shape(); [[-.32, 0], [.32, 0], [.3, .2], [.12, .42], [.09, 1], [-.09, 1], [-.12, .42], [-.3, .2]].forEach((p, i) => prof[i ? 'lineTo' : 'moveTo'](...p));
  const setBar = v => { O.position.set(v[0], H(v[0], v[1]), v[1]); O.rotation.y = v[2] ? 0 : Math.PI / 2; };
  instanced(scene, new THREE.ExtrudeGeometry(prof, { depth: 2, bevelEnabled: false }).translate(0, 0, -1), new THREE.MeshStandardMaterial({ color: '#86857c', roughness: .95 }), bar, setBar, sm);
  instanced(scene, merge(Array.from({ length: 15 }, (_, i) => boxAt(0, 2.1, -1 + i * .143, .015, 2.2, .015)).concat([1.05, 2.1, 3.15].map(y => boxAt(0, y, 0, .04, .04, 2.1)), boxAt(0, 1.9, -1, .07, 2.7, .07))), new THREE.MeshStandardMaterial({ color: '#4d5557', roughness: .6, metalness: .5 }), bar, setBar);
  const cp = []; for (const [x, z, nx, nz, d, y, sag] of cables) for (let k = 0; k < 3; k++) { const o = k * .22, pt = t => [x + nx * d * t - nz * o, H(x, z) + y + o * .8 - sag * (1 + k * .3) * 4 * t * (1 - t), z + nz * d * t + nx * o]; for (let i = 0; i < 12; i++) cp.push(...pt(i / 12), ...pt((i + 1) / 12)); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); scene.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: '#0c0e0f' })));
}

/** armário elétrico, cruz de farmácia e portal de fuga */
export function buildProps(scene, H, at) {
  const G = new THREE.Group(), M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o }), box = (g, m, ...a) => { const q = new THREE.Mesh(boxAt(...a), m); q.castShadow = true; g.add(q); return q; };
  const cab = new THREE.Group(), steel = M('#59655f', { metalness: .4 }), lamp = M('#ff9632', { emissive: '#f57c20', emissiveIntensity: 2.2 });
  box(cab, steel, 0, .85, 0, 1.1, 1.7, .5); box(cab, M('#2c3230'), 0, .9, .26, .02, 1.4, .02); box(cab, M('#d8b13a'), .28, 1.2, .26, .24, .24, .02); for (const x of [-.35, -.2]) box(cab, lamp, x, 1.45, .27, .09, .09, .04);
  cab.position.set(at.panel.x, H(at.panel.x, at.panel.z), at.panel.z); cab.rotation.y = at.panel.ry; G.add(cab);
  const cross = M('#0b2a16', { emissive: '#1fe06a', emissiveIntensity: 0 }), cg = new THREE.Group(); for (const a of [0, 1]) box(cg, cross, 0, 0, 0, a ? .26 : .8, a ? .8 : .26, .12); cg.position.set(at.pharmacy.x, H(at.pharmacy.x, at.pharmacy.z) + 3.3, at.pharmacy.z); cg.rotation.y = at.pharmacy.ry + Math.PI / 2; G.add(cg);
  const door = new THREE.Group(), wood = M('#24352c'), dl = M('#ff4242', { emissive: '#ff2b2b', emissiveIntensity: 2 }); box(door, wood, 0, 1.2, 0, 1.6, 2.4, .12); box(door, M('#101413', { roughness: .15 }), 0, 1.6, .07, 1.2, 1.1, .02); box(door, dl, .66, 1.15, .08, .08, .14, .03); door.position.set(at.pharmacy.wx, H(at.pharmacy.wx, at.pharmacy.wz), at.pharmacy.wz); door.rotation.y = at.pharmacy.ry; G.add(door);
  const boat = new THREE.Group(), hull = new THREE.Shape(); hull.moveTo(-1, -2.4); hull.quadraticCurveTo(-1.15, 1.2, 0, 3); hull.quadraticCurveTo(1.15, 1.2, 1, -2.4); const hg = new THREE.ExtrudeGeometry(hull, { depth: .7, bevelEnabled: true, bevelSize: .12, bevelThickness: .1 }).rotateX(Math.PI / 2).translate(0, .75, 0); const hm = new THREE.Mesh(hg, M('#2f5268')); boat.add(hm); box(boat, M('#c9b48a'), 0, .79, -.6, 1.7, .06, .4); box(boat, M('#1d1f20'), 0, .9, -2.5, .4, .8, .3);
  const bl = M('#32483c', { emissive: '#22382c', emissiveIntensity: .8 }); box(boat, bl, 0, 1.3, 1.9, .12, .2, .12); boat.position.set(at.boat.x, .05, at.boat.z); boat.rotation.y = at.boat.ry; G.add(boat); scene.add(G);
  return { breaker: lamp, cross, door: dl, boat, boatLamp: bl };
}
