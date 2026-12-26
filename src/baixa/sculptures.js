// Estatuária do passeio: as mesmas peças do jogo, lidas sem trazer atrás os modelos das personagens.
import * as THREE from 'three';
import { readModel } from '../ue5/models/format';

/** devolve `peça => geometria`, ou `null` se a peça não existir */
export async function sculptures() {
  const files = await Promise.all([import('../assets/props/estatua.bin?inline'), import('../assets/props/arco.bin?inline')]), parts = Object.assign({}, ...files.map(f => readModel(f.default).parts)), made = {};
  return name => {
    const p = parts[name]; if (!p) return null;
    return made[name] ??= new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p.pos, 3)).setAttribute('normal', new THREE.BufferAttribute(p.nor, 3)).setAttribute('uv', new THREE.BufferAttribute(p.uv, 2)).setIndex(new THREE.BufferAttribute(p.idx, 1));
  };
}
