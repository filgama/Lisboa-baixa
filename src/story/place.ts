/** Um lugar da história: cenário, colisões, água, luz, personagens e guião. Corre também sem ecrã, nos testes. */
import * as THREE from 'three';
import { cap, lobe, shelf, veins } from './places/fungo';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mirrorWater } from '../ue5/render/water';
import { Spread } from '../ue5/models/pecas';
import { BUMP_GLSL, CAUSTIC_GLSL, clock } from '../ue5/render/shade';
import { CityNav, type Seg } from '../game/cityNav';
import type { EnemyArchetype, MissionInfo, WeaponId } from '../game/gameRules';
import type { Level, LevelView, Spot } from '../game/levels/types';
import type { SandboxTextureBundle } from '../ue5/sandboxTextures';
import type { SurvivorRig } from '../ue5/sandbox/SurvivorCharacterRig';
import type { WorldPickupItem, WorldPickupKind } from '../ue5/sandbox/pickups';
import type { Ue5SceneParams } from '../ue5/types';
import { CHAPTERS, clockHands, minutes, type Hero, type Line, type Mark, type StorySave } from './core';
import { grain, grainAll, type Grain } from '../ue5/render/materia';
import { drawn, surface, surfaceDef, type Surface } from './textures';
import { storyAudio } from './audio';

export type V3 = [number, number, number];
export type Script = Generator<number | (() => boolean), void, void>;
export type Cut = 'relampago' | 'corrente' | 'pendulo' | 'gota' | 'grade' | 'feixe' | 'eco' | 'tranca' | 'escuro' | 'silencio' | 'subida' | 'explosao' | 'morte' | 'calar' | 'passo';

export interface Foe {
  x: number; y: number; z: number; yaw: number; hp: number; maxHp: number; speed: number; damage: number; state: string; dead: boolean; alerted: boolean; archetype: EnemyArchetype;
  /** quando existe, o guião move o infetado; devolve quanto anda, 0..1 */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  script?: ((m: any, dt: number) => number) | null;
  root?: THREE.Object3D;
  /** agarrado a uma grade: distância a ela, quanto um braço entra e qual */
  hold?: { z: number; reach: number; side: number } | null;
}
export interface Host {
  spawn(id: string, a: EnemyArchetype, x: number, z: number, alert: boolean): Foe;
  foes(): Foe[];
  alert(x: number, z: number, r: number): void;
  player: THREE.Vector3;
  yaw(): number;
  aiming(): boolean;
  weapon(): WeaponId;
  put(x: number, z: number, yaw?: number): void;
  turn(yaw: number): void;
  hurt(n: number): void;
  shake(n: number): void;
  give(w: WeaponId): void;
  arm(w: WeaponId[], ammo: Partial<Record<WeaponId, [number, number]>>): void;
  lantern(on?: boolean): boolean;
  burn(x: number, y: number, z: number, size?: number): void;
  sparks(x: number, y: number, z: number, n: number, colour: string, speed?: number): void;
  rig(who: Hero): SurvivorRig | null;
  mine(): SurvivorRig | null;
  shot(): number;
  /** balas da arma, para o guião as poder contar */
  ammo?(w: WeaponId): { mag: number; reserve: number };
  hp?(): number;
  /** onde a câmara fica quando o jogador tem o controlo */
  eye?(): { from: V3; look: V3; fov: number };
  /** modelo verdadeiro de uma arma, para a pousar no cenário */
  gun?(w: WeaponId): THREE.Object3D;
}
export interface PlaceCtx {
  renderer: THREE.WebGLRenderer | null;
  textures: SandboxTextureBundle | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  soft: boolean;
  save: StorySave;
  host: Host;
  chapter: number;
  part: number;
  persist(): void;
  spawnPickup(place: Place): (id: string, kind: WorldPickupKind, label: string, x: number, z: number, y?: number) => void;
  beacon(root: THREE.Object3D): THREE.Group;
}
export interface Shot { from: V3; to?: V3; look: V3; lookTo?: V3; time: number; fov?: number; fovTo?: number; /** desvio a meio do caminho: para a direita e para cima */ arc?: [number, number] }
export interface Say { who: string; text: string }
interface Use { spot: Spot; r: number; prompt: string; hold: number; run: () => void; once: boolean; when?: () => boolean }
interface Floater { o: THREE.Object3D; x: number; z: number; lift: number; seed: number; drift: number; ground: number }

const NOWHERE: Spot = { x: 1e6, z: 1e6 };
const WHITE = new THREE.Color('#ffffff');
const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** figura que não se controla */
export class Npc {
  x: number; z: number; yaw: number; y: number | null = null;
  target: Spot | null = null;
  speed = 1.6;
  crouch = false; dead = false; torch = false; aim = false;
  weapon: WeaponId = 'pistol';
  bare = true;
  constructor(readonly rig: SurvivorRig | null, x: number, z: number, yaw: number) { this.x = x; this.z = z; this.yaw = yaw; }
  update(dt: number, time: number, ground: (x: number, z: number) => number): void {
    let moving = false;
    if (this.target) {
      const dx = this.target.x - this.x, dz = this.target.z - this.z, d = Math.hypot(dx, dz);
      if (d < 0.12) this.target = null;
      else { const s = Math.min(d, this.speed * dt); this.x += (dx / d) * s; this.z += (dz / d) * s; const a = Math.atan2(dx, dz) - this.yaw; this.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 8); moving = true; }
    }
    const r = this.rig;
    if (!r) return;
    r.root.position.set(this.x, this.y ?? ground(this.x, this.z), this.z);
    r.root.rotation.y = this.yaw;
    r.pose({ ground: this.y === null ? ground : undefined, moving, sprinting: this.speed > 3.4 && moving, crouching: this.crouch, aiming: this.aim, weapon: this.weapon, melee: null, meleeT: 0, recoil: 0, reload: 0, pitch: 0, flashlight: this.torch, inspect: this.bare, dead: this.dead, time }, dt);
  }
}

/** superfícies sem juntas: duas amostras desencontradas escondem a repetição da digitalização */
const LOOSE: ReadonlySet<Surface> = new Set<Surface>(['estuque', 'reboco', 'cimento', 'betao', 'lodo']);
export abstract class Place implements Level {
  readonly id = 'preia';
  readonly root = new THREE.Group();
  /** o que fica fixo e o que anda: a cabina do elevador está parada e é a cidade que desce */
  readonly world = new THREE.Group();
  /** objetos parados do SimReady */
  readonly pecas: Spread;
  abstract spawn: Spot & { yaw: number };
  line: Line = 'agua';
  hero: Hero = 'tomas';
  coords = { generatorPanel: NOWHERE, pharmacyDoor: NOWHERE, refugeExit: NOWHERE };
  startWeapons: WeaponId[] = ['pistol', 'axe'];
  texts = { start: '', fuse: '', power: '', needFuse: '', keycard: '', gateNoPower: '', gateNoCard: '', insulin: '', exitBlocked: '', exitPrompt: '', panelPrompt: '', gatePrompt: '' };
  pickups: WorldPickupItem[] = [];
  objectiveBeacon: THREE.Group;
  pace = { walk: 2.9, sprint: 5, drain: 15 };
  far = 260;
  sky = false;
  fog: [string, number] = ['#0c1214', 0.045];
  exposure = 1.25;
  ambient = 0.35;
  /** cor do vazio; nula usa a do nevoeiro */
  background: string | null = null;

  /** câmara: comprimento do braço, altura, ombro e abertura */
  view = { arm: 2.02, height: 1.62, shoulder: 0.56, fov: 54, ceiling: 99 };
  cine: { shots: Shot[]; i: number; t: number } | null = null;
  frozen = false;
  barehands = false;
  /** força mínima do feixe junto a uma parede; as grades da cabina contam como parede mas deixam passar a luz */
  beam = 0.12;
  mask = false;
  /** ecrã limpo: nem mira, nem objetivo, nem ajudas escritas */
  clean = false;
  /** sítio pequeno: o tiro ensurdece */
  closed = false;
  /** pano por cima da imagem, posto pelo guião; 'cut' abre de repente */
  veil: 'none' | 'black' | 'white' | 'cut' = 'none';
  /** letras brancas sobre o preto, e o título sobre a chuva */
  plate: string | null = null;
  banner: string | null = null;
  /** ergue o pulso para se verem as horas */
  wrist = 0;
  hurry = false;
  /** o que se vê na mochila; nulo mostra as armas que não estão nas mãos */
  pack: WeaponId[] | null = null;
  /** 0..1, para os sons e para o ecrã */
  dread = 0;
  dark = 0;
  minute: number;
  subtitle: Say | null = null;
  goalText = '';
  goalSpot: Spot | null = null;
  timer: number | null = null;
  done: Cut | null = null;
  choice: { a: string; b: string } | null = null;
  hold = 0;

  protected readonly nodes: Seg[] = [];
  /** resolução dos caminhos: 0,5 m dentro de casa, 1 m na cidade */
  protected cell = 0.5;
  private readonly gates = new Map<string, Seg[]>();
  nav!: CityNav;
  readonly npcs: Npc[] = [];
  private readonly uses: Use[] = [];
  private holding: { use: Use; t: number } | null = null;
  private script: Script | null = null;
  private wait: number | (() => boolean) = 0;
  private sayQueue: Array<Say & { t: number }> = [];
  private sayT = 0;
  private readonly ticks: Array<(dt: number, t: number, v: LevelView) => void> = [];
  private readonly floaters: Floater[] = [];
  private readonly batches = new Map<string, { mat: THREE.Material; p: number[]; n: number[]; u: number[]; c: number[]; w: number[]; parent: THREE.Object3D; cast: boolean }>();
  private readonly mats = new Map<Surface, THREE.MeshStandardMaterial>();
  protected readonly tideU = { value: new THREE.Vector2(-99, -99) };
  /** nível atual da água e linha que ela já atingiu */
  water = -99;
  tideLine = -99;
  waterIn: ((x: number, z: number) => boolean) | null = null;
  private readonly planes: THREE.Object3D[] = [];
  private pathT = 0;
  flash = 0;
  private stormT = 3;
  private stormN = 0;
  private storm: { light: THREE.DirectionalLight; dir: THREE.Vector3; power: number; every: number; sky?: (k: number) => void } | null = null;
  readonly spawnPickup: ReturnType<PlaceCtx['spawnPickup']>;
  protected time = 0;

  constructor(readonly ctx: PlaceCtx) {
    const c = CHAPTERS[ctx.chapter], p = c.parts[ctx.part];
    this.line = c.line;
    this.hero = p.hero;
    this.minute = minutes(p.hour);
    this.root.add(this.world);
    this.pecas = new Spread(this.world, ctx.soft);
    this.objectiveBeacon = ctx.beacon(this.root);
    this.spawnPickup = ctx.spawnPickup(this);
  }
  /** guião; cada `yield` espera segundos ou uma condição */
  protected abstract play(): Script;
  protected get host(): Host { return this.ctx.host; }
  protected get player(): THREE.Vector3 { return this.ctx.host.player; }

  /** dentro de casa, num lugar ao ar livre */
  indoors(_x: number, _z: number): boolean { return false; }
  /** chamado a cada pé que assenta dentro de água */
  step: ((x: number, z: number, vx: number, vz: number) => void) | null = null;
  /** fecha a construção: junta a geometria e calcula os caminhos */
  finish(): this {
    this.flush();
    grainAll(this.world);
    this.pecas.build();
    this.rebuild();
    this.planes.forEach((o) => { o.position.y = this.water; });
    this.tideU.value.set(this.tideLine, this.water);
    return this;
  }
  flush(): void {
    for (const b of this.batches.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      if (b.w.length) g.setAttribute('aWall', new THREE.Float32BufferAttribute(b.w, 2));
      const m = new THREE.Mesh(g, b.mat);
      m.castShadow = b.cast && !this.ctx.soft;
      m.receiveShadow = !this.ctx.soft;
      b.parent.add(m);
    }
    this.batches.clear();
  }
  begin(): void { this.script = this.play(); this.wait = 0; }

  // ——— geometria ———
  mat(s: Surface): THREE.MeshStandardMaterial {
    const hit = this.mats.get(s);
    if (hit) return hit;
    const d = surfaceDef(s), t = surface(s), m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: t ? 1 : d.rough, metalness: t ? 1 : d.metal, vertexColors: true, side: THREE.DoubleSide, ...(t ? { map: t.map, normalMap: t.normal, roughnessMap: t.orm, metalnessMap: t.orm, aoMap: t.orm } : {}) });
    m.userData.shared = true;
    const loose = t !== null && LOOSE.has(s);
    m.customProgramCacheKey = () => (loose ? 'mare-solta' : 'mare');
    m.onBeforeCompile = (sh) => {
      if (loose) for (const c of ['map_fragment', 'roughnessmap_fragment', 'metalnessmap_fragment', 'normal_fragment_maps'] as const) sh.fragmentShader = sh.fragmentShader.replace(`#include <${c}>`, (c === 'map_fragment' ? 'soltoK=smoothstep(.3,.7,tn(vec2(vTide.x+vTide.z*1.13,vTide.y+vTide.x*.31)*.71));\n' : '') + THREE.ShaderChunk[c].replace(/texture2D\( (\w+), (\w+) \)/g, 'solto($1,$2)'));
      sh.uniforms.uTide = this.tideU; sh.uniforms.uAgua = clock;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aWall;varying vec2 vWall;varying vec3 vTide;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall=10.-aWall;vTide=(modelMatrix*vec4(position,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vWall;varying vec3 vTide;uniform vec2 uTide;uniform float uAgua;float slime;${CAUSTIC_GLSL}${BUMP_GLSL}float tn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1,0),vec2(12.9,78.2)),dot(i+vec2(0,1),vec2(12.9,78.2)),dot(i+vec2(1,1),vec2(12.9,78.2))))*43758.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}float soltoK;vec4 solto(sampler2D t,vec2 u){return mix(texture2D(t,u),texture2D(t,u*.83+vec2(.37,.61)),soltoK);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float tq=tn(vec2(vTide.x+vTide.z,vTide.x-vTide.z)*2.3)*.5+tn(vec2(vTide.x+vTide.z,vTide.y*2.)*7.)*.5;
          // uso: tons largos que quebram a repetição, salpicos junto ao chão, humidade no teto e escorridos
          float al=vTide.x+vTide.z*1.13,wide=tn(vec2(al,vTide.y*1.2+vTide.x*.4)*.43)*.62+tn(vec2(al*1.7,vTide.y*2.+vTide.x)*.9)*.38;
          diffuseColor.rgb*=.74+.46*wide;
          if(vWall.x<9.5){
            float fray=tn(vec2(al*3.1,vTide.y*2.7)),run=tn(vec2(al*7.3,vTide.y*.33))*tn(vec2(al*2.1,3.7));
            float low=smoothstep(1.05,.0,vWall.x+(fray-.5)*.9),top=smoothstep(.95,.0,vWall.y+(fray-.5)*.8);
            diffuseColor.rgb*=mix(vec3(1.),vec3(.36,.34,.28),low*.8)*mix(vec3(1.),vec3(.42,.42,.38),top*.7)*(1.-.5*smoothstep(.3,.62,run)*smoothstep(3.4,.3,vWall.y));
            diffuseColor.rgb*=1.-.55*smoothstep(.12,.0,vWall.x);
          }
          float over=vTide.y-uTide.x-(tq-.5)*.16;slime=smoothstep(.02,-.22,over);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*mix(vec3(.46,.46,.36),vec3(.2,.3,.1),smoothstep(.35,.75,wide*.6+tq*.4))+vec3(.003,.006,.002),slime*(.7+.3*tq));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.49,.38),smoothstep(.05,.0,abs(over-.015))*smoothstep(.35,.75,tq)*.55*step(-50.,uTide.x));`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,min(roughnessFactor,.28),slime);')
        // luz que a água refrata no fundo e devolve às paredes e aos tetos
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          float below=uTide.y-vTide.y;
          if(uTide.y>-50.&&below>-2.4){
            vec3 gw=abs(normalize(cross(dFdx(vTide),dFdy(vTide))));
            float wetK=smoothstep(0.,.06,below)*exp(-max(below,0.)*.35)*1.5+(1.-smoothstep(0.,.06,below))*smoothstep(-2.4,0.,below);
            vec2 cp=gw.y>.6?vTide.xz:vec2(vTide.x+vTide.z,vTide.y*1.4);
            float cc=caustic(cp*.62,uAgua*.55)*wetK*smoothstep(26.,10.,length(vViewPosition));
            reflectedLight.directDiffuse*=1.+cc;reflectedLight.indirectDiffuse*=1.+cc*.8;}`);
    };
    this.mats.set(s, m);
    return m;
  }
  /** junta uma geometria já colocada; as coordenadas da textura são em metros */
  add(s: Surface | THREE.Material, g: THREE.BufferGeometry, tint: string | null = null, parent: THREE.Object3D = this.world, cast = true, keepUv = false, wall: [number, number] | null = null): void {
    const named = typeof s === 'string', mat = named ? this.mat(s) : s, key = `${named ? s : mat.uuid}|${parent.uuid}|${cast}`;
    let b = this.batches.get(key);
    if (!b) this.batches.set(key, (b = { mat, p: [], n: [], u: [], c: [], w: [], parent, cast }));
    const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal, uv = q.attributes.uv, own = q.attributes.color, m = named ? surfaceDef(s).m || 1 : 1, c = tint ? new THREE.Color(tint) : WHITE, e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), f = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      f.crossVectors(e1.set(p.getX(i + 1) - p.getX(i), p.getY(i + 1) - p.getY(i), p.getZ(i + 1) - p.getZ(i)), e2.set(p.getX(i + 2) - p.getX(i), p.getY(i + 2) - p.getY(i), p.getZ(i + 2) - p.getZ(i))).normalize();
      const ax = Math.abs(f.x), ay = Math.abs(f.y), az = Math.abs(f.z);
      // paredes oblíquas: mede ao longo da própria parede
      const l = Math.hypot(f.x, f.z) || 1, tx = f.z / l, tz = -f.x / l;
      for (let k = i; k < i + 3; k++) {
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
        b.p.push(x, y, z);
        b.n.push(n.getX(k), n.getY(k), n.getZ(k));
        if (keepUv && uv) b.u.push(uv.getX(k), uv.getY(k));
        else if (ay > 0.75 && ay >= ax && ay >= az) b.u.push(x / m, z / m);
        else b.u.push((x * tx + z * tz) / m, y / m);
        if (own) b.c.push(c.r * own.getX(k), c.g * own.getY(k), c.b * own.getZ(k)); else b.c.push(c.r, c.g, c.b);
        if (named) { if (wall) b.w.push(10 - (y - wall[0]), 10 - (wall[1] - y)); else b.w.push(0, 0); }
      }
    }
  }
  /** caixa; `y` é a base */
  box(s: Surface | THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, tint: string | null = null, parent?: THREE.Object3D, wall: [number, number] | null = null): void {
    this.add(s, new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y + h / 2, z), tint, parent, true, false, wall);
  }
  cyl(s: Surface | THREE.Material, x: number, y: number, z: number, r: number, h: number, tint: string | null = null, n = 14, r1 = r, parent?: THREE.Object3D): void {
    this.add(s, new THREE.CylinderGeometry(r1, r, h, n, 1).translate(x, y + h / 2, z), tint, parent);
  }
  /** barra entre dois pontos */
  bar(s: Surface | THREE.Material, a: V3, b: V3, r: number, tint: string | null = null, square = false, parent?: THREE.Object3D): void {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), l = d.length() || 1e-3, g = square ? new THREE.BoxGeometry(r * 2, l, r * 2) : new THREE.CylinderGeometry(r, r, l, 7);
    this.add(s, g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), tint, parent);
  }
  seg(x1: number, z1: number, x2: number, z2: number): void { this.nodes.push([x1, z1, x2, z2]); }
  /** obstáculo retangular */
  block(x: number, z: number, w: number, d: number, ry = 0): void { this.nodes.push(...boxSegs(x, z, w, d, ry)); }
  /** obstáculo redondo */
  round(x: number, z: number, r: number): void { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, b = ((i + 1) / 6) * 6.283; this.seg(x + Math.cos(a) * r, z + Math.sin(a) * r, x + Math.cos(b) * r, z + Math.sin(b) * r); } }
  solid(s: Surface | THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, tint: string | null = null): void { this.box(s, x, y, z, w, h, d, ry, tint); this.block(x, z, w, d, ry); }
  /** parede com vãos: [início, largura, altura do vão, base do vão] */
  wall(s: Surface, x1: number, z1: number, x2: number, z2: number, y: number, h: number, t = 0.3, gaps: Array<[number, number, number, number?]> = [], tint: string | null = null, dado?: [Surface, number]): void {
    const l = Math.hypot(x2 - x1, z2 - z1), dx = (x2 - x1) / l, dz = (z2 - z1) / l, ry = Math.atan2(-dz, dx);
    const piece = (a: number, b: number, y0: number, y1: number) => {
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      const m = (a + b) / 2, lo = dado ? Math.max(y0, Math.min(y1, y + dado[1])) : y0;
      if (dado && lo > y0) this.box(dado[0], x1 + dx * m, y0, z1 + dz * m, b - a, lo - y0, t + 0.03, ry, null, undefined, [y, y + h]);
      // rodapé e régua a rematar o azulejo
      if (dado && lo > y0 && lo - y > dado[1] - 0.01) { const X = x1 + dx * m, Z = z1 + dz * m; if (y0 - y < 0.01) this.box('madeira', X, y, Z, b - a, 0.13, t + 0.075, ry, '#4b3a28'); this.box('madeira', X, lo - 0.02, Z, b - a, 0.055, t + 0.09, ry, '#5f4b34'); }
      if (y1 > lo) this.box(s, x1 + dx * m, lo, z1 + dz * m, b - a, y1 - lo, t, ry, tint, undefined, [y, y + h]);
    };
    let at = 0;
    for (const [a, w, gh, gy = 0] of [...gaps].sort((p, q) => p[0] - q[0])) {
      piece(at, a, y, y + h);
      if (gy > 0) piece(a, a + w, y, y + gy);
      piece(a, a + w, y + gy + gh, y + h);
      this.edge(x1, z1, dx, dz, at, a, t);
      if (gy > 0) this.edge(x1, z1, dx, dz, a, a + w, t);
      at = a + w;
    }
    piece(at, l, y, y + h);
    this.edge(x1, z1, dx, dz, at, l, t);
  }
  private edge(x: number, z: number, dx: number, dz: number, a: number, b: number, t: number): void {
    if (b - a < 0.02) return;
    const m = (a + b) / 2;
    this.block(x + dx * m, z + dz * m, b - a, t, Math.atan2(-dz, dx));
  }
  /** abóbada de berço ao longo de z (ou de x, com `ry`) */
  vault(s: Surface, x: number, y: number, z: number, r: number, len: number, ry = 0, tint: string | null = null, squash = 1): void {
    const g = new THREE.CylinderGeometry(r, r, len, 26, Math.max(1, Math.round(len / 3)), true, -Math.PI / 2, Math.PI), uv = g.attributes.uv, m = surfaceDef(s).m || 1, arc = Math.PI * r * (1 + squash) / 2;
    // as fiadas seguem o comprimento e sobem com o arco, a partir do nascimento
    for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), a = Math.min(u, 1 - u); uv.setXY(i, (uv.getY(i) * len) / m, (y + (u < 0.5 ? a : 1 - a) * arc) / m); }
    this.add(s, g.rotateX(-Math.PI / 2).rotateZ(Math.PI).scale(1, -squash, 1).rotateY(ry).translate(x, y, z), tint, this.world, true, true);
  }
  /** arco de pedra num plano: vão `w`, arranque a `y0`, espessura `d` */
  arch(s: Surface, x: number, y: number, z: number, w: number, y0: number, h: number, outer: number, d: number, ry = 0, pointed = false, tint: string | null = null): void {
    const q = new THREE.Shape(), r = w / 2;
    q.moveTo(-outer / 2, 0); q.lineTo(-r, 0); q.lineTo(-r, y0);
    if (pointed) { q.quadraticCurveTo(-r, y0 + r * 1.1, 0, y0 + r * 1.75); q.quadraticCurveTo(r, y0 + r * 1.1, r, y0); } else q.absarc(0, y0, r, Math.PI, 0, true);
    q.lineTo(r, 0); q.lineTo(outer / 2, 0); q.lineTo(outer / 2, h); q.lineTo(-outer / 2, h); q.closePath();
    this.add(s, new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -d / 2).rotateY(ry).translate(x, y, z), tint);
  }
  stairs(s: Surface, x1: number, z1: number, x2: number, z2: number, y0: number, y1: number, w: number, tint: string | null = null): void {
    const n = Math.max(2, Math.round(Math.abs(y1 - y0) / 0.18)), l = Math.hypot(x2 - x1, z2 - z1), ry = Math.atan2(-(z2 - z1), x2 - x1), lo = Math.min(y0, y1);
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, y = y0 + (y1 - y0) * ((i + 1) / n); this.box(s, x1 + (x2 - x1) * k, Math.max(lo - 0.3, y - 0.8), z1 + (z2 - z1) * k, l / n + 0.02, Math.min(0.8, y - lo + 0.3), w, ry, tint); }
  }
  glow(colour: string, k = 1): THREE.MeshStandardMaterial { return new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: k, roughness: 0.4 }); }
  paint(colour: string, rough = 0.7, metal = 0, kind?: Grain): THREE.MeshStandardMaterial { return grain(new THREE.MeshStandardMaterial({ color: colour, roughness: rough, metalness: metal, side: THREE.DoubleSide }), kind); }
  /** halo de uma luz na chuva: um clarão que encara a câmara */
  glare(x: number, y: number, z: number, colour: string, size: number, opacity = 0.6, parent: THREE.Object3D = this.world): THREE.Sprite | null {
    const t = glareMap(); if (!t) return null;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: colour, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.position.set(x, y, z); s.scale.setScalar(size); parent.add(s);
    return s;
  }
  /** feixe visível no ar molhado, de `a` para `b` */
  shaft(a: V3, b: V3, r0: number, r1: number, colour: string, opacity = 0.1): THREE.Mesh | null {
    if (typeof document === 'undefined') return null;
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, l, 40, 12, true).translate(0, l / 2, 0), new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(colour) }, o: { value: opacity }, t: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float k;varying vec3 n,v,w;void main(){k=uv.y;vec4 q=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-q.xyz;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*q;}',
      fragmentShader: 'uniform vec3 c;uniform float o,t;varying float k;varying vec3 n,v,w;void main(){float e=abs(dot(normalize(n),normalize(v)));float m=.8+.2*sin(w.x*.9+t*.5+sin(w.y*1.3-t*.8)*1.4)*sin(w.z*.7-t*.3);gl_FragColor=vec4(c*o*pow(e,1.8)*pow(1.-k,1.5)*smoothstep(0.,.03,k)*m,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }));
    m.position.copy(A); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.renderOrder = 20; this.world.add(m);
    this.tick((_, t) => { (m.material as THREE.ShaderMaterial).uniforms.t.value = t; });
    return m;
  }
  lamp(x: number, y: number, z: number, colour: string, power: number, dist = 12, parent: THREE.Object3D = this.world): THREE.PointLight { const p = new THREE.PointLight(colour, power, dist, 1.7); p.position.set(x, y, z); parent.add(p); return p; }
  hemi(top: string, low: string, k: number): THREE.HemisphereLight { const h = new THREE.HemisphereLight(top, low, k * 2.1); this.root.add(h); return h; }
  mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = this.world): THREE.Mesh { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = !this.ctx.soft; parent.add(o); return o; }
  /** cartaz, painel ou desenho numa parede */
  decal(t: THREE.Texture | null, x: number, y: number, z: number, w: number, h: number, ry = 0, glow = 0, parent: THREE.Object3D = this.world, rx = 0): THREE.Mesh {
    const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.02, roughness: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...(glow && t ? { emissive: '#ffffff', emissiveMap: t, emissiveIntensity: glow } : {}) });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, 0, 'YXZ');
    parent.add(o);
    return o;
  }
  chalk(k: Mark, x: number, y: number, z: number, ry = 0, size = 0.55, rx = 0, parent?: THREE.Object3D): THREE.Mesh { return this.decal(chalkTexture(k), x, y, z, size, size, ry, 0.25, parent ?? this.world, rx); }
  sign(text: string, x: number, y: number, z: number, w: number, h: number, ry = 0, bg = '#1c4a86', fg = '#ffffff', glow = 0.2): THREE.Mesh {
    return this.decal(drawn(1024, Math.max(32, Math.round((1024 * h) / w)), (g, W, H) => {
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      const lines = text.split('\n'); let size = (H / lines.length) * 0.62;
      g.font = `600 ${size}px sans-serif`;
      const wide = Math.max(...lines.map((l) => g.measureText(l).width)); size *= Math.min(1, (W * 0.92) / wide);
      g.font = `600 ${size}px sans-serif`;
      lines.forEach((l, i) => g.fillText(l, W / 2, (H * (i + 0.5)) / lines.length));
    }), x, y, z, w, h, ry, glow);
  }
  /** relógio de parede sempre certo com a hora da história */
  clock(x: number, y: number, z: number, ry: number, r: number, dark = false, parent: THREE.Object3D = this.world): THREE.Group {
    const g = new THREE.Group(), face = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.4, emissive: '#c9c3a8', emissiveIntensity: 0.12 })), m = new THREE.MeshStandardMaterial({ color: '#17140f', roughness: 0.5, side: THREE.DoubleSide });
    const hand = (l: number, w: number, dz: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, l, 0.01).translate(0, l / 2 - l * 0.1, 0), m); o.position.z = dz; g.add(o); return o; };
    const a = hand(r * 0.56, r * 0.07, 0.02), b = hand(r * 0.84, r * 0.045, 0.035);
    g.add(face, new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.06, 8, 40), dark ? m : this.paint('#8c7040', 0.4, 0.7)));
    g.position.set(x, y, z); g.rotation.y = ry;
    parent.add(g);
    this.tick(() => { const h = clockHands(this.minute); a.rotation.z = -h.hour; b.rotation.z = -h.minute; });
    return g;
  }
  /** fita da proteção civil, esticada e a abanar */
  tape(a: V3, b: V3): void {
    const n = 12, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.PlaneGeometry(1, 0.075, n, 1), p = g.attributes.position, uv = g.attributes.uv, sag = l * 0.05, seed = a[0] * 3 + a[2];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * l * 0.9);
    const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tapeMap(), color: '#a8a8a8', roughness: 0.95, side: THREE.DoubleSide }));
    o.frustumCulled = false;
    const set = (t: number) => { for (let i = 0; i < p.count; i++) { const k = (i % (n + 1)) / n, w = Math.sin(k * Math.PI); p.setXYZ(i, a[0] + (b[0] - a[0]) * k + Math.sin(t * 2.1 + k * 9 + seed) * 0.05 * w, a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k) + (i > n ? -0.0375 : 0.0375), a[2] + (b[2] - a[2]) * k + Math.cos(t * 1.7 + k * 7 + seed) * 0.05 * w); } p.needsUpdate = true; };
    set(0);
    g.computeVertexNormals();
    this.world.add(o);
    this.tick((_, t) => set(t));
  }
  /** fungo que cresce sobre superfícies: cachos e fios */
  growth(x: number, y: number, z: number, r: number, n = 18, seed = 1, wall: [number, number] | null = null): void {
    const M = new THREE.Matrix4().makeTranslation(x, y, z);
    // numa parede o cacho cresce deitado: o `cima` local passa a ser a normal
    if (wall) M.multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(wall[0], 0, wall[1]))));
    const put = (g: THREE.BufferGeometry, t: string | null = null) => this.add('fungo', g.applyMatrix4(M), t);
    const R = seeded(Math.round(seed * 97 + x * 13 + z * 7)), big = Math.max(1, Math.round(n / 7));
    if (wall) {
      // políporos em andares: cada leque sai na horizontal, os maiores em baixo
      const yaw = Math.atan2(wall[0], wall[1]), N = Math.round(n * 1.1);
      for (let i = 0; i < N; i++) { const h = (i + R() * 0.8) / N, w = r * 0.75 * Math.sin(Math.min(1, h * 1.15 + 0.12) * Math.PI) + r * 0.1, o = (R() * 2 - 1) * w, s = r * (0.2 + R() * 0.26) * (1.15 - h * 0.55); this.add('fungo', shelf(R, s).rotateX((R() - 0.4) * 0.22).rotateZ((R() - 0.5) * 0.3).rotateY(yaw).translate(x - wall[0] * 0.02 + wall[1] * o, y - r * 0.75 + h * r * 1.5, z - wall[1] * 0.02 - wall[0] * o)); }
      for (let i = 0; i < n / 2; i++) { const a = R() * 6.283, q = r * (0.6 + R() * 0.5); put(cap(R, r * (0.05 + R() * 0.06)).translate(Math.cos(a) * q, -0.01, Math.sin(a) * q)); }
    } else {
    for (let i = 0; i < big; i++) { const a = (i / big) * 6.283 + R(), q = r * 0.38 * R(), s = r * (0.26 + R() * 0.2); put(lobe(R, s, 3).translate(Math.cos(a) * q, s * 0.35, Math.sin(a) * q)); }
    for (let i = 0; i < n * 0.6; i++) { const a = R() * 6.283, h = R(), q = r * (0.42 - h * 0.18), s = r * (0.22 + R() * 0.28) * (1 - h * 0.4); put(shelf(R, s).rotateX((R() - 0.5) * 0.3).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * q, h * r * 0.62, Math.sin(a) * q)); }
    for (let i = 0; i < n * 0.7; i++) { const a = R() * 6.283, q = r * (0.55 + R() * 0.55); put(cap(R, r * (0.06 + R() * 0.1)).translate(Math.cos(a) * q, -0.01, Math.sin(a) * q)); }
    }
    if (r >= 0.5) for (const g of veins(R, 5, r * 1.9, 0.012 + r * 0.02, (u, v) => new THREE.Vector3(u, 0.012 + 0.008 * Math.sin(u * 9 + v * 7), v))) put(g, '#b98a5c');
  }
  /** raiz que segue uma linha */
  root3(pts: V3[], r: number): void { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); this.add('fungo', new THREE.TubeGeometry(c, pts.length * 5, r, 6), '#9b6a3e'); }

  // ——— água, tempestade, objetos ———
  sea(x: number, z: number, w: number, d: number, o: { mirror?: boolean; colour?: string; opacity?: number } = {}): THREE.Object3D {
    const g = new THREE.PlaneGeometry(w, d);
    let m: THREE.Object3D;
    if (o.mirror && this.ctx.renderer && !this.ctx.soft) {
      const r = mirrorWater(g, { colour: o.colour, normal: waterNormal(), rain: this.sky });
      m = r;
    } else {
      const t = waterNormal()?.clone() ?? null;
      if (t) { t.repeat.set(w / 5, d / 5); this.tick((dt) => { t.offset.x += dt * 0.012; t.offset.y += dt * 0.02; }); }
      m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: o.colour ?? '#1d3431', roughness: 0.1, metalness: 0.15, transparent: true, opacity: o.opacity ?? 0.9, normalMap: t, normalScale: new THREE.Vector2(0.45, 0.45) }));
      m.receiveShadow = false;
    }
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, this.water, z);
    this.root.add(m);
    this.planes.push(m);
    return m;
  }
  /** a boiar; quando a água desce pousa em `ground` */
  float(o: THREE.Object3D, x: number, z: number, lift = 0, drift = 0.15, ground = -99): void { o.position.set(x, 0, z); this.world.add(o); this.floaters.push({ o, x, z, lift, seed: x * 3.1 + z * 1.7, drift, ground }); }
  /** relâmpagos: uma luz só, com aviso a quem precise do clarão */
  lightning(dir: V3, power: number, every: number, sky?: (k: number) => void): void {
    const light = new THREE.DirectionalLight('#cfe0ff', 0);
    light.castShadow = !this.ctx.soft;
    if (light.castShadow) { Object.assign(light.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 240 }); light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -0.0006; light.shadow.normalBias = 0.05; light.shadow.autoUpdate = false; light.shadow.needsUpdate = true; }
    this.root.add(light, light.target);
    this.storm = { light, dir: new THREE.Vector3(...dir).normalize(), power, every, sky };
  }
  strike(k = 1): void { this.flash = Math.max(this.flash, k); storyAudio.thunder(0.4 + k * 0.6); }

  // ——— regras do cenário ———
  gate(id: string, segs: Seg[] | null): void { if (segs) this.gates.set(id, segs); else this.gates.delete(id); if (this.nav) this.rebuild(); }
  has(id: string): boolean { return this.gates.has(id); }
  rebuild(): void { if (!this.nodes.length) this.block(this.spawn.x, this.spawn.z, 6, 6); this.nav = new CityNav([...this.nodes, ...[...this.gates.values()].flat()], this.spawn, this.cell); this.pathT = 0; }
  floor(_x: number, _z: number): number { return 0; }
  height(x: number, z: number): number { return this.floor(x, z); }
  waterAt(x: number, z: number): number { return this.water > -50 && (!this.waterIn || this.waterIn(x, z)) ? this.water : -99; }
  depth(x: number, z: number): number { return Math.max(0, this.waterAt(x, z) - this.floor(x, z)); }
  slide(x: number, z: number, dx: number, dz: number, r: number) { return this.nav.slide(x, z, dx, dz, r); }
  free(x: number, z: number, r: number): boolean { return this.nav.clearance(x, z) >= r; }
  cameraRoom(x: number, z: number, tx: number, tz: number): number { const d = Math.hypot(tx - x, tz - z) || 1e-3; return Math.min(1, Math.max(0.1, (this.nav.ray(x, z, (tx - x) / d, (tz - z) / d, d + 0.3) - 0.24) / d)); }
  wallDistance(x: number, z: number, dx: number, dz: number, max: number): number { return this.nav.ray(x, z, dx, dz, max); }
  /** distância para as balas; os telhados disparam por cima de tudo */
  shotDistance(x: number, z: number, dx: number, dz: number, max: number, _dy: number): number { return this.wallDistance(x, z, dx, dz, max); }
  steer(x: number, z: number, tx: number, tz: number): [number, number] | null {
    const d = Math.hypot(tx - x, tz - z) || 1, ux = (tx - x) / d, uz = (tz - z) / d;
    if (d < 1.2 || (this.nav.ray(x - uz * 0.36, z + ux * 0.36, ux, uz, d) >= d - 0.4 && this.nav.ray(x + uz * 0.36, z - ux * 0.36, ux, uz, d) >= d - 0.4)) return [ux, uz];
    return this.nav.steer(x, z);
  }
  place(): string | null { return CHAPTERS[this.ctx.chapter].title; }
  spawnInitial(): void { /* o guião trata disto */ }
  spawnExtraction(): void { /* idem */ }
  mission(): MissionInfo {
    const s = this.goalSpot ?? this.player;
    return { stage: 'find_fuse', stepNumber: this.ctx.chapter + 1, totalSteps: CHAPTERS.length, title: this.goalText || CHAPTERS[this.ctx.chapter].title, detail: '', targetX: s.x, targetZ: s.z, targetLabel: '' };
  }
  applyParams(_p: Ue5SceneParams, fog: THREE.FogExp2): number { fog.color.set(this.fog[0]); fog.density = this.fog[1]; return this.exposure; }
  sync(): void { /* sem missão antiga */ }
  /** um tiro ouviu-se */
  onShot(_w: WeaponId): void { /* cada lugar decide */ }
  /** o gatilho não deu nada */
  onDry(): void { /* idem */ }
  /** corrente que empurra quem está dentro de água, em m/s */
  current(_x: number, _z: number): [number, number] { return [0, 0]; }

  // ——— guião ———
  tick(f: (dt: number, t: number, v: LevelView) => void): void { this.ticks.push(f); }
  say(who: string, text: string, t = 1.6 + text.length * 0.052): void { this.sayQueue.push({ who, text, t }); }
  get talking(): boolean { return !!this.subtitle || this.sayQueue.length > 0; }
  hush(): void { this.sayQueue = []; this.subtitle = null; this.sayT = 0; }
  goal(text: string, spot: Spot | null = null): void { this.goalText = text; this.goalSpot = spot; }
  /** interação à parte, que não faz parar o guião */
  offer(spot: Spot, prompt: string, run: () => void, o: { r?: number; hold?: number; once?: boolean; when?: () => boolean } = {}): void { this.uses.push({ spot, prompt, run, r: o.r ?? 1.7, hold: o.hold ?? 0, once: o.once ?? true, when: o.when }); }
  *use(spot: Spot, prompt: string, o: { r?: number; hold?: number; goal?: string } = {}): Script { let ok = false; this.goal(o.goal ?? prompt, spot); this.offer(spot, prompt, () => { ok = true; }, o); yield () => ok; }
  *reach(spot: Spot, r = 2, text?: string): Script { if (text) this.goal(text, spot); else this.goalSpot = spot; yield () => Math.hypot(this.player.x - spot.x, this.player.z - spot.z) <= r; }
  *film(...shots: Shot[]): Script { this.cine = { shots, i: 0, t: 0 }; yield () => !this.cine; }
  /** espera que se pode saltar */
  *pause(sec: number): Script { let t = 0; this.tick((dt) => { t += dt; }); yield () => t >= sec || this.hurry; }
  /** fio de fumo a sair de um sítio que se mexe */
  smoke(at: () => THREE.Vector3 | null, n = 9): void {
    if (typeof document === 'undefined') return;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d') as CanvasRenderingContext2D, q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(c), puffs = Array.from({ length: n }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#4c5254', transparent: true, depthWrite: false, opacity: 0 })); this.root.add(s); return { s, t: i / n, x: 0 }; });
    this.tick((dt) => { const o = at(); for (const p of puffs) { p.t += dt / 1.9; if (p.t >= 1) { p.t %= 1; p.x = Math.random() - 0.5; if (o) p.s.position.copy(o); } p.s.visible = !!o; p.s.position.y += dt * 0.34; p.s.position.x += dt * p.x * 0.12; p.s.scale.setScalar(0.04 + p.t * 0.24); (p.s.material as THREE.SpriteMaterial).opacity = 0.24 * Math.sin(p.t * Math.PI); } });
  }
  skip(): void { this.hurry = true; if (this.cine && this.cine.t > 0.6) this.cine = null; }
  /** olha para o relógio sem tirar o jogador do sítio */
  *hours(time = 1.9): Script {
    const e = this.host.eye?.();
    if (!e) return;
    this.wrist = 1; this.frozen = true;
    yield 0.5;
    const a = this.wristShot();
    yield* this.film({ from: e.from, to: a.from, look: e.look, lookTo: a.look, time: 0.8, fov: e.fov, fovTo: 27, arc: [0.25, 0.5] }, { ...a, time, fov: 27 }, { from: a.from, to: e.from, look: a.look, lookTo: e.look, time: 0.9, fov: 27, fovTo: e.fov, arc: [0.25, 0.5] });
    this.wrist = 0; this.frozen = false;
  }
  /** plano fechado do punho esquerdo, de frente para o mostrador */
  wristShot(): { from: V3; look: V3 } {
    const w = this.host.mine()?.watchHands[0]?.parent, p = this.player;
    if (!w) return { from: [p.x, p.y + 1.6, p.z], look: [p.x, p.y + 1.3, p.z + 0.3] };
    w.updateWorldMatrix(true, false);
    const c = new THREE.Vector3().setFromMatrixPosition(w.matrixWorld), n = new THREE.Vector3().setFromMatrixColumn(w.matrixWorld, 2), h = new THREE.Vector3().setFromMatrixColumn(w.matrixWorld, 1);
    // chega o quadro à mão: a manga entra pela esquerda, o casaco fica de fora
    c.addScaledVector(h, -0.03).addScaledVector(new THREE.Vector3().setFromMatrixColumn(w.matrixWorld, 0), 0.026);
    const f = c.clone().addScaledVector(n, 0.3).add(new THREE.Vector3(0, 0.05, 0));
    return { from: [f.x, f.y, f.z], look: [c.x, c.y, c.z] };
  }
  npc(who: Hero, x: number, z: number, yaw = 0): Npc { const rig = this.host.rig(who); if (rig) this.root.add(rig.root); const n = new Npc(rig, x, z, yaw); this.npcs.push(n); return n; }
  foe(a: EnemyArchetype, x: number, z: number, alert = false): Foe { const p = this.nav.snap(x, z, a === 'brute' || a === 'chimera' ? 0.8 : 0.5); return this.host.spawn(`${a}${this.time.toFixed(2)}${x}`, a, p.x, p.z, alert); }
  alive(): number { return this.host.foes().filter((m) => !m.dead && m.state !== 'ko' && !m.script).length; }
  cut(k: Cut): void { this.done ??= k; }

  /** ação de contexto: a mais próxima */
  private near(): Use | null {
    let best: Use | null = null, d0 = 1e9;
    for (const u of this.uses) { if (u.when && !u.when()) continue; const d = Math.hypot(u.spot.x - this.player.x, u.spot.z - this.player.z); if (d <= u.r && d < d0) { d0 = d; best = u; } }
    return best;
  }
  prompt(): string | null { if (this.cine || this.frozen || this.holding) return null; const u = this.near(); return u ? `[E] ${u.prompt}` : null; }
  interact(): boolean {
    if (this.cine) { this.skip(); return true; }
    if (this.frozen || this.holding) return true;
    const u = this.near();
    if (!u) return false;
    if (u.hold > 0) { this.holding = { use: u, t: 0 }; return true; }
    this.fire(u);
    return true;
  }
  private fire(u: Use): void { if (u.once) this.uses.splice(this.uses.indexOf(u), 1); u.run(); }
  get locked(): boolean { return this.frozen || !!this.cine || !!this.holding; }

  /** posição da câmara durante um plano, ou null */
  shot(pos: THREE.Vector3, look: THREE.Vector3): number | null {
    if (!this.cine) return null;
    const s = this.cine.shots[this.cine.i], k = smooth(this.cine.t / s.time), m = (a: V3, b: V3 = a): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    pos.set(...m(s.from, s.to));
    look.set(...m(s.look, s.lookTo));
    if (s.arc) { look.lerpVectors(new THREE.Vector3(...s.look), new THREE.Vector3(...(s.lookTo ?? s.look)), k * k); const b = 4 * k * (1 - k), dx = look.x - pos.x, dz = look.z - pos.z, l = Math.hypot(dx, dz) || 1; pos.x += (-dz / l) * s.arc[0] * b; pos.z += (dx / l) * s.arc[0] * b; pos.y += s.arc[1] * b; }
    const f = s.fov ?? 46;
    return f + ((s.fovTo ?? f) - f) * k;
  }

  update(dt: number, time: number, v: LevelView): void {
    this.time = time;
    this.minute += dt / 60;
    if (this.cine) {
      this.cine.t += dt;
      if (this.cine.t >= this.cine.shots[this.cine.i].time) { this.cine.i++; this.cine.t = 0; if (this.cine.i >= this.cine.shots.length) this.cine = null; }
    }
    if (this.holding) {
      const h = this.holding;
      h.t += dt;
      this.hold = Math.min(1, h.t / h.use.hold);
      if (h.t >= h.use.hold) { this.holding = null; this.hold = 0; this.fire(h.use); }
    }
    if ((this.sayT -= dt) <= 0) { const n = this.sayQueue.shift(); this.subtitle = n ? { who: n.who, text: n.text } : null; this.sayT = n ? n.t : 0; }
    // água e linha que ela deixa
    this.tideLine = Math.max(this.tideLine, this.water > -50 ? this.water : -99);
    this.tideU.value.set(this.tideLine, this.water);
    for (const p of this.planes) { p.position.y = this.water; p.visible = this.water > -50; }
    for (const f of this.floaters) {
      const y = Math.max(this.water + f.lift, f.ground), wet = y > f.ground;
      f.o.position.set(f.x + (wet ? Math.sin(time * 0.21 + f.seed) * f.drift : 0), y + (wet ? Math.sin(time * 1.3 + f.seed) * 0.035 : 0), f.z + (wet ? Math.cos(time * 0.17 + f.seed) * f.drift : 0));
      if (wet) { f.o.rotation.x = Math.sin(time * 0.9 + f.seed) * 0.05; f.o.rotation.z = Math.cos(time * 0.8 + f.seed) * 0.05; }
    }
    // relâmpagos
    if (this.storm) {
      if ((this.stormT -= dt) <= 0) { this.stormT = this.storm.every * (0.6 + Math.random() * 0.9); this.strike(0.6 + Math.random() * 0.4); }
      const soft = this.ctx.save.softFlash, f = this.flash, k = soft ? smooth(f) * 0.22 : f > 0.55 && f < 0.7 ? f * 0.25 : f * f;
      this.storm.light.intensity = this.storm.power * k;
      this.storm.light.target.position.set(v.player.x, v.player.y, v.player.z);
      this.storm.light.position.copy(this.storm.light.target.position).addScaledVector(this.storm.dir, 60);
      this.storm.light.target.updateMatrixWorld();
      // a sombra da lua só existe durante o clarão: às escuras não se desenha
      if (k > 0.004) { if (this.stormN++ % 3 === 0) this.storm.light.shadow.needsUpdate = true; } else this.stormN = 0;
      this.storm.sky?.(k);
      this.flash = Math.max(0, f - dt * (soft ? 0.8 : 2.4));
    }
    if ((this.pathT -= dt) <= 0) { this.pathT = 0.35; this.nav.retarget(v.player.x, v.player.z); }
    this.pecas.update(v.player.x, v.player.z);
    for (const f of this.ticks) f(dt, time, v);
    for (const n of this.npcs) n.update(dt, time, (x, z) => this.floor(x, z));
    this.run(dt);
  }
  private run(dt: number): void {
    if (!this.script || this.done) return;
    if (typeof this.wait === 'number') { if ((this.wait -= dt) > 0) return; } else if (!this.wait()) return;
    const r = this.script.next();
    // o que o guião criou agora (as pistolas) também tem de aparecer
    if (this.batches.size) this.flush();
    if (r.done) { this.script = null; return; }
    this.wait = r.value;
  }
  dispose(): void {
    // as personagens são partilhadas entre lugares: saem antes de se deitar o resto fora
    for (const n of this.npcs) if (n.rig) n.rig.root.removeFromParent();
    const geo = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>();
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) geo.add(m.geometry); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((q) => mats.add(q)); if (o instanceof Reflector) o.dispose(); if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); const l = o as THREE.DirectionalLight; if (l.isLight && l.shadow?.map) l.shadow.map.dispose(); });
    this.root.removeFromParent();
    geo.forEach((g) => { if (!g.userData.keep) g.dispose(); });
    mats.forEach((m) => {
      if (m.userData.keep) return;
      const own = m as unknown as Record<string, unknown> & { uniforms?: Record<string, { value: unknown }> };
      for (const v of [...Object.values(own), ...Object.values(own.uniforms ?? {}).map((u) => u.value)]) { const t = v as THREE.Texture | null; if (t?.isTexture && !t.userData.keep) t.dispose(); }
      m.dispose();
    });
  }
}

export function boxSegs(x: number, z: number, w: number, d: number, ry = 0): Seg[] {
  const c = Math.cos(ry), s = Math.sin(ry), P = (a: number, b: number): [number, number] => [x + a * c + b * s, z - a * s + b * c], q = [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)];
  return q.map((p, i) => [...p, ...q[(i + 1) % 4]] as Seg);
}
export const seeded = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

let wn: THREE.CanvasTexture | null = null;
function waterNormal(): THREE.CanvasTexture | null {
  if (wn) return wn;
  const R = seeded(9), W = Array.from({ length: 26 }, () => [Math.round((R() - 0.5) * 14), Math.round((R() - 0.5) * 14), R() * 6.28, 0.3 + R()]);
  wn = drawn(256, 256, (g, n) => {
    const im = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 0, b = 0; for (const [u, v, p, h] of W) { const k = Math.cos(((u * x + v * y) / n) * 6.2832 + p) * h; a += k * u; b += k * v; } im.data.set([128 + a * 1.3, 128 + b * 1.3, 255, 255], (y * n + x) * 4); }
    g.putImageData(im, 0, 0);
  });
  if (wn) { wn.colorSpace = THREE.NoColorSpace; wn.wrapS = wn.wrapT = THREE.RepeatWrapping; }
  return wn;
}
const chalks = new Map<Mark, THREE.Texture | null>();
export function chalkTexture(k: Mark): THREE.Texture | null {
  if (chalks.has(k)) return chalks.get(k) ?? null;
  const t = drawn(256, 256, (g) => {
    const R = seeded(k.length * 71);
    g.lineCap = 'round';
    // três passagens de giz, desencontradas
    for (let p = 0; p < 3; p++) {
      g.strokeStyle = `rgba(248,246,236,${0.85 - p * 0.15})`; g.lineWidth = 17 - p * 5;
      const j = () => (R() - 0.5) * 15;
      g.beginPath();
      if (k === 'circulo') g.arc(128 + j(), 128 + j(), 84 + j(), 0.2, 6.6);
      else if (k === 'onda') for (const y of [92, 140, 188]) { g.moveTo(30, y + j()); g.bezierCurveTo(70, y - 46, 100, y + 46, 132, y + j()); g.bezierCurveTo(164, y - 46, 194, y + 46, 228, y + j()); }
      else if (k === 'traco') for (const x of [96, 160]) { g.moveTo(x + j(), 34); g.lineTo(x + j(), 222); }
      else { g.moveTo(34, 128 + j()); g.lineTo(108, 128 + j()); g.moveTo(140, 110 + j()); g.lineTo(152, 146 + j()); g.moveTo(166, 128 + j()); g.lineTo(222, 128 + j()); g.moveTo(182, 84 + j()); g.lineTo(222, 128); g.lineTo(182, 172 + j()); }
      g.stroke();
    }
    // a chuva já o fez escorrer
    const im = g.getImageData(0, 0, 256, 256).data;
    for (let i = 0; i < 46; i++) { const x = 20 + R() * 216, y = 40 + R() * 170; if (im[(Math.round(y) * 256 + Math.round(x)) * 4 + 3] < 90) continue; const l = 14 + R() * R() * 90, q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, 'rgba(240,238,228,.5)'); q.addColorStop(1, 'rgba(240,238,228,0)'); g.strokeStyle = q; g.lineWidth = 1.5 + R() * 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (R() - 0.5) * 5, y + l / 2, x + (R() - 0.5) * 4, y + l); g.stroke(); }
    g.globalCompositeOperation = 'destination-out';
    // o giz só pega no grão da pedra
    for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.75})`; g.fillRect(R() * 256, R() * 256, 1 + R() * 3, 1 + R() * 2.4); }
    for (let i = 0; i < 16; i++) { g.strokeStyle = `rgba(0,0,0,${0.2 + R() * 0.4})`; g.lineWidth = 1 + R() * 2.5; g.beginPath(); const y = R() * 256; g.moveTo(0, y); g.lineTo(256, y + (R() - 0.5) * 60); g.stroke(); }
  });
  chalks.set(k, t);
  return t;
}
let glow1: THREE.Texture | null = null;
function glareMap(): THREE.Texture | null {
  return (glow1 ??= drawn(256, 256, (g) => {
    for (const [r, a] of [[128, 0.16], [70, 0.22], [26, 0.6], [9, 1]]) { const q = g.createRadialGradient(128, 128, 0, 128, 128, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(0.4, `rgba(255,255,255,${a * 0.28})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); }
  }));
}
let dial: THREE.Texture | null = null;
export function dialTexture(): THREE.Texture | null {
  return (dial ??= drawn(512, 512, (g) => {
    g.fillStyle = '#e8e0c8'; g.fillRect(0, 0, 512, 512); g.translate(256, 256); g.fillStyle = '#201c15'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '44px Marcellus, serif';
    ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { g.save(); g.rotate((i * Math.PI) / 6); g.translate(0, -190); g.fillText(t, 0, 0); g.restore(); });
    for (let i = 0; i < 60; i++) { g.save(); g.rotate((i * Math.PI) / 30); g.fillRect(-1.5, -242, i % 5 ? 3 : 7, i % 5 ? 9 : 17); g.restore(); }
  }));
}
let tapeTex: THREE.Texture | null = null;
export function tapeMap(): THREE.Texture | null {
  if (tapeTex) return tapeTex;
  tapeTex = drawn(64, 512, (g) => {
    g.fillStyle = '#f2c21a'; g.fillRect(0, 0, 64, 512); g.fillStyle = '#17150f';
    for (let y = 0; y < 512; y += 256) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(0, y + k * 30); g.lineTo(64, y + k * 30 + 40); g.lineTo(64, y + k * 30 + 55); g.lineTo(0, y + k * 30 + 15); g.fill(); }
    g.translate(42, 128); g.rotate(Math.PI / 2); g.font = 'bold 27px sans-serif'; g.fillText('PROTEÇÃO', -6, 0); g.fillText('CIVIL', 262, 0);
  });
  if (tapeTex) tapeTex.wrapS = tapeTex.wrapT = THREE.RepeatWrapping;
  return tapeTex;
}
/** massas e bichos por entidade fora do sistema de combate usam este nome */
export const isHeavy = (w: WeaponId): boolean => w === 'shotgun' || w === 'rifle' || w === 'flamethrower';
