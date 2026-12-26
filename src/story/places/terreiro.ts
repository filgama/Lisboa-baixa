/** Terreiro do Paço, com a triagem abandonada; a porta do Arco fecha a praça a norte. */
import { adrift, ground, have, heap, lay, stand, ward } from './objetos';
import * as THREE from 'three';
import { braziers } from './lume';
import { drawn } from '../textures';
import { city, nightSky, rain, type City } from '../city';
import { Place, seeded, type PlaceCtx, type Script } from '../place';
import { storyAudio } from '../audio';
import { bags, cobbles, cot, crate, hera, many, put, root, taipal, tent, tram, type Spray } from './props';

export class Terreiro extends Place {
  spawn = { x: 0, z: 44, yaw: Math.PI };
  private readonly town: City;
  private readonly key: THREE.Group;
  /** centro do Arco, em coordenadas do lugar; a rua fica para lá, em -z */
  private readonly door: [number, number];
  private readonly strip = new THREE.Group();
  private readonly rag = { x: 7.8, z: -39.6 };
  constructor(c: PlaceCtx) {
    super(c);
    this.cell = 1;
    this.startWeapons = ['pistol', 'axe'];
    this.fog = ['#21323a', 0.012];
    this.far = 800;
    this.ambient = 0.42;
    this.view.fov = 60;
    this.clean = true;
    // água das sarjetas a subir pela praça
    this.water = 4.26; this.tideLine = 4.5;
    const nav = c.renderer || typeof document !== 'undefined';
    this.town = city(this, 43, 372, 210, { skyline: true, landmarks: true, reach: nav && !c.soft ? 60 : 0 });
    this.nodes.push(...this.town.segs);
    this.door = this.town.local(15.8, 284.2);
    const [dx, dz] = this.door, y = (x: number, z: number) => this.floor(x, z);
    // a barreira, do lado de dentro, com a brecha por onde se entra
    for (let i = -20; i <= 20; i++) { if (Math.abs(i) <= 2) continue; const x = i * 3.4, z = 52; taipal(this, x, y(x, z) - 0.2, z, 3.38, 5.6, 0, i % 2 ? '#8c9490' : '#7d8682'); this.bar('ferro', [x, y(x, z) + 4, z - 0.1], [x, y(x, z), z - 3.4], 0.1, '#6d7370'); }
    this.seg(-70, 51.6, 70, 51.6);
    for (const x of [-20, 22]) bags(this, x, y(x, 50), 50, 7, 4);
    // triagem: tendas, macas, cadeiras em fila
    for (const [x, z, r] of [[-27, 20, 0.1], [-27, 11, 0], [-26, 2, -0.1], [22, 14, Math.PI], [23, 4, Math.PI]]) tent(this, x, y(x, z), z, 5, 5, r);
    for (const [x, z, r] of [[-28, 20.5, 0.1], [-26, 20, 0], [-28, 10.5, 0], [-26.2, 11.4, 0.25], [21.4, 14, 0], [23.6, 3.6, 0.1]]) cot(this, x, y(x, z), z, r);
    for (let i = 0; i < 7; i++) for (let k = 0; k < 2; k++) { const x = -17 - k * 1.4, z = 22 - i * 1.5, h = y(x, z), t = i === 4; if (have('cadeiraPlastico')) { const q = Math.sin(i * 7.3 + k * 4.1); ground(this, ['cadeiraPlastico', x + q * 0.12, t ? 0.3 : 0, z + q * 0.1, Math.PI / 2 + q * 0.35 + (t ? 1 : 0), 1, t ? -1.6 : 0]); continue; } this.box(this.chair, x, h + (t ? 0.1 : 0.42), z, 0.42, 0.05, 0.42); if (!t) this.box(this.chair, x - 0.2, h + 0.45, z, 0.04, 0.45, 0.42); for (const a of [-0.18, 0.18]) for (const b of [-0.18, 0.18]) this.box('ferro', x + a, h, z + b, 0.03, 0.42, 0.03); }
    this.block(-17.7, 17.5, 2, 9.6);
    ward(this, -26.6, 13.4, 0.1); ward(this, 22.4, 10.2, Math.PI);
    for (const [x, z, r] of [[-20.6, 21, 2.6], [-20.4, 19.4, 2.2], [-20.8, 17.9, 2.9], [18.4, 6.4, -2]] as const) stand(this, 'cadeiraRodas', x, z, r, 0.55, 0.75);
    ground(this, ['cadeiraRodas', -12.4, 0.27, 13, 1, 1, 0, 1.5], ['extintor', -23.6, 0, 22.4, 0]);
    adrift(this, ['mascaras', -13, 23.6, -0.03, 1], ['mascaras', -11.2, 19, -0.03, 2], ['bolsa', -10.9, 14.3, -0.06, 1, 1.4], ['mala', -9.4, 20.8, -0.14, 0.6], ['mala', -13.6, 9.4, 0.02, 2, 1.45], ['jerrican', -20.9, 5.3, 0.02, 1, 1.45], ['jerrican', -6.6, 27, 0.02, 2, 1.5], ['cartao', -5.2, 34, -0.2, 0.7], ['cartao', 9.8, 21, -0.24, 2], ['cartaoRaso', 4.6, 38, 0.004, 1], ['cartaoRaso', -8.4, 5.2, 0.004, 2.3], ['saco', 7.4, 40.5, -0.1, 1], ['saco', 8, 40.9, -0.12, 2.6], ['saco', 16.8, 25, -0.1, 0.4], ['cone', 5.8, 43, 0.1, 1, 1.5], ['palete', -3.2, 28.4, -0.14, 0.5], ['palete', 12.6, 9.4, -0.15, 1.8], ['laranjas', 11.2, 32, -0.1, 1]);
    stand(this, 'gerador', -23.2, 4.4, 0.4, 0.75, 0.6); stand(this, 'holofote', -22.8, 7.4, 0.6, 0.6, 0.6); stand(this, 'holofote', 18.6, 17, -2.4, 0.6, 0.6);
    for (const [x, z, r] of [[-5.6, 46.4, 0.1], [5.4, 46.9, -0.15], [7.8, 45.8, -0.4]] as const) stand(this, 'barreira', x, z, r, 1.85, 0.5);
    ground(this, ['cone', -3.4, 0, 45, 0], ['cone', 3.1, 0.17, 44.4, 1, 1, 1.5], ['cone', 1.6, 0, 42.6, 0], ['cone', -2.2, 0, 41, 0]);
    heap(this, 26.8, 20.4, -Math.PI / 2, 8); heap(this, -30.6, 26, Math.PI / 2, 7);
    if (have('secretaria')) { stand(this, 'secretaria', -26, 2, 0, 2, 0.95); const h = y(-26, 2) + 0.77; lay(this, ['radioTx', -26.5, h, 1.9, 0.2], ['caixaMed', -25.4, h, 2, -0.3], ['caderno', -25.9, h, 2.2, 0.1], ['banquinho', -26, y(-26, 1), 0.9, 0.4]); } else this.solid('madeira', -26, y(-26, 2), 2, 1.8, 0.8, 0.8, 0, '#a98b62');
    this.sign('TRIAGEM', -26, y(-26, 4) + 2.35, 4.6, 2.6, 0.5, 0, '#1d5b3a');
    this.sign('AGUARDE A SUA VEZ', -18, y(-18, 24) + 1.5, 24, 1.8, 0.4, 0, '#ece7d6', '#28241c');
    for (const [a, b] of [[[-12, 30], [12, 32]], [[-14, 6], [-14, 25]], [[14, -8], [15, 12]]]) { this.tape([a[0], y(a[0], a[1]) + 1.05, a[1]], [b[0], y(b[0], b[1]) + 1.05, b[1]]); for (const q of [a, b]) this.cyl('ferro', q[0], y(q[0], q[1]), q[1], 0.05, 1.2, '#c9a21c'); }
    for (const [x, z, r] of [[-9.8, 24.4, 0.4], [12.8, 0.6, -1.3]] as const) stand(this, 'bancoRua', x, z, r, 2.4, 0.6); stand(this, 'compressor', -23.4, 0.2, 0.8, 0.6, 1.6); stand(this, 'caixaAzul', 20.2, 18.4, 0.3, 0.6, 0.63); stand(this, 'caixaAzul', 20.9, 18, 1.2, 0.6, 0.63); ground(this, ['botija', -24.2, 0, 5.4, 1], ['botija', -24.6, 0, 5.1, 2], ['carrinhoMao', -21.2, 0, 1.2, 2.2], ['projetor', 6.8, 0, 48.6, 3], ['caixaMed', 21.2, 0, 11.9, 0.4]);
    crate(this, -10, y(-10, 36), 36, 0.9, 0.2); crate(this, 13, y(13, 28), 28, 0.8, 0.6); crate(this, -8, y(-8, -52), -52, 0.9, 1);
    // projetores caídos a varrer a praça
    for (const [x, z, s] of [[10, 36, 1], [-9, 2, -1]]) {
      this.bar('ferro', [x, y(x, z) + 0.1, z], [x + s * 2.4, y(x, z) + 0.35, z - 0.6], 0.05, '#c9a21c');
      this.box(this.glow('#fff0cc', 5), x + s * 2.5, y(x, z) + 0.2, z - 0.6, 0.5, 0.4, 0.3, 0.3); this.glare(x + s * 2.5, y(x, z) + 0.6, z - 0.7, '#ffe6b4', 3, 0.6);
      const l = new THREE.SpotLight('#ffe6b4', 260, 60, 0.42, 0.6, 1.6); l.position.set(x + s * 2.5, y(x, z) + 0.6, z - 0.6); this.world.add(l, l.target);
      this.tick((_, t) => l.target.position.set(l.position.x + Math.sin(t * 0.3 * s + z) * 16 - s * 12, 4.6, l.position.z - 18));
    }
    this.lamp(-26, y(-26, 3) + 2.1, 3, '#ffcf8a', 12, 12); this.glare(-26, y(-26, 3) + 2.1, 3, '#ffcf8a', 2.6, 0.5);
    // um projetor do exército ficou aceso do outro lado do Arco: é para lá que se vai
    { const h = y(dx, dz - 24), s = new THREE.SpotLight('#cfe4ff', 560, 120, 0.2, 0.5, 1.35); s.position.set(dx + 0.6, h + 5.4, dz - 23); s.target.position.set(dx - 1.6, 3, dz + 34); this.world.add(s, s.target);
      for (const e of [-1, 1]) { this.bar('ferro', [dx + 0.6 + e * 0.9, h, dz - 23.4], [dx + 0.6, h + 5.2, dz - 23.2], 0.05, '#2a2c2c'); this.box(this.glow('#e6f0ff', 6), dx + 0.6 + e * 0.32, h + 5.2, dz - 23.1, 0.5, 0.42, 0.2); }
      this.glare(dx + 0.6, h + 5.4, dz - 22.6, '#cfe4ff', 9, 0.85); this.shaft([dx + 0.6, h + 5.4, dz - 22.6], [dx - 1.6, 5.4, dz + 40], 0.7, 7.5, '#a9c4dc', 0.2); }
    this.wild(dx, dz);
    // lume aceso junto às arcadas, dos dois lados do Arco
    braziers(this, [dx - 13, dx + 13, dx - 30, dx + 30].map((x) => [x, Math.max(y(x, dz + 9), this.water) - 0.02, dz + 9]), 130, 34);
    this.street(dx, dz);
    this.key = new THREE.Group();
    this.box('latao', 0, 0, 0, 0.05, 0.02, 0.2, 0, null, this.key); this.add('latao', new THREE.TorusGeometry(0.06, 0.014, 6, 14).rotateX(Math.PI / 2).translate(0, 0.01, -0.14), null, this.key);
    this.key.position.set(dx - 4.4, y(dx - 4.4, dz - 26) + 0.85, dz - 26);
    this.world.add(this.key);
    const flash = nightSky(this, { k: 1.5, top: '#131f27', hor: '#34474f' });
    rain(this);
    this.hemi('#6b8c94', '#2a322e', 1.5);
    this.sea(0, -18, 150, 150, { mirror: true, colour: '#0d1715' });
    // o relâmpago vem do rio: a sombra do cavalo cai na fachada norte
    this.lightning([-0.12, 0.32, 1], 4.2, 6, flash);
  }
  private readonly chair = this.paint('#2f5f8a', 0.6);
  /** a praça que a Convergência tomou: raízes, hera, micélio, cabos, o 28 atravessado */
  private wild(dx: number, dz: number): void {
    const y = (x: number, z: number) => this.floor(x, z), F = dz + 6.5;
    for (const [i, q] of ([
      [[-16, 30], [-9, 27], [-3, 24], [3, 27], [9, 23], [17, 25]], [[-14, 2], [-8, -3], [-1, -1], [5, -6], [12, -5], [20, -10]], [[-20, -22], [-12, -19], [-5, -24], [1, -20], [6, -24]],
      [[-13, -62], [-8, -57], [-2, -60], [4, -55], [12, -58], [18, -54]], [[dx - 9, F + 2], [-7, -72], [-3, -66], [-4, -58], [-9, -50]], [[dx + 9, F + 2], [8, -74], [5, -68], [9, -61], [16, -57]], [[-3, F + 3], [-1, -76], [2, -70], [0, -63]],
    ] as Array<Array<[number, number]>>).entries()) root(this, q.map(([x, z], k) => [x, y(x, z) + (k % 2 ? 0.24 : 0.02), z]), i < 3 ? 0.42 : 0.3, 20 + i);
    for (const [x, z, k] of [[3, 25, 3], [-4, -2, 3], [-6, -22, 2.6], [2, -57, 3.4], [-5, -66, 3], [8, -66, 3], [0, -74, 2.6]]) cobbles(this, x, y(x, z), z, k, 60);
    // colunas do Arco: hera até acima, cogumelos em prateleira
    const caps: Spray[] = [];
    for (const [i, c] of [-8.9, -5.6, 5.6, 8.9].entries()) for (const f of [1, -1]) {
      const z = dz + f * 7.25, b = y(dx + c, z);
      // a coluna da seta fica limpa em baixo
      const up = c === 5.6 && f > 0 ? 3.2 : 0.2;
      hera(this, dx + c, b + up, z + f * 0.8, f > 0 ? 0 : Math.PI, 1.9, 13.2 - up, 90, 50 + i * 3 + f);
      for (const e of [-1, 1]) hera(this, dx + c + e * 0.7, b + 0.2, z, e * Math.PI / 2, 1.5, 9, 34, 70 + i * 3 + f + e);
      for (let k = 0; k < 8; k++) { const a = (k * 2.4) % 6.283; caps.push([dx + c + Math.sin(a) * 0.62, b + 2.6 + k * 0.95, z + Math.cos(a) * 0.62, 0, a, 0, 1.3 + (k % 3) * 0.6]); }
    }
    // a água escorre pela pedra e escurece-a, sem contorno
    this.decal(drawn(256, 512, (g) => { const R = seeded(12); for (let i = 0; i < 260; i++) { const u = (R() + R() + R()) / 3, x = 12 + u * 232, w = 5 + R() * 20, a = 0.05 + R() * 0.12, h0 = R() * 60, h1 = 300 + R() * 210, q = g.createLinearGradient(0, h0, 0, h1), k = `rgba(24,24,20,${a})`; q.addColorStop(0, 'rgba(24,24,20,0)'); q.addColorStop(0.3, k); q.addColorStop(0.7, k); q.addColorStop(1, 'rgba(24,24,20,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, (h0 + h1) / 2, w / 2, (h1 - h0) / 2, 0, 0, 7); g.fill(); } }), dx + 5.6, y(dx + 5.6, dz + 8) + 1.75, dz + 8.12, 1.66, 3.3, 0, 0);
    this.chalk('seta', dx + 5.6, y(dx + 5.6, dz + 8) + 1.6, dz + 8.14, 0, 1.05); // ainda húmida, do lado de quem chega
    many(this, 'cogumelo', 'hi', caps);
    hera(this, dx, y(dx, F) + 9.4, F + 0.12, 0, 18, 6.5, 170, 91, undefined, (u, v) => Math.hypot(u, v + 0.8) < 5.4); for (const e of [-1, 1]) hera(this, dx + e * 4.05, y(dx, dz) + 0.1, dz, -e * Math.PI / 2, 12, 7.5, 130, 95 + e);
    // fachadas norte, de cada lado do Arco
    for (const e of [-1, 1]) for (const [x, w, h, n] of [[17, 12, 11, 170], [31, 14, 8, 130]]) hera(this, dx + e * x, y(dx + e * x, F), F - 0.9, 0, w, h, n, 100 + x + e, undefined, (u, v) => { const q = ((((u + w / 2) % 4.4) + 4.4) % 4.4) - 2.2; return v < 5.6 && Math.abs(q) < 1.5; });
    // micélio cor de laranja a subir
    for (const [x, z] of [[dx - 6.5, F + 1.6], [dx + 7.4, F + 1.7], [dx + 4.3, dz + 3], [-15, F + 1], [16, F + 0.8]]) this.growth(x, y(x, z), z, 1.1, 34, Math.round(x * 3 + 60));
    for (const [x, z, t] of [[-7, 34, 0.02], [8, -14, 0.14], [-11, -44, -0.1], [13, -70, 0.05], [-13, -76, -0.22]]) { put(this, 'candeeiro', 'hi', x, y(x, z), z, 0, 1.15, 0, t); this.round(x, z, 0.25); }
    for (const [x, z, k] of [[-4, 33, 0], [6, -9, 1], [-7, -36, 2], [4, -47, 0], [-3, -70, 1], [7, -78, 2]]) put(this, 'ramos', `r${k}`, x, y(x, z) + 0.05, z, x * 1.7, 1.5);
    // o 28
    // o 28 ainda tem corrente: uma lâmpada lá dentro e o farol, a falhar
    const car = tram(this, 10.5, y(10, -36) - 0.42, -36, 0.7 + Math.PI), inn = this.lamp(0, 2.1, 0.4, '#ffb45a', 26, 13, car), eye = this.glare(0, 1.25, 4.35, '#ffd9a0', 3.4, 0.75, car), fr = new THREE.SpotLight('#ffd9a0', 190, 34, 0.42, 0.75, 1.6);
    fr.position.set(0, 1.3, 4.3); fr.target.position.set(0, 0.2, 14); car.add(fr, fr.target);
    this.tick((_, t) => { const k = Math.sin(t * 13) * Math.sin(t * 3.1) * Math.sin(t * 0.7) > 0.32 ? 0.25 : 1; inn.intensity = 26 * k; fr.intensity = 190 * k; if (eye) (eye.material as THREE.SpriteMaterial).opacity = 0.75 * k; });
    this.bar('ferro', [8.2, y(8, -39) + 0.2, -39.2], [this.rag.x, y(8, -39) + 1.35, this.rag.z], 0.03, '#7a4a2c');
    const cloth = this.paint('#e0b81c', 0.6), g = new THREE.PlaneGeometry(0.62, 0.075, 10, 1), q = g.attributes.position;
    this.strip.add(new THREE.Mesh(g, cloth)); this.strip.position.set(this.rag.x - 0.3, y(8, -39) + 1.3, this.rag.z); this.world.add(this.strip);
    this.tick((_, t) => { for (let i = 0; i < q.count; i++) { const u = 0.31 - q.getX(i); q.setZ(i, Math.sin(u * 14 - t * 9) * 0.07 * u * 2); } q.needsUpdate = true; });
    // catenária caída, ainda com corrente
    const wire = this.paint('#0d0e0f', 0.5);
    for (const l of [[[13, 9, -20], [11, 4.6, -30], [6, 4.4, -34], [-2, 4.35, -31], [-12, 4.5, -36]], [[-14, 8.4, -44], [-9, 5, -48], [-3, 4.5, -50], [3, 4.5, -47]], [[dx + 10, 15, F], [9, 7, -76], [4, 4.7, -73], [-1, 4.6, -75]]] as Array<Array<[number, number, number]>>) this.add(wire, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map((k) => new THREE.Vector3(...k))), 40, 0.024, 5));
    const spark = this.lamp(-12, 4.9, -36, '#a8d0ff', 0, 12); let next = 2;
    this.tick((dt) => { spark.intensity = Math.max(0, spark.intensity - dt * 160); if ((next -= dt) < 0) { next = 0.3 + Math.random() * 3.4; spark.intensity = 34; this.host.sparks(-12, 4.6, -36, 14, '#cfe6ff', 3); if (Math.hypot(this.player.x + 12, this.player.z + 36) < 26) storyAudio.sizzle(0.35); } });
  }
  /** para lá do Arco: posto de socorro, barricada e a porta da Sala do Relógio */
  private street(dx: number, dz: number): void {
    const y = (x: number, z: number) => this.floor(x, z), N = dz - 6.5, x = dx + 7.25;
    this.box('madeira', x, y(x, N) - 0.05, N - 0.12, 1.4, 2.5, 0.14, 0, '#4d6a50');
    for (const e of [-1, 1]) this.box('lioz', x + e * 0.76, y(x, N) - 0.05, N - 0.14, 0.14, 2.7, 0.26);
    this.box('lioz', x, y(x, N) + 2.5, N - 0.14, 1.66, 0.2, 0.28);
    this.sign('SALA DO RELÓGIO', x, y(x, N) + 2.95, N - 0.2, 1.5, 0.28, Math.PI, '#e7dfc9', '#28241c');
    this.lamp(x, y(x, N) + 3.3, N - 1.2, '#ffcf8a', 9, 10);
    const h = dz - 26; if (have('secretaria')) { const q = y(dx - 4.4, h); stand(this, 'secretaria', dx - 4.4, h, 0, 2, 0.95); lay(this, ['caixaMed', dx - 5, q + 0.77, h, 0.3], ['socorros', dx - 3.7, q + 0.77, h - 0.1, -0.2], ['caderno', dx - 4, q + 0.77, h + 0.25, 0.2], ['banquinho', dx - 4.6, q, h - 0.95, 1], ['botija', dx - 5.8, q, h - 0.3, 1]); } else this.solid('madeira', dx - 4.4, y(dx - 4.4, h), h, 1.8, 0.8, 0.8, 0, '#a98b62'); this.lamp(dx - 4.4, y(dx, h) + 2.1, h, '#ffcf8a', 10, 11);
    this.sign('POSTO DE SOCORRO', dx - 4.4, y(dx, h) + 2.3, h - 0.5, 1.9, 0.36, 0, '#1d5b3a');
    for (const e of [-1, 1]) this.bar('ferro', [dx - 4.4 + e * 0.95, y(dx, h), h - 0.5], [dx - 4.4 + e * 0.95, y(dx, h) + 2.5, h - 0.5], 0.03, '#c4c8c4');
    // barricadas nos cruzamentos e a meio da rua
    for (const e of [-1, 1]) { for (let i = 0; i < 6; i++) taipal(this, dx + e * 24, y(dx, N) - 0.2, N - 1 - i * 3.3, 3.3, 4.6, Math.PI / 2, i % 2 ? '#8c9490' : '#7d8682'); this.seg(dx + e * 23.6, N + 6, dx + e * 23.6, N - 22); }
    for (let i = -5; i <= 5; i++) taipal(this, dx + i * 3.3, y(dx, N - 42) - 0.2, N - 42, 3.3, 4.8, 0, i % 2 ? '#8c9490' : '#7d8682');
    this.seg(dx - 24, N - 41.6, dx + 24, N - 41.6); bags(this, dx + 3, y(dx, N - 40), N - 40.4, 6, 4);
  }
  floor(x: number, z: number): number { return this.town ? this.town.floor(x, z) : 4; }
  protected *play(): Script {
    const T = 'TOMÁS', [dx, dz] = this.door, col = { x: dx + 5.6, z: dz + 10 }, rig = this.host.mine();
    this.host.arm(['pistol', 'axe'], { pistol: [7, 21] });
    if (rig) rig.tape.visible = false;
    yield 2;
    this.goalSpot = { x: 0, z: 30 };
    yield () => this.player.z < 34;
    // ninguém lhe mexeu: o rádio do peito acorda numa frequência antiga
    storyAudio.static(1.4); if (rig?.radio) this.host.sparks(this.player.x, this.player.y + 1.35, this.player.z, 2, '#ff5a3a', 0.4);
    this.say('INÊS, NO RÁDIO', '...três oito, sete um, dois... norte. Nove, zero oito... quatro zero... oeste.', 5.4);
    yield 5.6;
    storyAudio.static(0.8);
    this.say('INÊS, NO RÁDIO', '...o Carmo. Repito: junto ao Carmo, a parede da... três oito, sete um...', 4.6);
    yield 4.4;
    storyAudio.dead();
    // a fita no ferro do elétrico
    let got = false;
    const tie = () => { got = true; this.strip.visible = false; storyAudio.creak(0.3); if (rig) rig.tape.visible = true; };
    this.offer({ x: this.rag.x - 0.8, z: this.rag.z - 0.6 }, 'Atar a fita à mochila', tie, { r: 2.6, hold: 0.8, when: () => !got });
    this.goalSpot = { x: this.rag.x - 0.8, z: this.rag.z - 0.6 };
    yield () => got || this.player.z < dz + 18;
    this.goalSpot = col;
    yield () => Math.hypot(this.player.x - dx, this.player.z - (dz + 12)) < 9;
    if (!got) tie();
    // mais dois centímetros sobre a calçada; as estacas de 1755 a ranger
    const from = this.water; let k = 0; this.tick((dt) => { if (k < 1) { k = Math.min(1, k + dt / 4); this.water = from + k * 0.02; } });
    storyAudio.creak(1.4); this.host.shake(0.25);
    const p = this.player, h = this.floor(p.x, p.z);
    yield* this.film({ from: [p.x - 1.5, h + 0.42, p.z - 2.6], to: [p.x - 1.2, h + 0.36, p.z - 2.1], look: [p.x + 0.6, h + 0.7, p.z + 6], lookTo: [p.x + 0.8, h + 0.5, p.z + 9], time: 4.4, fov: 44 });
    storyAudio.creak(0.8);
    yield* this.reach({ x: dx, z: dz - 9 }, 3);
    this.banner = '04:17'; storyAudio.toll();
    yield 5;
    this.banner = null; this.clean = false;
    this.spawnPickup('t1', 'ammo_pistol', 'balas de pistola', dx + 5, dz - 20); this.spawnPickup('t2', 'medkit', 'estojo médico', dx - 5.6, dz - 29); this.spawnPickup('t3', 'ammo_pistol', 'balas de pistola', dx + 2, dz - 38);
    for (const [x, z] of [[dx - 3, dz - 40], [dx + 5, dz - 34]]) this.foe('runner', x, z, true);
    const at = { x: dx + 7.25, z: dz - 9.4 }, hook = this.nav.snap(dx - 4.4, dz - 24.6, 0.5);
    this.say(T, 'Sala do Relógio. Se há vista para tudo, é dali.');
    yield* this.use(hook, 'Tirar a chave do gancho', { r: 2.2, goal: 'Procurar a chave do Arco no posto de socorro' });
    this.key.visible = false; storyAudio.clank(0.4);
    this.strike(1);
    yield 1.2;
    for (const [x, z] of [[dx - 16, dz - 12], [dx + 16, dz - 14], [dx + 2, dz - 44], [dx - 6, dz - 42]]) this.foe('runner', x, z, true);
    this.foe('spitter', dx + 1, dz + 2, true);
    yield* this.use(at, 'Abrir a porta do Arco', { r: 2.2, hold: 1.4, goal: 'Voltar à porta do Arco' });
    storyAudio.clank(1.2);
    this.cut('tranca');
  }
}
