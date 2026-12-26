/** Fogo e água em movimento: braseiros feitos de bidões e o rasto de quem anda dentro de água. */
import * as THREE from 'three';
import { seeded, type Place } from '../place';
import { drawn } from '../textures';

const FLAME = `
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){return n(p)*.52+n(p*2.1+3.1)*.28+n(p*4.3+7.7)*.14+n(p*8.9)*.06;}`;
let flame: THREE.ShaderMaterial | null = null;
let pools: ReturnType<typeof drawn> | undefined;
/** labareda: um plano que encara a câmara só na horizontal, com a forma roída por ruído que sobe */
function fireMaterial(): THREE.ShaderMaterial {
  if (flame) return flame;
  flame = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 q;varying float s;void main(){q=uv;vec4 o=modelMatrix*vec4(0.,0.,0.,1.);s=o.x*3.7+o.z*1.3;vec3 d=cameraPosition-o.xyz;d.y=0.;d=normalize(d);vec3 r=vec3(d.z,0.,-d.x);float k=length(modelMatrix[1].xyz);vec3 w=o.xyz+(r*position.x+vec3(0.,position.y,0.)+d*.12)*k;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `uniform float t;varying vec2 q;varying float s;${FLAME}
      void main(){vec2 p=vec2((q.x-.5)*2.,q.y);
        float tg=n(vec2(p.x*2.4+s*3.+t*.35,t*1.25+s));p.y/=.5+.75*tg;float bend=(fbm(vec2(p.y*1.6-t*1.1+s,s))-.5)*1.1*p.y;p.x+=bend;
        float f=fbm(vec2(p.x*2.3+s,p.y*2.1-t*2.3));
        float w=.62*(1.-p.y*.75)*smoothstep(0.,.1,p.y+.04),d=1.-abs(p.x)/max(w,.02);
        float body=smoothstep(.0,.55,d+f*1.25-.62-p.y*.75);
        float core=smoothstep(.45,1.1,d+f*.9-p.y*1.15);
        vec3 c=mix(vec3(1.5,.24,.03),vec3(2.4,1.15,.32),core)*body;
        // faúlhas
        vec2 e=vec2(q.x*13.,q.y*9.-t*2.6);vec2 g=floor(e);float r=h(g+s);vec2 o=fract(e)-vec2(.3+.4*h(g+1.7),.3+.4*r);
        c+=vec3(2.6,1.,.25)*smoothstep(.09,.0,length(o))*step(.93,r)*smoothstep(1.,.35,q.y)*smoothstep(.0,.3,q.x)*smoothstep(1.,.7,q.x);
        gl_FragColor=vec4(c*smoothstep(1.,.8,q.y),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  flame.userData.keep = true;
  return flame;
}
/** bidões a arder; as duas luzes acompanham os dois mais próximos, por isso podem ser muitos */
export function braziers(p: Place, at: Array<[x: number, y: number, z: number]>, power = 60, reach = 20): void {
  const rust = p.paint('#4a2a1a', 0.85, 0.2), soot = p.paint('#120d0a', 0.95), ember = p.glow('#ff5a14', 3.2), R = seeded(at.length * 7 + 3);
  for (const [x, y, z] of at) {
    p.cyl(rust, x, y, z, 0.29, 0.82, null, 28); for (const h of [0.02, 0.28, 0.55, 0.8]) p.add(rust, new THREE.TorusGeometry(0.295, 0.016, 6, 30).rotateX(Math.PI / 2).translate(x, y + h, z));
    p.cyl(soot, x, y + 0.79, z, 0.275, 0.035, null, 24);
    // furos por onde se vê a brasa
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; p.add(ember, new THREE.CircleGeometry(0.022 + R() * 0.012, 8).rotateY(a).translate(x + Math.sin(a) * 0.293, y + 0.15 + (i % 2) * 0.13, z + Math.cos(a) * 0.293), null, p.world, false); }
    for (let i = 0; i < 6; i++) { const a = R() * 6.28, q = new THREE.BoxGeometry(0.05 + R() * 0.03, 0.62, 0.04).rotateZ(0.35 + R() * 0.4).rotateY(a).translate(x + Math.cos(a) * 0.05, y + 0.86 + R() * 0.08, z - Math.sin(a) * 0.05); p.add(i % 3 ? soot : ember, q); }
    p.round(x, z, 0.32);
    if (typeof document === 'undefined') continue;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.35).translate(0, 0.675, 0), fireMaterial()); f.position.set(x, y + 0.74, z); f.scale.setScalar(0.92 + R() * 0.25); f.frustumCulled = false; f.renderOrder = 12; p.world.add(f);
    p.glare(x, y + 1.15, z, '#ff7a28', 3.4, 0.34);
    // a poça de luz à volta de cada bidão existe sempre, mesmo longe das duas luzes verdadeiras
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: pools ??= drawn(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 6, 64, 64, 64); q.addColorStop(0, '#000'); q.addColorStop(0.12, '#c8662a'); q.addColorStop(0.45, '#4a2009'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, opacity: 0.32 })); pool.position.set(x, y + 0.07, z); p.world.add(pool);
  }
  const lamps = [0, 1].map((i) => { const a = at[i % at.length]; return p.lamp(a[0], a[1] + 1.5, a[2], '#ff8b3c', at.length > i ? power : 0, reach); });
  p.tick((_, t, v) => {
    if (flame) flame.uniforms.t.value = t;
    const near = at.map((a) => [Math.hypot(a[0] - v.player.x, a[2] - v.player.z), a] as const).sort((a, b) => a[0] - b[0]);
    // a luz só muda de bidão quando já não se dá por isso: apaga-se ao longe e volta a subir
    lamps.forEach((l, i) => {
      const n = near[i]; if (!n) return;
      const [d, a] = n, same = Math.hypot(l.position.x - a[0], l.position.z - a[2]) < 0.4, next = near[2]?.[0] ?? 1e9;
      const want = power * (0.84 + 0.1 * Math.sin(t * 9.1 + i * 2) + 0.08 * Math.sin(t * 15.7 + i) + 0.06 * Math.sin(t * 23.3)) * Math.min(1, i ? Math.max(0, (next - d) / 5) : 1);
      if (!same && l.intensity > 0.5 && near.length > 1) { l.intensity *= 0.8; return; }
      l.position.set(a[0] + Math.sin(t * 7) * 0.03, a[1] + 1.5 + Math.sin(t * 11 + i) * 0.04, a[2]); l.intensity += (want - l.intensity) * 0.16;
    });
  });
}

/** quem anda dentro de água abre anéis e levanta salpicos, a compasso com o passo */
export function wading(p: Place): void {
  if (typeof document === 'undefined') return;
  const RINGS = 14, DROPS = 90, o = new THREE.Object3D(), off = new THREE.Matrix4().makeScale(0, 0, 0);
  // anel partido, mais grosso para onde se vai: espuma, não um círculo desenhado
  const ringMap = drawn(256, 256, (g) => { const R = seeded(5); g.lineCap = 'round'; for (const [r, w, a, n] of [[104, 5, 0.5, 90], [92, 3, 0.22, 60], [74, 2, 0.14, 40]]) for (let i = 0; i < n; i++) { const k = R() * 6.283, l = 0.05 + R() * 0.22, q = r + (R() - 0.5) * 7 + Math.sin(k * 3) * 3; g.strokeStyle = `rgba(255,255,255,${a * (0.15 + R() * 0.5) * (0.55 + 0.45 * Math.sin(k))})`; g.lineWidth = w * (0.4 + R()); g.filter = `blur(${1 + R() * 2.5}px)`; g.beginPath(); g.arc(128, 128, q, k, k + l); g.stroke(); } });
  const crownMap = drawn(128, 96, (g) => { const R = seeded(9); g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const a = -Math.PI / 2 + (R() - 0.5) * 2.5, r = 18 + R() * 58, x = 64 + (R() - 0.5) * 44, y = 94; g.strokeStyle = `rgba(255,255,255,${0.08 + R() * 0.3})`; g.lineWidth = 0.6 + R() * 2.6; g.filter = `blur(${0.4 + R() * 1.4}px)`; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * r * 0.4, y - r * 0.8, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r); g.stroke(); if (R() < 0.6) { g.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.5})`; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.84, y + Math.sin(a) * r * 1.08, 0.7 + R() * 1.4, 0, 7); g.fill(); } } });
  const dropMap = drawn(32, 32, (g) => { const q = g.createRadialGradient(16, 14, 0, 16, 16, 14); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.5, 'rgba(230,240,245,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); });
  // material que recebe luz: na água às escuras a espuma não pode brilhar sozinha
  const rm = new THREE.MeshStandardMaterial({ map: ringMap, color: '#8d9ea3', transparent: true, opacity: 0.5, depthWrite: false, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const dm = new THREE.MeshStandardMaterial({ map: dropMap, color: '#c4d3d8', transparent: true, opacity: 0.8, depthWrite: false, roughness: 0.2 });
  const rings = Array.from({ length: RINGS }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), rm.clone()); m.visible = false; m.renderOrder = 6; p.root.add(m); return { m, t: 9, s: 1 }; });
  const cm = new THREE.MeshStandardMaterial({ map: crownMap, color: '#b4c4ca', transparent: true, depthWrite: false, roughness: 0.3, side: THREE.DoubleSide }), crowns = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.75).translate(0, 0.375, 0), cm.clone()); m.visible = false; m.renderOrder = 7; p.root.add(m); return { m, t: 9, s: 1 }; });
  const drops = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), dm, DROPS), d = Array.from({ length: DROPS }, () => ({ t: 9, life: 1, x: 0, y: 0, z: 0, u: 0, v: 0, w: 0, s: 0 }));
  drops.frustumCulled = false; drops.renderOrder = 7; for (let i = 0; i < DROPS; i++) drops.setMatrixAt(i, off); p.root.add(drops);
  let r = 0, q = 0;
  p.step = (fx, fz, vx, vz) => {
    const top = p.water, deep = p.depth(fx, fz), hard = Math.min(1, Math.hypot(vx, vz) / 5) * (deep > 0.5 ? 0.55 : 1); if (deep < 0.015) return;
        const a = rings[r++ % RINGS]; a.t = 0; a.s = 0.5 + hard * 0.8 + Math.min(deep, 0.5); a.m.position.set(fx, top + 0.012, fz); a.m.rotation.y = Math.random() * 6.28;
        const b = crowns[r % 6]; b.t = 0; b.s = 0.16 + hard * 0.42; b.m.position.set(fx, top, fz); b.m.scale.x = Math.random() < 0.5 ? -1 : 1;
        const n = Math.round(3 + hard * 13);
        for (let i = 0; i < n; i++) { const e = d[q++ % DROPS], k = Math.random() * 6.283, o2 = 0.4 + Math.random() * 1.1 * hard; Object.assign(e, { t: 0, life: 0.34 + Math.random() * 0.3, x: fx, y: top + 0.02, z: fz, u: Math.cos(k) * o2 + vx * 0.32, v: 0.7 + Math.random() * 1.9 * hard, w: Math.sin(k) * o2 + vz * 0.32, s: 0.018 + Math.random() * 0.035 }); }
  };
  p.tick((dt, _t, v) => {
    const top = p.water;
    for (const a of rings) { a.t += dt; const k = a.t / 1.5; a.m.visible = k < 1; if (k < 1) { a.m.scale.setScalar(a.s * (0.25 + 1.5 * Math.sqrt(k))); (a.m.material as THREE.MeshStandardMaterial).opacity = 0.55 * (1 - k) ** 1.4 * Math.min(1, k * 7); } }
    for (const a of crowns) { a.t += dt; const k = a.t / 0.3; a.m.visible = k < 1; if (k < 1) { a.m.rotation.y = Math.atan2(v.camera.position.x - a.m.position.x, v.camera.position.z - a.m.position.z); const w = a.s * (0.6 + 0.9 * k); a.m.scale.set(Math.sign(a.m.scale.x || 1) * w, a.s * Math.sin(Math.min(1, 0.12 + k) * Math.PI) ** 0.7, 1); (a.m.material as THREE.MeshStandardMaterial).opacity = 0.85 * (1 - k) ** 0.8; } }
    d.forEach((e, i) => {
      e.t += dt; if (e.t > e.life || e.y < top - 0.02) { drops.setMatrixAt(i, off); return; }
      e.v -= 7.5 * dt; e.x += e.u * dt; e.y += e.v * dt; e.z += e.w * dt;
      o.position.set(e.x, e.y, e.z); o.quaternion.copy(v.camera.quaternion); const g = e.s * (1 - 0.4 * (e.t / e.life)); o.scale.set(g, g * (1 + Math.min(1.6, Math.abs(e.v) * 0.7)), 1); o.updateMatrix(); drops.setMatrixAt(i, o.matrix);
    });
    drops.instanceMatrix.needsUpdate = true;
  });
}
