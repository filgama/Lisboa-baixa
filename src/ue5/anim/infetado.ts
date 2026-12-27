/** Como anda cada infetado: a mesma passada do sobrevivente, com outra tabela e outros defeitos. */
import type { EnemyArchetype } from '../../game/gameRules';
import { MARCHA, type Marcha } from './marcha';
import type { Estilo } from './passada';

const muda = (f: (m: Marcha) => Partial<Marcha>): Marcha[] => MARCHA.map((m) => ({ ...m, ...f(m) }));
export interface Porte extends Estilo { /** joelhos dobrados e tronco caído, em repouso */ agachado: number; /** bamboleio lateral */ tomba: number }

export const PORTE: Record<EnemyArchetype, Porte> = {
  // corre dobrado, quase de quatro: passos compridos e joelhos altos
  runner: { agachado: 0.45, tomba: 0.02, tabela: muda((m) => ({ joelho: m.joelho * 1.05, tronco: m.tronco + 0.05 })) },
  // às cegas, arrasta a perna direita
  clicker: { agachado: 0.18, tomba: 0.05, manco: 0.55, tabela: muda((m) => ({ cadencia: m.cadencia * 0.96, queda: m.queda * 1.5, folga: m.folga * 0.8 })) },
  spitter: { agachado: 0.18, tomba: 0.06, manco: 0.3, abre: 0.12, tabela: muda((m) => ({ cadencia: m.cadencia * 0.95, largura: m.largura * 1.25 })) },
  // pesado: passo lento e largo, a massa toda a passar de uma perna para a outra
  brute: { agachado: 0.16, tomba: 0.09, abre: 0.2, tabela: muda((m) => ({ cadencia: m.cadencia * 0.86, apoio: Math.min(0.66, m.apoio + 0.06), largura: Math.max(0.9, m.largura * 1.4), lado: m.lado * 2, queda: m.queda * 1.4, calcanhar: m.calcanhar * 0.6 })) },
  chimera: { agachado: 0.34, tomba: 0.07, abre: 0.2, tabela: muda((m) => ({ cadencia: m.cadencia * 0.88, apoio: Math.min(0.66, m.apoio + 0.05), largura: Math.max(0.85, m.largura * 1.35), lado: m.lado * 1.8, joelho: m.joelho * 1.1 })) },
};
