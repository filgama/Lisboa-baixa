/** peças sem ossos ou com outra montagem, para a folha de verificação */
import * as THREE from 'three';
import { organicMaterial } from '../../src/ue5/creatures/material';
import { makeSkeleton } from '../../src/ue5/creatures/biped';
import { HEROES, survivorGeometry } from '../../src/ue5/creatures/survivor';
import type { WeaponId } from '../../src/game/gameRules';
import { weaponGeometry } from '../../src/ue5/creatures/weapons';
import { bodyFile, bodyMaps, gunMaps } from '../../src/ue5/models/library';
export async function build(id: string): Promise<THREE.Object3D> {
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
