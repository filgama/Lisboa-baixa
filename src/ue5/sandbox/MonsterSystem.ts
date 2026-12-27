/** Infetados: malhas com esqueleto, pose por código, perceção, ataque, fogo e morte. */
import * as THREE from 'three';
import { refineLater } from '../render/lod';
import type { EnemyArchetype } from '../../game/gameRules';
import type { Level } from '../../game/levels/types';
import { gameAudio } from '../../game/gameAudio';
import { cling, pounce, type Hold, B, makeSkeleton } from '../creatures/biped';
import { PORTE } from '../anim/infetado';
import { Passada, type Passo } from '../anim/passada';
import { Ritmo } from '../anim/ritmo';
import { bodyMaps } from '../models/library';
import { creatureModel, VARIANTS, type CreatureModel } from '../creatures/infected';
import { organicMaterial, organicU, type OrganicUniforms } from '../creatures/material';
import type { Flames } from './flames';

export type MonsterState = 'patrol' | 'chase' | 'scream' | 'windup' | 'recover' | 'ko';

export interface MonsterEntity {
  id: string;
  archetype: EnemyArchetype;
  model: CreatureModel;
  root: THREE.Group;
  mesh: THREE.SkinnedMesh;
  bones: THREE.Bone[];
  u: OrganicUniforms;
  bodyHitbox: THREE.Mesh;
  headHitbox: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  detectRange: number;
  state: MonsterState;
  stateTimer: number;
  hitFlashTimer: number;
  koTimer: number;
  walkPhase: number;
  patrolAnchorX: number;
  patrolAnchorZ: number;
  patrolAngle: number;
  clickSoundTimer: number;
  steerTimer: number;
  dirX: number;
  dirZ: number;
  sees: boolean;
  burstTimer: number;
  burst: number;
  burning: number;
  burnTick: number;
  screamed: boolean;
  alerted: boolean;
  dead: boolean;
  hasAttackToken: boolean;
  strafeSign: number;
  /** mistura das poses: ataque e grito, -1 a preparar, +1 a bater */
  attackPose: number;
  screamPose: number;
  /** pernas presas ao chão, e a pose de onde o corpo começou a cair */
  passada: Passada; passo: Passo; ritmo: Ritmo;
  koFrom?: { q: THREE.Quaternion[]; y: number };
  seed: number;
  /** quando existe, o guião da história move o infetado e devolve quanto anda */
  script?: ((m: MonsterEntity, dt: number) => number) | null;
  /** agarrado a uma grade */
  hold?: Hold | null;
  /** 0..1: a saltar para cima do jogador */
  lunge?: number;
  /** solavanco de um tiro: força, de que lado e se foi na cabeça */
  flinch: number; flinchSide: number; flinchHead: boolean;
  fall: number;
}

interface SporeProjectile {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
  mesh: THREE.Mesh;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

interface Stats { hp: number; speed: number; damage: number; range: number; detect: number; windup: number; recover: number; radius: number }
const STATS: Record<EnemyArchetype, Stats> = {
  runner: { hp: 72, speed: 3.25, damage: 14, range: 1.5, detect: 12.5, windup: 0.36, recover: 0.65, radius: 0.38 },
  clicker: { hp: 118, speed: 2.65, damage: 24, range: 1.6, detect: 10, windup: 0.45, recover: 0.65, radius: 0.38 },
  spitter: { hp: 85, speed: 2.05, damage: 15, range: 9.8, detect: 14.5, windup: 0.58, recover: 1.65, radius: 0.38 },
  brute: { hp: 260, speed: 2.1, damage: 30, range: 2.05, detect: 15, windup: 0.6, recover: 0.95, radius: 0.55 },
  chimera: { hp: 900, speed: 2.95, damage: 34, range: 2.7, detect: 34, windup: 0.62, recover: 0.8, radius: 0.62 },
};

const MAX_ATTACK_TOKENS = 2;
const PARTICLE_POOL_SIZE = 260;
const PROJECTILE_POOL_SIZE = 12;
/** a partir daqui usa a malha leve, e deixa de se desenhar */
const LOD = 14;
const CULL = 90;
const KO_TIME = 0.75;
const CORPSE_TIME = 9;

const DYES = ['#ffffff', '#6a7fa8', '#a8584a', '#8f8a5a', '#d8cfb8', '#4d5f55', '#9a7f9c'], TONES = ['#ffffff', '#e6d9cf', '#cfd6cc', '#f2cdbb', '#b9a99c'];

const UP = new THREE.Vector3(0, 1, 0);
export class MonsterSystem {
  public monsters: MonsterEntity[] = [];
  public hitboxes: THREE.Object3D[] = [];
  public burnKills = 0;

  private projectiles: SporeProjectile[] = [];
  private particles: ParticleSlot[] = [];
  private particleMesh: THREE.InstancedMesh;
  private particleCursor = 0;
  private readonly _dummy = new THREE.Object3D();
  private readonly _color = new THREE.Color();
  private readonly _v = new THREE.Vector3();
  private spawned = 0;
  private readonly hidden = new THREE.MeshBasicMaterial({ visible: false });

  constructor(private readonly scene: THREE.Scene, public level: Level, private readonly flames: Flames, private readonly isSoftwareGl: boolean) {
    // Pre-allocate pooled InstancedMesh particles (blood, cordyceps spores, sparks)
    // gotas e lascas recebem luz; só as faíscas a têm própria
    const pGeo = new THREE.IcosahedronGeometry(0.02, 1);
    const pMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.28 });
    pMat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance+=vColor.rgb*vec3(1.,.62,.25)*step(.95,vColor.r)*9.;\n#endif'); };
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_POOL_SIZE);
    this.particleMesh.frustumCulled = false;
    this._dummy.scale.set(0, 0, 0);
    this._dummy.updateMatrix();
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        scale: 1,
      });
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, this._color.set('#b91c1c'));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Pre-allocate Spitter acid spore projectiles
    const projGeo = new THREE.SphereGeometry(0.13, 10, 8);
    const projMat = new THREE.MeshStandardMaterial({
      color: '#a3e635',
      emissive: '#65a30d',
      emissiveIntensity: 2.6,
      roughness: 0.25,
    });
    for (let i = 0; i < PROJECTILE_POOL_SIZE; i++) {
      const mesh = new THREE.Mesh(projGeo, projMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectiles.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        damage: 14,
        mesh,
      });
    }
  }

  public get boss(): MonsterEntity | null {
    return this.monsters.find((m) => m.archetype === 'chimera' && m.state !== 'ko') ?? null;
  }

  private remove(m: MonsterEntity): void {
    this.scene.remove(m.root);
    m.mesh.skeleton.dispose();
    (m.mesh.material as THREE.Material).dispose();
    m.bodyHitbox.geometry.dispose();
    m.headHitbox.geometry.dispose();
  }

  public clearAll(): void {
    for (const m of this.monsters) this.remove(m);
    this.monsters = [];
    this.hitboxes = [];
    this.burnKills = 0;
    for (const p of this.projectiles) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
      this._dummy.scale.set(0, 0, 0);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
  }

  private cast: THREE.Group | null = null;
  private readonly chao = (x: number, z: number): number => this.level.height(x, z);
  /**
   * Ensaio com o ecrã escuro: põe em cena um de cada infetado, para que as malhas, as texturas e os programas já
   * estejam na placa quando um deles surgir a meio do jogo. Os materiais guardam-se: são eles que mantêm vivos os programas.
   */
  public rehearse(on: boolean, x = 0, y = 0, z = 0): void {
    if (this.isSoftwareGl) return;
    if (!on) { this.cast?.removeFromParent(); for (const p of this.projectiles) p.mesh.visible = p.active; return; }
    if (!this.cast) {
      this.cast = new THREE.Group();
      for (const a of ['runner', 'clicker', 'spitter', 'brute', 'chimera'] as const) {
        const mat = organicMaterial(0.4, bodyMaps(a));
        for (let v = 0; v < (VARIANTS[a] ?? 1); v++) for (const part of ['hi', 'lo'] as const) {
          const model = creatureModel(a, false, v), { bones, skeleton } = makeSkeleton(model.J), m = new THREE.SkinnedMesh(model[part], mat);
          m.add(bones[0]); m.bind(skeleton); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.cast.add(m);
        }
      }
      refineLater(this.cast, 1500);
    }
    this.cast.position.set(x, y, z); this.scene.add(this.cast); this.projectiles[0].mesh.visible = true;
  }

  public spawnMonster(id: string, archetype: EnemyArchetype, x: number, z: number, startAlerted = false): MonsterEntity {
    const spec = STATS[archetype], look = this.spawned++, model = creatureModel(archetype, this.isSoftwareGl, look % (VARIANTS[archetype] ?? 1));
    const root = new THREE.Group(), { bones, skeleton } = makeSkeleton(model.J), material = organicMaterial(archetype === 'brute' || archetype === 'spitter' ? 0.6 : 0.4, bodyMaps(archetype));
    material.color.setScalar(0.72);
    { // cada um com a sua roupa, o seu tom e os seus rasgões
      const u = organicU(material), d = DYES[(look * 5) % DYES.length];
      if (archetype === 'runner' || archetype === 'clicker') { u.uDye.value.set(d); u.uTone.value.set(TONES[(look * 3) % TONES.length]); u.uTear.value = [0, 0.028, 0.012, 0.045, 0.02][look % 5]; }
    }
    const mesh = new THREE.SkinnedMesh(model.hi, material);
    mesh.add(bones[0]);
    mesh.bind(skeleton);
    mesh.castShadow = mesh.receiveShadow = !this.isSoftwareGl;
    mesh.frustumCulled = false;
    root.add(mesh);
    refineLater(root, 1500);
    const { w, h, d } = model.body;
    const bodyHitbox = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.hidden);
    bodyHitbox.position.y = h / 2;
    root.add(bodyHitbox);
    const headHitbox = new THREE.Mesh(new THREE.SphereGeometry(model.head.r, 10, 8), this.hidden), hj = model.J[B.head];
    headHitbox.position.set(model.head.at[0] - hj[0], model.head.at[1] - hj[1], model.head.at[2] - hj[2]);
    bones[B.head].add(headHitbox);
    const m: MonsterEntity = {
      id, archetype, model, root, mesh, bones, u: organicU(material), bodyHitbox, headHitbox,
      x, y: this.level.height(x, z), z, yaw: Math.random() * Math.PI * 2, vx: 0, vz: 0,
      hp: spec.hp, maxHp: spec.hp, speed: spec.speed * (0.94 + Math.random() * 0.12), damage: spec.damage, attackRange: spec.range, detectRange: spec.detect,
      state: startAlerted ? 'chase' : 'patrol', stateTimer: 0, hitFlashTimer: 0, koTimer: 0, walkPhase: Math.random() * 6.28,
      patrolAnchorX: x, patrolAnchorZ: z, patrolAngle: Math.random() * 6.28, clickSoundTimer: 1.5 + Math.random() * 2.5,
      steerTimer: 0, dirX: 0, dirZ: 0, sees: false, burstTimer: 4, burst: 0, burning: 0, burnTick: 0, screamed: false,
      alerted: startAlerted, dead: false, hasAttackToken: false, strafeSign: Math.random() > 0.5 ? 1 : -1,
      flinch: 0, flinchSide: 1, flinchHead: false, fall: 0, attackPose: 0, screamPose: 0, passada: new Passada(bones, model.J, PORTE[archetype]), ritmo: new Ritmo(root, bones),
      passo: { dt: 0, ground: this.chao, agachado: 0, aponta: false, ar: null, preparar: 0, descida: 0, avanco: 0, inclina: 0, tomba: 0, vira: 0, peso: 0, morto: null }, seed: Math.random() * 100,
    };
    m.u.uTeleColor.value.set(archetype === 'spitter' ? '#b6ff3a' : '#ff5a1f');
    const size = archetype === 'chimera' ? 1.12 : archetype === 'runner' ? 0.92 + ((look * 7) % 5) * 0.035 : 0.97 + Math.random() * 0.07;
    root.scale.set(size * (archetype === 'runner' ? 0.94 + ((look * 3) % 4) * 0.05 : 1), size, size);
    root.position.set(x, m.y, z);
    bodyHitbox.userData = { monster: m, part: 'body' };
    headHitbox.userData = { monster: m, part: 'head' };
    this.hitboxes.push(bodyHitbox, headHitbox);
    this.scene.add(root);
    this.monsters.push(m);
    return m;
  }

  public alertMonstersInRadius(x: number, z: number, radius: number): void {
    for (const m of this.monsters) {
      if (m.dead || m.script || m.state === 'ko' || Math.hypot(m.x - x, m.z - z) > radius) continue;
      m.alerted = true;
      if (m.state === 'patrol') m.state = 'chase';
    }
  }

  public spawnBurstParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: string,
    speed = 3.2
  ): void {
    this._color.set(colorHex);
    count *= 2;
    for (let i = 0; i < count; i++) {
      const idx = this.particleCursor;
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const p = this.particles[idx];
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const theta = Math.random() * Math.PI * 2;
      const up = 0.5 + Math.random() * 1.6;
      const mag = (0.4 + Math.random() * 0.9) * speed;
      p.vx = Math.cos(theta) * mag;
      p.vy = up * (speed * 0.55);
      p.vz = Math.sin(theta) * mag;
      p.maxLife = 0.28 + Math.random() * 0.26;
      p.life = p.maxLife;
      p.scale = 0.3 + Math.random() ** 3 * 1.5;
      this.particleMesh.setColorAt(idx, this._color);
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  public applyHitToMonster(m: MonsterEntity, damage: number, dirX: number, dirZ: number, force: number, hitPoint: THREE.Vector3, isHeadshot: boolean, fire = false): { killed: boolean } {
    if (m.dead || m.state === 'ko') return { killed: false };
    m.hp = Math.max(0, m.hp - damage);
    m.alerted = true;
    const heavy = m.archetype === 'chimera' ? 0.15 : m.archetype === 'brute' ? 0.45 : 1;
    m.vx += dirX * force * heavy;
    m.vz += dirZ * force * heavy;
    const color = m.archetype === 'spitter' ? '#7d9c2a' : isHeadshot ? '#c98a2e' : '#7d1414';
    if (fire) m.burning = 3;
    else {
      m.hitFlashTimer = 0.05;
      m.flinch = Math.min(1.3, 0.75 + damage * 0.012); m.flinchHead = isHeadshot;
      m.flinchSide = (hitPoint.x - m.x) * Math.cos(m.yaw) - (hitPoint.z - m.z) * Math.sin(m.yaw) >= 0 ? 1 : -1;
      if (m.hold) this.spawnBurstParticles(hitPoint.x - dirX * 0.3, hitPoint.y, hitPoint.z - dirZ * 0.3, 7, '#ffdca0', 4.4);
      this.spawnBurstParticles(hitPoint.x, hitPoint.y, hitPoint.z, isHeadshot ? 18 : 10, color, isHeadshot ? 4.2 : 2.8);
    }
    if (m.hp <= 0) {
      this.kill(m, color);
      return { killed: true };
    }
    if (m.state === 'patrol') m.state = 'chase';
    return { killed: false };
  }

  private kill(m: MonsterEntity, color: string): void {
    m.state = 'ko';
    m.koTimer = 0; m.koFrom = undefined;
    m.hasAttackToken = false;
    this.hitboxes = this.hitboxes.filter((h) => h !== m.bodyHitbox && h !== m.headHitbox);
    this.spawnBurstParticles(m.x, m.y + 1.15, m.z, 22, color, 4.6);
  }

  private launchSpore(from: MonsterEntity, tx: number, tz: number, spread = 0): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    const a = Math.atan2(tx - from.x, tz - from.z) + spread, dx = Math.sin(a), dz = Math.cos(a), speed = from.archetype === 'chimera' ? 11 : 9.2;
    slot.active = true;
    slot.x = from.x + dx * 0.45;
    slot.y = from.y + 1.42;
    slot.z = from.z + dz * 0.45;
    slot.vx = dx * speed;
    slot.vy = 0.65;
    slot.vz = dz * speed;
    slot.life = 1.9;
    slot.damage = from.archetype === 'chimera' ? 13 : from.damage;
    slot.mesh.position.set(slot.x, slot.y, slot.z);
    slot.mesh.visible = true;
    gameAudio.play('spit_launch');
  }

  private walk(m: MonsterEntity, dx: number, dz: number, dt: number): void {
    const s = this.level.slide(m.x, m.z, dx * dt, dz * dt, STATS[m.archetype].radius);
    m.x = s.x;
    m.z = s.z;
  }

  public update(simDt: number, realDt: number, camera: THREE.Camera, playerX: number, playerZ: number, crouching: boolean, sprinting: boolean, onPlayerHit: (damage: number) => void): void {
    // 1. Update pooled particles in realDt so explosions/blood feel crisp even during hitstop
    let particlesDirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      particlesDirty = true;
      p.life -= realDt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.scale.set(0, 0, 0);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.vy -= 9.5 * realDt;
      p.x += p.vx * realDt;
      p.y = Math.max(0.04, p.y + p.vy * realDt);
      p.z += p.vz * realDt;
      const frac = p.life / p.maxLife;
      // esticadas na direção em que voam
      const s = p.scale * Math.min(1, frac * 2.2), v = Math.hypot(p.vx, p.vy, p.vz) || 1;
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.quaternion.setFromUnitVectors(UP, this._v.set(p.vx / v, p.vy / v, p.vz / v));
      this._dummy.scale.set(s * 0.55, s * (0.8 + Math.min(5, v * 0.9)), s * 0.55);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (particlesDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // projéteis
    const py = this.level.height(playerX, playerZ);
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= simDt;
      p.vy -= 2.4 * simDt;
      p.x += p.vx * simDt;
      p.y += p.vy * simDt;
      p.z += p.vz * simDt;
      p.mesh.position.set(p.x, p.y, p.z);
      const hit = Math.hypot(p.x - playerX, p.z - playerZ) < 0.62 && p.y > py + 0.2 && p.y < py + (crouching ? 1.35 : 1.85), g = this.level.height(p.x, p.z);
      if (hit || p.life <= 0 || p.y <= g + 0.08 || !this.level.free(p.x, p.z, 0.14)) {
        p.active = false;
        p.mesh.visible = false;
        this.spawnBurstParticles(p.x, Math.max(g + 0.1, p.y), p.z, hit ? 12 : 7, '#8fae35', hit ? 3.4 : 2.2);
        if (hit) onPlayerHit(p.damage);
      }
    }

    let tokens = 0;
    for (const m of this.monsters) if (m.hasAttackToken) tokens++;
    const stealth = crouching ? 0.56 : sprinting ? 1.42 : 1, pan = (m: MonsterEntity) => THREE.MathUtils.clamp((m.x - playerX) / 8, -1, 1);

    for (const m of this.monsters) {
      if (m.dead) continue;
      const spec = STATS[m.archetype];
      m.hitFlashTimer = Math.max(0, m.hitFlashTimer - realDt);
      m.u.uFlash.value = m.hitFlashTimer > 0 ? 0.22 : 0;
      if (m.burning > 0) {
        m.burning -= simDt;
        m.u.uBurn.value = Math.min(1, m.u.uBurn.value + simDt * 0.35);
        if (simDt > 0 && Math.random() < 0.6) this.flames.emit(m.x + (Math.random() - 0.5) * 0.5, m.y + 0.4 + Math.random() * 1.2, m.z + (Math.random() - 0.5) * 0.5, 0, 1.3, 0, 0.45, 0.75);
        if (m.state !== 'ko' && (m.burnTick -= simDt) <= 0) {
          m.burnTick = 0.25;
          m.hp -= 4;
          if (m.hp <= 0) { this.kill(m, '#d9651e'); this.burnKills++; }
        }
      }

      if (m.state === 'ko') {
        m.koTimer += realDt;
        // larga a grade e cai
        if (m.hold) { m.fall += realDt * 9.8; if (m.koTimer > 0.16) m.y -= m.fall * realDt; }
        if (m.koTimer > CORPSE_TIME) { m.dead = true; this.remove(m); continue; }
        m.ritmo.avanca(realDt, (d) => this.pose(m, d));
        m.root.position.set(m.x, (m.script ? m.y : this.level.height(m.x, m.z)) - Math.max(0, m.koTimer - CORPSE_TIME + 2) * 0.3, m.z);
        continue;
      }

      const dx = playerX - m.x, dz = playerZ - m.z, dist = Math.hypot(dx, dz) || 0.001, ux = dx / dist, uz = dz / dist;
      m.root.visible = dist < CULL || !!m.script;
      if (!m.root.visible && m.state === 'patrol') continue;
      const hi = dist < (m.mesh.geometry === m.model.hi ? LOD + 2 : LOD) && !this.isSoftwareGl;
      m.mesh.geometry = hi ? m.model.hi : m.model.lo;
      m.mesh.castShadow = !this.isSoftwareGl && dist < 34;

      if (m.script) {
        const moving = m.script(m, simDt);
        m.walkPhase += simDt * 9 * moving;
        m.root.position.set(m.x, m.y, m.z);
        m.root.rotation.y = m.yaw;
        m.ritmo.avanca(simDt, (d) => this.pose(m, d));
        continue;
      }
      if (m.archetype === 'clicker' && dist < 14 && (m.clickSoundTimer -= simDt) <= 0) {
        m.clickSoundTimer = 2.8 + Math.random() * 2.4;
        gameAudio.play('enemy_click', pan(m));
      }
      if (Math.abs(m.vx) > 0.02 || Math.abs(m.vz) > 0.02) {
        this.walk(m, m.vx, m.vz, simDt);
        const drag = Math.exp(-8.5 * simDt);
        m.vx *= drag;
        m.vz *= drag;
      }
      if ((m.steerTimer -= simDt) <= 0 && simDt > 0) {
        m.steerTimer = 0.14 + Math.random() * 0.08;
        m.sees = dist < 48 && this.level.wallDistance(m.x, m.z, ux, uz, dist) >= dist - 0.05;
        const s = m.state === 'patrol' ? null : this.level.steer(m.x, m.z, playerX, playerZ);
        m.dirX = s ? s[0] : 0;
        m.dirZ = s ? s[1] : 0;
      }

      if (m.state === 'patrol') {
        if ((dist < m.detectRange * stealth && m.sees) || dist < 2.2) {
          m.alerted = true;
          m.state = 'chase';
          m.steerTimer = 0;
        } else {
          m.patrolAngle += simDt * 0.4;
          const tx = m.patrolAnchorX + Math.cos(m.patrolAngle) * 1.9 - m.x, tz = m.patrolAnchorZ + Math.sin(m.patrolAngle) * 1.9 - m.z, d = Math.hypot(tx, tz);
          if (d > 0.2) {
            const v = m.speed * 0.3;
            this.walk(m, (tx / d) * v, (tz / d) * v, simDt);
            this.turn(m, tx, tz, simDt * 3);
            m.walkPhase += simDt * 3.1;
          }
        }
      } else if (m.state === 'chase') {
        if (dist > 58 && m.archetype !== 'chimera') { m.state = 'patrol'; m.alerted = false; m.patrolAnchorX = m.x; m.patrolAnchorZ = m.z; }
        m.stateTimer -= simDt;
        m.burstTimer -= simDt;
        let mx = m.dirX, mz = m.dirZ, k = 1;
        if (m.archetype === 'clicker' && !m.screamed && m.sees && dist < 17) {
          m.screamed = true;
          m.state = 'scream';
          m.stateTimer = 1.15;
          gameAudio.play('scream', pan(m));
        } else if (m.archetype === 'spitter' && m.sees) {
          if (dist < 5.2) { mx = -ux; mz = -uz; } else if (dist <= 9.2) { mx = -uz * m.strafeSign * 0.65; mz = ux * m.strafeSign * 0.65; k = 0.65; }
          if (dist <= m.attackRange && m.stateTimer <= 0) this.windUp(m, pan(m));
        } else {
          if (m.archetype === 'runner' && dist > 2.6 && m.sees) { const w = Math.sin(m.walkPhase * 0.6) * 0.36; mx -= mz * w; mz += m.dirX * w; }
          if (m.archetype === 'clicker' && dist < 5) k = 1.32;
          if (m.archetype === 'chimera' && dist > 7) k = 1.35;
          if (m.archetype === 'chimera' && m.sees && dist > 5 && dist < 24 && m.burstTimer <= 0) { m.burstTimer = 6; m.burst = 3; this.windUp(m, pan(m)); }
          else if (dist <= m.attackRange && m.sees) {
            if (!m.hasAttackToken && tokens < MAX_ATTACK_TOKENS) { m.hasAttackToken = true; tokens++; }
            if (m.hasAttackToken) this.windUp(m, pan(m));
          }
        }
        if (m.state === 'chase') {
          for (const o of this.monsters) {
            if (o === m || o.dead || o.state === 'ko') continue;
            const sx = m.x - o.x, sz = m.z - o.z, d = Math.hypot(sx, sz);
            if (d > 0.01 && d < 1.1) { mx += (sx / d) * 0.65; mz += (sz / d) * 0.65; }
          }
          const l = Math.hypot(mx, mz);
          // não empurra o jogador
          if (l > 0.05 && !(dist < 0.95 && mx * ux + mz * uz > 0)) {
            this.walk(m, (mx / l) * m.speed * k, (mz / l) * m.speed * k, simDt);
            m.walkPhase += simDt * (m.archetype === 'runner' ? 9.4 : m.archetype === 'chimera' ? 7.6 : 6.4) * k;
          }
          this.turn(m, m.sees ? dx : mx, m.sees ? dz : mz, simDt * 8);
        }
      } else if (m.state === 'scream') {
        this.turn(m, dx, dz, simDt * 6);
        m.stateTimer -= simDt;
        if (m.stateTimer < 0.55) this.alertMonstersInRadius(m.x, m.z, 26);
        if (m.stateTimer <= 0) { m.state = 'chase'; m.stateTimer = 0; }
      } else if (m.state === 'windup') {
        this.turn(m, dx, dz, simDt * 14);
        m.stateTimer -= simDt;
        if (m.stateTimer <= 0) {
          m.state = 'recover';
          m.stateTimer = spec.recover;
          m.attackPose = 1;
          if (m.archetype === 'spitter') this.launchSpore(m, playerX, playerZ);
          else if (m.burst) { for (let i = -1; i <= 1; i++) this.launchSpore(m, playerX, playerZ, i * 0.2); m.burst = 0; }
          else if (dist <= m.attackRange + 0.45 && m.sees) onPlayerHit(m.damage);
          if (m.hasAttackToken) { m.hasAttackToken = false; tokens--; }
        }
      } else if (m.state === 'recover') {
        m.stateTimer -= simDt;
        if (m.stateTimer <= 0) { m.state = 'chase'; m.stateTimer = m.archetype === 'spitter' ? 1.15 : 0; }
      }

      m.y = this.level.height(m.x, m.z);
      m.root.position.set(m.x, m.y, m.z);
      m.root.rotation.y = m.yaw;
      if (m.root.visible) m.ritmo.avanca(simDt, (d) => this.pose(m, d));
    }
    if (this.monsters.some((m) => m.dead)) this.monsters = this.monsters.filter((m) => !m.dead);
  }

  private windUp(m: MonsterEntity, pan: number): void {
    m.state = 'windup';
    m.stateTimer = STATS[m.archetype].windup;
    gameAudio.play('enemy_windup', pan);
  }
  private turn(m: MonsterEntity, dx: number, dz: number, k: number): void {
    const a = Math.atan2(dx, dz) - m.yaw;
    m.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, k);
  }

  private readonly koQ = new THREE.Quaternion();
  private pose(m: MonsterEntity, dt: number): void {
    const b = m.bones, J = m.model.J, a = m.archetype, big = a === 'brute' || a === 'chimera', e = (r: number) => 1 - Math.exp(-r * dt), T = performance.now() / 1000 + m.seed;
    const wind = m.state === 'windup' ? -1 : 0, scr = m.state === 'scream' ? 1 : 0;
    m.attackPose += (wind - m.attackPose) * e(wind ? 13 : 5);
    m.screamPose += (scr - m.screamPose) * e(9);
    m.u.uTele.value = m.state === 'windup' ? 0.16 : m.screamPose * 0.12;
    const P = m.passada, porte = PORTE[a], up = Math.max(0, -m.attackPose), hit = Math.max(0, m.attackPose), twitch = (Math.sin(T * 7.3) * Math.sin(T * 2.1)) ** 3;
    const lean = a === 'runner' ? 0.52 : a === 'chimera' ? 0.3 : a === 'clicker' ? 0.24 : 0.14;
    // pernas e bacia: o pé de apoio fica preso ao chão; o balanço lateral é o peso a passar de perna
    m.passo.ground = m.script ? undefined : this.chao; // a história põe-nos à altura que quer
    if (!m.hold && m.state !== 'ko') P.avanca(m.root, Object.assign(m.passo, { dt, agachado: Math.min(1, porte.agachado + up * 0.25), avanco: hit * 0.05 - lean * 0.06, inclina: lean * 0.2, tomba: Math.cos(P.fase * Math.PI * 2) * porte.tomba * P.w + Math.sin(T * 0.9) * 0.015, peso: Math.sin(T * 0.7) * 0.7 }));
    const ph = P.fase * Math.PI * 2 + Math.PI / 2, s = P.w * P.g.braco, yaw = b[B.hips].rotation.y, roll = b[B.hips].rotation.z;
    // o tronco roda ao contrário da bacia e chega um pouco depois
    const torax = Math.sin(ph - 0.25) * P.g.torax * P.w - yaw;
    b[B.spine].rotation.set(lean * 0.45 - up * 0.22 + hit * 0.35 - m.screamPose * 0.3, torax * 0.45, -roll * 0.45);
    b[B.chest].rotation.set(lean * 0.35 - up * 0.2 + hit * 0.3 - m.screamPose * 0.3 + Math.sin(T * 1.8) * 0.02, torax * 0.55 + hit * 0.25, -roll * 0.35 + twitch * 0.08);
    b[B.neck].rotation.set(-lean * 0.45 - m.screamPose * 0.15, 0, twitch * 0.15);
    b[B.head].rotation.set(-lean * 0.4 - m.screamPose * 0.35 + up * 0.15, twitch * 0.25, twitch * 0.3);
    b[B.jaw].rotation.x = m.screamPose * 0.55 + up * 0.3 + Math.max(0, Math.sin(T * 3.1)) * 0.06;
    const chase = m.state === 'patrol' ? 0 : 1, reach = a === 'runner' ? 0.95 : a === 'clicker' ? 0.65 : a === 'chimera' ? 0.55 : a === 'brute' ? 0.5 : 0.35;
    for (const [arm, fore, sg] of [[B.armL, B.foreL, 1], [B.armR, B.foreR, -1]]) {
      const lead = sg < 0 ? 1 : big ? 0.55 : 0.85;
      b[arm].rotation.set(-reach * chase * 0.75 - 0.1 + Math.sin(ph - 0.2) * sg * s * 0.6 - up * 1.75 * lead - hit * 0.75 * lead, 0, sg * (up * 0.35 + m.screamPose * 0.55 + (a === 'brute' ? 0.12 : 0)) - sg * hit * 0.35);
      b[fore].rotation.set(-reach * (0.35 + chase * 0.5) - (0.5 - 0.5 * Math.sin(ph - 0.75) * sg) * s * 0.35 - up * 0.55 + hit * 0.25 - m.screamPose * 0.5 + twitch * 0.2, 0, 0);
    }
    for (const [arm, fore, sg] of [[B.arm2L, B.fore2L, 1], [B.arm2R, B.fore2R, -1]]) { b[arm].rotation.set(-0.7 - Math.sin(T * 2.6 + sg) * 0.25 - up * 0.7, 0, sg * 0.25); b[fore].rotation.x = -0.6 + Math.sin(T * 3.7 + sg * 2) * 0.35; }
    // o tiro sente-se: a cabeça salta para trás, ou o ombro atingido roda e o tronco dobra
    const F = (m.flinch *= Math.exp(-7.5 * dt)) * (big ? 0.35 : 1);
    if (m.hold && m.state !== 'ko') cling(b, J, m.hold, m.y, T, F * (m.flinchHead ? 0.5 : 1));
    if (m.lunge && m.state !== 'ko') pounce(b, J, m.lunge, m.strafeSign, T);
    if (F > 0.01) {
      b[B.chest].rotation.x -= F * (m.flinchHead ? 0.25 : 0.42); b[B.chest].rotation.y -= m.flinchSide * F * (m.flinchHead ? 0.1 : 0.55); b[B.spine].rotation.y -= m.flinchSide * F * 0.25;
      b[B.head].rotation.x -= F * (m.flinchHead ? 0.95 : -0.35); b[B.head].rotation.z += m.flinchSide * F * 0.3; b[B.jaw].rotation.x += F * 0.4;
      if (!m.hold && m.state !== 'ko') { b[B.hips].position.z -= F * 0.1; b[m.flinchSide > 0 ? B.armL : B.armR].rotation.x += F * 0.9; }
    }
    if (m.state === 'ko') {
      const t = Math.min(1, m.koTimer / KO_TIME), side = m.strafeSign, B0 = [B.hips, B.spine, B.chest, B.neck, B.head, B.legL, B.shinL, B.footL, B.legR, B.shinR, B.footR, B.armL, B.foreL, B.armR, B.foreR];
      m.u.uTele.value = 0;
      // parte da pose em que estava: os joelhos cedem primeiro, depois o corpo tomba e assenta
      const de = (m.koFrom ??= { q: B0.map((n) => b[n].quaternion.clone()), y: b[B.hips].position.y }), f = t * t * (3 - 2 * t), cede = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.9;
      b[B.hips].rotation.set(side * 1.45, 0, 0.18); b[B.hips].position.y = THREE.MathUtils.lerp(de.y, big ? 0.3 : 0.17, t ** 1.7);
      b[B.spine].rotation.set(side * -0.1, 0.2, 0); b[B.chest].rotation.set(0, 0.15, 0); b[B.neck].rotation.set(0, 0, 0); b[B.head].rotation.set(-side * 0.25, 0.5, 0);
      for (const [leg, shin, foot, sg] of [[B.legL, B.shinL, B.footL, 1], [B.legR, B.shinR, B.footR, -1]]) { b[leg].rotation.set(-0.15 - cede * (side > 0 ? 0.35 : 0.8), 0, sg * 0.2); b[shin].rotation.set((sg > 0 ? 0.35 : 0.08) + cede * 1.3, 0, 0); b[foot].rotation.set(0.45 - cede * 0.5, 0, 0); }
      for (const [arm, fore, sg] of [[B.armL, B.foreL, 1], [B.armR, B.foreR, -1]]) { b[arm].rotation.set(-side * 0.25, 0, sg * 0.85); b[fore].rotation.set(-0.3, 0, 0); }
      B0.forEach((n, i) => { const e = n === B.hips ? t ** 1.7 : f; b[n].quaternion.slerpQuaternions(de.q[i], this.koQ.copy(b[n].quaternion), Math.min(1, e * (n >= B.legL && n <= B.footR ? 1.6 : 1))); });
    }
  }
}
