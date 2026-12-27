/**
 * Número de luzes pontuais sempre igual. O Three escreve-o dentro de cada material: uma lâmpada que se acende ou se
 * apaga a meio do jogo obrigava a recompilar tudo o que está à vista, e a imagem parava. Aqui há um número fixo de
 * vagas: as lâmpadas a mais (as que menos alumiam o jogador) ficam de fora, as vagas livres levam luzes sem brilho.
 */
import * as THREE from 'three';

const OFF = 31;
/** quanto uma lâmpada pesa no sítio onde se está; quem já está acesa leva vantagem, para não haver trocas a piscar */
export function weight(intensity: number, reach: number, d: number, on: boolean): number {
  if (intensity <= 0.001) return 0;
  const fall = reach > 0 ? Math.max(0, 1 - (d / (reach + 6)) ** 2) : 1;
  return (intensity * (0.001 + fall) * (on ? 1.3 : 1)) / (1 + d * d * 0.12);
}
export class LightSlots {
  private readonly spare: THREE.PointLight[] = []; private readonly list: Array<{ l: THREE.PointLight; w: number }> = [];
  private readonly at = new THREE.Vector3();
  constructor(readonly slots: number) { for (let i = 0; i < slots; i++) { const l = new THREE.PointLight('#000000', 0, 1); l.userData.vaga = true; l.position.set(0, -500, 0); this.spare.push(l); } }
  /** antes de cada imagem; `eye` é o jogador */
  settle(scene: THREE.Scene, eye: THREE.Vector3): void {
    if (this.spare[0] && this.spare[0].parent !== scene) scene.add(...this.spare);
    const q = this.list; q.length = 0;
    scene.traverseVisible((o) => {
      const l = o as THREE.PointLight; if (!l.isPointLight || l.userData.vaga) return;
      this.at.setFromMatrixPosition(l.matrixWorld);
      q.push({ l, w: weight(l.intensity, l.distance, this.at.distanceTo(eye), !l.layers.isEnabled(OFF)) });
    });
    if (q.length > this.slots) q.sort((a, b) => b.w - a.w);
    // fora das camadas da câmara a luz não conta, sem mexer no `visible`, que é do guião
    q.forEach(({ l }, i) => l.layers.set(i < this.slots ? 0 : OFF));
    this.spare.forEach((l, i) => { l.visible = i < this.slots - q.length; });
  }
}
