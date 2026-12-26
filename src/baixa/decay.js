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

/** suja as fachadas: escorridos da chuva, humidade junto ao chão e reboco caído. `worn` vai de 0 (rua cuidada) a 1 (meses de abandono) */
export function weather(root, worn = 1) {
  const B0 = (.735 + (1 - worn) * .16).toFixed(3), SUJO = (.45 + .55 * worn).toFixed(3), MUSGO = (.42 * worn).toFixed(3);
  root.traverse(o => { const m = o.isMesh && o.material; if (!m || !m.isMeshStandardMaterial || m.userData.gasto) return; m.userData.gasto = true; const pedra = m.userData.pedra ? '0.' : m.userData.furos ? '(1.-gPedra)' : '1.';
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
        .replace('#include <roughnessmap_fragment>', `#define NOPEDRA ${pedra}
        {float u=vGw.x+vGw.z*1.13,y=vGw.y;bool flat_=abs(vGu)>.7;if(flat_){u=vGw.x;y=vGw.z;}
        float big=gn(vec2(u*.16,y*.2))*.6+gn(vec2(u*.7,y*.6))*.4,run=flat_?gn(vec2(u*1.3,y*1.3))*.65+gn(vec2(u*4.,y*4.))*.35:gn(vec2(u*3.1,y*.16))*.65+gn(vec2(u*9.,y*.4))*.35,fine=gn(vec2(u*17.,y*17.));
        float d=smoothstep(.35,.85,big*.55+run*.5),lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
        vec3 c=mix(diffuseColor.rgb,vec3(lum),.08);c=mix(c,c*c*vec3(.95,.9,.8)*1.1,.35);c*=mix(1.08,.52,d*${SUJO})*(.9+.08*fine+.12*gn(vec2(u*63.,y*63.)));
        float moss=smoothstep(.55,.8,big*.7+fine*.18+run*.2)*(.35+.65*smoothstep(.2,.9,vGu));c=mix(c,vec3(.075,.1,.045)*(.7+fine*.6),moss*${MUSGO});
        float f2=gn(vec2(u*41.,y*41.)),bf=gn(vec2(u*.42+7.,y*.5))*.72+gn(vec2(u*2.3,y*2.3))*.17+gn(vec2(u*6.7,y*6.7))*.08+fine*.05+f2*.025,bw=max(fwidth(bf),.003),bare=smoothstep(${B0}-bw,${B0}+bw,bf)*NOPEDRA;
        // por baixo do reboco: chapisco à beira, tijolo e argamassa no meio
        float row=floor(y/.075);vec2 bk=vec2(fract(u/.24+mod(row,2.)*.5),fract(y/.075));float jo=max(step(bk.x,.05),step(bk.y,.16)),deep=smoothstep(${B0},${B0}+.04,bf);
        vec3 under=mix(vec3(.3,.27,.22),mix(vec3(.27,.125,.075)*(.7+.6*gh(vec2(floor(u/.24+mod(row,2.)*.5),row))),vec3(.24,.21,.17),jo),deep)*(.65+.5*fine);
        c=mix(c,under,bare*step(.12,lum));c*=1.-.35*smoothstep(${B0}-.035,${B0},bf)*(1.-bare)*NOPEDRA*.6;
        diffuseColor.rgb=c;
        // relevo e brilho saem da mesma sujidade: reboco caído fica fundo, escorrido fica húmido
        gH=(lum*.010+fine*.0012+run*.002-bare*step(.12,lum)*.014)*smoothstep(42.,14.,length(vViewPosition));gR=fine*.14-d*.26+moss*.2+bare*.1;}
        #include <roughnessmap_fragment>
        roughnessFactor=roughnessFactor>.25?clamp(roughnessFactor+gR,.3,1.):roughnessFactor;`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=relief(normal,vViewPosition,gH);'); };
    m.customProgramCacheKey = () => key + '|gasto' + pedra + worn; m.needsUpdate = true; });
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
  const U = { c: { value: new THREE.Vector3() }, t: { value: 0 }, o: { value: .3 }, px: { value: .0014 }, lo: { value: new THREE.Vector3(...(dry ? dry[0] : [9e9, 9e9, 9e9])) }, hi: { value: new THREE.Vector3(...(dry ? dry[1] : [9e9, 9e9, 9e9])) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 e;uniform vec3 c,lo,hi;uniform float t,px;varying float a;varying vec2 q2;
      void main(){float L=e.z;vec3 S=L<.5?vec3(5.,5.,5.):L<1.5?vec3(24.,15.,24.):vec3(64.,26.,64.);
      float v=17.+position.x*5.,gust=sin(t*.37+position.z*3.)*.5+sin(t*.91)*.35;vec3 dir=normalize(vec3(1.7+gust,-v,.5*gust));
      vec3 q=position*S+dir*v*t;q.x+=sin(t*1.3+position.z*40.)*.04;
      vec3 w=mod(q-c+S*.5,S)-S*.5+c;float d=distance(w,c);
      float len=L<.5?.34:L<1.5?.42+.2*position.x:1.5,wd=L<.5?.0032:L<1.5?.0016+d*.00042:.007+d*.0004;
      a=L<.5?smoothstep(2.4,1.4,d)*smoothstep(.45,.9,d)*.34:L<1.5?smoothstep(12.,5.,d)*smoothstep(1.2,2.6,d):smoothstep(31.,20.,d)*smoothstep(9.,15.,d)*.5;
      // mais fino do que um píxel, o risco saía tracejado: alarga-se e fica mais transparente na mesma conta
      float mn=.8*px*d;if(wd<mn){a*=max(wd/mn,.15);wd=mn;}
      if(all(greaterThan(w,lo))&&all(lessThan(w,hi)))a=0.;
      vec3 side=normalize(cross(dir,w-c));w+=-dir*len*e.x+side*wd*e.y;q2=e.xy;
      gl_Position=a<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: 'uniform float o;varying float a;varying vec2 q2;void main(){float f=max(0.,1.-q2.y*q2.y)*smoothstep(0.,.25,q2.x)*smoothstep(1.,.35,q2.x);gl_FragColor=vec4(.44,.55,.64,a*o*f*1.25);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  })); m.frustumCulled = false; scene.add(m);
  const box = new THREE.Vector2();
  m.onBeforeRender = (r, _, cam) => { const t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(box).y; U.px.value = 2 / (Math.abs(cam.projectionMatrix.elements[5]) * h); };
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

/** 1 = de perto; menos poupa triângulos às viaturas que só se veem a passar */
let fino = 1;
/** superfície regrada: `f(u, v)` em grelha; as normais ficam para fora de `c` */
function skin(nu, nv, f, c = [0, .6, 0]) {
  if (fino < 1) { nu = Math.max(1, Math.round(nu * fino)); nv = Math.max(1, Math.round(nv * fino)); }
  const pos = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...f(i / nu, j / nv));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getX(i) * (pos[i * 3] - c[0]) + n.getY(i) * (pos[i * 3 + 1] - c[1]) + n.getZ(i) * (pos[i * 3 + 2] - c[2]) * .4;
  if (s < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g.toNonIndexed();
}
const ramp = (pts, x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const t = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]); return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t * t * (3 - 2 * t); } return pts[pts.length - 1][1]; };
/** chapa em secções ao longo do comprimento: cavas das rodas recortadas, cintura vincada, cantos redondos */
function shell({ L, W, axles, r, sill, deck, belt, tumble = 0 }) {
  const Z = L / 2, hw = z => W / 2 * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(z) / Z), 9)), 1 / 9);
  const low = z => { let y = sill + .06 * Math.pow(Math.abs(z) / Z, 6); for (const a of axles) { const d = Math.abs(z - a); if (d < r) y = Math.max(y, .3 + Math.sqrt(r * r - d * d)); } return y; };
  const top = z => ramp(deck, z) - .13 * Math.pow(Math.abs(z) / Z, 26);
  // da soleira ao meio do tejadilho: [fração da largura, altura]
  const sect = z => { const w = hw(z), l = low(z), d = top(z), b = Math.min(belt, d - .14), T = tumble * Math.max(0, d - belt), P = [[.94, l], [.985, l + .05], [1, b - .22], [1.004, b - .06], [.988, b - .02], [.985, b], [.97 - T, d - .1], [.945 - T, d - .045], [.87 - T, d - .008], [.5, d + .016], [0, d + .024]]; let y0 = l; return P.map(([k, y]) => { y0 = Math.max(y0 + .004, y); return [k * w, Math.min(y0, d + .03)]; }); };
  const at = (z, v, off = 0) => { const P = sect(z), q = Math.abs(v) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(q)), t = q - i, x = P[i][0] + (P[i + 1][0] - P[i][0]) * t; return [Math.sign(v || 1) * (x + off), P[i][1] + (P[i + 1][1] - P[i][1]) * t, z]; };
  // as estações apertam nas pontas, onde a chapa dobra
  const zu = u => Z * .9999 * Math.sin((u - .5) * Math.PI) ** 1, body = [-1, 1].map(s => skin(150, 20, (u, v) => { const p = at(zu(u), v || 1e-6); return [p[0] * s, p[1], p[2]]; }));
  // juntas das portas: fio escuro que segue a chapa
  const seam = (z, a = .1, b = .74, w = .005) => [-1, 1].map(s => skin(1, 16, (u, v) => { const p = at(z + (u - .5) * 2 * w, a + (b - a) * v, .003); return [p[0] * s, p[1], p[2]]; }));
  const girdle = (y0, y1, off, z0) => [-1, 1].map(e => skin(48, 6, (u, v) => { const a = (u - .5) * Math.PI, c = Math.cos(a), q = Math.sin(a), n = 2 / 9, x = Math.sign(q) * Math.pow(Math.abs(q), n) * (W / 2 + off), z = Math.pow(Math.abs(c), n) * (Z + off), bulge = Math.sin(v * Math.PI) * .02; return [x * (1 + bulge), y0 + (y1 - y0) * v, e * Math.max(z0, z * (1 + bulge * .4))]; }, [0, (y0 + y1) / 2, 0]));
  return { body, seam, girdle, hw, top, Z };
}
/** roda: pneu com ombro, jante recuada e tampão com furos */
function tyre(x, z, r, flat = 0) {
  const s = Math.sign(x), prof = [[.52, .085], [.62, .1], [.8, .112], [.94, .1], [1, .07], [1, -.07], [.94, -.1], [.6, -.1]].map(([k, y]) => new THREE.Vector2(k * r, y)), t = new THREE.LatheGeometry(prof, fino < 1 ? 16 : 30).toNonIndexed().rotateZ(-Math.PI / 2 * s);
  if (flat) { const p = t.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -r + flat) p.setY(i, -r + flat); }
  return t.translate(x, r - flat, z);
}
const hub = (x, z, r, flat = 0) => { const s = Math.sign(x), g = [new THREE.LatheGeometry([[0, .06], [.16, .062], [.2, .045], [.4, .035], [.46, .07], [.53, .088]].map(([k, y]) => new THREE.Vector2(k * r, y)), fino < 1 ? 14 : 30).toNonIndexed().rotateZ(-Math.PI / 2 * s)]; return g.map(q => q.translate(x, r - flat, z)); };
const wipers = list => list.map(([x1, y1, z1, x2, y2, z2]) => new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(x1, y1 + .02, z1 + .02), new THREE.Vector3(x2, y2 + .02, z2 + .02)), 1, .009, 5).toNonIndexed());
/** farol: aro, refletor fundo e vidro abaulado com estrias */
const lampAt = (x, y, z, w, h, e = 1) => { const g = []; for (let i = 0; i < 7; i++) g.push(boxAt(x - w / 2 + (i + .5) * w / 7, y, z + e * .012, w / 7 - .004, h, .05)); return g; };
export function carBody(kind, detalhe = 1) { fino = detalhe; try { return corpoDe(kind); } finally { fino = 1; } }
function corpoDe(kind) {
  const L = kind === 'bus' ? 10.6 : kind === 'van' ? 5.4 : 4.2, W = kind === 'bus' ? 2.5 : kind === 'van' ? 2 : 1.72;
  const side = (pts, w, bevel = .06) => { const s = new THREE.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); return new THREE.ExtrudeGeometry(s, { depth: w - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, -w / 2 + bevel).rotateY(-Math.PI / 2); };
  let body, glass, wheels, trim = [];
  const wheel = (x, z, r) => new THREE.CylinderGeometry(r, r, .22, 16).rotateZ(Math.PI / 2).translate(x, r - .03, z);
  let hubs = [];
  if (kind === 'car') {
    const S = shell({ L: 4.2, W, axles: [1.27, -1.27], r: .365, sill: .24, belt: .7, deck: [[-2.1, .93], [-1.45, .97], [.95, .95], [1.6, .88], [2.1, .72]] });
    // habitáculo: anel de vidro com montantes por cima, a fechar para o tejadilho
    const ring = (t, v, o = 0) => { const c = Math.cos(t), q = Math.sin(t), e = 2 / 5.5, X = .75 + (.575 - .75) * v + o, F = q > 0 ? 1.2 + (.5 - 1.2) * v : 1.28 + (.68 - 1.28) * v; return [Math.sign(c) * Math.pow(Math.abs(c), e) * X, .93 + v * .44 + Math.sin(v * Math.PI) * .012, -.2 + Math.sign(q) * Math.pow(Math.abs(q), e) * (F + o)]; };
    const mid = [0, 1.1, -.2], post = (t, w, o, v0 = 0, v1 = 1) => skin(3, 10, (u, v) => ring(t + (u - .5) * 2 * w, v0 + (v1 - v0) * v, o), mid), T = Math.PI * 2, posts = [.86, Math.PI - .86, -.8, Math.PI + .8];
    glass = [skin(72, 8, (u, v) => ring(u * T, v), mid)];
    body = [...S.body, ...posts.map(t => post(t, .13, .012)), ...[0, Math.PI].map(t => post(t, .035, .011)), skin(72, 3, (u, v) => ring(u * T, .9 + .1 * v, .014), mid),
      skin(72, 8, (u, v) => { const p = ring(u * T, 1, .014), k = 1 - v; return [p[0] * k, 1.37 + .034 * (1 - k ** 2.6), -.2 + (p[2] + .2) * k]; }, [0, 0, 0])];
    trim = [...S.seam(.72), ...S.seam(-.22), ...S.seam(-1.02, .38), ...S.girdle(.33, .53, .035, 1.72), skin(72, 1, (u, v) => ring(u * T, .02 + .05 * v, .013), mid), ...posts.map(t => post(t, .16, .006)),
      boxAt(0, .5, 0, W - .42, .4, 3.7), ...[0,1,2,3].map(i => boxAt(0, .615 + i * .028, 2.082, .8, .01, .05)), boxAt(0, .655, 2.05, .8, .12, .04), boxAt(0, .955, 1.02, 1.1, .02, .05), ...wipers([[-.42, .985, .99, .02, 1.17, .76], [.1, .985, .99, .5, 1.17, .76]]),
      ...[-1, 1].flatMap(e => [boxAt(e * .855, .56, .02, .03, .045, 1.5), boxAt(e * .862, .8, .1, .03, .03, .16), boxAt(e * .862, .8, -.72, .03, .03, .16), new THREE.SphereGeometry(1, 12, 8).scale(.07, .06, .045).toNonIndexed().translate(e * .92, .99, .74), boxAt(e * .84, .97, .75, .12, .02, .03)]),
      // bancos e volante, atrás dos vidros
      ...[-.36, .36].flatMap(x => [boxAt(x, .95, -.12, .44, .5, .12), boxAt(x, 1.24, -.13, .24, .14, .08)]), boxAt(0, .95, -1, 1.2, .42, .12), new THREE.TorusGeometry(.17, .016, 6, 18).toNonIndexed().rotateX(-.5).translate(.36, 1, .42)];
    wheels = [-.76, .76].flatMap(x => [tyre(x, 1.27, .31, x > 0 ? .07 : .015), tyre(x, -1.27, .31, .015)]); hubs = [-.76, .76].flatMap(x => [...hub(x, 1.27, .31, x > 0 ? .07 : .015), ...hub(x, -1.27, .31, .015)]);
  } else if (kind === 'van') {
    const S = shell({ L: 5.3, W, axles: [1.72, -1.6], r: .42, sill: .3, belt: 1.08, tumble: .055, deck: [[-2.65, 2.14], [1.2, 2.16], [1.5, 2.08], [2.2, 1.2], [2.65, .98]] });
    const wind = (u, v) => { const z = 1.5 + v * .56, y = S.top(z); return [(u - .5) * 2 * (.8 + v * .08), y + .02 - Math.abs(u - .5) ** 3 * .3, z + .012]; };
    body = S.body; glass = [skin(12, 10, wind, [0, 1, 1])]; for (const e of [-1, 1]) glass.push(skin(6, 4, (u, v) => [e * (.985 - v * .035), 1.17 + v * .56, .62 + u * (1.02 - v * .42)], [0, 1.4, 1])); for (const x of [-.44, .44]) glass.push(boxAt(x, 1.55, -2.655, .62, .5, .03));
    trim = [...S.seam(1.7, .1, .55), ...S.seam(.52, .1, .92), ...S.seam(-.75, .1, .92), ...S.girdle(.4, .64, .04, 2.2), boxAt(0, .66, 0, W - .5, .5, 4.7), ...[0,1,2,3,4].map(i => boxAt(0, .76 + i * .034, 2.642, .92, .011, .05)), boxAt(0, .82, 2.61, .94, .18, .04), ...wipers([[-.55, 1.21, 2.13, .02, 1.6, 1.88], [.08, 1.21, 2.13, .62, 1.6, 1.88]]), boxAt(0, 1.3, -2.66, .02, 1.5, .03), boxAt(0, 1.86, -2.65, 1.7, .03, .03),
      ...[-1, 1].flatMap(e => [boxAt(e * 1.0, .74, -.2, .03, .07, 2.7), boxAt(e * 1.0, 1.02, .64, .03, .035, .17), boxAt(e * .99, 1.3, -.95, .03, .03, 2.5), boxAt(e * 1.12, 1.32, 1.42, .1, .28, .15), boxAt(e * 1.03, 1.32, 1.46, .16, .025, .03)]), ...[-.42, .42].flatMap(x => [boxAt(x, 1.2, .55, .46, .7, .12), boxAt(x, 1.62, .54, .24, .16, .08)])];
    wheels = [-.86, .86].flatMap(x => [tyre(x, 1.72, .36, .015), tyre(x, -1.6, .36, x < 0 ? .08 : .015)]); hubs = [-.86, .86].flatMap(x => [...hub(x, 1.72, .36, .015), ...hub(x, -1.6, .36, x < 0 ? .08 : .015)]);
  } else {
    body = [side([[-5.25, .4], [5.25, .4], [5.3, 2.7], [5.1, 2.98], [-5.15, 2.98], [-5.3, 2.75]], W, .09)];
    glass = [-1.26, 1.26].map(x => boxAt(x, 1.95, 0, .04, .92, 9.4)).concat(boxAt(0, 1.8, 5.39, 2.1, 1.3, .05), boxAt(0, 2.1, -5.39, 1.9, .8, .05));
    trim = [-1.28, 1.28].flatMap(x => Array.from({ length: 8 }, (_, i) => boxAt(x, 1.95, -4.6 + i * 1.32, .05, .96, .09))).concat(boxAt(0, .55, 5.4, 2.3, .24, .1), boxAt(0, .55, -5.4, 2.3, .24, .1));
    wheels = [-1.1, 1.1].flatMap(x => [wheel(x, 3.3, .47), wheel(x, -2.9, .47)]);
  }
  const lights = kind === 'car' ? [-.57, .57].flatMap(x => [...lampAt(x, .655, 2.05, .3, .125), boxAt(x * 1.36, .655, 2.0, .07, .11, .07), ...lampAt(x, .74, -2.05, .32, .14, -1), ...hubs.splice(0, 2)]) : kind === 'van' ? [-.68, .68].flatMap(x => [...lampAt(x, .82, 2.62, .28, .19), boxAt(x, .69, 2.63, .24, .045, .05), boxAt(x * 1.2, 1.05, -2.63, .12, .5, .05), ...hubs.splice(0, 2)]) : [-.8, .8].flatMap(x => [boxAt(x, .8, L / 2 + .06, .28, .18, .05), boxAt(x, .95, -L / 2 - .06, .16, .4, .05)]);
  return { body: merge(body), glass: merge(glass), dark: merge([...wheels, ...trim]), lights: merge(lights), L, W };
}
/** tinta gasta: ferrugem nas zonas baixas, musgo em cima */
function paintMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .5, metalness: .35 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;varying vec3 vU;varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position+vec3(instanceMatrix[3].x*.37,0.,instanceMatrix[3].z*.21);vU=normal;vP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vQ;varying vec3 vU;varying vec3 vP;float hq(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      float nq(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hq(i),hq(i+vec3(1,0,0)),f.x),mix(hq(i+vec3(0,1,0)),hq(i+vec3(1,1,0)),f.x),f.y),mix(mix(hq(i+vec3(0,0,1)),hq(i+vec3(1,0,1)),f.x),mix(hq(i+vec3(0,1,1)),hq(i+vec3(1,1,1)),f.x),f.y),f.z);}float rst;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float fn=nq(vQ*2.3)*.6+nq(vQ*9.)*.3+nq(vQ*31.)*.1;float edge=smoothstep(.62,.3,vP.y)+.75*smoothstep(.09,.0,abs(vP.y-.5))*step(abs(vP.z),1.9);float run=nq(vec3(vQ.x*26.,vQ.y*1.6,vQ.z*26.));
      rst=clamp(smoothstep(.66,.74,fn+.2*edge)+smoothstep(.72,.82,nq(vQ*7.)*.55+nq(vQ*23.)*.45+.1*edge)*.8+.5*smoothstep(.62,.9,run)*smoothstep(.35,.62,fn)*step(abs(vU.y),.6),0.,1.)*(.75+.25*nq(vQ*60.));float dust=nq(vQ*1.4)*.5+.5*nq(vQ*5.);
      diffuseColor.rgb=mix(diffuseColor.rgb*(.62+.4*fn),vec3(.05,.045,.036),.22*dust+.35*smoothstep(.7,.25,vP.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.032,.018)*(.5+fn*1.1),rst);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.038,.017)*(.6+fn),smoothstep(.45,.8,vU.y)*smoothstep(.5,.66,fn)*.85);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.26+.3*dust,.92,rst);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=.3*(1.-rst);');
  };
  return m;
}

let glassM = null, shadowM = null;
function glassMaterial() {
  if (glassM) return glassM;
  const m = new THREE.MeshStandardMaterial({ color: '#0d1214', roughness: .08, metalness: 0 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vG;float gd=0.;float hg(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      float ng(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hg(i),hg(i+vec3(1,0,0)),f.x),mix(hg(i+vec3(0,1,0)),hg(i+vec3(1,1,0)),f.x),f.y),mix(mix(hg(i+vec3(0,0,1)),hg(i+vec3(1,0,1)),f.x),mix(hg(i+vec3(0,1,1)),hg(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      gd=smoothstep(.35,.8,ng(vG*3.)*.6+ng(vec3(vG.x*30.,vG.y*3.,vG.z*30.))*.4)*.8+.2*ng(vG*70.);
      // o que as escovas limparam fica mais escuro
      vec2 w=vec2(abs(vG.x+.02)-.25,(vG.y-.95)*1.5);gd*=mix(1.,.35,smoothstep(.62,.56,length(w))*step(.6,vG.z));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.074,.062),gd*.75);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.06,.7,gd);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);float fr=.04+.96*pow(1.-saturate(dot(normalize(vViewPosition),normal)),5.);totalEmissiveRadiance+=mix(vec3(.012,.016,.018),vec3(.09,.12,.14),smoothstep(-.1,.7,r.y))*(fr*1.6+.12)*(1.-gd*.7);}');
  };
  return glassM = m;
}
function shadowMaterial() {
  if (shadowM) return shadowM;
  const [c, g] = canvas(128); g.clearRect(0, 0, 128, 128); g.filter = 'blur(9px)'; g.fillStyle = '#000'; g.fillRect(24, 16, 80, 96); g.fillRect(28, 20, 72, 88);
  shadowM = new THREE.MeshBasicMaterial({ map: texture(c), transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); return shadowM;
}
/** um veículo abandonado, solto: carro, carrinha ou autocarro */
export function vehicle(kind, colour) {
  const g = new THREE.Group(), G = carBody(kind), one = [0], put = () => {};
  instanced(g, G.body, paintMaterial(), one, (v, i, q) => q.setColorAt(i, new THREE.Color(colour)), true);
  instanced(g, G.glass, glassMaterial(), one, put); instanced(g, G.dark, new THREE.MeshStandardMaterial({ color: '#141414', roughness: .85, side: THREE.DoubleSide }), one, put, true); instanced(g, G.lights, new THREE.MeshStandardMaterial({ color: '#8d8b80', roughness: .16, metalness: .25, side: THREE.DoubleSide }), one, put);
  // sombra de contacto: sem ela o carro flutua no chão molhado
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(G.W * 1.5, G.L * 1.22).rotateX(-Math.PI / 2), shadowMaterial()); sh.position.y = .035; sh.renderOrder = 1; g.add(sh);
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

export function buildDecay(scene, { H, nav, walls, vehicles, soft, bounds, ocupado = (_x, _z) => false }) {
  const R = rng(77), leaf = leafTexture(), sm = !soft;
  // veículos
  const pal = ['#5f6f78', '#7d2f28', '#c9c4b4', '#30383c', '#40586a', '#8b8d86', '#3f5141', '#b39a5e'];
  const paint = paintMaterial(), glass = new THREE.MeshStandardMaterial({ color: '#0d1214', roughness: .12, metalness: .4 }), dark = new THREE.MeshStandardMaterial({ color: '#141414', roughness: .85, side: THREE.DoubleSide }), lamp = new THREE.MeshStandardMaterial({ color: '#77746a', roughness: .28, metalness: .2, side: THREE.DoubleSide });
  const roofs = [], frotas = [];
  // o carro trabalhado só existe à volta de quem passa; dali para fora chega a versão leve, e para lá de 260 m nada
  const frota = (geo, far, mat, l, put, sombra = false) => {
    if (!l.length) return; const a = instanced(scene, geo, mat, l, put, sombra), M = [], C = a.instanceColor && a.instanceColor.array.slice(), b = new THREE.InstancedMesh(far, mat, l.length);
    for (let i = 0; i < l.length; i++) { const m = new THREE.Matrix4(); a.getMatrixAt(i, m); M.push(m); } if (C) b.instanceColor = new THREE.InstancedBufferAttribute(C.slice(), 3);
    b.castShadow = sombra; b.receiveShadow = true; a.frustumCulled = b.frustumCulled = false; scene.add(b);
    frotas.push((x, z) => { const n = [0, 0], ms = [a, b]; M.forEach((m, i) => { const d = Math.hypot(m.elements[12] - x, m.elements[14] - z); if (d > 260) return; const k = d < 30 ? 0 : 1, j = n[k]++; ms[k].setMatrixAt(j, m); if (C) for (let q = 0; q < 3; q++) ms[k].instanceColor.array[j * 3 + q] = C[i * 3 + q]; }); ms.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; if (C) m.instanceColor.needsUpdate = true; }); });
  };
  for (const k of ['car', 'van', 'bus']) {
    const l = vehicles.filter(v => v.kind === k), G = carBody(k), F = carBody(k, .3), put = v => { const s = Math.sin(v.a), c = Math.cos(v.a), f = H(v.x + s * v.L * .4, v.z + c * v.L * .4), b = H(v.x - s * v.L * .4, v.z - c * v.L * .4), h = hash(Math.round(v.x * 9)); O.position.set(v.x, (f + b) / 2 - h * .07, v.z); O.rotation.set(-Math.atan2(f - b, v.L * .8), v.a, (h - .5) * .05, 'YXZ'); };
    frota(G.body, F.body, paint, l, (v, i, q) => { put(v); q.setColorAt(i, new THREE.Color(k === 'bus' ? '#c8a53a' : pal[Math.floor(hash(Math.round(v.z * 7)) * pal.length)])); }, sm);
    frota(G.glass, F.glass, glass, l, put); frota(G.dark, F.dark, dark, l, put, sm); frota(G.lights, F.lights, lamp, l, put);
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
    for (let u = .4; u < l; u += .55 + R() * 1.3) if (R() < .62) { const o = .15 + R() * R() * 1.2, x = s[0] + dx * u + nx * o, z = s[1] + dz * u + nz * o, a = R() * 6, k = .45 + R() * .65; if (!ocupado(x, z)) weeds.push([x, H(x, z), z, a, k]); }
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
  let ox = 1e9, oz = 1e9;
  return (x, z) => { if (Math.hypot(x - ox, z - oz) < 5) return; ox = x; oz = z; for (const f of frotas) f(x, z); };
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
