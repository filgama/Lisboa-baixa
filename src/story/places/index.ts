import type { PlaceId } from '../core';
import type { Place, PlaceCtx } from '../place';
import { Atrio } from './atrio';
import { Cais } from './cais';
import { Cofres, CofresInes } from './cofres';
import { Elevador } from './elevador';
import { Estacaria } from './estacaria';
import { Fim } from './fim';
import { Galerias } from './galerias';
import { Metro } from './metro';
import { Nave } from './nave';
import { Pombalino } from './pombalino';
import { Relogio } from './relogio';
import { Rua } from './rua';
import { Telhados } from './telhados';
import { Terreiro } from './terreiro';
import { Torre } from './torre';

export const PLACES: Record<PlaceId, (c: PlaceCtx) => Place> = {
  elevador1: (c) => new Elevador(c, 1), cais: (c) => new Cais(c), terreiro: (c) => new Terreiro(c), relogio: (c) => new Relogio(c), galerias: (c) => new Galerias(c),
  elevador2: (c) => new Elevador(c, 2), pombalino: (c) => new Pombalino(c), telhados: (c) => new Telhados(c), estacaria: (c) => new Estacaria(c), metro: (c) => new Metro(c),
  cofres: (c) => new Cofres(c), cofresInes: (c) => new CofresInes(c), rua: (c) => new Rua(c), atrio: (c) => new Atrio(c), elevador3: (c) => new Elevador(c, 3),
  nave: (c) => new Nave(c), torre: (c) => new Torre(c), fim: (c) => new Fim(c),
};
