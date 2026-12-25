/** Ficheiros dos modelos; módulo à parte para só descarregar quando o jogo começa. */
import { readModel, type ModelFile } from './format';
import type { BodyId, BodyMeta, GunId } from './library';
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
import survivor from '../../assets/models/survivor.bin?inline';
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

interface Source<M> { read: () => ModelFile<M>; albedo: string; normal: string }
const data = <M>(bin: string, albedo: string, normal: string): Source<M> => ({ read: () => readModel<M>(bin), albedo, normal });

export const BODIES: Record<BodyId, Source<BodyMeta>> = {
  runner: data(runner, runnerA, runnerN),
  clicker: data(clicker, clickerA, clickerN),
  spitter: data(spitter, spitterA, spitterN),
  brute: data(brute, bruteA, bruteN),
  chimera: data(chimera, chimeraA, chimeraN),
  survivor: data(survivor, survivorA, survivorN),
  ines: data(ines, inesA, inesN),
};
export const GUNS: Record<GunId, Source<object>> = {
  pistol: data(pistol, pistolA, pistolN),
  shotgun: data(shotgun, shotgunA, shotgunN),
  rifle: data(rifle, rifleA, rifleN),
  axe: data(axe, axeA, axeN),
  flamethrower: data(flamethrower, flamethrowerA, flamethrowerN),
};
