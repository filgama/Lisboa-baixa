/** Átrio do Elevador, 04:08: o Incinerator, a fita amarela e o coldre vazio. */
import { have, heap, lay, stand } from './objetos';
import { booth, desk } from './moveis';
import * as THREE from 'three';
import { quarter, nightSky, rain } from '../city';
import { Place, type PlaceCtx, type Script } from '../place';
import { storyAudio } from '../audio';
import { cabin, gate, tower } from './elevador';
import { bags, crate, rubble } from './props';
import { wreck } from './painel';
import { papers, pipe, sash } from './vestir';

export class Atrio extends Place {
  spawn = { x: -2.5, z: 11.5, yaw: Math.PI };
  private readonly cage: THREE.Group;
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['axe', 'shotgun'];
    this.fog = ['#14181a', 0.026];
    this.ambient = 0.26;
    this.far = 400;
    this.view = { arm: 1.95, height: 1.62, shoulder: 0.52, fov: 60, ceiling: 6 };
    this.water = 0.08;
    this.box('calcada', 0, -0.3, 5, 26, 0.3, 26);
    cabin(this, this.world);
    this.cage = gate(this, this.world, 2.2); this.cage.scale.x = 0.12; this.cage.position.x = -1.45;
    const t = new THREE.Group(); this.world.add(t); tower(this, t, -3.6, 0);
    // paredes do átrio e fachadas da rua
    this.wall('lioz', -7, 2.6, -1.7, 2.6, 0, 5.2, 0.4); this.wall('lioz', 1.7, 2.6, 7, 2.6, 0, 5.2, 0.4);
    this.box('lioz', 0, 2.75, 2.6, 3.4, 2.45, 0.4);
    // as casas são as mesmas da rua, com os vãos abertos
    this.seg(-6.8, 2.6, -6.8, 14); this.seg(6.8, 14, 6.8, 2.6); this.seg(-7, 13.8, 7, 13.8);
    quarter(this, [{ x: -13.8, z: 8.3, w: 14, d: 11.4, y: 0, floors: [4.2, 3.7, 3.5, 3.2], open: [1, 0, 1, 1] }, { x: 13.8, z: 8.3, w: 14, d: 11.4, y: 0, floors: [4.3, 3.6, 3.4, 3], open: [1, 1, 1, 0] }, { x: 0, z: 20.8, w: 27.6, d: 14, y: 0, floors: [4.2, 3.8, 3.5, 3.1] }], [], 60);
    this.fronts();
    this.block(0, 0, 3.4, 4.3); this.nodes.splice(this.nodes.length - 2, 1); this.seg(-1.7, 2.2, -1.7, 2.6); this.seg(1.7, 2.2, 1.7, 2.6);
    for (const x of [-1, 1]) this.block(x * 1.53, -0.5, 0.44, 3);
    this.sign('ELEVADOR DE SANTA JUSTA', 0, 3.5, 2.83, 3.2, 0.42, 0, '#efe7d2', '#2a241a', 0.2);
    // bilheteira
    booth(this, 5.6, 0, 5, 2.2, 2.4, 1.6, -Math.PI / 2); this.lamp(5.4, 1.75, 5, '#ffb765', 3, 4);
    desk(this, -5.6, 0, 6.5, 2, 0.8, 1.1, Math.PI / 2, '#6a4527');
    if (have('caixaReg')) { stand(this, 'bancoRua', -4.9, 3.6, 0, 2.4, 0.6); stand(this, 'floreira', 2.35, 3.2, 0, 0.91, 0.41); stand(this, 'floreira', -2.35, 3.2, 0, 0.91, 0.41); stand(this, 'ardosia', 2.9, 5.6, 0.5, 0.9, 0.7); lay(this, ['malaA', -4.1, 0, 3.7, 0.4], ['malaB', -5.4, 0.46, 3.6, 0.2], ['caixaMed', -5.35, 0.8, 7.35, 1.4], ['botija', -6.2, 0, 5, 1], ['botija', -6.25, 0, 5.4, 2], ['camara', 6.4, 3.1, 3, -0.6]); }
    const inc = new THREE.Group(); inc.name = 'incinerator'; inc.position.set(-5.5, 0.92, 6.5); this.world.add(inc);
    for (const z of [-0.14, 0.14]) this.add(this.paint('#8a2f1e', 0.4, 0.4), new THREE.CylinderGeometry(0.11, 0.11, 0.55, 14).rotateZ(Math.PI / 2).translate(0, 0.02, z), null, inc); this.add('ferro', new THREE.CylinderGeometry(0.035, 0.035, 0.9, 10).rotateX(Math.PI / 2).translate(0.32, 0, 0), '#7d8682', inc);
    crate(this, 4.8, 0, 11.6, 0.9, 0.4); bags(this, -4.8, 0, 11, 2.6, 3, 0.3); rubble(this, 3, 0, 8, 0.8, 12);
    heap(this, 5.7, 12.6, Math.PI, 5, false); stand(this, 'extintor', 6.5, 3.2, -Math.PI / 2, 0.35, 0.3); lay(this, ['candeeiroMesa', -5.75, 0.8, 7.25, 1.6], ['caderno', -5.2, 0.8, 7.1, 1.8], ['chaves', -5.25, 0.8, 5.85, 0.5], ['banco', -4.5, 0, 7.2, 0.4], ['mala', 4.3, 0, 7.4, -2], ['mala', 4.0, 0.135, 7.9, 1, 1, 1.45], ['triciclo', -3.2, 0.27, 12.4, 2, 1, 1.45], ['mascaras', 1.6, 0, 6.6, 1]);
    for (const [a, b] of [[[-6.6, 9], [6.6, 9.6]], [[-1.7, 3.1], [1.7, 3.2]], [[-6.6, 4], [-1.9, 3.4]]]) this.tape([a[0], 1.1, a[1]], [b[0], 1.15, b[1]]);
    this.gate('fita', [[-7, 9.3, 7, 9.3]]);
    wreck(this, 3.2, 1.9, 2.83, 0, 3, 1.5); this.clock(-4.3, 3, 2.83, 0, 0.42); this.chalk('circulo', -2.6, 1.6, 2.83, 0, 0.55);
    this.sea(0, 7, 26, 20, { mirror: true, colour: '#0c1413' });
    this.lamp(4.2, 2.4, 6.4, '#ffbf73', 12, 12); this.lamp(-4.6, 2.6, 6.6, '#ffbf73', 8, 9);
    const flash = nightSky(this); rain(this, 1800);
    this.hemi('#5f757a', '#1b1a15', 0.45);
    this.lightning([0.2, 1, 0.6], 2.6, 6, flash);
    this.tick((dt) => { this.water = Math.min(0.42, this.water + dt * 0.0035); });
  }
  /** prédios da Rua do Ouro com cantaria, sacadas e caixilhos a sério */
  private fronts(): void {
    // guarnição do vão da torre e cornija
    for (const e of [-1, 1]) this.box('lioz', e * 1.86, 0, 2.86, 0.3, 2.72, 0.14, 0, '#b8ae97'); this.box('lioz', 0, 2.72, 2.88, 4.1, 0.24, 0.2, 0, '#b8ae97');
    this.box('lioz', 0, 5.2, 2.72, 14, 0.2, 0.8, 0, '#a89f89'); this.box('lioz', 0, 5.05, 2.78, 14, 0.15, 0.5, 0, '#a89f89'); this.box('lioz', 0, 0, 2.84, 14, 0.45, 0.12, 0, '#8d8572');
    papers(this, 1, 0.01, 8, 9, 8, 10, 9);
  }
  protected *play(): Script {
    const T = 'TOMÁS';
    this.host.arm(['axe', 'shotgun'], { shotgun: [4, 2] });
    yield* this.film({ from: [-1, 0.75, 12.6], to: [-0.6, 1.2, 11.6], look: [0, 3.4, 2], time: 5, fov: 52 });
    this.say(T, 'O elevador. Com luz.');
    yield* this.use({ x: 0, z: 10.3 }, 'Arrancar a fita amarela', { r: 2, hold: 0.8, goal: 'Entrar no átrio' });
    this.gate('fita', null);
    this.world.children.forEach((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry.type === 'PlaneGeometry' && !m.frustumCulled) m.visible = false; });
    this.say(T, 'Mais fita. Já trago uma ponta comigo desde a praça.');
    yield* this.use({ x: -4.6, z: 6.5 }, 'Apanhar o Incinerator', { r: 1.7, hold: 0.8, goal: 'Ver a mesa do átrio' });
    const inc = this.world.getObjectByName('incinerator'); if (inc) inc.visible = false;
    this.host.give('flamethrower'); this.host.arm(['flamethrower', 'axe', 'shotgun'], { flamethrower: [100, 0], shotgun: [4, 2] });
    this.say(T, 'Depósito cheio. O coldre vazio. A minha ficou nos cofres.');
    yield* this.use({ x: 4.2, z: 5 }, 'Arrancar a pistola da gaveta do guarda', { r: 1.8, hold: 0.9, goal: 'Ver a bilheteira' });
    storyAudio.clank(0.9);
    this.host.arm(['flamethrower', 'pistol', 'axe', 'shotgun'], { pistol: [10, 4], shotgun: [4, 2] });
    this.say(T, 'Igual à minha. Riscou-se toda na corrediça.');
    yield 1;
    storyAudio.shout();
    for (const [x, z] of [[-2.6, 13], [-1.8, 12.8], [-3.2, 12.8], [2, 12.6]]) { this.foe('runner', x, z, true); yield 0.7; }
    this.goal('Queimar o que vem da rua', { x: -2.4, z: 11 });
    yield () => this.alive() === 0;
    this.say(T, 'O cano está em brasa.');
    yield* this.reach({ x: 0, z: 1 }, 1.2, 'Entrar na cabina');
    yield* this.use({ x: 1.05, z: 1.5 }, 'Fechar a grade e puxar o manípulo', { r: 1.4, hold: 1.2 });
    this.cage.scale.x = 1; this.cage.position.x = 0; storyAudio.clank(1.2); storyAudio.motor(true);
    yield 0.9;
    this.cut('subida');
  }
}
