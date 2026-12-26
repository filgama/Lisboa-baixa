/** Material clínico do hospital: encostado às paredes, com as passagens livres. */
import type * as THREE from 'three';
import { Spread, peca, type PecaId, type Spot } from '../../ue5/models/pecas';
import type { ObstacleBox } from '../gameRules';

const H = Math.PI / 2;
/** com corpo: última parte é a caixa de colisão, largura por fundo */
const SOLID: Array<[PecaId, Spot, number, number]> = [
  ['maquina', [-3.1, 0, 5.4, H], 0.8, 0.95], ['cadeiraRodas', [-2.6, 0, 3.4, 1.1], 0.8, 0.8], ['carro', [3.05, 0, -2.2, -H], 0.8, 0.95], ['cadeiraRodas', [2.8, 0, -18.4, -2.2], 0.8, 0.8],
  // enfermaria: camas a norte, posto de enfermagem a sul
  ['biombo', [9.25, 0, -7.1, H], 0.4, 2.6], ['carro', [4.35, 0, -7.4, H], 0.8, 0.95], ['cama', [12.35, 0, -10.2, H], 1.05, 2.35], ['cadeiraRodas', [4.6, 0, -13.9, 0.7], 0.8, 0.8], ['biombo', [6.6, 0, -15, 0], 2.8, 0.5], ['holofote', [5.1, 0, -5.95, 0.2], 0.6, 0.6],
  // farmácia
  ['carro', [-3.9, 0, -25, H], 0.8, 0.95], ['caixote', [3.8, 0, -29.5, 0.15], 1.05, 1.05], ['caixote', [3.7, 0, -23.2, -0.2, 0.8], 0.9, 0.9],
  // sala do gerador
  ['gerador', [-12.3, 0, 0.9, H], 0.7, 0.8], ['palete', [-5.2, 0, 1.9, 0], 1.25, 0.85], ['holofote', [-11.9, 0, -5.4, 0.8], 0.6, 0.6],
];
const LOOSE: Array<[PecaId, ...Spot[]]> = [
  ['mangueira', [3.44, 0.75, -0.6, -H], [-3.44, 0.75, -9.4, H]], ['extintor', [3.4, 0, 0.3, -H], [-3.4, 0, -8.6, H], [-12.9, 0, -0.5, H], [4.2, 0, -22.45, Math.PI]], ['armarioSocorros', [3.46, 1.35, 4.6, -H], [12.95, 1.35, -7.6, -H]], ['quadro', [-12.98, 1.3, -2.4, H, 1.8]],
  ['aplique', [3.5, 2.5, -7, -H], [-3.5, 2.5, 1.8, H]],
  // posto de enfermagem
  ['estetoscopio', [10.4, 1, -12.4, 0.5]], ['frasco', [11.5, 1, -12.8], [11.62, 1, -12.72, 1], [11.4, 1, -12.68, 2]], ['ligaduras', [10, 1, -12.8, 0.4, 1.5]], ['ligadura', [10.18, 1, -12.6, 1, 1.4], [6.4, 0, -9.6, 1], [-1.4, 0, 1.2, 2]], ['mascaras', [11.1, 1, -12.35, 0.7], [5.9, 0, -10.8, 1], [1.2, 0, -5.2, 2], [-0.6, 0, -17, 0.4]], ['seringa', [10.75, 1, -12.75, 0.8], [6.9, 0, -9.1, 2], [2.2, 0, 0.9, 1]],
  ['socorros', [7.4, 0.62, -6.6, 0.3], [-3.6, 0, -27.8, H]], ['respirador', [11.15, 0.62, -7.7, 0.4], [-6.2, 0, -4.8, 1]], ['bolsa', [2.15, 0.62, 2.7, 1.2, 1.3], [-4.9, 0.21, 1.7, 0.4, 1.4]],
  ['saco', [3.1, 0, 7.2], [2.75, 0, 7.6, 1, 1.2], [3.15, 0, 7.9, 2, 1.1], [2.9, 0.2, 7.5, 3, 1], [-12.5, 0, -4.4, 1], [-12.3, 0, -3.9, 2, 1.2]], ['cartao', [-5.2, 0.21, 2, 0.1, 0.8], [3.75, 0.65, -23.2, 0.4, 0.6], [2.4, 0, -29.6, 0.3]], ['cartaoRaso', [-6.4, 0.004, 0.9, 1], [2.1, 0.004, -28.6, 2]],
  ['jerrican', [-11.6, 0, 1.6, 0.5], [-11.35, 0, 1.75, 1.4], [-7, 0, 0.3, 2]], ['pneu', [-12.8, 0, 1.9, H - 0.2, 1, -0.18]], ['mala', [-2.9, 0, 8.6, 1.4], [2.6, 0.135, -13.2, 0.7, 1, 1.45]], ['cadeiraRodas', [-1.6, 0.27, -19.6, 0.8, 1, 0, 1.5]], ['cone', [-6.2, 0, -5.6], [-5.6, 0.17, -5.2, 1, 1, 1.5]],
];
export function dressHospital(scene: THREE.Object3D, obstacles: ObstacleBox[], soft: boolean): Spread {
  const s = new Spread(scene, soft);
  if (!peca('cama')) return s;
  for (const [id, at, w, d] of SOLID) { s.add(id, at); obstacles.push({ minX: at[0] - w / 2, maxX: at[0] + w / 2, minZ: at[2] - d / 2, maxZ: at[2] + d / 2 }); }
  for (const [id, ...l] of LOOSE) s.add(id, ...l);
  return s;
}
