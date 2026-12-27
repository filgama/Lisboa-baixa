/** Personagem jogável: malha única com esqueleto, pose por cinemática inversa, armas, lanterna e clarão. */
import { LEVE } from '../render/leve';
import * as THREE from 'three';
import type { SandboxTextureBundle } from '../sandboxTextures';
import type { WeaponId } from '../../game/gameRules';
import { B, makeSkeleton, solveArm } from '../creatures/biped';
import { depthOnly, organicMaterial, organicU } from '../creatures/material';
import { gloveMaterial } from '../creatures/glove';
import { HEROES, survivorGeometry, type Hero, type HeroId } from '../creatures/survivor';
import { DIAL, watchDial } from '../../story/dial';
import { bodyMaps, gunMaps, prop, propMesh } from '../models/library';
import { MUZZLE, SUPPORT, weaponGeometry } from '../creatures/weapons';

export interface FlashlightBeamUniforms {
  uIntensity: { value: number };
  uFogFactor: { value: number };
  uTime: { value: number };
  uReach: { value: number };
  uColor: { value: THREE.Color };
}

export interface SurvivorPose {
  /** altura do chão num ponto do mundo, para assentar cada pé */
  ground?: (x: number, z: number) => number;
  moving: boolean;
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
  /** 0..1: acabou de levar uma pancada */
  hurt?: number;
  /** 0..1: água fria pelas pernas acima */
  cold?: number;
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
  flamethrower: { at: [0.3, -0.4, -0.2], r: [-1.52, 1.35, 0] }, // encostado ao flanco esquerdo da mochila
  axe: { at: [-0.09, 0.05, -0.29], r: [Math.PI, Math.PI / 2, 0.24] }, // lâmina para baixo: não tapa a vista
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
  private tired = 0; private air = 0; private idle = 0; private jolt = 0;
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
  private veil: THREE.SkinnedMesh | null = null;
  private readonly spot = new THREE.Vector3();
  /** a profundidade antecipada compensa com o corpo a encher o ecrã; ao longe são só vértices a mais */
  seenBy(camera: THREE.PerspectiveCamera): void {
    if (this.veil) this.veil.visible = this.spot.setFromMatrixPosition(this.root.matrixWorld).setY(camera.position.y).distanceTo(camera.position) * Math.tan((camera.fov * Math.PI) / 360) < 1.1;
  }

  constructor(textures: SandboxTextureBundle, soft: boolean, lensMat: THREE.Material, readonly who: HeroId = 'tomas') {
    const hero = (this.hero = HEROES[who]), body = survivorGeometry(soft, who), { bones, skeleton } = makeSkeleton(hero.J);
    this.material = organicMaterial(0.35, bodyMaps(hero.body));
    if (who === 'tomas') this.glove = gloveMaterial(this.material, hero.J[B.handL], hero.J[B.handR]);
    this.bones = bones;
    organicU(this.material).uHero.value = 0.13;
    this.mesh = new THREE.SkinnedMesh(body, this.material);
    this.mesh.add(bones[0]);
    this.mesh.bind(skeleton);
    this.mesh.castShadow = this.mesh.receiveShadow = !soft;
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
    if (!soft && !LEVE) {
      const veil = (this.veil = new THREE.SkinnedMesh(body, depthOnly())); veil.visible = false; veil.bind(skeleton, this.mesh.bindMatrix); veil.frustumCulled = false; veil.userData.veu = true; this.root.add(veil);
    }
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
    // punho de borracha: enche a mão, que se fecha à volta dele
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0205, 0.0195, 0.1, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#131415', roughness: 0.92 }));
    this.torch.add(tube, grip, bezel, lens);
    this.torch.position.set(...this.hero.L);
    bones[B.handL].add(this.torch);
    this.root.add(this.flashlightHead);
    this.dress(dark);
    this.wound();
    for (const [id, q] of Object.entries(PACK) as Array<[WeaponId, NonNullable<(typeof PACK)[WeaponId]>]>) {
      if (who !== 'tomas') break;
      const m = new THREE.Mesh(weaponGeometry(id), this.held.get(id)!.material);
      m.position.set(...q.at); m.rotation.set(...q.r, id === 'flamethrower' ? 'YXZ' : 'XYZ'); m.castShadow = !soft; m.visible = false;
      bones[B.chest].add(m);
      this.pack.set(id, m);
      if (id === 'flamethrower') { this.nozzle.position.set(...MUZZLE.flamethrower); m.add(this.nozzle); }
    }
    const p = this.held.get('pistol')!;
    this.shut = p.geometry; p.userData.inteira = true; // a corrediça troca de geometria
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
    this.burn.add(new THREE.Mesh(d, new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.42, bumpMap: map, bumpScale: 2.2, color: '#86706a', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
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
      const add = (part: string, z: number, mat: THREE.Material) => { const o = propMesh('relogio', part, mat)!; o.position.z = z; w.add(o); return o; }, ink = new THREE.MeshStandardMaterial({ color: DIAL.ink, roughness: 0.35 });
      const body = add('caixa', 0.002, m) as THREE.Mesh, g = body.geometry.clone(), P = g.attributes.position, I = g.index!, keep: number[] = [];
      // o vidro do modelo vem opaco e tapava o mostrador
      for (let t = 0; t < I.count; t += 3) { const q = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; if (!q.every((k) => P.getZ(k) > 0.0043 && Math.hypot(P.getX(k), P.getY(k)) < 0.0185)) keep.push(...q); }
      g.setIndex(keep); body.geometry = g;
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0168, 32), new THREE.MeshStandardMaterial({ color: '#dfe9ea', transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false })); lens.position.z = 0.0086; w.add(lens);
      const map = watchDial(), face = new THREE.Mesh(new THREE.CircleGeometry(0.0172, 48), new THREE.MeshStandardMaterial({ map, roughness: 0.45, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.07 })); face.position.z = 0.0042; w.add(face);
      this.watchHands.push(add('hora', 0.0044, ink), add('minuto', 0.0048, ink));
      this.watchHands[0].scale.set(1.5, 1, 1); this.watchHands[1].scale.set(1.5, 1, 1);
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
    w.add((this.sleeve = wetSleeve())); this.sleeve.visible = false;
    const yellow = new THREE.MeshStandardMaterial({ map: tapeTexture(), roughness: 0.6, side: THREE.DoubleSide });
    for (const [x, len, r] of [[0.02, 0.34, 0.12], [-0.03, 0.24, -0.2]]) {
      const g = new THREE.PlaneGeometry(0.035, len, 1, 8).rotateY(Math.PI).translate(0, -len / 2, 0), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, -Math.sin(p.getY(i) * 22) * 0.012 + p.getY(i) * 0.12);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, yellow);
      m.position.set(x, 0.06, -0.345);
      m.rotation.z = r;
      this.tape.add(m);
    }
    this.bones[B.chest].add(this.tape);
    // rádio de curto alcance, preso ao peito
    const radio = propMesh('radio');
    if (radio) { radio.position.set(0.125, 0.02, 0.07); radio.rotation.set(-0.12, 0.25, 0.05); radio.scale.setScalar(0.8); this.bones[B.chest].add(radio); this.radio = radio; }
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

  /** voltas da passada: um pé assenta em 0, o outro em 0,5. O som dos passos lê daqui */
  phase = 0;
  private readonly was = V(0, 0, 0);
  private readonly vel = V(0, 0, 0);
  private readonly way = V(0, 0, 1);
  private twist = 0;
  private readonly rise = [0, 0];
  private sink = 0;
  /** só existe no plano do relógio */
  private sleeve: THREE.Mesh | null = null;
  private glove = { value: 0 };
  private close = 0;
  private readonly hipM = new THREE.Matrix4();
  private readonly hipQ = new THREE.Quaternion();
  /**
   * Passada presa ao chão: a fase avança com a distância andada, e o pé de apoio recua à velocidade do corpo,
   * por isso fica parado no mundo. O calcanhar levanta sobre a ponta do pé. Devolve quanto a bacia desceu.
   */
  private legs(p: SurvivorPose, dt: number, L: number): number {
    const b = this.bones, J = this.hero.J, k = (r: number) => 1 - Math.exp(-r * dt), root = this.root, yaw = root.rotation.y, t = this.t1;
    // velocidade no referencial do corpo
    let dx = root.position.x - this.was.x, dz = root.position.z - this.was.z;
    this.was.copy(root.position);
    if (dt <= 0 || Math.hypot(dx, dz) > 9 * dt + 0.02) dx = dz = 0;
    const lx = dx * Math.cos(yaw) - dz * Math.sin(yaw), lz = dx * Math.sin(yaw) + dz * Math.cos(yaw), step = Math.hypot(lx, lz);
    if (dt > 0) this.vel.lerp(t.set(lx / dt, 0, lz / dt), k(16));
    const sp = Math.hypot(this.vel.x, this.vel.z), w = THREE.MathUtils.smoothstep(sp, 0.08, 0.7);
    if (sp > 0.12) this.way.set(this.vel.x / sp, 0, this.vel.z / sp);
    // a bacia vira-se para onde se anda; o tronco fica com a mira
    let a = Math.atan2(this.way.x, this.way.z);
    if (Math.abs(a) > 1.75) a -= Math.sign(a) * Math.PI;
    const lim = p.aiming ? 0.55 : 0.95;
    this.twist += (THREE.MathUtils.clamp(a, -lim, lim) * w - this.twist) * k(9);
    const low = this.crouch, D = (0.55 + 0.56 * sp) * (1 - 0.2 * low), S = THREE.MathUtils.clamp(0.66 - 0.1 * sp, 0.25, 0.64), A = S * D, run = THREE.MathUtils.smoothstep(sp, 2.2, 4.2);
    this.phase = (this.phase + step / D) % 1;
    if (p.dead) {
      for (const [leg, shin, foot] of [[B.legL, B.shinL, B.footL], [B.legR, B.shinR, B.footR]]) { b[leg].rotation.set(-0.15, 0, leg === B.legL ? 0.12 : -0.05); b[shin].rotation.x = leg === B.legL ? 0.5 : 0.22; b[foot].rotation.set(0.3, 0, 0); }
      b[B.hips].position.y = J[B.hips][1] - this.fall * 0.62; b[B.hips].rotation.set(this.fall * 1.25, 0, 0);
      return 0;
    }
    const crouched = L * (1 - Math.cos(low * 0.82)) * 0.98, bob = w * (0.014 - 0.046 * run) * Math.cos(4 * Math.PI * (this.phase - S / 2));
    const drop = crouched + 0.012 + w * (0.022 + 0.06 * run), sway = Math.sin(2 * Math.PI * (this.phase + 0.5 - S / 2) + Math.PI / 2) * w * (1 - run) * 0.018;
    // pés: apoio, rolar sobre a ponta, balanço
    const feet: Array<{ x: number; y: number; z: number; th: number; yaw: number }> = [], fx = Math.sin(this.twist), fz = Math.cos(this.twist);
    for (const i of [0, 1]) {
      const f = J[i ? B.footR : B.footL], s = i ? -1 : 1, u0 = (this.phase + i * 0.5) % 1, end = 0.95 * Math.min(1, 0.45 + sp * 0.2), hit = -0.24 * (1 - 0.6 * run);
      let along: number, up = 0, th: number;
      if (u0 < S) {
        const u = u0 / S; along = A * (0.46 - u);
        th = u < 0.16 ? hit * (1 - u / 0.16) : u > 0.52 ? end * ((u - 0.52) / 0.48) ** 1.7 : 0;
      } else {
        const u = (u0 - S) / (1 - S), m = (-A * (1 - S)) / S * 0.55, u2 = u * u, u3 = u2 * u;
        along = (2 * u3 - 3 * u2 + 1) * -0.54 * A + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * 0.46 * A + (u3 - u2) * m;
        up = (0.045 + 0.045 * sp) * Math.sin(Math.PI * u ** 0.85);
        th = end + (hit - end) * THREE.MathUtils.smoothstep(u, 0, 0.95) + Math.sin(Math.PI * Math.min(1, u * 1.4)) * (0.25 + 0.55 * run);
      }
      const back = Math.sign(this.way.x * fx + this.way.z * fz) || 1;
      if (back < 0) th *= 0.45;
      // de lado, o pé passa rente ao chão e o joelho não sobe
      const across = Math.abs(this.way.x); up *= 1 - 0.5 * across; if (u0 >= S) th *= 1 - 0.4 * across;
      th *= w; up *= w; along *= w;
      // parado: um pé um pouco à frente; agachado: joelho de trás em baixo
      const still = (i ? -1 : 1) * (0.045 + 0.12 * low) * (1 - w * 0.75); if (i) th += low * 0.6 * (1 - w * 0.6);
      const wide = f[0] * (1 + 0.12 * low - 0.35 * w * (1 - Math.abs(this.way.x) * 0.6)), F = 0.125, h = f[1], roll = Math.max(0, th);
      const fwd = f[2] + still + F * (1 - Math.cos(roll)) + h * Math.sin(roll);
      const x = wide * fz + fwd * fx + this.way.x * along, z = -wide * fx + fwd * fz + this.way.z * along;
      let g = 0;
      if (p.ground) { const c = Math.cos(yaw), n = Math.sin(yaw); g = THREE.MathUtils.clamp(p.ground(root.position.x + x * c + z * n, root.position.z - x * n + z * c) - root.position.y, -0.36, 0.36); }
      this.rise[i] += (g - this.rise[i]) * k(20);
      feet.push({ x, y: h * Math.cos(roll) + F * Math.sin(roll) + up + this.rise[i], z, th, yaw: this.twist + s * 0.1 * (1 - w) });
    }
    this.sink += (Math.min(0, this.rise[0], this.rise[1]) * 0.9 - this.sink) * k(9);
    const hips = b[B.hips];
    hips.position.set(sway, J[B.hips][1] - drop + bob + this.sink, J[B.hips][2] - low * 0.05);
    hips.rotation.set(0, this.twist + Math.cos(2 * Math.PI * (this.phase - 0.02)) * -0.13 * w, -Math.cos(2 * Math.PI * (this.phase - S / 2)) * 0.035 * w);
    hips.updateMatrix();
    this.hipM.copy(hips.matrix).invert(); this.hipQ.copy(hips.quaternion).invert();
    for (const i of [0, 1]) {
      const f = feet[i], q = this.q1.setFromEuler(this.e.set(f.th, f.yaw, 0, 'YXZ')).premultiply(this.hipQ), pole = V(fx + (i ? -0.12 : 0.12) * fz, 0, fz - (i ? -0.12 : 0.12) * fx).applyQuaternion(this.hipQ);
      const ids = i ? [B.legR, B.shinR, B.footR] : [B.legL, B.shinL, B.footL];
      solveArm(b[ids[0]], b[ids[1]], b[ids[2]], t.set(f.x, f.y, f.z).applyMatrix4(this.hipM), pole, q);
    }
    this.e.order = 'XYZ';
    return drop - this.sink * 0.8;
  }

  /** o pé que está mais em baixo, no mundo */
  public lowFoot(out: THREE.Vector3): THREE.Vector3 {
    const a = this.bones[14].getWorldPosition(out), ax = a.x, ay = a.y, az = a.z, b = this.bones[17].getWorldPosition(out);
    return b.y <= ay ? b : out.set(ax, ay, az);
  }
  pose(p: SurvivorPose, dt: number): void {
    const b = this.bones, k = (r: number) => 1 - Math.exp(-r * dt);
    // fôlego: quem corre fica a arfar uns segundos; quem está parado olha em volta e muda o peso de perna
    this.tired += ((p.sprinting ? 1 : 0) - this.tired) * (1 - Math.exp(-dt / (p.sprinting ? 2.4 : 5)));
    this.air += dt * (1.6 + this.tired * 3.4); this.idle += ((p.moving || p.aiming || p.crouching || p.inspect || p.melee || (p.wrist ?? 0) > 0 ? 0 : 1) - this.idle) * k(1.6);
    this.jolt = Math.max(this.jolt * Math.exp(-7 * dt), p.hurt ?? 0);
    const breath = Math.sin(this.air) * (1 + this.tired * 1.6), t9 = p.time, cold = (p.cold ?? 0) * (0.6 + 0.4 * Math.sin(t9 * 0.8)), shiver = Math.sin(t9 * 47) * Math.sin(t9 * 5.3) * cold;
    const gaze = (Math.sin(t9 * 0.31) * 0.6 + Math.sin(t9 * 0.83 + 1) * 0.4) ** 3 * this.idle;
    this.crouch += ((p.crouching ? 1 : 0) - this.crouch) * k(10);
    this.lean += ((p.sprinting ? 0.4 : p.moving ? 0.07 : 0.02) - this.lean) * k(8);
    this.stride += ((p.moving ? (p.sprinting ? 1 : p.crouching ? 0.34 : 0.5) : 0) - this.stride) * k(10);
    this.fall += ((p.dead ? 1 : 0) - this.fall) * k(5);

    // pernas
    const L = this.hero.J[B.legL][1] - this.hero.J[B.footL][1], drop = this.legs(p, dt, L), ph = this.phase * Math.PI * 2 + Math.PI / 2, twist = this.twist;
    const pit = THREE.MathUtils.clamp(p.pitch, -0.55, 0.5), up = p.inspect ? 0 : pit;
    b[B.spine].rotation.set(this.lean * 0.6 + this.crouch * 0.3 - up * 0.18, -Math.sin(ph) * this.stride * 0.1 - twist * 0.45 + this.jolt * 0.2, -b[B.hips].rotation.z * 0.6 + Math.sin(t9 * 0.42) * 0.022 * this.idle);
    b[B.chest].rotation.set(this.lean * 0.4 + this.crouch * 0.14 - up * 0.18 + breath * 0.016 - this.jolt * 0.32 + shiver * 0.012, gaze * 0.12 + this.jolt * 0.3 - Math.sin(ph) * this.stride * 0.13 - twist * 0.55, -b[B.hips].rotation.z * 0.4);
    b[B.neck].rotation.set(-this.lean * 0.45 - this.crouch * 0.22 - up * 0.2 - breath * 0.006, gaze * 0.35, 0);
    b[B.head].rotation.set(-this.lean * 0.4 - this.crouch * 0.2 - up * 0.4 + this.jolt * 0.35 + shiver * 0.01 + Math.sin(t9 * 0.57) * 0.05 * this.idle, p.inspect ? 0 : -0.06 + gaze * 0.75, Math.sin(t9 * 0.37) * 0.04 * this.idle);

    const melee = p.melee, shown = p.inspect || p.unarmed ? null : melee ?? p.weapon, long = !p.inspect && !p.unarmed && !melee && LONG[p.weapon];
    for (const [id, m] of this.held) m.visible = id === shown;
    this.torch.visible = !p.inspect && !long && p.flashlight;
    if (p.inspect || p.dead) {
      for (const [i, s] of [[B.armL, 1], [B.armR, -1]]) { b[i].quaternion.setFromEuler(this.e.set(0, 0, -s * 0.12 + breath * 0.004)); b[i + 1].quaternion.setFromEuler(this.e.set(-0.18, 0, 0)); b[i + 2].quaternion.identity(); }
      return;
    }

    // mão da arma
    const pump = Math.sin(ph) * THREE.MathUtils.smoothstep(this.lean, 0.12, 0.36), bobY = (0.5 + 0.5 * Math.cos(2 * ph)) * this.stride * 0.03 - drop - this.lean * 0.12, bobX = Math.sin(ph) * this.stride * 0.03, fz = this.lean * 0.45 + this.crouch * 0.12;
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
    // a correr, os braços bombeiam ao contrário das pernas
    if (!melee) { T.z -= pump * (long ? 0.05 : 0.15); T.y += Math.max(0, -pump) ** 2 * 0.12; T.x += Math.max(0, -pump) ** 2 * 0.05; }
    rx -= p.recoil * 1.5; rz += rl * 0.5; rx -= rl * 0.25;
    const f = melee ? 60 : 15;
    this.wR.lerp(T, k(f));
    this.look.setFromEuler(this.e.set(rx, ry, rz, 'YXZ'));
    this.qR.slerp(this.q1.copy(this.look).multiply(RX), k(f));
    this.reach(false, this.wR, this.qR, this.t1.set(-0.55, -1, -0.45).clone());
    const m = shown ? this.held.get(shown) : null;
    if (m) this.muzzle.position.set(...MUZZLE[shown as WeaponId]).applyQuaternion(m.quaternion).add(m.position);

    // mão esquerda: horas, apoio, lanterna ou caída
    // o braço demora a baixar: a manga e a luva de perto ficam até sair do plano
    this.close = (p.wrist ?? 0) > 0.01 ? 2.2 : Math.max(0, this.close - dt);
    if (this.sleeve) this.sleeve.visible = this.close > 1; this.glove.value = this.close > 0 ? 1 : 0;
    if ((p.wrist ?? 0) > 0.01) {
      // a lanterna fica na mão: um punho fechado à volta de nada parecia partido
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
      // à altura do peito e afastada do corpo; sobe à linha dos olhos só para apontar
      T.set(0.13 + bobX * 1.4, 1.235 + bobY * 1.2 + breath * 0.006 + pit * 0.26 - rl * 0.1, 0.33 + fz);
      if (p.aiming) T.set(0.075, 1.47 + bobY * 0.8 + pit * 0.3 - rl * 0.22, 0.38 + fz);
      T.z += pump * 0.05; T.x += shiver * 0.004; T.y += shiver * 0.005;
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

/** manga encharcada do braço do relógio: pregas que se acumulam sobre o punho cosido. Eixo −x: para o cotovelo */
function wetSleeve(): THREE.Mesh {
  const N = 112, M = 96, L = 0.155, P: number[] = [], U: number[] = [], K: number[] = [], I: number[] = [], S = Math.sin;
  for (let i = 0; i <= N; i++) for (let k = 0; k <= M; k++) {
    // as primeiras fiadas dobram o punho para dentro
    const lip = Math.max(0, 5 - i) / 5, t = Math.max(0, i - 5) / (N - 5), s = 0.03 + t * L - (lip > 0 ? S(lip * 3.14) * 0.0014 : 0), a = (k / M) * Math.PI * 2;
    const hem = s < 0.053 ? 1 : 0, soft = Math.min(1, Math.max(0, (s - 0.053) / 0.012));
    const ph = s * 215 + 1.25 * S(a + 0.6) + 0.9 * S(2 * a + s * 34), ph2 = s * 118 - 1.7 * S(a - 1.1) + 0.7 * S(3 * a + 2);
    const crest = (x: number) => (1 - Math.abs(S(x * 0.5))) ** 1.7, f = crest(ph) * (0.55 + 0.45 * S(a * 2 + s * 60 + 1)), f2 = crest(ph2 + 0.8) * (0.6 + 0.4 * S(a + s * 25));
    const seam = Math.exp(-(((s - 0.0335) / 0.0007) ** 2)) + Math.exp(-(((s - 0.0505) / 0.0007) ** 2)), fell = Math.exp(-(((((a + 3.4) % 6.283) - 3.14) / 0.05) ** 2));
    const r = (0.0505 + (s - 0.03) * 0.16 + soft * (f * 0.0062 + f2 * 0.0084) + hem * (0.0012 + 0.0008 * S(3 * a + 1)) - seam * 0.0006 + fell * 0.0007 - lip * 0.004);
    P.push(-s, S(a) * r * 1.02 - 0.0035 - (s - 0.03) * 0.03, Math.cos(a) * r * 1.02 - 0.036 + (s - 0.03) * 0.03); U.push((a / 6.283) * 30, s * 122);
    const c = (0.5 + 0.5 * Math.min(1, soft * (f + f2) * 0.8 + hem * 0.5 + 0.1)) * (1 - seam * 0.45) * (0.86 + 0.14 * S(s * 90 + a * 3)); K.push(c, c, c);
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const o = i * (M + 1) + k, q = o + M + 1; I.push(o, o + 1, q + 1, o, q + 1, q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals();
  // sarja: diagonais finas, com um ou outro fio grosso
  const n = 64, a = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 128 + 70 * S(((x + y) / 8) * 6.283) + 34 * S((x / 4) * 6.283) + (((x * 37 + y * 91) % 23) - 11) * 1.6; a.set([v, v, v, 255], (y * n + x) * 4); }
  const w = new THREE.DataTexture(a, n, n); w.wrapS = w.wrapT = THREE.RepeatWrapping; w.magFilter = THREE.LinearFilter; w.minFilter = THREE.LinearMipmapLinearFilter; w.generateMipmaps = true; w.anisotropy = 4; w.needsUpdate = true;
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#263442', vertexColors: true, roughness: 0.4, bumpMap: w, bumpScale: 0.6, side: THREE.DoubleSide })); m.name = 'manga'; m.castShadow = m.receiveShadow = true;
  return m;
}
/** o que um refletor gasto desenha na parede: núcleo quente, coroa fraca, estrias e manchas da lente */
function reflector(): THREE.Texture {
  const n = 256, a = new Uint8Array(n * n * 4), N = (x: number) => Math.sin(x * 3 + 1.3) * 0.5 + Math.sin(x * 7 + 0.4) * 0.3 + Math.sin(x * 17 + 2) * 0.2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x / (n - 1)) * 2 - 1.02, v = (y / (n - 1)) * 2 - 0.98, r = Math.hypot(u, v), t = Math.atan2(v, u);
    const core = Math.exp(-((r / 0.2) ** 2)), wide = 0.4 * Math.max(0, 1 - r) ** 1.35, ring = 0.13 * Math.exp(-(((r - 0.47 - N(t) * 0.02) / 0.05) ** 2)), smear = 1 - 0.16 * Math.exp(-(((u - 0.24) / 0.16) ** 2 + ((v + 0.2) / 0.1) ** 2));
    const k = Math.min(1, (core * 0.75 + wide + ring) * (1 + N(t) * 0.12 * Math.min(1, r * 3)) * smear) * (r < 1 ? 1 : 0), i = (y * n + x) * 4;
    a[i] = 255 * k; a[i + 1] = 255 * k * (0.93 + 0.05 * core); a[i + 2] = 255 * k * (0.82 + 0.12 * core); a[i + 3] = 255;
  }
  const t = new THREE.DataTexture(a, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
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
    1,
    0.6
  );
  if (!isSoftwareGl) flashlightSpot.map = reflector();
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
  const beamGeo = new THREE.ConeGeometry(1.0, beamLen, 28, 1);
  beamGeo.translate(0, -beamLen / 2, 0);
  beamGeo.rotateX(-Math.PI / 2);

  const flashlightBeamUniforms: FlashlightBeamUniforms = {
    uIntensity: { value: 0.58 },
    uFogFactor: { value: 1.0 },
    uTime: { value: 0 },
    uReach: { value: beamLen },
    uColor: { value: new THREE.Color('#fff1d8') },
  };

  // integra a luz ao longo do olhar, dentro do cone: não há casca nem aresta. Só a face de trás é desenhada
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: flashlightBeamUniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: `
      varying vec3 vP;
      varying vec3 vEye;
      void main() {
        vP = position;
        vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uIntensity;
      uniform float uFogFactor;
      uniform float uTime;
      uniform float uReach;
      uniform vec3 uColor;
      varying vec3 vP;
      varying vec3 vEye;
      void main() {
        const float LEN = ${beamLen.toFixed(1)};
        float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), sum = 0.0;
        // só o troço do olhar que está dentro do cone: entra pela casca, pela boca, ou já lá está
        vec3 d = vP - vEye;
        float A = dot(d.xy, d.xy) - d.z * d.z / (LEN * LEN), H = dot(vEye.xy, d.xy) - vEye.z * d.z / (LEN * LEN), C = dot(vEye.xy, vEye.xy) - vEye.z * vEye.z / (LEN * LEN);
        float t0 = 0.0, disc = H * H - A * C;
        // a atravessar o cone de lado há duas raízes e entra-se pela primeira; ao longo dele já se vem de dentro
        if (A > 1e-6 && disc > 0.0) t0 = (-H - sqrt(disc)) / A;
        if (d.z < -1e-5) t0 = max(t0, (LEN - vEye.z) / d.z);
        t0 = clamp(t0, 0.0, 1.0);
        for (int i = 0; i < 14; i++) {
          vec3 q = vEye + d * mix(t0, 1.0, (float(i) + n) / 14.0);
          float z = q.z / LEN;
          if (z <= 0.0) continue;
          float r = length(q.xy) / max(z, 0.02);
          float mist = 0.8 + 0.2 * sin(q.x * 2.3 + q.z * 0.8 + uTime * 0.7) * cos(q.y * 3.1 - uTime * 0.5);
          sum += exp(-r * r * 4.5) / (0.16 + z * 1.6) * smoothstep(0.015, 0.2, z) * (1.0 - z) * mist * (1.0 - smoothstep(uReach * 0.8, uReach, q.z));
        }
        // junto à lente o corpo taparia o feixe, e aqui não há profundidade para o saber: começa a ver-se mais adiante
        // ao longo do eixo o olhar soma metros de feixe: compensa-se, para nunca tapar o alvo
        float along = abs(normalize(d).z), phase = mix(0.3, 0.05, along * along * along);
        float a = sum / 14.0 * min(length(d) * (1.0 - t0), LEN) * phase * uIntensity * uFogFactor;
        a /= 1.0 + 3.0 * a;
        gl_FragColor = vec4(uColor * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const flashlightBeamMesh = new THREE.Mesh(beamGeo, beamMat);
  flashlightBeamMesh.frustumCulled = false;
  flashlightBeamMesh.renderOrder = 50;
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
