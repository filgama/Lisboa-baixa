/** Ecrã de título: o Cais das Colunas visto do rio, à chuva, com a maré a subir os degraus. */
import type { PlaceCtx, Script } from '../place';
import { Cais } from './cais';

export class Titulo extends Cais {
  private up = false;
  constructor(c: PlaceCtx) {
    super(c);
    this.spawn = { x: 0, z: 60, yaw: 0 };
    this.boat.visible = false;
    // um candeeiro ainda aceso no cais, e o projetor da praça por trás das colunas
    const lit = this.lamp(9.4, 6.3, 1.8, '#ffb45e', 60, 24); this.glare(9.4, 6.15, 1.5, '#ffb45e', 5, 0.7);
    this.lamp(1.5, 5.6, 8.2, '#a9cbd2', 34, 20); this.glare(1, 4.6, -40, '#8fb4c4', 46, 0.42); this.shaft([4, 3, -60], [-14, 60, -90], 1.5, 12, '#a8c8d8', 0.2);
    const reflex = this.lamp(-7.6, 3.4, 15.4, '#ffb45e', 5, 9);
    this.tick((_, t) => { const k = Math.sin(t * 31) * Math.sin(t * 2.3) > 0.86 ? 0.35 : 1; lit.intensity = 60 * k; reflex.intensity = 5 * k; });
    this.up = true;
    this.tick((_, t) => { this.water = 0.5 + Math.sin(t * 0.12) * 0.45 + Math.sin(t * 0.72) * 0.07; });
  }
  protected *play(): Script {
    for (;;) yield* this.film({ from: [-3.6, 2.5, 25.5], to: [-1.4, 2.3, 24.2], look: [-7.6, 4.1, 6], lookTo: [-6.8, 4.1, 6], time: 40, fov: 52 });
  }
  /** não há ninguém no título: a personagem fica fora de vista */
  floor(x: number, z: number): number { return this.up ? -20 : super.floor(x, z); }
}
