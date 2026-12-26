/** O que cada lugar tem pousado, encostado ou caído: objetos digitalizados e a forma como entram nas colisões. */
import { peca, pecaMesh, type PecaId } from '../../ue5/models/pecas';
import * as THREE from 'three';
import type { Place } from '../place';

type Bit = readonly [id: PecaId, x: number, y: number, z: number, ry?: number, s?: number, rx?: number, rz?: number];
/** só para ver: coisas pequenas, em cima de móveis ou rente às paredes */
export function lay(p: Place, ...bits: Bit[]): void { for (const [id, ...at] of bits) p.pecas.add(id, at); }
/** com o chão do lugar por baixo; `y` passa a ser a altura acima dele */
export function ground(p: Place, ...bits: Bit[]): void { for (const [id, x, y, z, ...r] of bits) p.pecas.add(id, [x, p.floor(x, z) + y, z, ...r]); }
/** pousado no chão e com corpo: `w` por `d` antes de rodar */
export function stand(p: Place, id: PecaId, x: number, z: number, ry: number, w: number, d: number, s = 1): void { p.pecas.add(id, [x, p.floor(x, z), z, ry, s]); p.block(x, z, w, d, ry); }
/** encostado a uma parede ou num piso conhecido; o corpo vem das medidas reais da peça */
const BODY: Partial<Record<PecaId, readonly [number, number]>> = { sofa: [2.73, 0.92], poltrona: [0.85, 0.77], louceiro: [2.02, 0.67], comoda: [1.2, 0.58], consola: [1.54, 0.59], relogioPe: [0.63, 0.43], estante: [1.37, 0.58], painel: [1.29, 0.38], secretaria: [2, 0.95], mesaPe: [0.38, 0.38], camaFerro: [0.9, 2], camaTalha: [1.49, 2.04], divaCama: [1.97, 0.85], armario: [1.72, 1.12], bau: [0.53, 1.17], arCond: [0.8, 0.37], carroCoberto: [1.79, 4.38], blocoBetao: [1.57, 0.44], lixoLata: [0.7, 0.55], bidao: [0.56, 0.56], bidaoAzul: [0.49, 0.49], barrilFogo: [0.59, 0.59], armarioRua: [0.52, 0.43], escadote: [0.96, 0.5], bancoTabua: [1.17, 0.5], carrinho: [1.6, 1.1], cadeiraPlastico: [0.6, 0.6], mesaEsplanada: [0.69, 0.69], estanteMetal: [0.92, 0.6], caixaMilitar: [0.82, 0.54], pipa: [0.74, 0.74], bancoRua: [2.4, 0.6], projetor: [0.65, 0.3], botija: [0.34, 0.34], arcaFerr: [0.7, 0.4], compressor: [0.6, 1.68], ardosia: [0.92, 0.76], floreira: [0.91, 0.41], caixaAzul: [0.6, 0.63], carrinhoMao: [0.59, 0.69], baloico: [0.71, 0.83], banquinho: [0.36, 0.36] };
export function put(p: Place, id: PecaId, x: number, y: number, z: number, ry = 0, s = 1): void { p.pecas.add(id, [x, y, z, ry, s]); const b = BODY[id]; if (b) p.block(x, z, b[0] * s, b[1] * s, ry); }
/** nulo nos testes, onde não há modelos: quem chama desenha a forma antiga */
export const have = (id: PecaId): boolean => peca(id) !== null;

/** o que a água levanta: sacos, bidões, caixas e malas à deriva, com a linha de água onde o peso manda */
export function adrift(p: Place, ...bits: Array<readonly [id: PecaId, x: number, z: number, lift?: number, ry?: number, rx?: number]>): void {
  for (const [id, x, z, lift = -0.1, ry = 0, rx = 0] of bits) { const m = pecaMesh(id); if (!m) continue; m.rotation.set(rx, 0, 0); const g = new THREE.Group(), turn = new THREE.Group(); turn.rotation.y = ry; turn.add(m); g.add(turn); p.float(g, x, z, lift, 0.35); }
}
const TAU = 6.283;
/** monte de lixo por recolher; `n` sacos */
export function heap(p: Place, x: number, z: number, ry: number, n: number, bin = true): void {
  const c = Math.cos(ry), s = Math.sin(ry), at = (a: number, b: number): [number, number] => [x + a * c + b * s, z - a * s + b * c], r = (i: number) => { const v = Math.sin((x * 7 + z * 3 + i) * 12.9898) * 43758.5; return v - Math.floor(v); };
  if (bin) { const [a, b] = at(0, 0); stand(p, 'contentor', a, b, ry + (r(1) - 0.5) * 0.2, 0.75, 0.75); }
  for (let i = 0; i < n; i++) { const [a, b] = at((i % 2 ? -1 : 1) * (0.62 + r(i * 5) * 0.55) * (bin ? 1 : 0.55), (r(i * 9) - 0.35) * 0.6), top = i > 3; ground(p, ['saco', a, top ? 0.22 : 0, b, r(i) * TAU, 1 + r(i * 3) * 0.35, top ? 0.25 : 0]); }
  const [a, b] = at(-1.35, 0.1), [e, f] = at(1.1, 0.75); ground(p, ['cartao', a, 0, b, ry + r(4), 0.85], ['sacoPapel', e, 0.085, f, r(6) * TAU, 1, 1.5]);
}
/** motas em espinha, de frente para a rua (`ry`); a última pode estar tombada */
export function scooters(p: Place, x: number, z: number, ry: number, n: number, down = false): void {
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.92, f = down && i === n - 1; ground(p, ['vespa', x + a * c, f ? 0.26 : 0, z - a * s, ry - Math.PI / 2 + 0.24 + Math.sin(i * 5 + x) * 0.06, 1, f ? 1.38 : 0]); }
  p.block(x, z, n * 0.92 + 0.1, 1.5, ry);
}
/** posto de tratamento: cama, carro de urgência, material espalhado */
export function ward(p: Place, x: number, z: number, ry: number): void {
  const c = Math.cos(ry), s = Math.sin(ry), at = (a: number, b: number): [number, number] => [x + a * c + b * s, z - a * s + b * c];
  const [a, b] = at(0, 0), [d, e] = at(1.75, -0.1), [f, g] = at(-1.5, 0.3);
  stand(p, 'cama', a, b, ry, 2.3, 1); stand(p, 'carro', d, e, ry - 0.15, 0.95, 0.8); stand(p, 'biombo', f, g, ry + Math.PI / 2, 2.6, 0.4);
  const h = p.floor(x, z);
  for (const [id, u, v, y, r] of [['socorros', -0.7, 0.1, 0.62, 0.4], ['ligaduras', 0.3, 0.2, 0.62, 1], ['mascaras', 0.5, 0.95, 0, 2], ['ligadura', 0.1, 1.1, 0, 0], ['respirador', 1.1, 0.9, 0, 0.7]] as const) { const [q, w] = at(u, v); p.pecas.add(id, [q, y ? h + y : p.floor(q, w), w, ry + r]); }
}
/** uma prateleira de loja saqueada: o que ainda lá está é o que ninguém quis levar */
export function shelf(p: Place, shop: string, x: number, y: number, z: number, face: number, seed: number): void {
  const r = (i: number) => { const v = Math.sin((z * 3 + seed + i) * 12.9898) * 43758.5; return v - Math.floor(v); };
  if (shop === 'LIVRARIA') {
    // livros ao alto, encostados uns aos outros, com falhas e um ou outro tombado
    for (let i = 0, u = -2.25; u < 2.2; i++) { if (r(i) < 0.16) { u += 0.12 + r(i + 40) * 0.4; continue; } const flat = r(i + 90) < 0.08, id = r(i + 7) < 0.5 ? 'livroA' : 'livroB', k = 0.85 + r(i + 60) * 0.35; p.pecas.add(id, flat ? [x, y, z + u + 0.1, face + r(i), k] : [x, y + 0.11 * k, z + u, face, k, 0, Math.PI / 2 + (r(i + 20) < 0.15 ? 0.18 : 0)]); u += flat ? 0.24 : 0.046 * k; }
    return;
  }
  const stock: Array<readonly [PecaId, number]> = shop === 'LUVARIA' ? [['cartao', 0.36], ['cartao', 0.3], ['pano', 0.9], ['sacoPapel', 0.7]] : shop === 'OURIVESARIA' ? [['castical', 1.1], ['jarro', 0.9], ['cartao', 0.24], ['moldura', 1.2], ['chaleira', 0.9]] : [['relogioParede', 0.75], ['cartao', 0.26], ['caderno', 1], ['relogioParede', 0.6]];
  for (let i = 0; i < 9; i++) { if (r(i) < 0.4) continue; const [id, k] = stock[Math.floor(r(i + 30) * stock.length)]; p.pecas.add(id, [x, y, z - 2 + i * 0.5 + (r(i + 50) - 0.5) * 0.15, face + (r(i + 70) - 0.5) * 0.5, k]); }
}
