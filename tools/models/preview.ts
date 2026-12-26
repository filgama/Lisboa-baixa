/** Folha de verificação dos modelos: /tools/models/preview.html?m=runner,clicker&v=0,1.57,3.14&lo=1&zoom=1.6&y=0.95 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { EnemyArchetype } from '../../src/game/gameRules';
import { makeSkeleton } from '../../src/ue5/creatures/biped';
import { creatureModel } from '../../src/ue5/creatures/infected';
import { organicMaterial } from '../../src/ue5/creatures/material';
import { bodyMaps, loadLibrary } from '../../src/ue5/models/library';

const q = new URLSearchParams(location.search), ids = (q.get('m') ?? 'runner').split(','), views = (q.get('v') ?? '0,1.57,3.14').split(',').map(Number);
const zoom = Number(q.get('zoom') ?? 2.1), y = Number(q.get('y') ?? 0.95), W = innerWidth, H = innerHeight;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H);
r.shadowMap.enabled = true;
r.toneMapping = THREE.ACESFilmicToneMapping;
document.body.append(r.domElement);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
const sun = new THREE.DirectionalLight('#fff1de', 2.6), rim = new THREE.DirectionalLight('#a8c8ff', 1.4);
scene.add(sun, sun.target, rim, rim.target);
await loadLibrary();
r.autoClear = false;
r.clear();
const cols = ids.length * views.length;
for (const [i, id] of ids.entries()) {
  let object: THREE.Object3D;
  if (id.startsWith('w:') || id === 'survivor' || id === 'ines' || id.startsWith('rig')) object = await (await import('./preview-extra')).build(id);
  else {
    const m = creatureModel(id as EnemyArchetype, false), { bones, skeleton } = makeSkeleton(m.J);
    const mesh = new THREE.SkinnedMesh(q.has('lo') ? m.lo : m.hi, organicMaterial(0.4, bodyMaps(id as EnemyArchetype)));
    mesh.add(bones[0]);
    mesh.bind(skeleton);
    mesh.frustumCulled = false;
    object = mesh;
    console.log(id, 'tris', m.hi.index!.count / 3, m.lo.index!.count / 3);
  }
  scene.add(object);
  for (const [j, a] of views.entries()) {
    const w = W / cols, k = i * views.length + j, cam = new THREE.PerspectiveCamera(20, w / H, 0.01, 50), d = zoom / 2 / Math.tan(THREE.MathUtils.degToRad(10));
    cam.position.set(Math.sin(a) * d, y + 0.1 * d * 0.4, Math.cos(a) * d);
    const c = (q.get('at') ?? '0,0').split(',').map(Number);
    cam.position.x += c[0]; cam.position.z += c[1]; cam.position.y += Number(q.get('up') ?? 0) * d;
    cam.lookAt(c[0], y, c[1]);
    sun.position.set(Math.sin(a + 0.7) * 5, 5, Math.cos(a + 0.7) * 5);
    rim.position.set(Math.sin(a + 3.6) * 5, 3, Math.cos(a + 3.6) * 5);
    r.setViewport(k * w, 0, w, H);
    r.setScissor(k * w, 0, w, H);
    r.setScissorTest(true);
    r.render(scene, cam);
  }
  scene.remove(object);
}
document.title = 'pronto';
