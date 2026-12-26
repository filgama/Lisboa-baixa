/** Personagem jogável: malha única com esqueleto, pose por cinemática inversa, armas, lanterna e clarão. */
import * as THREE from 'three';
import type { SandboxTextureBundle } from '../sandboxTextures';
import type { WeaponId } from '../../game/gameRules';
import { B, makeSkeleton, solveArm } from '../creatures/biped';
import { organicMaterial, organicU } from '../creatures/material';
import { HEROES, survivorGeometry, type Hero, type HeroId } from '../creatures/survivor';
import { bodyMaps, gunMaps, prop, propMesh } from '../models/library';
import { MUZZLE, SUPPORT, weaponGeometry } from '../creatures/weapons';

export interface FlashlightBeamUniforms {
  uIntensity: { value: number };
  uFogFactor: { value: number };
  uTime: { value: number };
  uColor: { value: THREE.Color };
}

export interface SurvivorPose {
  walkPhase: number;
  moving: boolean;
  /** passos para trás */
  backwards: boolean;
  sprinting: boolean;
  crouching: boolean;
  aiming: boolean;
  weapon: WeaponId;
  /** arma do golpe em curso e progresso 0..1 */
  melee: 'axe' | 'knife' | null;
  meleeT: number;
  recoil: number;
  /** 0..1, ou 0 se não estiver a recarregar */
  reload: number;
  pitch: number;
  flashlight: boolean;
  inspect: boolean;
  /** mãos livres: a nadar ou a segurar outra coisa */
  unarmed?: boolean;
  dead: boolean;
  time: number;
  /** 0..1: ergue o pulso esquerdo para ver as horas */
  wrist?: number;
}

let tape: THREE.CanvasTexture | null = null;
export function tapeTexture(): THREE.Texture {
  if (tape) return tape;
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = 64; c.height = 512;
  g.fillStyle = '#f2c21a'; g.fillRect(0, 0, 64, 512);
  g.fillStyle = '#17150f';
  for (let y = -64; y < 512; y += 256) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(0, y + k * 32); g.lineTo(64, y + k * 32 + 40); g.lineTo(64, y + k * 32 + 56); g.lineTo(0, y + k * 32 + 16); g.fill(); }
  g.save(); g.translate(42, 64); g.rotate(Math.PI / 2); g.font = 'bold 27px sans-serif'; g.fillText('PROTEÇÃO', 0, 0); g.fillText('CIVIL', 262, 0); g.restore();
  tape = new THREE.CanvasTexture(c);
  tape.colorSpace = THREE.SRGBColorSpace;
  tape.wrapS = tape.wrapT = THREE.RepeatWrapping;
  return tape;
}

/** armas às costas: posição e rotação no peito */
const PACK: Partial<Record<WeaponId, { at: [number, number, number]; r: [number, number, number] }>> = {
  flamethrower: { at: [0.13, -0.36, -0.385], r: [-1.5, 0, 0.1] },
  axe: { at: [-0.13, -0.03, -0.37], r: [Math.PI, Math.PI / 2, 0.42] }, // lâmina para baixo: não tapa a vista
  shotgun: { at: [0.215, 0.04, -0.23], r: [1.5, 0, -0.05] },
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const LONG: Partial<Record<WeaponId, true>> = { shotgun: true, rifle: true, flamethrower: true };
const RX = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);
const RZ_TORCH = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI);
const RZ_SUPPORT = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -Math.PI / 2);

/** mão quando se veem as horas: palma para a cara, dedos para a direita, polegar para cima */
const WRIST = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0.09, -0.6, 0.795).normalize(), new THREE.Vector3(0.989, -0.09, -0.18).normalize(), new THREE.Vector3(0.18, 0.8, 0.58).normalize()));
const SLIDE = 0.034;
/** a pistola vazia: a corrediça fica atrás e o cano à vista */
function slideBack(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const o = g.clone(), p = o.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.0475) p.setZ(i, p.getZ(i) - SLIDE);
  return o;
}

export class SurvivorRig {
  readonly root = new THREE.Group();
  readonly flashlightHead = new THREE.Object3D();
  readonly muzzle = new THREE.Object3D();
  readonly material: THREE.MeshStandardMaterial;
  private readonly bones: THREE.Bone[];
  private readonly mesh: THREE.SkinnedMesh;
  private readonly held = new Map<WeaponId, THREE.Mesh>();
  private readonly torch = new THREE.Group();
  private readonly wR = V(-0.3, 1, 0.16);
  private readonly wL = V(0, 1.5, 0.3);
  private readonly qR = new THREE.Quaternion();
  private readonly qL = new THREE.Quaternion();
  private crouch = 0;
  private lean = 0;
  private stride = 0;
  private fall = 0;
  private readonly t1 = V(0, 0, 0);
  private readonly t2 = V(0, 0, 0);
  private readonly look = new THREE.Quaternion();
  private readonly q1 = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly e = new THREE.Euler();

  /** horas, minutos, segundos */
  readonly watchHands: THREE.Object3D[] = [];
  scratch: THREE.Group;
  /** pormenores que contam a história: fita na mochila, queimadura na luva */
  readonly tape = new THREE.Group();
  readonly burn = new THREE.Group();
  /** o que vai preso à mochila, e a boca do lança-chamas para o fumo */
  private readonly pack = new Map<WeaponId, THREE.Mesh>();
  readonly nozzle = new THREE.Object3D();
  private readonly shut: THREE.BufferGeometry;
  private readonly ajar: THREE.BufferGeometry;
  private readonly hero: Hero;

  constructor(textures: SandboxTextureBundle, soft: boolean, lensMat: THREE.Material, readonly who: HeroId = 'tomas') {
    const hero = (this.hero = HEROES[who]), body = survivorGeometry(soft, who), { bones, skeleton } = makeSkeleton(hero.J);
    this.material = organicMaterial(0.35, bodyMaps(hero.body));
    this.bones = bones;
    organicU(this.material).uHero.value = 0.13;
    this.mesh = new THREE.SkinnedMesh(body, this.material);
    this.mesh.add(bones[0]);
    this.mesh.bind(skeleton);
    this.mesh.castShadow = this.mesh.receiveShadow = !soft;
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    shadow.position.y = 0.03;
    this.root.add(shadow);

    for (const id of ['pistol', 'shotgun', 'rifle', 'axe', 'flamethrower', 'knife'] as WeaponId[]) {
      const m = new THREE.Mesh(weaponGeometry(id), organicMaterial(0.25, gunMaps(id)));
      m.castShadow = !soft;
      m.visible = false;
      m.position.set(...this.hero.R);
      if (id === 'flamethrower') { m.position.y += 0.07; m.position.z -= 0.03; } // o punho fica à frente da origem do modelo
      m.rotation.x = Math.PI / 2;
      bones[B.handR].add(m);
      this.held.set(id, m);
    }
    bones[B.handR].add(this.muzzle);
    const dark = new THREE.MeshStandardMaterial({ color: '#1a1b1d', metalness: 0.6, roughness: 0.42 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.19, 14).rotateX(Math.PI / 2), dark);
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.0175, 0.05, 16).rotateX(Math.PI / 2), dark);
    bezel.position.z = 0.115;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.023, 16), lensMat);
    lens.position.z = 0.1405;
    this.torch.add(tube, bezel, lens);
    this.torch.position.set(...this.hero.L);
    bones[B.handL].add(this.torch);
    this.root.add(this.flashlightHead);
    this.dress(dark);
    this.wound();
    for (const [id, q] of Object.entries(PACK) as Array<[WeaponId, NonNullable<(typeof PACK)[WeaponId]>]>) {
      if (who !== 'tomas') break;
      const m = new THREE.Mesh(weaponGeometry(id), this.held.get(id)!.material);
      m.position.set(...q.at); m.rotation.set(...q.r); m.castShadow = !soft; m.visible = false;
      bones[B.chest].add(m);
      this.pack.set(id, m);
      if (id === 'flamethrower') { this.nozzle.position.set(...MUZZLE.flamethrower); m.add(this.nozzle); }
    }
    const p = this.held.get('pistol')!;
    this.shut = p.geometry;
    this.ajar = slideBack(p.geometry);
    // riscos frescos na corrediça
    const steel = new THREE.MeshStandardMaterial({ color: '#d8dcdf', roughness: 0.25, metalness: 0.9 });
    this.scratch = new THREE.Group();
    for (const [z, y, l, a] of [[0.05, 0.062, 0.05, 0.16], [0.083, 0.058, 0.034, 0.24], [0.02, 0.066, 0.028, 0.1], [0.11, 0.063, 0.03, 0.2]]) for (const x of [-0.0142, 0.0142]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.0006, 0.0011, l), steel); m.position.set(x, y, z); m.rotation.x = a; this.scratch.add(m); }
    p.add(this.scratch);
    this.qR.copy(RX);
  }

  /** queimadura na palma esquerda: decalque recortado da própria mão, para assentar em cada prega */
  private wound(): void {
    this.burn.visible = false;
    this.bones[B.handL].add(this.burn);
    if (typeof document === 'undefined' || this.who !== 'tomas') return;
    const c = document.createElement('canvas'), g = c.getContext('2d')!, N = 256;
    c.width = c.height = N;
    let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // couro chamuscado à volta, depois a carne viva, bolhas rebentadas e fibras de luva por cima
    const blob = (r: number, rough: number, fill: string) => { g.beginPath(); for (let k = 0; k <= 60; k++) { const a = (k / 60) * 6.283, q = r * (1 + rough * (Math.sin(a * 3 + 1) * 0.35 + Math.sin(a * 7 + 2) * 0.3 + (R() - 0.5) * 0.9)); g.lineTo(128 + Math.cos(a) * q, 128 + Math.sin(a) * q * 0.86); } g.closePath(); g.fillStyle = fill; g.fill(); };
    for (let k = 0; k < 9; k++) blob(116 - k * 5, 0.14, 'rgba(9,6,4,.2)');
    blob(74, 0.24, '#0f0805'); blob(66, 0.24, '#4d140c'); blob(56, 0.3, '#5f1d15'); blob(36, 0.5, '#7c3426');
    for (let k = 0; k < 420; k++) { const a = R() * 6.283, r = Math.sqrt(R()) * 58, l = 1 + R() * 5; g.fillStyle = ['rgba(38,8,6,.45)', 'rgba(170,78,54,.35)', 'rgba(206,150,104,.22)', 'rgba(80,14,10,.5)'][k % 4]; g.beginPath(); g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.86, l, l * 0.6, R() * 3, 0, 7); g.fill(); }
    for (let k = 0; k < 26; k++) { const a = (k / 26) * 6.283 + R() * 0.2, r0 = 72 + R() * 6, r1 = 30 + R() * 32; g.strokeStyle = k % 3 ? '#1b100a' : '#3a2417'; g.lineWidth = 1 + R() * 2.6; g.beginPath(); g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0 * 0.86); g.quadraticCurveTo(128 + Math.cos(a + 0.2) * 60, 128 + Math.sin(a + 0.2) * 50, 128 + Math.cos(a + 0.1) * r1, 128 + Math.sin(a + 0.1) * r1 * 0.86); g.stroke(); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const geo = this.mesh.geometry, P = geo.attributes.position, Q = geo.attributes.normal, S = geo.attributes.skinIndex, I = geo.index!, J = this.hero.J[B.handL], C = [-0.03, -0.045, 0.02], size = 0.078, pos: number[] = [], nor: number[] = [], uv: number[] = [];
    for (let t = 0; t < I.count; t += 3) {
      const v = [I.getX(t), I.getX(t + 1), I.getX(t + 2)];
      if (!v.every((k) => S.getX(k) === B.handL && Q.getX(k) < -0.12 && Math.hypot(P.getX(k) - J[0] - C[0], P.getY(k) - J[1] - C[1], P.getZ(k) - J[2] - C[2]) < size * 0.72)) continue;
      for (const k of v) { const x = P.getX(k) - J[0], y = P.getY(k) - J[1], z = P.getZ(k) - J[2]; pos.push(x + Q.getX(k) * 0.0007, y + Q.getY(k) * 0.0007, z + Q.getZ(k) * 0.0007); nor.push(Q.getX(k), Q.getY(k), Q.getZ(k)); uv.push(0.5 + (z - C[2]) / size, 0.5 + (y - C[1]) / size); }
    }
    const d = new THREE.BufferGeometry();
    d.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); d.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); d.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.burn.add(new THREE.Mesh(d, new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.42, bumpMap: map, bumpScale: 1.4, color: '#b9a8a0', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  }
  /** mostra na mochila o que não está nas mãos */
  carry(list: Iterable<WeaponId>, active: WeaponId | null): void { const on = new Set(list); for (const [id, m] of this.pack) m.visible = on.has(id) && id !== active; }
  slide(open: boolean): void { const p = this.held.get('pistol')!; p.geometry = open ? this.ajar : this.shut; this.scratch.position.z = open ? -SLIDE : 0; }

  /** mostrador do relógio, usado do lado de dentro do pulso esquerdo, e a fita da proteção civil presa à mochila */
  private dress(dark: THREE.Material): void {
    const J = this.hero.J, a = J[B.foreL], h = J[B.handL], w = new THREE.Group(), at = V(h[0] - a[0], h[1] - a[1], h[2] - a[2]);
    // do lado de dentro do pulso, pousado na correia e perpendicular ao antebraço
    const up = at.clone().normalize().negate(), out = V(-1, 0, 0.12).addScaledVector(up, up.x).normalize(), side = new THREE.Vector3().crossVectors(up, out);
    w.position.copy(at).multiplyScalar(this.who === 'tomas' ? 1 : 0.8).addScaledVector(up, this.who === 'tomas' ? 0.03 : 0).addScaledVector(out, this.who === 'tomas' ? 0.044 : 0.037);
    w.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().negate(), side, out)); w.name = 'relogio';
    const own = prop('relogio', 'caixa');
    if (own) {
      const m = own.mat.clone(); m.emissiveMap = m.map; m.emissive.set('#8fb39a'); m.emissiveIntensity = 0.3; m.transparent = false;
      const add = (part: string, z: number, mat: THREE.Material) => { const o = propMesh('relogio', part, mat)!; o.position.z = z; w.add(o); return o; }, lume = new THREE.MeshStandardMaterial({ color: '#efe8d2', emissive: '#cfe8b8', emissiveIntensity: 0.6 });
      const body = add('caixa', 0.002, m) as THREE.Mesh, g = body.geometry.clone(), P = g.attributes.position, I = g.index!, keep: number[] = [];
      // o vidro do modelo vem opaco e tapava o mostrador
      for (let t = 0; t < I.count; t += 3) { const q = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; if (!q.every((k) => P.getZ(k) > 0.0043 && Math.hypot(P.getX(k), P.getY(k)) < 0.0185)) keep.push(...q); }
      g.setIndex(keep); body.geometry = g;
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0168, 32), new THREE.MeshStandardMaterial({ color: '#dfe9ea', transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false })); lens.position.z = 0.0086; w.add(lens);
      this.watchHands.push(add('hora', 0.0036, lume), add('minuto', 0.004, lume));
    } else {
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.0185, 24), new THREE.MeshStandardMaterial({ color: '#e9e2cf', roughness: 0.4 }));
      face.position.z = 0.0062;
      w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.011, 24).rotateX(Math.PI / 2), dark), face);
      for (const [l, t] of [[0.0095, 0.0022], [0.0145, 0.0014]]) { const hand = new THREE.Mesh(new THREE.BoxGeometry(t, l, 0.0008).translate(0, l / 2, 0.0072), dark); this.watchHands.push(hand); w.add(hand); }
    }
    const sec = new THREE.Mesh(new THREE.BoxGeometry(0.0006, 0.02, 0.0004).translate(0, 0.006, 0.0082), new THREE.MeshStandardMaterial({ color: '#c8341c', emissive: '#7a1408', emissiveIntensity: 0.8 }));
    this.watchHands.push(sec);
    w.add(sec);
    this.bones[B.foreL].add(w);
    if (this.who !== 'tomas') return;
    const yellow = new THREE.MeshStandardMaterial({ map: tapeTexture(), roughness: 0.6, side: THREE.DoubleSide });
    for (const [x, len, r] of [[0.02, 0.34, 0.12], [-0.03, 0.24, -0.2]]) {
      const g = new THREE.PlaneGeometry(0.035, len, 1, 8).translate(0, -len / 2, 0), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, -Math.sin(p.getY(i) * 22) * 0.012 + p.getY(i) * 0.12);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, yellow);
      m.position.set(x, 0.06, -0.4);
      m.rotation.z = r;
      this.tape.add(m);
    }
    this.bones[B.chest].add(this.tape);
    // rádio de curto alcance, preso ao peito
    const radio = propMesh('radio');
    if (radio) { radio.position.set(0.125, 0.02, 0.125); radio.rotation.set(-0.12, 0.25, 0.05); radio.scale.setScalar(0.8); this.bones[B.chest].add(radio); this.radio = radio; }
  }

  radio: THREE.Object3D | null = null;
  setFlash(v: number): void {
    organicU(this.material).uFlash.value = v;
  }

  /** leva um pulso a um ponto do referencial do corpo */
  private reach(left: boolean, target: THREE.Vector3, q: THREE.Quaternion, pole: THREE.Vector3): void {
    const b = this.bones, chest = b[B.chest];
    chest.updateWorldMatrix(true, false);
    this.root.localToWorld(this.t1.copy(target));
    chest.worldToLocal(this.t1);
    this.root.getWorldQuaternion(this.q1).multiply(q);
    chest.getWorldQuaternion(this.q2).invert().multiply(this.q1);
    if (left) solveArm(b[B.armL], b[B.foreL], b[B.handL], this.t1, pole, this.q2);
    else solveArm(b[B.armR], b[B.foreR], b[B.handR], this.t1, pole, this.q2);
  }

  pose(p: SurvivorPose, dt: number): void {
    const b = this.bones, k = (r: number) => 1 - Math.exp(-r * dt), ph = p.walkPhase, breath = Math.sin(p.time * 1.7);
    this.crouch += ((p.crouching ? 1 : 0) - this.crouch) * k(10);
    this.lean += ((p.sprinting ? 0.26 : p.moving ? 0.07 : 0.02) - this.lean) * k(8);
    this.stride += ((p.moving ? (p.sprinting ? 0.86 : p.crouching ? 0.34 : 0.5) : 0) - this.stride) * k(10);
    this.fall += ((p.dead ? 1 : 0) - this.fall) * k(5);

    // pernas
    const a = this.crouch * 0.82, dir = p.backwards ? -1 : 1, L = this.hero.J[B.legL][1] - this.hero.J[B.footL][1];
    for (const [leg, shin, foot, s] of [[B.legL, B.shinL, B.footL, 1], [B.legR, B.shinR, B.footR, -1]]) {
      const sw = Math.sin(ph) * s * dir, lift = Math.max(0, Math.cos(ph) * s);
      const th = -a * 1.25 - sw * this.stride - lift * this.stride * 0.28, kn = a * 2 + lift * this.stride * (p.sprinting ? 1.75 : 1.25) + this.stride * 0.12;
      b[leg].rotation.set(th, 0, (leg === B.legL ? 1 : -1) * 0.02 * (1 + this.crouch * 4));
      b[shin].rotation.x = kn;
      b[foot].rotation.x = -(th + kn) * 0.75;
    }
    const drop = L * (1 - Math.cos(a)) * 0.98 + this.stride * 0.035;
    b[B.hips].position.y = this.hero.J[B.hips][1] - drop + Math.abs(Math.sin(ph)) * this.stride * 0.055 - this.fall * 0.62;
    b[B.hips].position.z = -this.crouch * 0.05;
    b[B.hips].rotation.set(this.fall * 1.25, Math.sin(ph) * this.stride * 0.16 * dir, Math.cos(ph) * this.stride * 0.04);
    const pit = THREE.MathUtils.clamp(p.pitch, -0.55, 0.5), up = p.inspect ? 0 : pit;
    b[B.spine].rotation.set(this.lean * 0.6 + this.crouch * 0.3 - up * 0.18, -Math.sin(ph) * this.stride * 0.1, 0);
    b[B.chest].rotation.set(this.lean * 0.4 + this.crouch * 0.14 - up * 0.18 + breath * 0.008, -Math.sin(ph) * this.stride * 0.13 * dir, 0);
    b[B.neck].rotation.x = -this.lean * 0.45 - this.crouch * 0.22 - up * 0.2;
    b[B.head].rotation.set(-this.lean * 0.4 - this.crouch * 0.2 - up * 0.4, p.inspect ? 0 : -0.06, 0);

    const melee = p.melee, shown = p.inspect || p.unarmed ? null : melee ?? p.weapon, long = !p.inspect && !p.unarmed && !melee && LONG[p.weapon];
    for (const [id, m] of this.held) m.visible = id === shown;
    this.torch.visible = !p.inspect && !long && p.flashlight;
    if (p.inspect || p.dead) {
      for (const [i, s] of [[B.armL, 1], [B.armR, -1]]) { b[i].quaternion.setFromEuler(this.e.set(0, 0, -s * 0.12 + breath * 0.004)); b[i + 1].quaternion.setFromEuler(this.e.set(-0.18, 0, 0)); b[i + 2].quaternion.identity(); }
      return;
    }

    // mão da arma
    const bobY = Math.abs(Math.cos(ph)) * this.stride * 0.03 - drop - this.lean * 0.12, bobX = Math.sin(ph) * this.stride * 0.03, fz = this.lean * 0.45 + this.crouch * 0.12;
    const T = this.t2, rl = p.reload > 0 ? Math.sin(Math.min(1, p.reload) * Math.PI) : 0;
    let rx = -pit, ry = 0, rz = 0;
    if (melee) {
      const t = p.meleeT, s = t < 0.32 ? -(t / 0.32) : -1 + 2 * Math.min(1, (t - 0.32) / 0.34);
      if (melee === 'axe') { T.set(-0.2 + 0.16 * (s + 1), 1.42 - 0.2 * s, 0.32 + 0.12 * (1 - s * s)); rx = -pit + 0.45 + s * 1.15; ry = s * 0.45; rz = -s * 0.35; }
      else { T.set(-0.26 + 0.2 * (s + 1), 1.3, 0.4 + 0.1 * (1 - s * s)); rx = 1.35; ry = -0.75 + (s + 1) * 0.75; }
    } else if (p.weapon === 'pistol') {
      if (p.aiming) T.set(-0.09, 1.455 + pit * 0.42, 0.45); else { T.set(-0.27, 1.02, 0.24); rx = 0.95 - pit * 0.3; ry = 0.12; }
    } else if (p.weapon === 'axe') { T.set(-0.27, 1.06, 0.26); rx = 0.32; ry = 0.1; rz = 0.18; }
    else if (p.weapon === 'flamethrower') { T.set(-0.2, 1.05, 0.1); rx = -pit * 0.9; }
    else if (p.aiming) T.set(-0.1, 1.38 + pit * 0.24, 0.17);
    else { T.set(-0.18, 1.14, 0.14); rx = 0.42 - pit * 0.4; ry = 0.42; }
    T.y += bobY + rl * -0.05; T.x += bobX; T.z += fz - p.recoil * 0.45;
    rx -= p.recoil * 1.5; rz += rl * 0.5; rx -= rl * 0.25;
    const f = melee ? 60 : 15;
    this.wR.lerp(T, k(f));
    this.look.setFromEuler(this.e.set(rx, ry, rz, 'YXZ'));
    this.qR.slerp(this.q1.copy(this.look).multiply(RX), k(f));
    this.reach(false, this.wR, this.qR, this.t1.set(-0.55, -1, -0.45).clone());
    const m = shown ? this.held.get(shown) : null;
    if (m) this.muzzle.position.set(...MUZZLE[shown as WeaponId]).applyQuaternion(m.quaternion).add(m.position);

    // mão esquerda: horas, apoio, lanterna ou caída
    if ((p.wrist ?? 0) > 0.01) {
      this.torch.visible = false;
      this.wL.lerp(T.set(0.02, 1.3 + bobY + breath * 0.004, 0.34), k(9));
      this.qL.slerp(WRIST, k(9));
      this.reach(true, this.wL, this.qL, V(0.5, -1, -0.2));
      this.flashlightHead.position.set(-0.123, 1.38 - drop, 0.24 + fz);
    } else if (long) {
      const s = SUPPORT[p.weapon] as [number, number, number];
      this.look.copy(this.qR).multiply(this.q1.copy(RX).invert());
      this.qL.copy(this.look).multiply(RZ_SUPPORT);
      T.set(...this.hero.R).applyQuaternion(this.qR).add(this.wR).add(this.t1.set(s[0], s[1] - 0.02 - rl * 0.1, s[2] - rl * 0.16).applyQuaternion(this.look));
      T.sub(this.t1.set(...this.hero.L).applyQuaternion(this.qL));
      this.wL.lerp(T, k(28));
      this.reach(true, this.wL, this.qL, V(0.5, -1, -0.2));
      this.flashlightHead.position.set(-0.123, 1.38 - drop, 0.24 + fz);
    } else if (p.flashlight) {
      T.set(p.aiming ? 0.05 : -0.1, 1.47 + bobY * 0.8 + pit * 0.3 - rl * 0.22, 0.38 + fz);
      if (p.aiming) T.x = 0.075;
      this.wL.lerp(T, k(14));
      this.look.setFromEuler(this.e.set(-pit, 0, 0));
      this.qL.slerp(this.q1.copy(this.look).multiply(RZ_TORCH), k(14));
      this.reach(true, this.wL, this.qL, V(0.6, -1, 0.1));
      this.flashlightHead.position.set(...this.hero.L).applyQuaternion(this.qL).add(this.wL).add(this.t1.set(0, 0, 0.17).applyQuaternion(this.look));
    } else {
      const sw = Math.sin(ph) * this.stride * 0.8;
      b[B.armL].quaternion.slerp(this.q1.setFromEuler(this.e.set(sw, 0, -0.1)), k(12));
      b[B.foreL].quaternion.slerp(this.q1.setFromEuler(this.e.set(-0.25 - this.stride * 0.7, 0, 0)), k(12));
      b[B.handL].quaternion.identity();
    }
  }
}

export interface SurvivorRigHandles {
  rig: SurvivorRig;
  playerRoot: THREE.Group;
  muzzleFlashMesh: THREE.Mesh;
  muzzleLight: THREE.PointLight;
  inspectFillLight: THREE.PointLight;
  inspectRimLight: THREE.PointLight;
  flashlightHead: THREE.Object3D;
  flashlightSpot: THREE.SpotLight;
  flashlightTarget: THREE.Object3D;
  flashlightBeamMesh: THREE.Mesh;
  flashlightBeamUniforms: FlashlightBeamUniforms;
  flashlightLensMat: THREE.MeshStandardMaterial;
}

export function buildSurvivorCharacterRig(
  scene: THREE.Scene,
  textures: SandboxTextureBundle,
  playerPos: THREE.Vector3,
  playerYaw: number,
  isSoftwareGl: boolean
): SurvivorRigHandles {
  const flashlightLensMat = new THREE.MeshStandardMaterial({ color: '#fffbf0', emissive: '#fff0cc', emissiveIntensity: 5.5, roughness: 0.12 });
  const rig = new SurvivorRig(textures, isSoftwareGl, flashlightLensMat);
  const playerRoot = rig.root;
  playerRoot.position.copy(playerPos);
  playerRoot.rotation.y = playerYaw;
  scene.add(playerRoot);

  const inspectFillLight = new THREE.PointLight('#dce6ec', 0, 5.5, 1.4);
  inspectFillLight.position.set(-0.65, 1.55, 1.45);
  const inspectRimLight = new THREE.PointLight('#c7d8c9', 0, 5.5, 1.4);
  inspectRimLight.position.set(0.75, 1.65, -1.35);
  playerRoot.add(inspectFillLight, inspectRimLight);

  const star = new THREE.Shape();
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, r = i % 2 ? 0.05 : 0.16 + (i % 3) * 0.03; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const muzzleFlashMesh = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  muzzleFlashMesh.visible = false;
  scene.add(muzzleFlashMesh);
  const muzzleLight = new THREE.PointLight('#ffbb55', 0, 14, 1.5);
  scene.add(muzzleLight);

  // Dynamic Volumetric Flashlight SpotLight
  const flashlightSpot = new THREE.SpotLight(
    '#fff4de',
    15,
    34,
    THREE.MathUtils.degToRad(26),
    0.7,
    0.6
  );
  flashlightSpot.castShadow = !isSoftwareGl;
  if (flashlightSpot.castShadow) {
    flashlightSpot.shadow.mapSize.set(1024, 1024);
    flashlightSpot.shadow.camera.near = 0.35;
    flashlightSpot.shadow.camera.far = 30;
    flashlightSpot.shadow.bias = -0.0004;
    flashlightSpot.shadow.radius = 2.5;
  }
  const flashlightTarget = new THREE.Object3D();
  scene.add(flashlightSpot);
  scene.add(flashlightTarget);
  flashlightSpot.target = flashlightTarget;

  // Volumetric Flashlight Scattering Cone
  const beamLen = 11.5;
  const beamGeo = new THREE.ConeGeometry(1.0, beamLen, 28, 1, true);
  beamGeo.translate(0, -beamLen / 2, 0);
  beamGeo.rotateX(-Math.PI / 2);

  const flashlightBeamUniforms: FlashlightBeamUniforms = {
    uIntensity: { value: 0.58 },
    uFogFactor: { value: 1.0 },
    uTime: { value: 0 },
    uColor: { value: new THREE.Color('#fff1d8') },
  };

  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: flashlightBeamUniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uIntensity;
      uniform float uFogFactor;
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float dist = 1.0 - vUv.y;
        float nearHotspot = exp(-dist * 5.2) * 0.65;
        float axial = smoothstep(0.0, 0.03, dist) * (pow(1.0 - dist, 1.5) + nearHotspot);
        float edgeSoft = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.15);
        float mist = 0.85 + 0.15 * sin(vUv.x * 25.1 + uTime * 0.7) * cos(dist * 11.0 - uTime * 0.5);
        float alpha = axial * (0.24 + 0.76 * edgeSoft) * mist * uIntensity * uFogFactor;
        gl_FragColor = vec4(uColor * 0.45, clamp(alpha, 0.0, 0.62));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const flashlightBeamMesh = new THREE.Mesh(beamGeo, beamMat);
  flashlightBeamMesh.frustumCulled = false;
  scene.add(flashlightBeamMesh);

  return {
    rig,
    playerRoot,
    muzzleFlashMesh,
    muzzleLight,
    inspectFillLight,
    inspectRimLight,
    flashlightHead: rig.flashlightHead,
    flashlightSpot,
    flashlightTarget,
    flashlightBeamMesh,
    flashlightBeamUniforms,
    flashlightLensMat,
  };
}
