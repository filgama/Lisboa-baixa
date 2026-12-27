/** Nível principal: a Baixa de Lisboa real, do Rossio ao Cais das Colunas, depois do abandono. */
import { LEVE } from '../../ue5/render/leve';
import * as THREE from 'three';
import { buildCity, night } from '../../baixa/facades.js';
import { buildGround, buildSky, buildStreetLife, buildWater, makeGround } from '../../baixa/environment.js';
import { statue } from '../../ue5/models/library';
import { buildLandmarks } from '../../baixa/landmarks.js';
import { buildDecay, buildProps, buildRain, weather } from '../../baixa/decay.js';
import { LUT_PRESET_META } from '../../ue5/ue5Calculations';
import { createObjectiveBeacon, createPickupSpawner, type WorldPickupItem } from '../../ue5/sandbox/pickups';
import type { CityNav, Seg } from '../cityNav';
import { BOUNDS, HORDE, LOOT, SPAWN, TRAM, WAVE, planBaixa, type BaixaData } from './baixaPlan';
import { baixaMission } from './baixaMission';
import type { Level } from './types';
import { peca, Spread } from '../../ue5/models/pecas';
import { mirrorWater } from '../../ue5/render/water';

/* eslint-disable @typescript-eslint/no-explicit-any */
export function createBaixaLevel(scene: THREE.Scene, renderer: THREE.WebGLRenderer, data: BaixaData, soft: boolean): Level & { nav: CityNav } {
  // espelho das poças: uma face do cubo por fotograma, à volta do jogador
  const cubeT = new THREE.WebGLCubeRenderTarget(soft ? 64 : 256, { type: THREE.HalfFloatType }), cube = new THREE.CubeCamera(0.4, 900, cubeT);
  let face = 0;
  const wet = { cube: cubeT.texture, puddles: { value: 0.75 }, ripples: { value: 0.8 }, time: { value: 0 } };
  const H = makeGround(data.grid) as (x: number, z: number) => number;
  const water = buildWater(scene), sky = buildSky(scene), before = new Set(scene.children), city = buildCity(data, scene);
  // só as fachadas levam hera, quadros e portas; os monumentos não
  const walls = (city.colliders as Seg[]).slice();
  const marcos = buildLandmarks(data, H, scene, city.colliders, statue);
  const life = buildStreetLife(data, H, scene, city.wallLamps, { tramStop: TRAM as any });
  life.update(0, { x: SPAWN.x, z: SPAWN.z });
  const built = scene.children.filter((o) => !before.has(o));
  built.forEach((o) => weather(o));
  const semChao = new Set(scene.children);
  buildGround(data, H, scene, wet as any);
  // o chão lê o cubo dos reflexos: não pode ser desenhado para dentro dele
  const chao = scene.children.filter((o) => !semChao.has(o));
  const t = life.tram as THREE.Object3D, f = new THREE.Vector3(0, 0, 1).transformDirection((t.updateMatrixWorld(true), t.matrixWorld)), l = Math.hypot(f.x, f.z) || 1, fx = f.x / l, fz = f.z / l;
  const corner = (a: number, b: number): [number, number] => [t.position.x + fx * a + fz * b, t.position.z + fz * a - fx * b];
  const c4 = [corner(4.3, 1.25), corner(4.3, -1.25), corner(-4.3, -1.25), corner(-4.3, 1.25)];
  const tram = c4.map((p, i) => [...p, ...c4[(i + 1) % 4]] as Seg);
  const plan = planBaixa(data, city.colliders as Seg[], tram, walls, H), { nav, spots } = plan;

  const carros = buildDecay(scene, { H, nav, walls, vehicles: plan.vehicles, soft, bounds: BOUNDS, ocupado: plan.pecas.covers });
  const pecas = new Spread(scene, soft);
  for (const [id, ...s] of plan.pecas.spots) pecas.add(id, s);
  if (peca('mesaEsplanada')) life.senta(pecas, 1);
  scene.userData.recantos = plan.pecas.scenes;
  const boat = { x: spots.exit.x + 4.2, z: spots.exit.z + 5, ry: 1.2 };
  const props = buildProps(scene, H, { panel: { x: plan.panel.wx + Math.sin(plan.panel.ry) * 0.3, z: plan.panel.wz + Math.cos(plan.panel.ry) * 0.3, ry: plan.panel.ry }, pharmacy: { ...plan.pharmacy, x: plan.pharmacy.wx + Math.sin(plan.pharmacy.ry) * 0.6, z: plan.pharmacy.wz + Math.cos(plan.pharmacy.ry) * 0.6 }, boat });
  // o Tejo só espelha a cidade quando se está perto do cais: custa desenhar tudo outra vez
  const river = soft ? null : mirrorWater(new THREE.PlaneGeometry(1600, 900), { colour: '#16262a', normal: scene.userData.agua.normal, rain: true, clear: 0.85, size: 1024 });
  if (river) { river.rotation.x = -Math.PI / 2; river.position.set(0, 0.07, 750); river.visible = false; scene.add(river); }
  const rain = buildRain(scene, soft ? 1400 : LEVE ? 2400 : 5200);

  const sun = new THREE.DirectionalLight('#aebfc9', 1), dir = new THREE.Vector3(-0.42, 0.8, 0.36).normalize();
  sun.castShadow = !soft;
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 320 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.06;
  sun.shadow.radius = 5;
  const hemi = new THREE.HemisphereLight('#9fb2bd', '#33352f', 0.6);
  scene.add(sun, sun.target, hemi);
  const near = Array.from({ length: soft ? 2 : 4 }, () => { const p = new THREE.PointLight('#ffab5c', 0, 20, 1.6); scene.add(p); return p; });
  const crossLight = new THREE.PointLight('#2fe67a', 0, 14, 1.6);
  crossLight.position.set(plan.pharmacy.wx + Math.sin(plan.pharmacy.ry), H(plan.pharmacy.wx, plan.pharmacy.wz) + 3.3, plan.pharmacy.wz + Math.cos(plan.pharmacy.ry));
  scene.add(crossLight);

  const pm = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene();
  let env: THREE.WebGLRenderTarget | null = null;
  const pickups: WorldPickupItem[] = [], spawnPickup = createPickupSpawner(scene, pickups, H);
  spawnPickup('mission_fuse', 'fuse', 'Fusível de 40A', spots.fuse.x, spots.fuse.z, 0.45);
  spawnPickup('mission_keycard', 'keycard', 'Cartão da farmácia', spots.keycard.x, spots.keycard.z, 0.5);
  spawnPickup('mission_insulin', 'insulin', 'Insulina', spots.pharmacy.x, spots.pharmacy.z, 0.55);
  for (const [id, kind, label, x, z] of LOOT) { const p = nav.snap(x, z, 0.8); spawnPickup(id, kind, label, p.x, p.z, 0.22); }

  const roads = data.roads.filter((r: any) => r.n), squares = data.squares.filter((s: any) => s.n);
  const inside = (p: number[], x: number, z: number) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
  const nick: Record<string, string> = { 'Praça Dom Pedro IV': 'Rossio', 'Praça do Comércio': 'Terreiro do Paço' };
  let pathT = 0, slowT = 0, powered = false, cityT = 0;
  const spawnAll = (m: any, list: typeof HORDE, tag: string, alert: boolean) => list.forEach(([a, x, z], i) => { const p = nav.snap(x, z, a === 'brute' ? 1.1 : 0.9); m.spawnMonster(tag + i, a, p.x, p.z, alert); });
  const start = nav.snap(SPAWN.x, SPAWN.z);

  return {
    nav,
    id: 'baixa',
    spawn: { ...start, yaw: SPAWN.yaw },
    coords: { generatorPanel: spots.panel, pharmacyDoor: spots.pharmacy, refugeExit: spots.exit },
    startWeapons: ['pistol', 'axe'],
    texts: {
      start: 'O fusível está na Praça da Figueira, a leste do Rossio.',
      fuse: 'Fusível apanhado. Leva-o ao quadro elétrico, junto ao Elevador de Santa Justa.',
      power: 'A Baixa tem luz outra vez. Procura o cartão no elétrico 28, na Rua da Conceição.',
      needFuse: 'Falta o fusível. Está na Praça da Figueira.',
      keycard: 'Tens o cartão. A farmácia fica na rua com a cruz verde acesa.',
      gateNoPower: 'A fechadura não tem energia. Liga primeiro o quadro em Santa Justa.',
      gateNoCard: 'Está trancada. O cartão ficou no elétrico 28, na Rua da Conceição.',
      insulin: 'Tens a insulina. O barco está no Cais das Colunas, e algo enorme ocupa o Terreiro do Paço.',
      exitBlocked: 'Não podes largar com a Quimera atrás de ti. Derrota-a primeiro.',
      exitPrompt: '[E] Entrar no barco',
      panelPrompt: 'Quadro elétrico: falta o fusível',
      gatePrompt: 'Porta da farmácia',
    },
    pickups,
    objectiveBeacon: createObjectiveBeacon(scene),
    pace: { walk: 3.4, sprint: 5.7, drain: 14 },
    far: 1500,
    sky: true,
    mission: (fl, boss) => baixaMission(fl, spots, boss),
    height: H,
    slide: (x, z, dx, dz, r) => nav.slide(x, z, dx, dz, r),
    free: (x, z, r) => nav.clearance(x, z) >= r,
    cameraRoom(x, z, tx, tz) {
      const d = Math.hypot(tx - x, tz - z) || 1e-3, w = nav.ray(x, z, (tx - x) / d, (tz - z) / d, d + 0.3);
      return Math.min(1, Math.max(0.1, (w - 0.28) / d));
    },
    wallDistance: (x, z, dx, dz, max) => nav.ray(x, z, dx, dz, max),
    steer(x, z, tx, tz) {
      const d = Math.hypot(tx - x, tz - z) || 1, ux = (tx - x) / d, uz = (tz - z) / d;
      // só segue a direito se o corpo todo couber
      if (d < 1.2 || (nav.ray(x - uz * 0.4, z + ux * 0.4, ux, uz, d) >= d - 0.4 && nav.ray(x + uz * 0.4, z - ux * 0.4, ux, uz, d) >= d - 0.4)) return [ux, uz];
      return nav.steer(x, z);
    },
    place(x, z) {
      for (const s of squares) if (inside(s.p, x, z)) return nick[s.n] ?? s.n;
      let b = 26, n: string | null = null;
      for (const r of roads) for (let i = 0; i < r.p.length - 2; i += 2) {
        const dx = r.p[i + 2] - r.p[i], dz = r.p[i + 3] - r.p[i + 1], k = Math.min(1, Math.max(0, ((x - r.p[i]) * dx + (z - r.p[i + 1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - r.p[i] - dx * k, z - r.p[i + 1] - dz * k);
        if (d < b) { b = d; n = r.n; }
      }
      return n;
    },
    spawnInitial: (m) => spawnAll(m, HORDE, 'rua', false),
    spawnExtraction(m) {
      spawnAll(m, WAVE, 'vaga', false);
      const p = nav.snap(42, 388, 1.4);
      m.spawnMonster('quimera', 'chimera', p.x, p.z);
    },
    applyParams(p, fog) {
      const lut = LUT_PRESET_META[p.lutPreset], tint = new THREE.Color(lut.moonHex), grey = (hex: string, k: number) => new THREE.Color(hex).lerp(tint, k);
      const hor = grey('#8d9aa1', 0.16), k = 0.55 + p.directionalLux * 0.32;
      sky.U.sun.value.copy(dir);
      sky.U.hor.value.copy(hor).multiplyScalar(0.62 * k);
      sky.U.top.value.copy(grey('#3d4a54', 0.1)).multiplyScalar(0.8 * k);
      sky.U.glow.value.set('#28323a');
      sky.U.cl.value = 1;
      sky.U.star.value = 0;
      scene.background = null;
      fog.color.copy(hor).multiplyScalar(0.6 * k);
      fog.density = p.fogDensity * 0.24;
      sun.color.copy(grey('#b4c1c9', 0.25));
      sun.intensity = p.directionalLux * 0.75;
      hemi.intensity = 0.3 + p.directionalLux * 0.16;
      wet.puddles.value = p.puddleCoverage;
      wet.ripples.value = p.rainRipples;
      envScene.add(sky.mesh);
      const old = env;
      env = pm.fromScene(envScene, 0, 0.1, 10);
      old?.dispose();
      scene.add(sky.mesh);
      scene.environment = env.texture;
      scene.environmentIntensity = 0.85;
      return 0.92;
    },
    sync(fl) {
      const on = fl.generatorPowered;
      powered = on;
      night.value = on ? 0.55 : 0;
      life.setNight(on ? 0.85 : 0);
      props.breaker.color.set(on ? '#4ade80' : '#ff9632');
      props.breaker.emissive.set(on ? '#22c55e' : '#f57c20');
      props.cross.emissiveIntensity = on ? 3.2 : 0;
      crossLight.intensity = on ? 16 : 0;
      props.door.color.set(on && fl.hasKeycard ? '#4ade80' : '#ff4242');
      props.door.emissive.set(on && fl.hasKeycard ? '#22c55e' : '#ff2b2b');
      props.boatLamp.emissive.set(fl.hasInsulin ? '#22c55e' : '#22382c');
      props.boatLamp.emissiveIntensity = fl.hasInsulin ? 3.2 : 0.8;
      slowT = 0;
    },
    update(dt, time, v) {
      wet.time.value = time;
      sky.U.t.value = time * 3;
      water(dt);
      rain(time, v.camera.position);
      if (river) river.visible = v.player.z > 330;
      const cam = cube.children[face % 6] as THREE.PerspectiveCamera, target = renderer.getRenderTarget(), turns = soft && time > 3 ? 0 : face < 6 && !soft ? 6 : 1;
      cube.position.set(v.player.x, v.player.y + 2.1, v.player.z);
      if (cube.coordinateSystem !== renderer.coordinateSystem) { cube.coordinateSystem = renderer.coordinateSystem; cube.updateCoordinateSystem(); }
      cube.updateMatrixWorld();
      const shown = v.root.visible, shadows = renderer.shadowMap.autoUpdate;
      const wide = river?.visible ?? false;
      if (river) river.visible = false;
      v.root.visible = false;
      for (const o of chao) o.visible = false;
      renderer.shadowMap.autoUpdate = false;
      for (let i = 0; i < turns; i++, face++) { renderer.setRenderTarget(cubeT, face % 6); renderer.render(scene, i ? (cube.children[face % 6] as THREE.PerspectiveCamera) : cam); }
      renderer.setRenderTarget(target);
      for (const o of chao) o.visible = true;
      v.root.visible = shown;
      if (river) river.visible = wide;
      renderer.shadowMap.autoUpdate = shadows;
      const px = v.player.x, pz = v.player.z;
      if ((cityT -= dt) <= 0) { cityT = 0.2; city.update(px, pz, soft ? 26 : LEVE ? 38 : 62, LEVE ? 210 : Infinity); marcos(px, pz); carros(px, pz); life.perto({ x: px, z: pz }); pecas.update(px, pz); }
      if ((pathT -= dt) <= 0) { pathT = 0.4; nav.retarget(px, pz); }
      const s = 110 / 2048 * 8, cx = Math.round((px + Math.sin(v.yaw) * 26) / s) * s, cz = Math.round((pz + Math.cos(v.yaw) * 26) / s) * s;
      sun.target.position.set(cx, H(px, pz), cz);
      sun.position.copy(sun.target.position).addScaledVector(dir, 160);
      sun.target.updateMatrixWorld();
      props.boat.position.y = 0.05 + Math.sin(time * 0.9) * 0.06;
      props.boat.rotation.z = Math.sin(time * 0.7) * 0.03;
      if ((slowT -= dt) <= 0) {
        slowT = 0.3;
        const lamps = (life.lamps as number[][]).map((p) => [Math.hypot(p[0] - px, p[2] - pz), p] as const).sort((a, b) => a[0] - b[0]);
        near.forEach((n, i) => { const p = lamps[i]?.[1]; if (p) n.position.set(p[0], p[1] - 0.3, p[2]); });
      }
      near.forEach((n, i) => { n.intensity = powered ? 24 * (Math.sin(time * 13 + i * 9) + Math.sin(time * 31 + i) > 1.7 ? 0.35 : 1) : 0; });
    },
  };
}
