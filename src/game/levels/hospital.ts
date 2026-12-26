/** Nível do Hospital São Lázaro: a planta e a missão originais. */
import * as THREE from 'three';
import { HOSPITAL_ZONES, MISSION_COORDS, PLAYER_SPAWN, getMissionInfo, isPositionWalkable, resolveSlideMovement } from '../gameRules';
import { LUT_PRESET_META } from '../../ue5/ue5Calculations';
import { dressHospital } from './hospitalPecas';
import { grainAll } from '../../ue5/render/materia';
import { buildHospitalEnvironment } from '../../ue5/sandbox/HospitalEnvironment';
import type { SandboxTextureBundle } from '../../ue5/sandboxTextures';
import type { VertexPaintUniforms } from '../../ue5/sandbox/vertexPaintedMaterial';
import type { Level } from './types';

export function createHospitalLevel(scene: THREE.Scene, textures: SandboxTextureBundle, uniforms: VertexPaintUniforms, soft: boolean): Level {
  const hemi = new THREE.HemisphereLight('#7fa0ad', '#1c241e', 0.62);
  const dir = new THREE.DirectionalLight('#96b6c2', 1);
  dir.position.set(2.5, 14, 3);
  dir.target.position.set(0, 0, -4.5);
  dir.castShadow = !soft;
  dir.shadow.mapSize.set(1024, 1024);
  Object.assign(dir.shadow.camera, { near: 2, far: 36, left: -14, right: 14, top: 18, bottom: -18 });
  dir.shadow.bias = -0.0005;
  const fill = new THREE.PointLight('#8cb4c4', 8.5, 18, 1.5);
  fill.position.set(0.2, 4.3, -2.5);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: '#ffdf9e', emissive: '#f5a642', emissiveIntensity: 3.4, roughness: 0.2 }));
  bulb.position.set(2.9, 3.1, -17.5);
  const amber = new THREE.PointLight('#e8a654', 5.8, 13, 1.75);
  amber.position.set(2.4, 3, -17.2);
  scene.add(hemi, dir, dir.target, fill, bulb, amber);

  const env = buildHospitalEnvironment(scene, textures, uniforms, soft), pecas = dressHospital(scene, env.obstacles, soft);
  grainAll(scene);
  let unlocked = false, gate = 0;
  const inRoom = (x: number, z: number) =>
    (x >= -3.45 && x <= 3.45 && z >= -21.9 && z <= 11.5) || (x >= -12.8 && x <= -3.2 && z >= -6.2 && z <= 2.4) ||
    (x >= 3.2 && x <= 12.8 && z >= -15.2 && z <= -5.6) || (unlocked && x >= -4.4 && x <= 4.4 && z >= -30 && z <= -21.8);
  const wallDistance = (x: number, z: number, dx: number, dz: number, max: number) => {
    for (let t = 0.2; t < max; t += 0.2) if (!isPositionWalkable(x + dx * t, z + dz * t, 0.02, [], unlocked) && !inRoom(x + dx * t, z + dz * t)) return t;
    return max;
  };

  return {
    id: 'hospital',
    spawn: PLAYER_SPAWN,
    coords: MISSION_COORDS,
    startWeapons: ['pistol', 'shotgun', 'axe'],
    texts: {
      start: 'Objetivo 1: Entra na Sala do Gerador (Oeste) e recupera o Fusível de 40A',
      fuse: 'Fusível de 40A obtido! Insere-o no Quadro Elétrico do corredor.',
      power: 'Energia restaurada! Vai à Enfermaria (Ala Este) buscar o Cartão da Farmácia.',
      needFuse: 'Falta o Fusível de 40A — procura na Sala do Gerador (Ala Oeste).',
      keycard: 'Cartão da Farmácia obtido! O portão Norte desbloqueou — entra e apanha a Insulina!',
      gateNoPower: 'Sem energia! Restaura primeiro o Quadro Elétrico no corredor.',
      gateNoCard: 'Portão trancado — encontra o Cartão da Farmácia na Enfermaria Este.',
      insulin: 'Insulina recolhida! Corre até à Saída Sul (Refúgio) — emboscada no corredor!',
      exitBlocked: '',
      exitPrompt: '[E] Abrir Porta do Refúgio e Entregar Insulina',
      panelPrompt: 'Quadro Elétrico (Requer Fusível de 40A)',
      gatePrompt: 'Portão da Farmácia',
    },
    pickups: env.pickups,
    objectiveBeacon: env.objectiveBeacon,
    pace: { walk: 3.15, sprint: 4.65, drain: 24 },
    far: 85,
    sky: false,
    mission: (f) => getMissionInfo(f),
    height: () => 0,
    slide: (x, z, dx, dz, r) => resolveSlideMovement(x, z, dx, dz, r, env.obstacles, unlocked),
    free: (x, z, r) => isPositionWalkable(x, z, r, env.obstacles, unlocked),
    cameraRoom(x, z, tx, tz) {
      for (let s = 1; s <= 4; s++) if (!inRoom(x + ((tx - x) * s) / 4, z + ((tz - z) * s) / 4)) return (s - 1) / 4;
      return 1;
    },
    wallDistance,
    steer(x, z, tx, tz) {
      const d = Math.hypot(tx - x, tz - z) || 1, ux = (tx - x) / d, uz = (tz - z) / d;
      if (wallDistance(x, z, ux, uz, d) >= d) return [ux, uz];
      // sai da sala pela porta e só depois segue pelo corredor
      const west = x < -3.3, east = x > 3.3, north = z < -22;
      const via = west ? [-2.6, -1.1] : east ? [2.6, -10.4] : north ? [0, -20.9] : tx < -3.3 ? [-4.6, -1.1] : tx > 3.3 ? [4.6, -10.4] : tz < -22 ? [0, -23.4] : [0, z];
      const line = !west && !east && Math.abs(tx) > 3.3 && Math.abs(z - via[1]) > 0.8 ? [0, via[1]] : via;
      const l = Math.hypot(line[0] - x, line[1] - z) || 1;
      return [(line[0] - x) / l, (line[1] - z) / l];
    },
    place: (x, z) => HOSPITAL_ZONES.find((q) => !q.id.endsWith('door') && x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ)?.label ?? null,
    spawnInitial(m) {
      m.spawnMonster('corridor_runner_1', 'runner', -0.9, -4.6);
      m.spawnMonster('corridor_clicker_1', 'clicker', 1.4, -15.6);
      m.spawnMonster('west_runner', 'runner', -7.2, -4.2);
      m.spawnMonster('west_clicker', 'clicker', -10.4, -1.6);
      m.spawnMonster('east_spitter', 'spitter', 10.6, -9.8);
      m.spawnMonster('east_runner', 'runner', 7.2, -12.6);
      m.spawnMonster('east_clicker', 'clicker', 11.2, -14.1);
      m.spawnMonster('pharmacy_brute', 'brute', 0.4, -26.2);
    },
    spawnExtraction(m) {
      m.spawnMonster('extract_runner_1', 'runner', -1.8, -12.5, true);
      m.spawnMonster('extract_spitter_1', 'spitter', 1.6, -5.2, true);
      m.spawnMonster('extract_clicker_1', 'clicker', -1.2, 1.8, true);
    },
    applyParams(p, fog) {
      const lut = LUT_PRESET_META[p.lutPreset];
      scene.background = new THREE.Color(lut.skyHex);
      fog.color.set(lut.fogHex);
      fog.density = p.fogDensity;
      dir.color.set(lut.moonHex);
      dir.intensity = p.directionalLux * 0.95;
      hemi.intensity = 0.38 + p.directionalLux * 0.18;
      fill.color.set(lut.moonHex);
      fill.intensity = 5.5 + p.directionalLux * 2.4;
      env.skylightShaftMat.uniforms.uColor.value.set(lut.moonHex);
      env.skylightShaftMat.uniforms.uOpacity.value = Math.min(0.24, 0.08 + p.volumetricScattering * 0.06);
      return 1;
    },
    sync(f) {
      unlocked = f.generatorPowered && f.hasKeycard;
      const lamp = (m: THREE.MeshStandardMaterial, on: boolean, a: string, b: string, c: string, d: string) => { m.color.set(on ? a : c); m.emissive.set(on ? b : d); };
      lamp(env.breakerLightMat, f.generatorPowered, '#4ade80', '#22c55e', '#ff9632', '#f57c20');
      lamp(env.pharmacyDoorStatusMat, f.hasKeycard, '#4ade80', '#22c55e', '#ff4242', '#ff2b2b');
      lamp(env.refugeLightMat, f.hasInsulin, '#4ade80', '#22c55e', '#32483c', '#22382c');
      env.refugeLightMat.emissiveIntensity = f.hasInsulin ? 3.2 : 0.8;
      env.emergencyLight.intensity = f.generatorPowered ? 9.5 : 0;
      if (!unlocked) gate = 0;
    },
    update(dt, time, v) {
      pecas.update(v.player.x, v.player.z);
      gate = THREE.MathUtils.damp(gate, unlocked ? 1 : 0, 4.5, dt);
      env.pharmacyDoorGroup.position.x = gate * 2.75;
      amber.intensity = 7.2 + Math.sin(time * 6.5) * 0.35 + Math.sin(time * 21.3) * 0.2;
      const a = env.rainPositions, step = dt * 9.8;
      for (let i = 0; i < a.length; i += 6) {
        a[i + 1] -= step;
        a[i + 4] -= step;
        if (a[i + 1] < 0) { a[i + 1] = 4.9 + Math.random() * 0.6; a[i + 4] = a[i + 1] - 0.26; }
      }
      env.rainLines.geometry.attributes.position.needsUpdate = true;
      for (const v of env.vineMeshes) v.mesh.rotation.z = v.baseRotZ + Math.sin(time * 1.15 + v.phase) * 0.04;
    },
  };
}
