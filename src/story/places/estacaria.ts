/** Estacaria: a floresta de pinho verde por baixo da Baixa. Inês tranca três portas. */
import { lay } from './objetos';
import * as THREE from 'three';
import { MARKS, MARK_ORDER, type DoorId, type Mark } from '../core';
import { Place, seeded, type PlaceCtx, type Script, type V3 } from '../place';
import { storyAudio } from '../audio';

interface Door { id: DoorId; name: string; x: number; z: number; ry: number }
const DOORS: Door[] = [
  { id: 'chiado', name: 'acesso ao Chiado', x: -13.6, z: 2, ry: Math.PI / 2 },
  { id: 'servico', name: 'porta de serviço', x: 13.6, z: -8, ry: -Math.PI / 2 },
  { id: 'cofres', name: 'passagem dos cofres', x: 0, z: -21.6, ry: 0 },
];
export class Estacaria extends Place {
  spawn = { x: 0, z: 17, yaw: Math.PI };
  private want = 0.12;
  private readonly leaves = new Map<DoorId, THREE.Group>();
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['pistol', 'axe'];
    this.fog = ['#171108', 0.05];
    this.ambient = 0.34; this.beam = 0.35;
    this.view = { arm: 1.6, height: 1.6, shoulder: 0.42, fov: 60, ceiling: 2.7 };
    this.water = 0.12;
    this.tideLine = 0.75;
    const W = 28, D = 44;
    this.box('lodo', 0, -0.5, -2, W + 30, 0.5, D + 30);
    this.box('tijolo', 0, 3.5, -2, W + 30, 0.4, D + 30, 0, '#6f5a4a'); for (let z = -34; z <= 34; z += 4.2) this.vault('tijolo', 0, 3.02, z - 0.1, 2.12, W + 30, Math.PI / 2, '#94806c', 0.2);
    for (const s of [-1, 1]) for (let z = -36.8; z <= 36; z += 4.2) this.box('madeira', 0, 2.82, z, W + 26, 0.28, 0.32, 0, '#6f4d2e');
    const R = seeded(77);
    // estacas em quincôncio; as de fora servem só de fundo
    for (let i = -14; i <= 14; i++) for (let k = -15; k <= 13; k++) {
      const x = i * 1.9 + (k % 2 ? 0.95 : 0) + (R() - 0.5) * 0.3, z = k * 1.75 + (R() - 0.5) * 0.3, inside = Math.abs(x) < 13.5 && z > -21 && z < 19.5;
      if (inside && (this.lane(x, z) || R() < 0.2)) continue;
      const r = 0.14 + R() * 0.07, lean = (R() - 0.5) * 0.12, rot = R() < 0.14;
      this.bar('madeira', [x, -0.2, z], [x + lean, 3, z + (R() - 0.5) * 0.12], r, rot ? '#3f3a2a' : ['#5a4129', '#6b4e31', '#4a3622'][Math.floor(R() * 3)]);
      if (rot) this.growth(x, 0.9 + R(), z, 0.24, 8, i + k);
      if (inside) this.round(x, z, r + 0.02);
    }
    this.seg(-13.8, 19.8, 13.8, 19.8); this.seg(-13.8, -21.8, 13.8, -21.8); this.seg(-13.8, -21.8, -13.8, 19.8); this.seg(13.8, -21.8, 13.8, 19.8);
    for (const d of DOORS) this.door(d);
    for (let i = 0; i < 7; i++) { const x = (R() - 0.5) * 24, z = (R() - 0.5) * 34, p: V3[] = [[x, 0.1, z], [x + 1 + R(), 0.35, z + 1.5], [x + 1.5, 1.4, z + 2.6], [x + 2.4, 3, z + 3.4]]; this.root3(p, 0.06); }
    for (const [x, z] of [[2, 9], [-7, -4], [6, -14]]) { const g = new THREE.Group(); this.box('madeira', 0, -0.1, 0, 1.3, 0.1, 0.22, 0.3, '#7d5c38', g); this.float(g, x, z, 0, 0.3); }
    this.sea(0, -2, 58, 74, { mirror: true, colour: '#080704' });
    this.hemi('#a08450', '#33291a', 0.95);
    // o que a escavação deixou: bomba, projetores, baldes de lama, caixas de achados
    lay(this, ['compressor', -1.35, 0, 16.4, 0.15], ['projetor', 1.35, 0, 12.2, -2.4], ['projetor', -1.35, 0, -5.2, 2.6], ['balde', 1.3, 0, 5.1, 0], ['balde', 1.45, 0.14, 4.6, 1, 1, 1.4], ['botas', -1.4, 0, 8.3, 0.7], ['caixaAzul', 1.4, 0, -4.4, 0.2], ['caixaAzul', 1.35, 0, 0.6, 1.4], ['caixaFerr', -1.35, 0, 1.2 - 2.2, 0.5], ['escadaAlu', -8.9, 0, 6.4, 1.2], ['carrinhoMao', -1.45, 0, -14.6, 0.4], ['caixaMed', 1.35, 0, -11.6, 1], ['jerrican', -1.2, 0, 17.3, 0.6], ['candeia', 1.42, 0.41, 0.6, 0]);
    // gambiarra dos arqueólogos, presa às vigas: um lume a cada poucos metros
    const cord: V3[] = [];
    for (const [x, z, on] of [[1.5, 14.6, 1], [-1.5, 6.2, 0.8], [1.5, -2.2, 1], [-1.4, -10.6, 0.7], [-8, 2, 0.8], [8.6, -8, 0.9]]) {
      if (Math.abs(x) < 3) cord.push([x, 2.78, z]);
      this.bar('ferro', [x, 2.8, z], [x, 2.44, z], 0.008, '#1c1a16'); this.cyl('ferro', x, 2.36, z, 0.035, 0.09, '#2a2723', 12);
      this.add(this.glow('#ffb765', 2.6 * on), new THREE.SphereGeometry(0.045, 14, 10).scale(1, 1.25, 1).translate(x, 2.31, z)); for (let k = 0; k < 4; k++) this.add('ferro', new THREE.TorusGeometry(0.075, 0.004, 5, 16).rotateY((k / 4) * Math.PI).translate(x, 2.31, z), '#6b665c');
      this.glare(x, 2.3, z, '#ffb765', 0.9, 0.35);
      if (!c.soft || Math.abs(x) < 3) this.lamp(x, 2.2, z, '#ffb469', 7 * on, 9);
    }
    for (let i = 0; i + 1 < cord.length; i++) { const a = cord[i], b = cord[i + 1], mid: V3 = [(a[0] + b[0]) / 2, 2.5, (a[2] + b[2]) / 2]; this.bar('ferro', a, mid, 0.008, '#1c1a16'); this.bar('ferro', mid, b, 0.008, '#1c1a16'); }
    // brilho do maçarico ao fundo
    const far = this.lamp(0, 1.4, -20, '#9fd0ff', 0, 14);
    this.tick((dt, t) => { this.water += Math.sign(this.want - this.water) * Math.min(Math.abs(this.want - this.water), dt * 0.22); far.intensity = this.welding ? 20 + Math.sin(t * 60) * 12 : 2.5; });
  }
  private welding = false;
  private lane(x: number, z: number): boolean {
    return Math.abs(x) < 1.7 || (Math.abs(z - 2) < 1.5 && x < 0) || (Math.abs(z + 8) < 1.5 && x > 0) || (Math.abs(x + 8) < 1.4 && z > -12 && z < 11) || (Math.abs(z - 10) < 1.4) || (Math.abs(z + 12) < 1.4 && x < 0);
  }
  private door(d: Door): void {
    const s = Math.sin(d.ry), k = Math.cos(d.ry);
    this.arch('romano', d.x - s * 0.1, 0, d.z - k * 0.1, 1.7, 1.7, 3.1, 3.4, 0.5, d.ry);
    const g = new THREE.Group(); g.position.set(d.x, 0, d.z); g.rotation.y = d.ry; this.world.add(g); this.leaves.set(d.id, g);
    const leaf = new THREE.Group(); leaf.position.x = -0.85; leaf.rotation.y = 0.85; leaf.name = 'folha'; g.add(leaf);
    this.box('ferro', 0.85, 0.05, 0, 1.66, 2.35, 0.09, 0, '#77807a', leaf);
    for (const y of [0.4, 1.2, 2]) this.box('ferro', 0.85, y, 0.06, 1.6, 0.1, 0.05, 0, '#5b625f', leaf);
    this.box(this.paint('#050504', 1), 0, 0, -0.42, 1.9, 2.6, 0.05, 0, null, g);
  }
  protected *play(): Script {
    const I = 'INÊS', save = this.ctx.save;
    this.host.arm(['pistol', 'axe'], { pistol: [7, 14] });
    yield* this.film({ from: [0.4, 1.3, 14], to: [0.2, 1.3, 9.5], look: [0, 1.3, -20], time: 5.5, fov: 48 });
    this.say(I, 'É nisto que a cidade está pousada. Pinho verde, enquanto houver água.');
    this.say(I, 'Três portas. Fecho-as e ninguém me vem pelas costas.');
    this.spawnPickup('e1', 'ammo_pistol', 'balas de pistola', -8, -6); this.spawnPickup('e2', 'medkit', 'estojo médico', 8, 10);
    this.foe('clicker', -8, -3);
    for (const [i, d] of DOORS.entries()) {
      const s = Math.sin(d.ry), k = Math.cos(d.ry), at = { x: d.x + s * 1.1, z: d.z + k * 1.1 };
      yield* this.use(at, `Soldar: ${d.name}`, { r: 1.6, hold: 2.4, goal: `Trancar o ${d.name}`.replace('o porta', 'a porta').replace('o passagem', 'a passagem') });
      const g = this.leaves.get(d.id) as THREE.Group, leaf = g.getObjectByName('folha') as THREE.Object3D;
      leaf.rotation.y = 0; this.welding = i === 2;
      storyAudio.clank(1.2); storyAudio.weld(); this.host.sparks(d.x + s * 0.2, 1.3, d.z + k * 0.2, 40, '#ffd59a', 3);
      const seam = this.mesh(new THREE.BoxGeometry(0.03, 2.3, 0.03), this.glow('#ffb060', 4), 0.82, 1.2, 0.08, g); this.tick((dt) => { const m = seam.material as THREE.MeshStandardMaterial; m.emissiveIntensity = Math.max(0.25, m.emissiveIntensity - dt * 0.12); });
      // sinal de giz à escolha: cada toque passa ao seguinte
      let mark: Mark = MARK_ORDER[0], m = this.chalk(mark, 0, 1.45, 0.09, 0, 0.62, 0, g);
      save.doors[d.id] = mark; this.ctx.persist();
      if (i === 0) this.say(I, 'Agora o giz. Que se perceba deste lado e do outro.');
      this.offer(at, 'Mudar o sinal de giz', () => { mark = MARK_ORDER[(MARK_ORDER.indexOf(mark) + 1) % MARK_ORDER.length]; m.removeFromParent(); m = this.chalk(mark, 0, 1.45, 0.09, 0, 0.62, 0, g); save.doors[d.id] = mark; this.ctx.persist(); this.hush(); this.say(I, `${MARKS[mark]}.`, 1.8); storyAudio.tick(); }, { r: 1.6, once: false });
      if (i < 2) {
        yield 1.4;
        storyAudio.creak();
        this.say(I, i ? 'Outra vez. Está a subir depressa.' : 'As estacas estão a queixar-se. Vem aí água.');
        yield 5;
        this.want = i ? 0.98 : 0.5; storyAudio.water(0.8); this.host.shake(0.4);
        if (i) { this.foe('clicker', -8, -9, true); this.foe('runner', 0, 12, true); this.foe('runner', 3, -14, true); } else { this.foe('clicker', 8, -2); this.foe('runner', -8, 8, true); }
      }
    }
    this.welding = false;
    yield () => !this.talking;
    this.say(I, 'Está feito. Se alguém vier atrás de mim, que me perdoe.');
    yield* this.use({ x: 0, z: -18.4 }, 'Largar a tranca', { r: 1.9, hold: 0.8 });
    yield* this.film({ from: [1.2, 1.5, -17.6], to: [0.5, 1.4, -18.8], look: [0, 1.35, -21.6], time: 2.6, fov: 38 });
    this.cut('tranca');
  }
}
