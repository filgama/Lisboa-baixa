/** 04:17, vista de dentro de água. Depois, um relógio parado. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clockHands, minutes } from '../core';
import { DIAL, watchDial } from '../dial';
import { Place, seeded, tapeMap, type PlaceCtx, type Script } from '../place';
import { drawn } from '../textures';
import { storyAudio } from '../audio';

/** bolha (aro e brilho) ou floco de cinza */
export const dot = (ring: boolean) => drawn(64, 64, (g) => {
  const q = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  for (const [o, a] of ring ? [[0, 0.1], [0.62, 0.16], [0.85, 0.85], [1, 0]] : [[0, 0.95], [0.4, 0.6], [1, 0]]) q.addColorStop(o, `rgba(255,255,255,${a})`);
  g.fillStyle = q; g.fillRect(0, 0, 64, 64); if (ring) { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(23, 22, 4.5, 0, 7); g.fill(); }
});
export class Fim extends Place {
  spawn = { x: 0, z: 60, yaw: 0 };
  private blast = 0;
  private late = false;
  private readonly watch = new THREE.Group();
  constructor(c: PlaceCtx) {
    super(c);
    this.hero = c.save.ending === 'tomas' ? 'ines' : 'tomas';
    this.startWeapons = ['axe'];
    this.fog = ['#0d2622', 0.03];
    this.background = '#0b201d';
    this.ambient = 0.3; this.far = 260; this.frozen = true; this.barehands = true;
    const R = seeded(44);
    // superfície vista de baixo: a ondulação parte o céu e o fogo em escamas
    const skin = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, k: { value: 0 }, soft: { value: c.save.softFlash ? 0.4 : 1 }, boat: { value: new THREE.Vector2(0, -400) } }, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: `uniform float t,k,soft;uniform vec2 boat;varying vec3 w;
        float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
        vec2 wave(vec2 p){vec2 s=vec2(0.);float a=1.,f=.42;for(int i=0;i<6;i++){float h=float(i)*2.4+.7;vec2 d=vec2(cos(h),sin(h));s+=d*cos(dot(p,d)*f+t*(.7+f*.55)+float(i)*1.7)*a;f*=1.72;a*=.72;}return s;}
        void main(){vec3 v=normalize(w-cameraPosition);float far=length(w-cameraPosition);
          vec2 n=wave(w.xz)*.105;
          // refratado para o ar: dentro da janela de Snell vê-se o céu, fora dela a água reflete o fundo
          float win=smoothstep(.5,.78,v.y+n.x*.8+n.y*.5);
          vec3 c=mix(vec3(.004,.022,.021),vec3(.03,.105,.1),win);
          vec2 q=w.xz+n*13.*(1.+far*.02)-vec2(0.,-27.);float r=length(q*vec2(1.,.62));
          float grow=sqrt(k)*17.,body=smoothstep(grow+5.,grow*.25,r),core=smoothstep(grow*.62+1.,0.,r);
          float lick=.5+.28*sin(q.x*.55+q.y*.8+t*2.)+.22*sin(q.x*1.7-q.y*1.1-t*3.1);
          c+=(vec3(1.,.27,.05)*body*(.5+lick)+vec3(1.3,.82,.36)*core*core*1.7)*smoothstep(0.,.06,k)*(1.-k*.5)*soft;
          c+=vec3(.03,.06,.056)*pow(max(0.,1.-abs(n.x+n.y)*2.6),6.)*(.4+win);
          // esteira da lancha: espuma da hélice a alargar e as duas ondas de proa
          vec2 e=w.xz-boat;float back=max(0.,-e.y),wide=.35+back*.1;
          float foam=smoothstep(wide,wide*.25,abs(e.x+n.x*2.))*smoothstep(-.2,-1.6,e.y)*exp(-back*.075)*(.35+.9*ns(w.xz*3.4+t)*ns(w.xz*9.-t*.7));
          float bow=smoothstep(.32,0.,abs(abs(e.x)-.9-back*.34))*step(e.y,2.6)*exp(-back*.13)*(.5+.5*ns(w.xz*4.));
          c=mix(c,vec3(.34,.44,.4)+c*.5,clamp(foam*1.5+bow*.35,0.,.85));
          gl_FragColor=vec4(mix(vec3(.006,.024,.022),c,exp(-far*.021)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(Math.PI / 2), skin); top.position.y = 9; this.world.add(top);
    this.tick((_, t) => { skin.uniforms.t.value = t; skin.uniforms.k.value = this.late ? 0 : this.blast; });
    this.nave(R); this.boat(skin.uniforms.boat.value as THREE.Vector2); this.left();
    // a explosão por cima de água, em contraluz atrás dos arcos, e feixes que descem entre eles
    const fire = [['#ff6a1e', 46], ['#ffb765', 20]].map(([c, z], i) => ({ s: this.glare(0, 7, -30 - i, c as string, z as number, 0), z: z as number }));
    const light = this.lamp(0, 7.4, -25, '#ff8a3a', 0, 90), near = this.lamp(0, 7.6, -7, '#ff9a4c', 0, 40);
    this.lamp(3, 8, 5, '#8fd6c4', 34, 30); this.lamp(-4, 7.5, -13, '#6fb8a8', 26, 26);
    const rays = [[-3.4, -9], [2.6, -13], [-1, -18], [4.2, -22], [-4.6, -27], [0.6, -31]].map(([x, z], i) => this.shaft([x, 9, z], [x * 1.7 + (i % 2 ? 1.5 : -1.5), -7, z + 5], 0.35 + (i % 3) * 0.2, 2.1, '#ffb070', 0.05));
    this.tick((_, t) => { const k = this.late ? 0 : this.blast; rays.forEach((m, i) => { if (m) (m.material as THREE.ShaderMaterial).uniforms.o.value = (0.035 + 0.24 * Math.min(1, k * 5) * (1 - k * 0.6)) * (0.75 + 0.25 * Math.sin(t * 1.3 + i * 2)); }); });
    // bolhas e papéis
    const n = 420, b = new Float32Array(n * 3); for (let i = 0; i < n; i++) b.set([(R() - 0.5) * 30, R() * 16 - 7, (R() - 0.5) * 34 - 4], i * 3);
    const bub = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(b, 3)), new THREE.PointsMaterial({ map: dot(true), color: '#bfe0d4', size: 0.13, transparent: true, opacity: 0.7, depthWrite: false })); this.world.add(bub);
    this.tick((dt, t) => { const p = bub.geometry.attributes.position; for (let i = 0; i < n; i++) { let y = p.getY(i) + dt * (0.5 + (i % 7) * 0.12 + this.blast * 1.6); if (y > 8.6) y = -7; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t + i) * dt * 0.1); } p.needsUpdate = true; if (this.late) return; this.blast = this.blast > 0 ? Math.min(1, this.blast + dt * 0.28) : 0; const k = this.blast, soft = this.ctx.save.softFlash ? 0.4 : 1; const wob = 1 + Math.sin(t * 7.3) * 0.03 + Math.sin(t * 12.1) * 0.02;
      fire.forEach(({ s, z }, i) => { if (!s) return; s.scale.set(z * (0.25 + 1.1 * Math.sqrt(k)) * wob, z * (0.2 + 0.85 * Math.sqrt(k)) * (2 - wob), 1); s.material.opacity = k ? soft * Math.max(0, 1 - k * (0.55 + i * 0.35)) * (0.55 + i * 0.2) : 0; });
});
    this.hemi('#6fa598', '#07130f', 0.8);
    this.face();
  }
  /** a nave do Carmo debaixo de água: dois renques de pilares, arcos quebrados de lado a lado, entulho e limo */
  private nave(R: () => number): void {
    const stone = ['#7f9a8c', '#74907f', '#879c88'], FLOOR = -7, pt = (r: number, up: number, k: number): [number, number] => { const a = Math.min(1, Math.abs(k)), c = 0.85, top = Math.acos(c / (1 + c)); return [r * ((1 + c) * Math.cos(a * top) - c), (up * Math.sin(a * top)) / Math.sin(top)]; };
    /** arco ogival com espessura, chanfrado; `cut` é até onde ainda está de pé, de cada lado */
    const ogive = (r: number, up: number, t: number, d: number, cut: [number, number] = [1, 1]) => {
      const out: THREE.BufferGeometry[] = [];
      for (const side of [-1, 1]) {
        const end = cut[side < 0 ? 0 : 1], s = new THREE.Shape(), n = 18, P = (rr: number, uu: number, k: number): [number, number] => { const [x, y] = pt(rr, uu, k); return [side * x, y]; };
        for (let i = 0; i <= n; i++) { const [x, y] = P(r, up, (i / n) * end || 1e-4); s[i ? 'lineTo' : 'moveTo'](x, y); }
        for (let i = n; i >= 0; i--) { const [x, y] = P(r + t, up + t * 1.35, (i / n) * Math.min(1, end * (0.93 + (end < 1 ? R() * 0.03 : 0.07))) || 1e-4); s.lineTo(x, y); }
        s.closePath(); out.push(new THREE.ExtrudeGeometry(s, { depth: d - 0.2, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -d / 2 + 0.1));
      }
      return out;
    };
    // leito de lodo, com altos e baixos
    const bed = new THREE.PlaneGeometry(90, 90, 70, 70).rotateX(-Math.PI / 2), bp = bed.attributes.position; for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i); bp.setY(i, Math.sin(x * 0.31 + z * 0.17) * 0.3 + Math.sin(x * 0.9 - z * 0.7) * 0.12 + Math.sin(z * 1.7) * 0.05 + 0.5 * Math.exp(-((Math.abs(x) - 7) ** 2) / 5)); } bed.computeVertexNormals();
    this.add('lodo', bed.translate(0, FLOOR, -20), '#8a9478');
    for (let i = 0; i < 6; i++) {
      const z = 1 - i * 7.6, tint = stone[i % 3], broken: [number, number] = i === 1 ? [0.62, 0.5] : i === 3 ? [1, 0.7] : [1, 1];
      for (const s of [-1, 1]) {
        // pilar fasciculado: núcleo e quatro colunelos, base e capitel
        const x = s * 6.4;
        this.cyl('lioz', x, FLOOR, z, 0.55, 8.2, tint, 16);
        for (let q = 0; q < 8; q++) { const a = q * 0.7854, big = q % 2 === 0; this.cyl('lioz', x + Math.cos(a) * 0.6, FLOOR + 0.8, z + Math.sin(a) * 0.6, big ? 0.24 : 0.13, 7.2, tint, 14); }
        const turn = (y: number, pts: Array<[number, number]>, seg = 8) => this.add('lioz', new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg, Math.PI / 8).translate(x, y, z), tint);
        turn(FLOOR, [[1.3, 0], [1.3, 0.42], [1.2, 0.5], [1.2, 0.62], [1.06, 0.7], [1.12, 0.78], [1.06, 0.87], [0.86, 0.95], [0.5, 0.95]]);
        turn(0.2, [[0.72, 0], [0.96, 0.05], [0.96, 0.13], [0.8, 0.18], [0.8, 0.5], [0.92, 0.85], [1.16, 1.08], [1.16, 1.16], [1.34, 1.24], [1.34, 1.42], [0.4, 1.42]]);
        // folhagem do capitel: duas ordens de folhas enroladas
        for (let q = 0; q < 16; q++) { const a = (q / 8) * Math.PI * 2 + (q > 7 ? 0.3927 : 0), hi = q > 7 ? 0.26 : 0, leaf = new THREE.PlaneGeometry(0.4, 0.46, 6, 8), v = leaf.attributes.position; for (let i = 0; i < v.count; i++) { const k = v.getY(i) / 0.46 + 0.5, u = v.getX(i); v.setXYZ(i, u * (0.75 + 0.55 * Math.sin(Math.min(1, k * 1.1) * 2.9)) * (k > 0.8 ? 1 - (k - 0.8) * 3.4 : 1), 0.2 + hi + k * 0.5 - Math.max(0, k - 0.78) * 0.9, 0.82 + hi * 0.4 + k * k * k * 0.24 - u * u * 0.9 + 0.03 * Math.cos(u * 40)); } leaf.computeVertexNormals(); const back = leaf.clone(); back.index?.array.reverse(); back.computeVertexNormals(); for (const g of [leaf, back]) this.add('lioz', g.rotateY(a).translate(x, 0.2, z), tint); }
        // arcaria para as naves laterais
        if (i < 5 && !(i === 2 && s > 0)) for (const g of ogive(2.75, 4.4, 0.75, 1, i === 3 && s < 0 ? [0.55, 0.8] : [1, 1])) this.add('lioz', g.rotateY(Math.PI / 2).translate(x, 1.6, z - 3.8), tint);
        // parede da nave lateral, com janelas
        if (i < 5) this.arch('lioz', s * 11.6, FLOOR, z - 3.8, 2.2, 7, 14, 7.6, 0.8, Math.PI / 2, true, '#5f7568');
      }
      // nervura mestra em três ressaltos, com o toro por baixo
      for (const [a, t, d] of [[5.6, 0.8, 1.15], [5.4, 0.3, 0.74], [5.24, 0.24, 0.42]]) for (const g of ogive(a, a + 1.2, t, d, broken)) this.add('lioz', g.translate(0, 1.6, z), tint);
    }
    // cabeceira: três arcos altos, por onde entra o fogo
    for (const [x, w] of [[0, 4.6], [-6.6, 2.6], [6.6, 2.6]]) this.arch('lioz', x, FLOOR, -42, w, w > 4 ? 9.5 : 8, 17.5, w > 4 ? 7.4 : 5.8, 1.2, 0, true, '#66796b');
    // aduelas e blocos caídos, meio enterrados
    for (let i = 0; i < 46; i++) { const w = 0.35 + R() * 1.1, x = (R() - 0.5) * 13, z = 3 - R() * 38, g = new THREE.BoxGeometry(w * 1.5, w, w * 1.1, 3, 3, 3), q = g.attributes.position; for (let v = 0; v < q.count; v++) { const l = Math.hypot(q.getX(v) / 1.5, q.getY(v), q.getZ(v) / 1.1) / w, k = l > 0.72 ? 1 - (l - 0.72) * 0.55 : 1; q.setXYZ(v, q.getX(v) * k, q.getY(v) * k, q.getZ(v) * k); } g.computeVertexNormals(); this.add('lioz', g.rotateY(R() * 6).rotateZ((R() - 0.5) * 0.9).rotateX((R() - 0.5) * 0.6).translate(x, FLOOR + 0.3 + w * 0.15, z), stone[i % 3]); }
    // limos presos à pedra, a oscilar com a vaga
    const weed = new THREE.MeshStandardMaterial({ color: '#2e4a2c', roughness: 0.8, side: THREE.DoubleSide }), sway = { value: 0 }, leaves: THREE.BufferGeometry[] = [];
    weed.onBeforeCompile = (s) => { s.uniforms.sway = sway; s.vertexShader = 'uniform float sway;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat wk=uv.y*uv.y;transformed.x+=sin(sway*1.1+position.z*.7+uv.y*2.6)*wk*.34;transformed.z+=cos(sway*.8+position.x)*wk*.2;'); };
    const at = (x: number, y: number, z: number, l: number, up: number) => { const g = new THREE.PlaneGeometry(0.1 + R() * 0.1, l, 1, 9).translate(0, l / 2, 0), q = g.attributes.position, a = R() * 6; for (let v = 0; v < q.count; v++) { const t = q.getY(v) / l; q.setXYZ(v, q.getX(v) * (1 - t * 0.8) + Math.sin(t * 5 + a) * 0.1 * t, q.getY(v) * up, Math.cos(t * 4 + a) * 0.12 * t); } g.computeVertexNormals(); leaves.push(g.rotateY(a).translate(x, y, z)); };
    for (let i = 0; i < 230; i++) { const s = R() < 0.5 ? -1 : 1, k = Math.floor(R() * 6); if (i % 3) at(s * (5.2 + R() * 2.4), FLOOR + (R() < 0.6 ? 0.1 : 8.5), 1 - k * 7.6 + (R() - 0.5) * 2.2, 0.6 + R() * 1.7, 1); else at((R() - 0.5) * 12, FLOOR, 3 - R() * 34, 0.4 + R() * 0.9, 1); }
    const plants = new THREE.Mesh(mergeGeometries(leaves) as THREE.BufferGeometry, weed); this.world.add(plants);
    this.tick((_, t) => { sway.value = t; });
  }
  /** quem se salvou passa por cima: o casco visto de baixo, em contraluz, com a esteira atrás */
  private boat(at: THREE.Vector2): void {
    const g = new THREE.Group(), rows = 22, cols = 12, pos: number[] = [], idx: number[] = [], L = 5.6;
    for (let i = 0; i <= rows; i++) { const k = i / rows, z = (k - 0.45) * L, b = 0.98 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (k - 0.35) / 0.65), 2.3)), 0.8) + 0.01, deep = 0.62 - 0.5 * Math.pow(k, 3.2); for (let j = 0; j <= cols; j++) { const u = (j / cols) * 2 - 1, v = Math.abs(u); pos.push(u * b, -deep * (1 - Math.pow(v, 1.35)) + 0.5 * Math.pow(v, 5) + (v < 0.06 ? -0.05 : 0), z); if (i < rows && j < cols) { const a = i * (cols + 1) + j; idx.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); } } }
    const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setIndex(idx); hull.computeVertexNormals();
    g.add(new THREE.Mesh(hull, new THREE.MeshStandardMaterial({ color: '#39423d', roughness: 0.45, side: THREE.DoubleSide })));
    const iron = new THREE.MeshStandardMaterial({ color: '#1b1d1c', roughness: 0.5 }), leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.26).translate(0, -0.5, -2.75), iron), pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.36, 6, 12).rotateX(Math.PI / 2).translate(0, -0.84, -2.78), iron), prop = new THREE.Group(); prop.position.set(0, -0.84, -3.06);
    for (let i = 0; i < 3; i++) prop.add(new THREE.Mesh(new THREE.CircleGeometry(0.11, 14).scale(0.6, 1, 1).translate(0, 0.13, 0).rotateY(0.5).rotateZ(i * 2.094), new THREE.MeshStandardMaterial({ color: '#6c6a5c', roughness: 0.4, side: THREE.DoubleSide }))); g.add(leg, pod, prop);
    const n = 90, b = new Float32Array(n * 3), age = new Float32Array(n), R = seeded(9); for (let i = 0; i < n; i++) age[i] = R() * 2.4;
    const foam = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(b, 3)), new THREE.PointsMaterial({ map: dot(false), color: '#b9cfc4', size: 0.16, transparent: true, opacity: 0.4, depthWrite: false })); foam.frustumCulled = false; this.world.add(g, foam);
    let run = 0;
    this.tick((dt, t) => {
      run += this.blast > 0 && !this.late ? dt : 0; const on = run > 0 && !this.late; g.visible = foam.visible = on; if (!on) { at.set(0, -400); return; }
      const z = -21 + run * 4.6, x = 2.6 - run * 0.55; g.position.set(x, 9 + Math.sin(t * 2.1) * 0.05, z); g.rotation.set(-0.05 + Math.sin(t * 2.7) * 0.03, -0.12, Math.sin(t * 1.9) * 0.05); prop.rotation.z = t * 31; at.set(x, z);
      const q = foam.geometry.attributes.position; for (let i = 0; i < n; i++) { age[i] += dt; if (age[i] > 2.4 || q.getY(i) === 0) { age[i] = age[i] > 2.4 ? 0 : age[i]; q.setXYZ(i, x + (R() - 0.5) * 0.3, 8.1, z - 3.1 - age[i] * 4.6 * 0.9); } q.setXYZ(i, q.getX(i) + (R() - 0.5) * dt * 1.2, Math.min(8.9, q.getY(i) + (R() - 0.35) * dt * 0.7), q.getZ(i)); } q.needsUpdate = true;
    });
  }
  /** e quem ficou deixou a lanterna acesa no fundo, com a fita amarela atada: a luz que o azulejo do átrio já mostrava */
  private left(): void {
    const X = -1.5, Y = -6.05, Z = 1.6, a = 0.5, g = new THREE.Group(); g.position.set(X, Y, Z); g.rotation.set(0, a, 0.1); this.world.add(g);
    const block = new THREE.BoxGeometry(1.7, 0.95, 1.1, 5, 4, 4), q = block.attributes.position, R = seeded(31); for (let i = 0; i < q.count; i++) { const l = Math.hypot(q.getX(i) / 0.85, q.getY(i) / 0.48, q.getZ(i) / 0.55), k = l > 1.25 ? 1 - (l - 1.25) * 0.3 : 1; q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) * k); } block.computeVertexNormals(); this.add('lioz', block.rotateY(0.3).translate(X, Y - 0.52, Z), '#7f9a8c');
    const tube = (pts: Array<[number, number]>, m: THREE.Material | string) => this.add(m as THREE.Material, new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 28).rotateZ(-Math.PI / 2), null, g);
    const body = this.paint('#23272a', 0.38, 0.3); tube([[0, -0.3], [0.05, -0.3], [0.058, -0.28], [0.058, 0.1], [0.064, 0.13], [0.1, 0.24], [0.1, 0.33], [0.092, 0.34], [0.088, 0.32]], body); for (let i = 0; i < 9; i++) this.add(body, new THREE.TorusGeometry(0.058, 0.005, 6, 24).rotateY(Math.PI / 2).translate(-0.24 + i * 0.035, 0, 0), null, g);
    const lens = this.glow('#ffe2ab', 5); this.add(lens, new THREE.CircleGeometry(0.088, 24).rotateY(Math.PI / 2).translate(0.325, 0, 0), null, g, false);
    const l = this.lamp(X + Math.cos(a) * 0.9, Y + 0.25, Z - Math.sin(a) * 0.9, '#ffd694', 9, 9), halo = this.glare(X + Math.cos(a) * 0.34, Y + 0.03, Z - Math.sin(a) * 0.34, '#ffd694', 1.7, 0.5), beam = this.shaft([X + Math.cos(a) * 0.33, Y + 0.03, Z - Math.sin(a) * 0.33], [X + Math.cos(a) * 7, Y + 1.2, Z - Math.sin(a) * 7], 0.09, 1.5, '#ffdca0', 0.24);
    // a fita, presa ao punho, vai com a corrente
    const len = 1.5, geo = new THREE.PlaneGeometry(len, 0.07, 40, 1), rest = geo.attributes.position.clone(), map = tapeMap(), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * 3);
    const tape = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, color: '#f0dc8a', emissive: '#6b5410', emissiveIntensity: 0.35, roughness: 0.6, side: THREE.DoubleSide })); tape.position.set(X - 0.16, Y + 0.05, Z + 0.05); tape.rotation.y = 0.35; this.world.add(tape); this.add(new THREE.MeshStandardMaterial({ map, color: '#e0c860', roughness: 0.6 }), new THREE.CylinderGeometry(0.063, 0.063, 0.07, 24, 1, true).rotateZ(Math.PI / 2).translate(-0.17, 0, 0), null, g);
    this.tick((_, t) => {
      const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const k = rest.getX(i) / len + 0.5, h = rest.getY(i); p.setXYZ(i, -k * len * 0.72, k * len * 0.62 + Math.sin(k * 6 - t * 1.5) * 0.12 * k + h * Math.cos(k * 3 + t * 0.6), Math.sin(k * 7.5 - t * 1.9) * 0.16 * k + h * Math.sin(k * 3 + t * 0.6)); } p.needsUpdate = true; geo.computeVertexNormals();
      const f = this.late ? 0 : 0.86 + 0.14 * Math.sin(t * 3.1) * Math.sin(t * 1.3); l.intensity = 9 * f; if (halo) halo.material.opacity = 0.5 * f; if (beam) (beam.material as THREE.ShaderMaterial).uniforms.o.value = 0.24 * f;
    });
  }
  /** o relógio: inteiro se se salvou Tomás, de vidro partido se se salvou Inês */
  private face(): void {
    const g = this.watch; g.position.set(0, -60, 0); this.world.add(g);
    this.add(this.paint('#6d7072', 0.3, 0.9), new THREE.CylinderGeometry(1.16, 1.16, 0.3, 48).rotateX(Math.PI / 2).translate(0, 0, -0.16), null, g); this.add(this.paint('#b9bcbc', 0.22, 0.95), new THREE.TorusGeometry(1.09, 0.09, 12, 60), null, g);
    for (const s of [-1, 1]) this.add('pano', new THREE.BoxGeometry(1.1, 3, 0.12).rotateX(s * 0.24).translate(0, s * 2.4, -0.4), '#4a3626', g);
    const f = new THREE.Mesh(new THREE.CircleGeometry(1.04, 48), new THREE.MeshStandardMaterial({ map: watchDial(), roughness: 0.6 })); f.position.z = 0.01; g.add(f);
    const h = clockHands(minutes('04:17')), m = this.paint('#15120c', 0.4), hand = (l: number, w: number, a: number, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, l, 0.02).translate(0, l * 0.42, 0), m); o.position.z = z; o.rotation.z = -a; g.add(o); return o; };
    hand(0.58, 0.07, h.hour, 0.04); hand(0.86, 0.045, h.minute, 0.06); this.second = hand(0.9, 0.02, 0.6, 0.08); (this.second as THREE.Mesh).material = this.paint(DIAL.second, 0.4);
    if (this.hero === 'ines') this.decal(drawn(512, 512, (c) => { const R = seeded(7); c.strokeStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 13; i++) { let a = R() * 6.28, x = 300, y = 200; c.lineWidth = 1 + R() * 2.4; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) { a += (R() - 0.5) * 0.6; x += Math.cos(a) * 44; y += Math.sin(a) * 44; c.lineTo(x, y); } c.stroke(); } }), 0, 0, 0.12, 2, 2, 0, 0.5, g);
    // cinza a cair
    const R = seeded(2), n = 160, b = new Float32Array(n * 3); for (let i = 0; i < n; i++) b.set([(R() - 0.5) * 7, (R() - 0.5) * 6, R() * 2.4], i * 3); const ash = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(b, 3)), new THREE.PointsMaterial({ map: dot(false), color: '#a9aaa4', size: 0.045, transparent: true, opacity: 0.85, depthWrite: false })); g.add(ash);
    this.tick((dt, t) => { const p = ash.geometry.attributes.position; for (let i = 0; i < n; i++) { let y = p.getY(i) - dt * (0.12 + (i % 5) * 0.03); if (y < -3) y = 3; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t * 0.7 + i) * dt * 0.06); } p.needsUpdate = true; });
    const l = this.lamp(1.8, 2, 3.4, '#ffd9a8', 14, 9, g); l.name = 'luz';
  }
  private second!: THREE.Object3D;
  floor(): number { return -80; }
  protected *play(): Script {
    this.minute = minutes('04:17');
    yield* this.film({ from: [0, -1.5, 9], to: [0, -1.2, 8], look: [0, 6, -30], time: 2.4, fov: 60 });
    this.blast = 0.001; storyAudio.blast(); this.host.shake(1); this.strike(1);
    yield* this.film({ from: [0, -1.2, 8], to: [-0.5, -4.7, 7.2], look: [0, 6, -30], lookTo: [-0.9, -1.9, -14], time: 7.4, fov: 60 });
    this.late = true; this.fog = ['#040606', 0.02]; this.background = '#040606';
    yield* this.film({ from: [0.6, -59.6, 5.2], to: [0.12, -59.95, 3.4], look: [0, -60, 0], time: 6.4, fov: 40 });
    storyAudio.tick(); this.second.rotation.z -= 0.105;
    yield* this.film({ from: [0.12, -59.95, 3.4], to: [0.12, -59.95, 3.38], look: [0, -60, 0], time: 1.6, fov: 40 });
    this.cut('escuro');
  }
}
