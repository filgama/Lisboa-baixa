/** Estação Baixa-Chiado: abóbada de azulejo branco, escadas que não acabam e saídas soldadas. */
import * as THREE from 'three';
import type { Mark } from '../core';
import { Place, seeded, type PlaceCtx, type Script } from '../place';
import { drawn } from '../textures';
import { storyAudio } from '../audio';
import { rubble, wreck } from './props';

const TOP = 9;
export class Metro extends Place {
  spawn = { x: -3, z: 42.5, yaw: Math.PI };
  private lights: Array<{ m: THREE.MeshStandardMaterial; z: number }> = [];
  private off = -999;
  constructor(c: PlaceCtx) {
    super(c);
    this.startWeapons = ['pistol', 'axe', 'shotgun', 'rifle'];
    this.fog = ['#0e1614', 0.026];
    this.ambient = 0.26;
    this.view = { arm: 1.9, height: 1.62, shoulder: 0.52, fov: 60, ceiling: 3.4 };
    this.water = 0.06;
    this.waterIn = (_x, z) => z < 21;
    // átrio de cima (z 38..46, y=9), escadas (z 38..21), cais (z 21..-34)
    this.box('marmore', -3, TOP - 0.2, 42.4, 9, 0.2, 9); this.wall('azulejoBranco', -7.5, 47, 1.5, 47, TOP, 3.4, 0.3);
    for (const x of [-7.5, 1.5]) { this.seg(x, 47, x, 21); this.box('azulejoBranco', x, 0, 34, 0.3, TOP + 3.4, 26); }
    this.box('azulejoBranco', -3, TOP + 3.3, 42.5, 9, 0.2, 9);
    // teto inclinado das escadas
    this.add('azulejoBranco', new THREE.BoxGeometry(9, 0.2, 20.4).rotateX(-0.4869).translate(-3, 7.95, 29.4));
    for (const x of [-5.3, -0.7]) {
      this.stairs('tacto', x, 38, x, 21, TOP, 0, 1.5, '#a5a9a4');
      for (const s of [-1, 1]) { const X = x + s * 0.98; this.bar(this.rubber, [X, TOP + 1, 38.6], [X, 1, 20.6], 0.06, null, true); this.add('ferro', new THREE.BoxGeometry(0.16, 1.7, 19.4).rotateX(-0.4869).translate(X, TOP / 2 + 0.05, 29.5), '#a9afab'); this.block(X, 29.6, 0.2, 18.2); }
    }
    this.stairs('marmore', -3, 38, -3, 21, TOP, 0, 2.4);
    // água a descer os degraus
    const fall = this.mesh(new THREE.PlaneGeometry(2.3, 19.4).rotateX(-Math.PI / 2 - 0.4869).translate(-3, TOP / 2 + 0.16, 29.5), new THREE.MeshStandardMaterial({ color: '#9fc0b8', roughness: 0.08, transparent: true, opacity: 0.32, map: drawn(128, 512, (g, w, h) => { const R = seeded(4); g.fillStyle = '#6f8f88'; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(235,250,245,${R() * 0.7})`; g.fillRect(R() * w, R() * h, 1 + R() * 3, 20 + R() * 60); } }) }));
    this.tick((dt) => { const m = (fall.material as THREE.MeshStandardMaterial).map; if (m) { m.wrapS = m.wrapT = THREE.RepeatWrapping; m.offset.y += dt * 0.9; } });
    // cais: abóbada única, linha a nascente
    this.box('marmore', -3, -0.2, -7, 9, 0.2, 56); this.box('tacto', 1.3, 0, -7, 0.5, 0.012, 56, 0, '#d8b93a');
    this.box('betao', 5, -1.5, -7, 7, 0.4, 56); this.box('betao', 1.6, -1.4, -7, 0.2, 1.4, 56);
    for (const x of [3.6, 5.1]) this.box('ferro', x, -1.1, -7, 0.08, 0.14, 56, 0, '#9a8f80');
    this.vault('azulejoBranco', 0.5, 2.1, -7, 8.1, 56, 0, null, 0.52);
    for (const x of [-7.55, 8.55]) this.box('azulejoBranco', x, -1.4, -7, 0.3, 3.7, 56);
    this.wall('azulejoBranco', -7.6, 21, 9, 21, 0, 6.5, 0.3, [[0.2, 8.7, 4.3]]);
    this.wall('azulejoBranco', -7.6, -35, 9, -35, -1.4, 8, 0.3);
    this.seg(-7.4, 21, -7.4, -35); this.seg(1.5, 21, 1.5, -8.4); this.seg(1.5, -11.6, 1.5, -35); 
    this.train();
    // painéis de luz, bancos, publicidade parada
    for (let i = 0; i < 9; i++) { const z = 17 - i * 6, m = this.glow('#dcebe2', i % 4 === 2 ? 0 : 1.6); this.box(m, -3, 5.55, z, 0.3, 0.06, 2.4, 0, null); if (i % 4 !== 2) this.lights.push({ m, z }); }
    for (let i = 0; i < 6; i++) { const m = this.glow('#dcebe2', 1.6); this.box(m, -7.3, 2.1 + i * 1.5, 23 + i * 2.8, 0.05, 0.12, 1.4); this.lights.push({ m, z: 23 + i * 2.8 }); }
    const ADS = ['VERÃO EM LISBOA\nRooftops até às duas', 'SARDINHA DE LATA\nHá coisas que duram', 'NOVO PASSE\nVá mais longe por menos', 'FADO À QUINTA\nReserve a sua mesa'];
    ADS.forEach((t, i) => { this.box(this.paint('#1c2120', 0.4), -7.36, 0.8, 10 - i * 11.5, 0.12, 1.7, 2.6); this.sign(t, -7.28, 1.65, 10 - i * 11.5, 2.4, 1.5, Math.PI / 2, ['#b8894a', '#7a3a34', '#2e5f78', '#3a2c40'][i], '#f0e6cc', 0.28); });
    for (let i = 0; i < 4; i++) { const z = 4 - i * 11.5; this.solid('marmore', -6.7, 0, z, 0.6, 0.45, 2.2); }
    this.sign('BAIXA-CHIADO', -7.25, 2.95, 4.2, 3.4, 0.5, Math.PI / 2, '#f0efe6', '#1b2220', 0.35);
    this.sign('SAÍDA  CHIADO  ↑', -3, 3.7, -33.9, 3.6, 0.5, 0, '#14181a', '#f0d060', 0.5); this.sign('SAÍDA  BAIXA  ↑', -3, 3.9, 20.7, 3.6, 0.5, Math.PI, '#14181a', '#f0d060', 0.5);
    // saída do Chiado soldada
    const doors = this.ctx.save.doors;
    for (const s of [-1, 1]) this.box('ferro', -3 + s * 0.98, 0, -34.75, 1.92, 2.7, 0.12, 0, '#8d9490');
    this.box(this.glow('#6a2410', 0.35), -3, 0, -34.66, 0.05, 2.7, 0.03); for (const s of [-1, 1]) this.box('lioz', -3 + s * 2.15, 0, -34.72, 0.36, 3.05, 0.3); this.box('lioz', -3, 2.7, -34.72, 4.66, 0.35, 0.3);
    this.chalk(doors.chiado ?? 'traco', -3.9, 1.55, -34.6, 0, 0.8);
    // porta de serviço, com a marca que Inês lá deixou
    this.box('ferro', -7.32, 0, -22, 0.1, 2.2, 1.1, 0, '#6d7a74'); this.sign('SERVIÇO', -7.25, 2.4, -22, 0.9, 0.22, Math.PI / 2, '#14181a', '#e8e6da');
    this.chalk(doors.servico ?? 'traco', -7.24, 1.45, -22, Math.PI / 2, 0.62);
    wreck(this, -7.24, 1.75, -28.4, Math.PI / 2, 2, 2.2);
    this.chalk('seta', -7.24, 1.7, 17, Math.PI / 2, 0.7);
    rubble(this, -6, 0, -31, 0.9, 14, 'azulejoBranco'); this.growth(-7, 0, -13, 0.8, 26, 4); this.growth(0.9, 0, 12, 0.5, 14, 9);
    this.clock(-3, 4.6, 14, 0, 0.42, true); this.clock(-3, 4.6, 13.95, Math.PI, 0.42, true);
    this.sea(-3, -7, 9, 56, { mirror: true, colour: '#0f1a17' });
    this.sea(5.2, -7, 7, 56, { colour: '#13201d', opacity: 0.94 });
    const L = [this.lamp(-3, 4.8, 12, '#d8ece2', 26, 22), this.lamp(-3, 4.8, -14, '#d8ece2', 22, 22), this.lamp(-3, TOP + 2.4, 41, '#c8dcd4', 12, 13)], base = L.map((l) => l.intensity);
    this.hemi('#9ab0a8', '#1a221f', 0.42);
    const hemi = this.root.children[this.root.children.length - 1] as THREE.HemisphereLight;
    // as luzes apagam-se em fila, de cima para baixo
    this.tick((dt, t) => { if (this.off > -900) this.off -= dt * 11; const o = this.off > -900 ? this.off : 999; for (const q of this.lights) q.m.emissiveIntensity = q.z > o ? 0 : 1.6 * (Math.sin(t * 13 + q.z) > -0.93 ? 1 : 0.2); L.forEach((l, i) => { l.intensity = [12, -14, 41][i] > o ? 0 : base[i]; }); hemi.intensity = o < -20 ? Math.max(0.05, hemi.intensity - dt * 0.4) : 0.42; });
  }
  private readonly rubber = this.paint('#15181a', 0.7);
  private train(): void {
    const body = this.paint('#c9ccc8', 0.35, 0.5), red = this.paint('#9a2f28', 0.5), dark = this.paint('#0c1112', 0.15), X = 4.45;
    for (let k = 0; k < 2; k++) {
      const z = -2.5 - k * 17;
      this.box(body, X, -0.95, z, 2.7, 0.95, 16.4); this.box(body, X, 2.35, z, 2.7, 0.4, 16.4); this.box(body, X + 1.3, 0, z, 0.1, 2.4, 16.4); this.box(red, X - 1.34, -0.35, z, 0.05, 0.24, 16.4);
      for (let i = 0; i < 6; i++) { const q = z - 6.8 + i * 2.72, open = k === 0 && i === 0; if (i % 2 === 0) { if (!open) this.box(dark, X - 1.3, 0, q, 0.06, 2.3, 1.36); } else { this.box(body, X - 1.3, 0, q, 0.08, 1, 1.36); this.box(dark, X - 1.3, 1, q, 0.05, 0.95, 1.36); this.box(body, X - 1.3, 1.95, q, 0.08, 0.42, 1.36); } this.box(body, X - 1.3, 0, q + 1.02, 0.1, 2.4, 0.68); }
      this.box('tacto', X, 0, z, 2.6, 0.03, 16.4); for (let i = 0; i < 6; i++) this.box(red, X + 0.9, 0.42, z - 6.6 + i * 2.6, 0.55, 0.1, 1.5);
      for (const e of [-8.2, 8.2]) this.box(body, X, 0, z + e, 2.7, 2.5, 0.12);
    }
    // interior da carruagem aberta, a terceira via
    this.seg(1.5, -8.4, 3.2, -8.4); this.seg(1.5, -11.6, 3.2, -11.6); this.seg(3.2, -8.4, 3.2, -1); this.seg(3.2, -11.6, 3.2, -12); this.seg(5.4, -12, 5.4, -1); this.seg(3.2, -1, 5.4, -1); this.seg(3.2, -12, 5.4, -12);
    this.box('ferro', 2.35, -0.12, -9.6, 1.8, 0.1, 2.4, 0, '#8d9490');
    this.box('ferro', 4.5, 0.03, -2.6, 1.1, 0.05, 1.1, 0, '#3a403d'); this.box(this.glow('#d8a24a', 0.9), 4.5, 0.085, -2.6, 0.9, 0.01, 0.9);
    this.lamp(4.5, 2, -6, '#ffb861', 5, 8);
  }
  floor(_x: number, z: number): number { return z >= 38 ? TOP : z <= 21 ? 0 : (TOP * (z - 21)) / 17; }
  /** o azulejo devolve tudo: um tiro ouve-se na estação inteira */
  onShot(): void { this.host.alert(this.player.x, this.player.z, 60); }
  protected *play(): Script {
    const T = 'TOMÁS', d = this.ctx.save.doors;
    this.host.arm(['pistol', 'axe', 'shotgun', 'rifle'], { pistol: [7, 14], shotgun: [4, 4], rifle: [3, 5] });
    yield* this.film({ from: [-3, TOP + 2.2, 40.5], to: [-3, TOP + 1.7, 38.5], look: [-3, 1, 14], time: 5.5, fov: 50 });
    this.say(T, 'Por baixo chega-se ao Chiado. É o caminho mais curto para o Carmo.');
    this.spawnPickup('m1', 'ammo_shotgun', 'cartuchos', -5.6, 7.6); this.spawnPickup('m2', 'medkit', 'estojo médico', -1, -25); this.spawnPickup('m3', 'ammo_pistol', 'balas de pistola', -5.8, -17);
    this.foe('clicker', -5, 6); this.foe('clicker', -1, -8); this.foe('runner', -4, -20);
    yield* this.reach({ x: -3, z: 18.4 }, 2.2, 'Descer ao cais');
    this.say(T, 'Gritadores. São cegos. Devagar e sem barulho.');
    yield* this.use({ x: -3, z: -33.2 }, 'Forçar a saída do Chiado', { r: 1.9, hold: 1.2, goal: 'Chegar à saída do Chiado' });
    storyAudio.clank(1.2); this.host.alert(-3, -33, 14);
    this.say(T, `Soldada de alto a baixo. ${note(d.chiado)}`);
    yield* this.use({ x: -6.5, z: -22 }, 'Tentar a porta de serviço', { r: 1.6, hold: 0.8, goal: 'Procurar outra saída' });
    storyAudio.clank(0.8);
    this.say(T, `Também esta. ${note(d.servico)}`);
    this.foe('clicker', -3, 8, true); this.foe('runner', -5, 14, true); this.foe('runner', -1, 2, true);
    yield 1;
    this.off = 44;
    this.say(T, 'As luzes. Está a apagar-se tudo.');
    yield* this.use({ x: 4.45, z: -3.9 }, 'Abrir o alçapão da carruagem', { r: 1.6, hold: 1.8, goal: 'A carruagem de portas abertas. Só resta descer' });
    storyAudio.clank();
    this.host.lantern(false);
    this.cut('escuro');
  }
}
const note = (m?: Mark): string => (m ? `E um sinal a giz. ${{ traco: 'Dois traços: trancado', seta: 'Seta partida: não sigas', onda: 'A onda: vai inundar', circulo: 'O círculo: há carga' }[m]}.` : 'E dois traços a giz.');
