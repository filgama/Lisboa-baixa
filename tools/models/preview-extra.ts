/** peças sem ossos ou com outra montagem, para a folha de verificação */
import * as THREE from 'three';
import { organicMaterial } from '../../src/ue5/creatures/material';
import { makeSkeleton } from '../../src/ue5/creatures/biped';
import { HEROES, survivorGeometry } from '../../src/ue5/creatures/survivor';
import type { WeaponId } from '../../src/game/gameRules';
import { weaponGeometry } from '../../src/ue5/creatures/weapons';
import { bodyFile, bodyMaps, gunMaps } from '../../src/ue5/models/library';
export async function build(id: string): Promise<THREE.Object3D> {
  if (id === 'rig') return rig();
  if (id.startsWith('w:')) {
    const w = id.slice(2) as WeaponId, g = weaponGeometry(w), m = new THREE.Mesh(g, organicMaterial(0.25, gunMaps(w)));
    g.computeBoundingBox();
    const c = g.boundingBox!.getCenter(new THREE.Vector3());
    m.position.copy(c).negate();
    console.log(w, 'tris', g.index!.count / 3);
    return new THREE.Group().add(m);
  }
  const raw = new URLSearchParams(location.search).has('raw');
  const g = raw ? new THREE.BufferGeometry() : survivorGeometry(false, id === 'ines' ? 'ines' : 'tomas'), f = bodyFile(id === 'ines' ? 'ines' : 'survivor');
  if (raw) {
    const p = f.parts.hi;
    for (const [n, a, k] of [['position', p.pos, 3], ['normal', p.nor, 3], ['uv', p.uv, 2], ['color', p.col, 3], ['aSurf', p.srf, 2], ['skinWeight', p.sw, 4]] as const) g.setAttribute(n, new THREE.BufferAttribute(a as Float32Array, k));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(p.si as Uint8Array, 4));
    g.setIndex(new THREE.BufferAttribute(p.idx as Uint16Array, 1));
  }
  console.log(id, 'tris', g.index!.count / 3, JSON.stringify(f.meta));
  const m = new THREE.SkinnedMesh(g, organicMaterial(0.4, bodyMaps(id === 'ines' ? 'ines' : 'survivor'))), { bones, skeleton } = makeSkeleton(raw ? f.meta.J : HEROES[id === 'ines' ? 'ines' : 'tomas'].J);
  m.add(bones[0]); m.bind(skeleton); m.frustumCulled = false;
  return m;
}

/** boneco em pose: m=rig&w=pistol&aim=1&luz=1&vel=2.9&ph=0.25&pack=axe,flamethrower&pulso=1 */
export async function rig(): Promise<THREE.Object3D> {
  const { SurvivorRig } = await import('../../src/ue5/sandbox/SurvivorCharacterRig');
  const q = new URLSearchParams(location.search), n = (k: string, d = 0) => Number(q.get(k) ?? d);
  const g = new SurvivorRig({ contactShadow: new THREE.Texture() } as never, false, new THREE.MeshBasicMaterial({ color: '#fff' }), (q.get('who') ?? 'tomas') as 'tomas');
  const weapon = (q.get('w') ?? 'pistol') as never;
  g.carry((q.get('pack') ?? '').split(',').filter(Boolean) as never[], weapon);
  g.tape.visible = n('fita') > 0; g.burn.visible = n('ferida') > 0;
  if (q.has('vazia')) g.slide(true);
  // vel=2.9&rumo=0: anda a essa velocidade nessa direção; ph=0..1 é a fase em que pára
  const v = n('vel'), rumo = n('rumo'), go = (dt: number) => { g.root.position.x += Math.sin(rumo) * v * dt; g.root.position.z += Math.cos(rumo) * v * dt; g.pose({ moving: v > 0, sprinting: v > 4, crouching: n('baixo') > 0, aiming: n('aim') > 0, weapon, melee: null, meleeT: 0, recoil: 0, reload: n('rl'), pitch: n('pitch'), flashlight: n('luz', 1) > 0, inspect: false, dead: false, time: 1, wrist: n('pulso') }, dt); };
  for (let i = 0; i < 240; i++) go(1 / 60);
  if (v > 0) for (let i = 0; i < 900 && Math.abs(g.phase - n('ph')) > 0.012; i++) go(1 / 240);
  g.root.position.set(0, 0, 0);
  g.root.updateMatrixWorld(true);
  return g.root;
}
