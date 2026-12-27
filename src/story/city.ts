/** Recorte da Baixa verdadeira para os lugares ao ar livre, rodado para o eixo da malha ficar em z. */
import { LEVE } from '../ue5/render/leve';
import * as THREE from 'three';
import { rng } from '../baixa/util.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { drawn } from './textures';
import type { Seg } from '../game/cityNav';
import { buildCity } from '../baixa/facades.js';
import { buildGround, fitRoads, buildSky, makeGround } from '../baixa/environment.js';
import { statue } from '../ue5/models/library';
import { captures, photograph } from '../baixa/field.js';
import { buildLandmarks } from '../baixa/landmarks.js';
import { buildRain, weather } from '../baixa/decay.js';
import type { Place } from './place';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GRID = Math.atan2(0.295, 0.955);
const C = Math.cos(GRID), S = Math.sin(GRID);
export interface City { floor(x: number, z: number): number; segs: Seg[]; group: THREE.Group; mats: THREE.Material[]; local(x: number, z: number): [number, number] }

/** `cx, cz` passa a ser a origem; -z aponta para o Rossio e +z para o rio */
export function city(p: Place, cx: number, cz: number, r: number, o: { parent?: THREE.Object3D; ground?: boolean; landmarks?: boolean; /** falso: sem o Cais das Colunas da cidade, que o lugar já tem */ pier?: boolean; follow?: boolean; reach?: number; puddles?: number; skyline?: boolean } = {}): City {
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
  let walls: Seg[] = [], mats: THREE.Material[] = [];
  if (typeof document === 'undefined') {
    for (const b of buildings) for (let i = 0, q = b.p; i < q.length; i += 2) walls.push([q[i], q[i + 1], q[(i + 2) % q.length], q[(i + 3) % q.length]]);
  } else {
    const c = buildCity(cut, group as any);
    walls = c.colliders as Seg[]; mats = c.mats as THREE.Material[];
    const marcos = o.landmarks ? buildLandmarks(cut, H, group as any, walls, statue, o.pier ?? true) : null;
    group.children.slice().forEach((m) => weather(m as any));
    if (o.ground !== false) buildGround(data, H, group as any, { puddles: { value: o.puddles ?? 0.6 }, ripples: { value: p.sky ? 0.7 : 0 }, time: rainTime, cube: skyCube() } as any);
    if (o.ground !== false && p.ctx.renderer && !p.ctx.soft) mirrorOnce(p);
    if (o.skyline && !p.ctx.soft) skyline(data.buildings.filter((b: any) => !near(b)), group);
    let last = 0;
    p.tick((_, t, v) => { rainTime.value = t; if (t - last < 0.3 && last) return; last = t; const w = o.follow === false ? [cx, cz] : world(v.player.x, v.player.z); marcos?.(w[0], w[1]); c.update(w[0], w[1], o.reach ?? (p.ctx.soft ? 26 : 55)); });
  }
  const segs = walls.map((s) => [...local(s[0], s[1]), ...local(s[2], s[3])] as Seg).filter((s) => Math.min(Math.hypot(s[0], s[1]), Math.hypot(s[2], s[3])) < r + 60);
  if (o.ground !== false) segs.push(...kerbs(p, data, H, group, local, r));
  return { floor: (x, z) => H(...world(x, z)), segs, group, mats, local };
}
export interface Box { x: number; z: number; w: number; d: number; y: number; floors: number[]; bare?: boolean; roof?: [number, number, number]; /** lados com janelas: norte, este, sul, oeste */ open?: [number, number, number, number] }
/** um bairro inventado, com as mesmas casas da cidade verdadeira; `far` só leva paredes simples */
export function quarter(p: Place, near: Box[], far: Box[], reach = 60): void {
  if (typeof document === 'undefined') return;
  const make = (b: Box, id: number): any => { const [x0, x1, z0, z1] = [b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2], q = [x0, z0, x1, z0, x1, z1, x0, z1], s = b.open ?? [0, 0, 0, 0]; return { id: id * 131 + 7, core: 1, p: q, y: b.y, f: b.floors, bare: b.bare, r: b.roof ?? [150, 92, 70], w: [0, 1, 2, 3].map((i) => [q[i * 2], q[i * 2 + 1], q[(i * 2 + 2) % 8], q[(i * 2 + 3) % 8], s[i]]) }; };
  const c = buildCity({ buildings: near.map(make), shops: [] } as any, p.world as any), done = new Set<THREE.Object3D>();
  p.world.children.forEach((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !done.has(o)) weather(o as any); });
  skyline(far.map((b, i) => make(b, i + 900)), p.world);
  let last = 0; p.tick((_, t, v) => { if (last && t - last < 0.4) return; last = t; c.update(v.player.x, v.player.z, p.ctx.soft ? 26 : LEVE ? reach * 0.65 : reach); });
}
/** a beira do passeio: lancil de lioz em pedras soltas umas das outras e pilaretes de ferro. Devolve os obstáculos */
function kerbs(p: Place, data: any, H: (x: number, z: number) => number, group: THREE.Group, local: (x: number, z: number) => [number, number], r: number): Seg[] {
  const out: Seg[] = [], stones: THREE.Matrix4[] = [], drains: THREE.Matrix4[] = [], bands: THREE.Matrix4[] = [], posts: THREE.Matrix4[] = [], o = new THREE.Object3D(), R = rng(41), lines: Array<[number, number, number, number, number]> = [];
  fitRoads(data);
  for (const q of data.roads) if (q.w > 2.4 && q.k !== 'service') for (let i = 0; i < q.p.length - 2; i += 2) lines.push([q.p[i], q.p[i + 1], q.p[i + 2], q.p[i + 3], q.w / 2]);
  const inRoad = (x: number, z: number, but: number) => lines.some(([a, b, c, d, w], n) => { if (n === but) return false; const dx = c - a, dz = d - b, k = Math.min(1, Math.max(0, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a - dx * k, z - b - dz * k) < w - 0.05; });
  const inWall = (x: number, z: number) => { let c = false; for (const b of data.buildings) { const q = b.p; if (Math.abs(q[0] - x) > 120 || Math.abs(q[1] - z) > 120) continue; let k = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if (q[i + 1] > z !== q[j + 1] > z && x < ((q[j] - q[i]) * (z - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) k = !k; if (k) { c = true; break; } } return c; };
  lines.forEach(([ax, az, bx, bz, w], n) => {
    const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l;
    for (const s of [-1, 1]) for (let t = 0.5, k = 0; t < l; t += 1.02, k++) {
      const x = ax + dx * t - dz * s * w, z = az + dz * t + dx * s * w, [lx, lz] = local(x, z);
      if (Math.hypot(lx, lz) > Math.min(r, 130) || inRoad(x, z, n) || inWall(x, z)) continue;
      const y = H(x, z), slope = Math.atan2(H(x + dx, z + dz) - H(x - dx, z - dz), 2);
      o.position.set(x, y + (R() - 0.5) * 0.012, z); o.rotation.set(0, -Math.atan2(dz, dx), slope + (R() - 0.5) * 0.01, 'YXZ'); o.scale.set(1, 1, 0.94 + R() * 0.12); o.updateMatrix(); stones.push(o.matrix.clone());
      // cercadura de basalto no passeio, paralela ao lancil
      const ex = x - dz * s * 0.98, ez = z + dx * s * 0.98; if (!inWall(ex, ez) && !inRoad(ex, ez, n)) { const g = Math.atan2(H(ex, ez) - y, 0.98); o.position.set(x, y + 0.012, z); o.rotation.set(0, -Math.atan2(dz, dx) + (s < 0 ? Math.PI : 0), s < 0 ? -slope : slope, 'YXZ'); o.scale.set(1, 1, 1); o.rotateX(-g); o.updateMatrix(); bands.push(o.matrix.clone()); }
      if (k % 21 === 9) { o.position.set(x + dz * s * 0.32, y + 0.012, z - dx * s * 0.32); o.updateMatrix(); drains.push(o.matrix.clone()); }
      if (k % 4 === 2 && R() > 0.12) {
        const px = x - dz * s * 0.34, pz = z + dx * s * 0.34; if (inWall(px, pz)) continue;
        const tilt = R() < 0.14 ? (R() - 0.5) * 0.9 : 0; o.position.set(px, y, pz); o.rotation.set(tilt, R() * 3, tilt * 0.4); o.scale.setScalar(1); o.updateMatrix(); posts.push(o.matrix.clone());
        const [u, v] = local(px, pz); for (let i = 0; i < 4; i++) { const a = i * 1.571, b = a + 1.571; out.push([u + Math.cos(a) * 0.1, v + Math.sin(a) * 0.1, u + Math.cos(b) * 0.1, v + Math.sin(b) * 0.1]); }
      }
    }
  });
  if (typeof document === 'undefined' || !stones.length) return out;
  const slab = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.13, -0.1], [0.13, -0.1], [0.13, 0.04], [0.105, 0.065], [-0.105, 0.065], [-0.13, 0.04]].map((q) => new THREE.Vector2(q[0], q[1]))), { depth: 0.996, bevelEnabled: false }).translate(0, 0, -0.498).rotateY(Math.PI / 2);
  const post = new THREE.LatheGeometry([[0.085, 0], [0.09, 0.05], [0.075, 0.09], [0.06, 0.13], [0.052, 0.2], [0.046, 0.62], [0.056, 0.64], [0.06, 0.67], [0.05, 0.7], [0.042, 0.73], [0.06, 0.78], [0.066, 0.83], [0.055, 0.88], [0.025, 0.915], [0, 0.92]].map((q) => new THREE.Vector2(q[0], q[1])), 10);
  const grate: THREE.BufferGeometry[] = [new THREE.BoxGeometry(0.62, 0.02, 0.03).translate(0, 0, 0.17), new THREE.BoxGeometry(0.62, 0.02, 0.03).translate(0, 0, -0.17), new THREE.BoxGeometry(0.66, 0.004, 0.36).translate(0, -0.012, 0)]; for (let i = 0; i <= 9; i++) grate.push(new THREE.BoxGeometry(0.026, 0.022, 0.34).translate(-0.3 + i * 0.0667, 0, 0));
  const inlay: number[] = []; for (const [z0, rows] of [[0.5, 3], [0.88, 1]]) for (let j = 0; j < rows; j++) for (let i = 0; i < 14; i++) { const q = 1.02 / 14, x = i * q - 0.51, z = z0 + j * q, e = () => 0.004 + R() * 0.013, a = [x + e(), z + e()], b = [x + e(), z + q - e()], c = [x + q - e(), z + q - e()], d = [x + q - e(), z + e()]; for (const [u, v] of [a, b, c, a, c, d]) inlay.push(u, 0, v); }
  const band = new THREE.BufferGeometry(); band.setAttribute('position', new THREE.Float32BufferAttribute(inlay, 3)); band.computeVertexNormals();
  // sem placa gráfica, por quarteirões; com ela, a escolha faz-se peça a peça (`espalhado`)
  for (const [geo, mat, list, cast] of [[band, new THREE.MeshStandardMaterial({ color: '#191b1f', roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), bands, false], [slab, new THREE.MeshStandardMaterial({ color: '#8d8573', roughness: 0.62 }), stones, false], [post, new THREE.MeshStandardMaterial({ color: '#1f2826', roughness: 0.5, metalness: 0.5 }), posts, true], [mergeGeometries(grate), new THREE.MeshStandardMaterial({ color: '#101514', roughness: 0.55, metalness: 0.6 }), drains, false]] as const) {
    const cells = new Map<string, THREE.Matrix4[]>(); for (const m of list) { const k = p.ctx.soft ? `${Math.floor(m.elements[12] / 45)},${Math.floor(m.elements[14] / 45)}` : ''; (cells.get(k) ?? cells.set(k, []).get(k)!).push(m); }
    for (const q of cells.values()) { const m = new THREE.InstancedMesh(geo, mat, q.length); q.forEach((v, i) => m.setMatrixAt(i, v)); m.receiveShadow = true; m.castShadow = cast; m.computeBoundingSphere(); m.userData.espalhado = true; group.add(m); }
  }
  weather({ traverse: (f: (o: unknown) => void) => group.children.slice(-1).forEach(f) } as any);
  return out;
}
/** o resto da cidade, para lá do que se constrói a sério: as casas verdadeiras do mapa, só paredes e telhado, com umas luzes esparsas */
function skyline(list: any[], parent: THREE.Object3D): void {
  const pos: number[] = [], col: number[] = [], uv: number[] = [], lights: number[] = [], walls = ['#6f6a58', '#77705f', '#5f665e', '#7a6656', '#666b6c'].map((c) => new THREE.Color(c)), roof = new THREE.Color('#4a2f26');
  list.forEach((b, n) => {
    const q: number[] = b.p, m = q.length / 2, y0 = b.y - 6, top = b.y + b.f.reduce((a: number, v: number) => a + v, 0), c = walls[(n * 7) % 5], k = 0.75 + ((n * 37) % 11) / 22;
    let cx = 0, cz = 0; for (let i = 0; i < m; i++) { cx += q[i * 2] / m; cz += q[i * 2 + 1] / m; }
    const span = Math.hypot(q[0] - cx, q[1] - cz), up = Math.min(4, span * 0.32);
    let run = 0;
    for (let i = 0; i < m; i++) {
      const x1 = q[i * 2], z1 = q[i * 2 + 1], x2 = q[((i + 1) % m) * 2], z2 = q[((i + 1) % m) * 2 + 1], l = Math.hypot(x2 - x1, z2 - z1), u = run / 3.2, w = Math.round((run + l) / 3.2 - u) + u, h = (top - y0) / 3.3; run += l;
      pos.push(x1, y0, z1, x2, y0, z2, x2, top, z2, x1, y0, z1, x2, top, z2, x1, top, z1, x1, top, z1, x2, top, z2, cx, top + up, cz);
      uv.push(u, -h, w, -h, w, 0, u, -h, w, 0, u, 0, 0.02, 0.02, 0.03, 0.02, 0.02, 0.03);
      for (let v = 0; v < 6; v++) col.push(c.r * k, c.g * k, c.b * k); for (let v = 0; v < 3; v++) col.push(roof.r * k, roof.g * k, roof.b * k);
    }
    if ((n * 13) % 11 === 0) lights.push(q[0] + (q[0] - cx) * 0.06, b.y + 3 + (n % 3) * 3.3, q[1] + (q[1] - cz) * 0.06);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const map = drawn(64, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#ddd8cc'; c.fillRect(17, 11, 30, 40); c.fillStyle = '#1a2022'; c.fillRect(21, 15, 22, 33); c.fillStyle = '#8d8a80'; c.fillRect(31, 15, 2, 33); c.fillRect(21, 30, 22, 2); });
  if (map) { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4; }
  // em fatias à volta do centro, para que só se desenhe a do lado para onde se olha
  const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), n = pos.length / 9, SLICES = 12, by: number[][] = Array.from({ length: SLICES }, () => []);
  let mx = 0, mz = 0; for (let i = 0; i < pos.length; i += 3) { mx += pos[i]; mz += pos[i + 2]; } mx /= n * 3; mz /= n * 3;
  for (let i = 0; i < n; i++) by[Math.floor(((Math.atan2(pos[i * 9 + 2] - mz, pos[i * 9] - mx) / 6.2832 + 1) % 1) * SLICES) % SLICES].push(i * 3, i * 3 + 1, i * 3 + 2);
  for (const idx of by) if (idx.length) { const q = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', pos, 3], ['color', col, 3], ['uv', uv, 2], ['normal', g.attributes.normal.array, 3]] as Array<[string, ArrayLike<number>, number]>) { const o = new Float32Array(idx.length * w); idx.forEach((v, j) => { for (let c = 0; c < w; c++) o[j * w + c] = a[v * w + c]; }); q.setAttribute(k, new THREE.BufferAttribute(o, w)); } const mesh = new THREE.Mesh(q, mat); mesh.castShadow = false; mesh.userData.inteira = true; mesh.userData.rank = 8; parent.add(mesh); }
  const halo = drawn(32, 32, (c) => { const r = c.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,240,210,1)'); r.addColorStop(0.25, 'rgba(255,190,110,.6)'); r.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = r; c.fillRect(0, 0, 32, 32); });
  const dots = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lights, 3)), new THREE.PointsMaterial({ map: halo, color: '#ffb469', size: 7, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); parent.add(dots);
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
  let back = 0, face = -1;
  p.tick((_, __, v) => { at.set(v.player.x, v.player.y, v.player.z); });
  p.root.add(...cams); m.geometry.addEventListener('dispose', () => { rts.forEach((rt) => rt.dispose()); captures.delete(capture); });
  const capture = (r: THREE.WebGLRenderer, scene: THREE.Scene): void => {
    const first = last.x > 9e8, cam = cams[back], rt = rts[back];
    if (face < 0) {
      if (last.distanceTo(at) < 34) return;
      last.copy(at); face = 0; cam.position.set(at.x, at.y + 2.6, at.z - 5);
      if (cam.coordinateSystem !== r.coordinateSystem) { cam.coordinateSystem = r.coordinateSystem; cam.updateCoordinateSystem(); }
      cam.updateMatrixWorld(true);
    }
    const hid: THREE.Object3D[] = []; scene.traverse((o) => { if (o.visible && ((o as THREE.SkinnedMesh).isSkinnedMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite || (o as THREE.Mesh).renderOrder >= 20)) { o.visible = false; hid.push(o); } });
    const shadows = r.shadowMap.autoUpdate, tone = r.toneMapping, was = r.getRenderTarget(), wf = r.getActiveCubeFace(), wm = r.getActiveMipmapLevel(); r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping;
    // a primeira vez é às escuras: faz-se tudo de seguida
    do {
      const eye = cam.children[face] as THREE.PerspectiveCamera; rt.texture.generateMipmaps = face === 5; r.setRenderTarget(rt, face);
      photograph(eye, () => r.render(scene, eye));
    } while (++face < 6 && first);
    r.setRenderTarget(was, wf, wm); r.shadowMap.autoUpdate = shadows; r.toneMapping = tone; hid.forEach((o) => { o.visible = true; });
    if (face >= 6) { const u = m.userData.wet as Record<string, { value: unknown }>; u.uCube.value = rt.texture; u.uFlip.value = 1; face = -1; back = 1 - back; }
  };
  captures.add(capture);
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
  // os módulos dos vãos só nascem quando o jogador se aproxima: os materiais deles entram à parte
  const all = [...town.mats]; town.group.traverse((o) => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m)) all.push(m); });
  all.forEach((q) => {
    const m = q as THREE.MeshStandardMaterial;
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
