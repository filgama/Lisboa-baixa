/** Ecrã de título: o nome gravado no lioz, com a água a cobri-lo. */
import { Place, type PlaceCtx, type Script } from '../place';
import { drawn } from '../textures';

export class Titulo extends Place {
  spawn = { x: 0, z: 60, yaw: 0 };
  constructor(c: PlaceCtx) {
    super(c);
    this.fog = ['#070c0e', 0.05];
    this.ambient = 0.5;
    this.water = 0;
    for (let i = 0; i < 7; i++) this.box('lioz', 0, -1.1 + i * 0.2 - 0.9, 1.6 - i * 0.42, 14, 0.9, 0.5);
    this.box('lioz', 0, -1, -2.2, 14, 5, 0.6);
    this.decal(drawn(2048, 512, (g, w, h) => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const [dx, dy, c] of [[3, 4, 'rgba(255,248,226,.5)'], [-3, -4, 'rgba(10,8,5,.75)'], [0, 0, 'rgba(38,31,22,.92)']] as Array<[number, number, string]>) { g.fillStyle = c; g.font = '236px Marcellus, serif'; g.fillText('PREIA-MAR', w / 2 + dx, h * 0.45 + dy); }
    }), -2.7, 1.55, -1.88, 4.7, 1.18);
    this.sea(0, 2, 60, 60, { mirror: true });
    this.clock(-4.5, 2.75, -1.86, 0, 0.27);
    this.lamp(-3.2, 2.2, 1.4, '#ffc487', 9, 12);
    this.lamp(3, 1.4, 2.6, '#7fb0a8', 5, 10);
    this.hemi('#5b7a80', '#121a18', 0.5);
    this.lightning([0.4, 0.8, 1], 3, 9);
    this.tick((_, t) => { this.water = 0.62 + Math.sin(t * 0.16) * 0.42; });
  }
  protected *play(): Script {
    for (;;) yield* this.film({ from: [-0.6, 1.75, 4.4], to: [0.5, 1.6, 4.2], look: [-0.15, 1.35, -2], lookTo: [0.1, 1.3, -2], time: 26, fov: 48 });
  }
  floor(): number { return -20; }
}
