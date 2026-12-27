/** Personagem jogável: malha única com esqueleto, pose por cinemática inversa, armas, lanterna e clarão. */
import { LEVE } from '../render/leve';
import * as THREE from 'three';
import type { SandboxTextureBundle } from '../sandboxTextures';
import type { WeaponId } from '../../game/gameRules';
import { CorpoAnimado, longa, type PoseCorpo } from '../anim/corpo';
import { B, makeSkeleton } from '../creatures/biped';
import { depthOnly, organicMaterial, organicU } from '../creatures/material';
import { gloveMaterial } from '../creatures/glove';
import { HEROES, survivorGeometry, type Hero, type HeroId } from '../creatures/survivor';
import { DIAL, watchDial } from '../../story/dial';
import { bodyMaps, gunMaps, prop, propMesh } from '../models/library';
import type { V3 } from '../creatures/sculpt';
import { MUZZLE, SUPPORT, weaponGeometry } from '../creatures/weapons';

export interface FlashlightBeamUniforms {
  uIntensity: { value: number };
  uFogFactor: { value: number };
  uTime: { value: number };
  uReach: { value: number };
  uColor: { value: THREE.Color };
}

export type SurvivorPose = PoseCorpo;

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
  /** movimento: pernas, tronco e braços */
  readonly corpo: CorpoAnimado;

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
    this.corpo = new CorpoAnimado(this.root, bones, hero.J, hero.L, hero.R);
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

  /** voltas da passada: um pé assenta em 0, o outro em 0,5 */
  get phase(): number { return this.corpo.fase; }
  /** só existe no plano do relógio */
  private sleeve: THREE.Mesh | null = null;
  private glove = { value: 0 };
  private close = 0;

  /** o pé que está mais em baixo, no mundo */
  public lowFoot(out: THREE.Vector3): THREE.Vector3 {
    const a = this.bones[B.footL].getWorldPosition(out), ax = a.x, ay = a.y, az = a.z, b = this.bones[B.footR].getWorldPosition(out);
    return b.y <= ay ? b : out.set(ax, ay, az);
  }
  /** ponta dos dedos da mão esquerda, no mundo */
  maoEsquerda(out: THREE.Vector3): THREE.Vector3 { const m = this.bones[B.handL]; m.updateWorldMatrix(true, false); return out.set(this.hero.L[0], this.hero.L[1] - 0.05, this.hero.L[2]).applyMatrix4(m.matrixWorld); }
  pose(p: SurvivorPose, dt: number): void {
    const melee = p.melee, shown = p.inspect || p.unarmed ? null : melee ?? p.weapon, long = !!shown && !melee && longa(p.weapon), relogio = (p.wrist ?? 0) > 0.01;
    for (const [id, m] of this.held) m.visible = id === shown;
    this.torch.visible = !p.inspect && !long && p.flashlight;
    // o braço demora a baixar: a manga e a luva de perto ficam até sair do plano
    this.close = relogio ? 2.2 : Math.max(0, this.close - dt);
    if (this.sleeve) this.sleeve.visible = this.close > 1;
    this.glove.value = this.close > 0 ? 1 : 0;
    this.corpo.pose(p, dt, (SUPPORT[p.weapon] as V3 | undefined) ?? null);
    const m = shown ? this.held.get(shown) : null;
    if (m) this.muzzle.position.set(...MUZZLE[shown as WeaponId]).applyQuaternion(m.quaternion).add(m.position);
    // em diagonal na palma: polegar para a frente ao andar, ao contrário ao apontar
    const pega = this.corpo.pega; this.torch.rotation.set(0.32 - 0.77 * pega, Math.PI * pega, 0);
    this.flashlightHead.position.copy(this.corpo.feixe);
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
