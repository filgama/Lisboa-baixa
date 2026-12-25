import type { MissionFlags, MissionInfo } from '../gameRules';
import type { Spot } from './types';

export interface BaixaSpots { fuse: Spot; panel: Spot; keycard: Spot; pharmacy: Spot; exit: Spot }

export function baixaMission(f: MissionFlags, at: BaixaSpots, boss: Spot | null): MissionInfo {
  const step = (stage: MissionInfo['stage'], stepNumber: number, title: string, detail: string, p: Spot, targetLabel: string): MissionInfo => ({ stage, stepNumber, totalSteps: 5, title, detail, targetX: p.x, targetZ: p.z, targetLabel });
  if (!f.hasFuse) return step('find_fuse', 1, 'Encontrar o fusível', 'Há um fusível de 40A na Praça da Figueira, a leste do Rossio.', at.fuse, 'Praça da Figueira');
  if (!f.generatorPowered) return step('power_generator', 2, 'Dar luz à Baixa', 'Liga o fusível no quadro elétrico junto ao Elevador de Santa Justa.', at.panel, 'Elevador de Santa Justa');
  if (!f.hasKeycard) return step('find_keycard', 3, 'Procurar no elétrico 28', 'O farmacêutico não saiu do elétrico parado na Rua da Conceição. Tinha o cartão com ele.', at.keycard, 'Rua da Conceição');
  if (!f.hasInsulin) return step('collect_insulin', 4, 'Tirar a insulina da farmácia', 'A cruz verde voltou a acender. Abre a porta com o cartão.', at.pharmacy, 'Farmácia Teixeira Lopes');
  if (!f.extracted) return boss
    ? step('extract_refuge', 5, 'Derrotar a Quimera', 'Está entre ti e o barco, no Terreiro do Paço. Usa o fogo e aponta à cabeça.', boss, 'Terreiro do Paço')
    : step('extract_refuge', 5, 'Chegar ao barco', 'O caminho está livre. O barco espera no Cais das Colunas.', at.exit, 'Cais das Colunas');
  return step('completed', 5, 'Insulina a caminho', 'O barco largou do Cais das Colunas.', at.exit, 'Cais das Colunas');
}
