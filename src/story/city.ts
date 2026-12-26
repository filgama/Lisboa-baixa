/** Recorte da Baixa verdadeira para os lugares ao ar livre, rodado para o eixo da malha ficar em z. */
import * as THREE from 'three';
import type { Seg } from '../game/cityNav';
import { buildCity } from '../baixa/facades.js';
import { buildGround, buildSky, makeGround } from '../baixa/environment.js';
import { statue } from '../ue5/models/library';
import { buildLandmarks } from '../baixa/landmarks.js';
import { buildRain, weather } from '../baixa/decay.js';
import type { Place } from './place';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GRID = Math.atan2(0.295, 0.955);
const C = Math.cos(GRID), S = Math.sin(GRID);
export interface City { floor(x: number, z: number): number; segs: Seg[]; group: THREE.Group; local(x: number, z: number): [number, number] }

/** `cx, cz` passa a ser a origem; -z aponta para o Rossio e +z para o rio */
export function city(p: Place, cx: number, cz: number, r: number, o: { parent?: THREE.Object3D; ground?: boolean; landmarks?: boolean; follow?: boolean; reach?: number; puddles?: number } = {}): City {
  const data = p.ctx.data, H = makeGround(data.grid) as (x: number, z: number) => number;
  const world = (x: number, z: number): [number, number] => [cx + x * C + z * S, cz - x * S + z * C];
  const local = (x: number, z: number): [number, number] => { const dx = x - cx, dz = z - cz; return [dx * C - dz * S, dx * S + dz * C]; };
  const near = (b: any) => { for (let i = 0; i < b.p.length; i += 2) if (Math.hypot(b.p[i] - cx, b.p[i + 1] - cz) < r) return true; return false; };
  const map = new Map<number, number>(), buildings = data.buildings.filter((b: any, i: number) => near(b) && map.set(i, map.size));
  const cut = { ...data, buildings, shops: data.shops.filter((s: any) => map.has(s[0])).map((s: any) => [map.get(s[0]), ...s.slice(1)]) };
  const group = new THREE.Group(), pivot = new THREE.Group();
  pivot.rotation.y = -GRID;
  group.position.set(-cx, 0, -cz);
  pivot.add(group);
  (o.parent ?? p.world).add(pivot);
  let walls: Seg[] = [];
  if (typeof document === 'undefined') {
    for (const b of buildings) for (let i = 0, q = b.p; i < q.length; i += 2) walls.push([q[i], q[i + 1], q[(i + 2) % q.length], q[(i + 3) % q.length]]);
  } else {
    const c = buildCity(cut, group as any);
    walls = c.colliders as Seg[];
    if (o.landmarks) buildLandmarks(cut, H, group as any, walls, statue);
    group.children.slice().forEach((m) => weather(m as any));
    if (o.ground !== false) buildGround(data, H, group as any, { puddles: { value: o.puddles ?? 0.6 }, ripples: { value: p.sky ? 0.7 : 0 }, time: rainTime, cube: skyCube() } as any);
    if (o.ground !== false && p.ctx.renderer && !p.ctx.soft) mirrorOnce(p);
    let last = 0;
    p.tick((_, t, v) => { rainTime.value = t; if (t - last < 0.3 && last) return; last = t; const w = o.follow === false ? [cx, cz] : world(v.player.x, v.player.z); c.update(w[0], w[1], o.reach ?? (p.ctx.soft ? 26 : 55)); });
  }
  const segs = walls.map((s) => [...local(s[0], s[1]), ...local(s[2], s[3])] as Seg).filter((s) => Math.min(Math.hypot(s[0], s[1]), Math.hypot(s[2], s[3])) < r + 60);
  return { floor: (x, z) => H(...world(x, z)), segs, group, local };
}
/** reflexo do céu nas poças: um degradê basta à noite */
let sky6: THREE.CubeTexture | null = null;
function skyCube(): THREE.CubeTexture {
  if (sky6) return sky6;
  const face = (top: string, low: string) => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d') as CanvasRenderingContext2D, q = g.createLinearGradient(0, 0, 0, 32); q.addColorStop(0, top); q.addColorStop(0.5, low); q.addColorStop(1, low); g.fillStyle = q; g.fillRect(0, 0, 32, 32); return c; };
  const side = () => face('#0d1519', '#222f34');
  sky6 = new THREE.CubeTexture([side(), side(), face('#0b1216', '#0b1216'), face('#0a0d0e', '#0a0d0e'), side(), side()]);
  sky6.colorSpace = THREE.SRGBColorSpace;
  sky6.needsUpdate = true;
  return sky6;
}
/** as poças refletem as fachadas verdadeiras: uma fotografia à volta do jogador, repetida de longe a longe */
function mirrorOnce(p: Place): void {
  let mesh: THREE.Mesh | null = null; p.root.traverse((o) => { if (o.userData.wet) mesh = o as THREE.Mesh; });
  if (!mesh) return;
  const m = mesh as THREE.Mesh, make = () => new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  // duas imagens: uma à vista, outra a ser captada, uma face por fotograma, para a rua não engasgar
  const rts = [make(), make()], cams = rts.map((rt) => new THREE.CubeCamera(0.4, 160, rt)), last = new THREE.Vector3(9e9, 0, 0), at = new THREE.Vector3();
  let back = 0, face = -1, busy = false, frames = 0;
  p.tick((_, __, v) => { at.set(v.player.x, v.player.y, v.player.z); });
  p.root.add(...cams); m.geometry.addEventListener('dispose', () => rts.forEach((rt) => rt.dispose()));
  m.onBeforeRender = (r, scene) => {
    if (busy || ++frames < 2) return;
    const first = last.x > 9e8;
    if (face < 0) { if (last.distanceTo(at) < 34) return; last.copy(at); cams[back].position.set(at.x, at.y + 2.6, at.z - 5); cams[back].updateMatrixWorld(true); face = 0; }
    busy = true;
    const cam = cams[back], rt = rts[back];
    const hid: THREE.Object3D[] = []; scene.traverse((o) => { if (o.visible && ((o as THREE.SkinnedMesh).isSkinnedMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite || (o as THREE.Mesh).renderOrder >= 20)) { o.visible = false; hid.push(o); } });
    const shadows = r.shadowMap.autoUpdate, tone = r.toneMapping; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping;
    if (first) { cams[1 - back].coordinateSystem = r.coordinateSystem; cams[1 - back].updateCoordinateSystem(); cam.update(r, scene as THREE.Scene); face = 6; }
    else {
      const was = r.getRenderTarget(), wf = r.getActiveCubeFace(), wm = r.getActiveMipmapLevel();
      rt.texture.generateMipmaps = face === 5; r.setRenderTarget(rt, face); r.render(scene as THREE.Scene, cam.children[face] as THREE.PerspectiveCamera); r.setRenderTarget(was, wf, wm); face++;
    }
    r.shadowMap.autoUpdate = shadows; r.toneMapping = tone; hid.forEach((o) => { o.visible = true; });
    if (face >= 6) { const u = m.userData.wet as Record<string, { value: unknown }>; u.uCube.value = rt.texture; u.uFlip.value = 1; face = -1; back = 1 - back; }
    busy = false;
  };
}
const rainTime = { value: 0 };

/** céu de tempestade; devolve a função do clarão */
export function nightSky(p: Place, o: { top?: string; hor?: string; k?: number } = {}): (k: number) => void {
  p.background = '#04070a';
  if (typeof document === 'undefined') return () => {};
  const sky = buildSky(p.root as any), top = new THREE.Color(o.top ?? '#0b1318'), hor = new THREE.Color(o.hor ?? '#1c2a2e'), hot = new THREE.Color('#9fb8cc');
  sky.U.glow.value.set('#0a1014');
  sky.U.cl.value = 1;
  sky.U.star.value = 0;
  const set = (k: number) => { sky.U.top.value.copy(top).multiplyScalar(o.k ?? 1).lerp(hot, k * 0.6); sky.U.hor.value.copy(hor).multiplyScalar(o.k ?? 1).lerp(hot, k * 0.8); };
  set(0);
  p.tick((_, t) => { sky.U.t.value = t * 3; });
  return set;
}
export function rain(p: Place, n = 4200, dry: [[number, number, number], [number, number, number]] | null = null): void {
  p.sky = true;
  if (typeof document === 'undefined') return;
  const f = buildRain(p.root as any, p.ctx.soft ? Math.round(n / 4) : n, dry as any);
  const drops = p.root.children[p.root.children.length - 1];
  // debaixo de telha não chove
  p.tick((_, t, v) => { f(t, v.camera.position); drops.visible = !p.indoors(v.player.x, v.player.z); });
  if (!dry && !p.ctx.soft) splashes(p, drops);
}

/** a chuva a bater: coroas de água no chão, à volta do jogador */
function splashes(p: Place, drops: THREE.Object3D, n = 90): void {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineCap = 'round';
  for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.34, r = 24 + (i % 2) * 14; g.lineWidth = 2.4 - (i % 2); g.beginPath(); g.moveTo(32 + Math.cos(a) * 7, 60 + Math.sin(a) * 7); g.lineTo(32 + Math.cos(a) * r * 0.8, 60 + Math.sin(a) * r); g.stroke(); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(32 + Math.cos(a) * r * 0.85, 60 + Math.sin(a) * (r + 5), 1.6, 0, 7); g.fill(); }
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: '#6d8290', transparent: true, opacity: 0.5, depthWrite: false }), n), o = new THREE.Object3D(), d = Array.from({ length: n }, (_, i) => ({ t: i / n, x: 0, y: -99, z: 0, s: 1 }));
  m.frustumCulled = false; p.root.add(m);
  p.tick((dt, _t, v) => {
    if (!(m.visible = drops.visible)) return;
    const yaw = Math.atan2(v.camera.position.x - v.player.x, v.camera.position.z - v.player.z);
    d.forEach((q, i) => {
      if ((q.t += dt / 0.17) >= 1) {
        const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 9; q.t = 0;
        q.x = v.player.x - Math.sin(yaw) * 5 + Math.sin(a) * r; q.z = v.player.z - Math.cos(yaw) * 5 + Math.cos(a) * r; q.s = 0.035 + Math.random() * 0.045;
        q.y = p.indoors(q.x, q.z) ? -99 : Math.max(p.height(q.x, q.z), p.water ?? -99) + 0.005;
      }
      const k = Math.sin(Math.min(1, q.t) * Math.PI) ** 0.6;
      o.position.set(q.x, q.y, q.z); o.rotation.y = yaw; o.scale.set(q.s * (0.6 + q.t * 0.9), q.s * k, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
}

/** abre buracos nas fachadas: nada da cidade se desenha dentro destas caixas */
export function carve(town: City, boxes: Array<{ min: [number, number, number]; max: [number, number, number] }>): void {
  if (typeof document === 'undefined' || !boxes.length) return;
  const lo = boxes.map((b) => new THREE.Vector3(...b.min)), hi = boxes.map((b) => new THREE.Vector3(...b.max)), done = new Set<THREE.Material>(), n = boxes.length;
  town.group.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m?.isMeshStandardMaterial || done.has(m)) return;
    done.add(m);
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (sh, r) => {
      prev.call(m, sh, r);
      sh.uniforms.furoA = { value: lo }; sh.uniforms.furoB = { value: hi };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFuro;').replace('#include <project_vertex>', `#include <project_vertex>
        {vec4 q=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        q=instanceMatrix*q;
        #endif
        vFuro=(modelMatrix*q).xyz;}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFuro;uniform vec3 furoA[${n}],furoB[${n}];`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nfor(int i=0;i<${n};i++)if(all(greaterThan(vFuro,furoA[i]))&&all(lessThan(vFuro,furoB[i])))discard;`);
    };
    m.customProgramCacheKey = () => `${key}furo${n}`;
    m.needsUpdate = true;
  });
}
