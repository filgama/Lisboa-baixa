/** Ficheiros dos modelos; módulo à parte para só descarregar quando o jogo começa. */
import { readModel, type ModelFile } from './format';
import type { BodyId, BodyMeta, GunId, PropId } from './library';
import brute from '../../assets/models/brute.bin?inline';
import bruteA from '../../assets/models/brute_a.webp';
import bruteN from '../../assets/models/brute_n.webp';
import chimera from '../../assets/models/chimera.bin?inline';
import chimeraA from '../../assets/models/chimera_a.webp';
import chimeraN from '../../assets/models/chimera_n.webp';
import clicker from '../../assets/models/clicker.bin?inline';
import clickerA from '../../assets/models/clicker_a.webp';
import clickerN from '../../assets/models/clicker_n.webp';
import runner from '../../assets/models/runner.bin?inline';
import runnerA from '../../assets/models/runner_a.webp';
import runnerN from '../../assets/models/runner_n.webp';
import spitter from '../../assets/models/spitter.bin?inline';
import spitterA from '../../assets/models/spitter_a.webp';
import spitterN from '../../assets/models/spitter_n.webp';
import survivorA from '../../assets/models/survivor_a.webp';
import survivorN from '../../assets/models/survivor_n.webp';
import ines from '../../assets/models/ines.bin?inline';
import inesA from '../../assets/models/ines_a.webp';
import inesN from '../../assets/models/ines_n.webp';
import pistol from '../../assets/models/pistol.bin?inline';
import pistolA from '../../assets/models/pistol_a.webp';
import pistolN from '../../assets/models/pistol_n.webp';
import shotgun from '../../assets/models/shotgun.bin?inline';
import shotgunA from '../../assets/models/shotgun_a.webp';
import shotgunN from '../../assets/models/shotgun_n.webp';
import rifle from '../../assets/models/rifle.bin?inline';
import rifleA from '../../assets/models/rifle_a.webp';
import rifleN from '../../assets/models/rifle_n.webp';
import axe from '../../assets/models/axe.bin?inline';
import axeA from '../../assets/models/axe_a.webp';
import axeN from '../../assets/models/axe_n.webp';
import flamethrower from '../../assets/models/flamethrower.bin?inline';
import flamethrowerA from '../../assets/models/flamethrower_a.webp';
import flamethrowerN from '../../assets/models/flamethrower_n.webp';
import p_carmo from '../../assets/props/carmo.bin?inline';
import p_carmoA from '../../assets/props/carmo_a.webp';
import p_hera from '../../assets/props/hera.bin?inline';
import p_heraA from '../../assets/props/hera_a.webp';
import p_heraN from '../../assets/props/hera_n.webp';
import p_radio from '../../assets/props/radio.bin?inline';
import p_radioA from '../../assets/props/radio_a.webp';
import p_radioN from '../../assets/props/radio_n.webp';
import p_relogio from '../../assets/props/relogio.bin?inline';
import p_relogioA from '../../assets/props/relogio_a.webp';
import p_relogioN from '../../assets/props/relogio_n.webp';
import p_cogumelo from '../../assets/props/cogumelo.bin?inline';
import p_cogumeloA from '../../assets/props/cogumelo_a.webp';
import p_lampada from '../../assets/props/lampada.bin?inline';
import p_lampadaA from '../../assets/props/lampada_a.webp';
import p_lampadaN from '../../assets/props/lampada_n.webp';
import p_candeeiro from '../../assets/props/candeeiro.bin?inline';
import p_candeeiroA from '../../assets/props/candeeiro_a.webp';
import p_candeeiroN from '../../assets/props/candeeiro_n.webp';
import p_ramos from '../../assets/props/ramos.bin?inline';
import p_ramosA from '../../assets/props/ramos_a.webp';
import p_ramosN from '../../assets/props/ramos_n.webp';
import p_estatua from '../../assets/props/estatua.bin?inline';
import p_arco from '../../assets/props/arco.bin?inline';
import p_boia from '../../assets/props/boia.bin?inline';
import p_boiaA from '../../assets/props/boia_a.webp';
import p_boiaN from '../../assets/props/boia_n.webp';

interface Source<M, N = string> { read: () => ModelFile<M>; albedo: string; normal: N }
const data = <M, N>(bin: string, albedo: string, normal: N): Source<M, N> => ({ read: () => readModel<M>(bin), albedo, normal });

/** o corpo do Tomás pesa mais do que todos os outros juntos: vem à parte, inteiro ou em versão de telemóvel */
let survivor = '';
export function setSurvivor(bin: string): void { survivor = bin; }
export const BODIES: Record<BodyId, Source<BodyMeta>> = {
  runner: data(runner, runnerA, runnerN),
  clicker: data(clicker, clickerA, clickerN),
  spitter: data(spitter, spitterA, spitterN),
  brute: data(brute, bruteA, bruteN),
  chimera: data(chimera, chimeraA, chimeraN),
  survivor: { read: () => readModel<BodyMeta>(survivor), albedo: survivorA, normal: survivorN },
  ines: data(ines, inesA, inesN),
};
export const GUNS: Record<GunId, Source<object>> = {
  pistol: data(pistol, pistolA, pistolN),
  shotgun: data(shotgun, shotgunA, shotgunN),
  rifle: data(rifle, rifleA, rifleN),
  axe: data(axe, axeA, axeN),
  flamethrower: data(flamethrower, flamethrowerA, flamethrowerN),
};
export const PROPS: Record<PropId, Source<object, string | null>> = {
  carmo: data(p_carmo, p_carmoA, null),
  hera: data(p_hera, p_heraA, p_heraN),
  radio: data(p_radio, p_radioA, p_radioN),
  relogio: data(p_relogio, p_relogioA, p_relogioN),
  cogumelo: data(p_cogumelo, p_cogumeloA, null),
  lampada: data(p_lampada, p_lampadaA, p_lampadaN),
  candeeiro: data(p_candeeiro, p_candeeiroA, p_candeeiroN),
  ramos: data(p_ramos, p_ramosA, p_ramosN),
  estatua: data(p_estatua, '', null),
  arco: data(p_arco, '', null),
  boia: data(p_boia, p_boiaA, p_boiaN),
};
