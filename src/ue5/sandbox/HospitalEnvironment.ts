import { peca, pecaMesh } from '../models/pecas';
import { drawn } from '../../story/textures';
import { scanned } from '../render/materia';
import { balcao, corrimao, frigorifico, fronde, gerador, porta, quadro } from './hospitalMoveis';
import * as THREE from 'three';
import type { SandboxTextureBundle } from '../sandboxTextures';
import {
  attachPaintMaskAttribute,
  createVertexPaintedMaterial,
  noise2,
  scaleGeometryUv,
  type VertexPaintUniforms,
} from './vertexPaintedMaterial';
import { MISSION_COORDS, type ObstacleBox } from '../../game/gameRules';

import { createObjectiveBeacon, createPickupSpawner, type WorldPickupItem } from './pickups';

export type { ObstacleBox };

export interface AnimatedVine {
  mesh: THREE.Mesh;
  baseRotZ: number;
  phase: number;
}

export type { WorldPickupKind, WorldPickupItem } from './pickups';

export interface HospitalEnvironmentHandles {
  skylightShaftMat: THREE.ShaderMaterial;
  rainLines: THREE.LineSegments;
  rainPositions: Float32Array;
  dustPoints: THREE.Points;
  vineMeshes: AnimatedVine[];
  obstacles: ObstacleBox[];
  pickups: WorldPickupItem[];
  pharmacyDoorGroup: THREE.Group;
  pharmacyDoorStatusMat: THREE.MeshStandardMaterial;
  breakerLightMat: THREE.MeshStandardMaterial;
  emergencyLight: THREE.PointLight;
  refugeLightMat: THREE.MeshStandardMaterial;
  objectiveBeacon: THREE.Group;
}

export function buildHospitalEnvironment(
  scene: THREE.Scene,
  textures: SandboxTextureBundle,
  uniforms: VertexPaintUniforms,
  isSoftwareGl: boolean
): HospitalEnvironmentHandles {
  const obstacles: ObstacleBox[] = [];
  const vineMeshes: AnimatedVine[] = [];
  const pickups: WorldPickupItem[] = [];

  // ─── 1. SHARED MATERIALS ───
  // superfícies digitalizadas; as desenhadas só servem se a descarga falhar
  const pack = (name: string, plan: SandboxTextureBundle['concrete']) => { const q = scanned(name); return q ? { albedo: q.map, normal: q.normal, roughness: q.orm } : plan; };
  const floorMat = createVertexPaintedMaterial(pack('cimento', textures.concrete), 0.34, 'floor', uniforms, isSoftwareGl);
  const tileWallMat = createVertexPaintedMaterial(
    pack('azulejoBranco', textures.hospitalTiles),
    0.56,
    'tileWall',
    uniforms,
    isSoftwareGl
  );
  const plasterMat = createVertexPaintedMaterial(
    pack('reboco', textures.peelingPlaster),
    0.32,
    'plaster',
    uniforms,
    isSoftwareGl
  );
  if (scanned('reboco')) { for (const m of [tileWallMat, plasterMat]) { m.normalScale.set(1, 1); m.roughness = 1; } plasterMat.color.set('#aebcb0'); tileWallMat.color.set('#c9d2c8'); floorMat.color.set('#a9b0a8'); }
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#474c47',
    roughness: 0.62,
    metalness: 0.45,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: '#292e29',
    roughness: 0.78,
    metalness: 0.25,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#8b918d',
    roughness: 0.45,
    metalness: 0.72,
  });
  const mattressMat = new THREE.MeshStandardMaterial({
    color: '#3c4a46',
    roughness: 0.76,
    metalness: 0.05,
  });
  const curtainMat = new THREE.MeshStandardMaterial({
    color: '#344c44',
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const ivBagMat = new THREE.MeshStandardMaterial({
    color: '#a8bbb8',
    roughness: 0.22,
    metalness: 0.05,
    transparent: true,
    opacity: 0.72,
  });
  const paperMat = new THREE.MeshStandardMaterial({
    color: '#9e9784',
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const cordycepsMat = new THREE.MeshStandardMaterial({
    map: textures.cordyceps.albedo,
    normalMap: textures.cordyceps.normal,
    roughnessMap: textures.cordyceps.roughness,
    color: '#b8945e',
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const halfW = 3.65;
  const ceilH = 5.0;

  // Helper to build segmented corridor/room walls with clean open doorways
  const addWallSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    facingSign: 1 | -1,
    height = ceilH,
    yStart = 0
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const angle = Math.atan2(dx, dz) + (facingSign > 0 ? Math.PI / 2 : -Math.PI / 2);

    const tileH = Math.min(height, Math.max(0, 1.65 - yStart));
    if (tileH > 0.05) {
      const lowerGeo = new THREE.PlaneGeometry(len, tileH, Math.max(2, Math.round(len)), 4);
      scaleGeometryUv(lowerGeo, len * 0.787, tileH * 0.787);
      attachPaintMaskAttribute(lowerGeo, (lx, ly) => {
        const yNorm = (ly + tileH * 0.5) / tileH;
        const n = noise2(lx * 0.5 + cx * 0.3, ly * 1.2 + cz * 0.3);
        const mossR = Math.max(0, (1 - yNorm * 1.45) * 0.74 + (n - 0.58) * 0.42);
        return [mossR, 0];
      });
      const lowerMesh = new THREE.Mesh(lowerGeo, tileWallMat);
      lowerMesh.position.set(cx, yStart + tileH * 0.5, cz);
      lowerMesh.rotation.y = angle;
      lowerMesh.receiveShadow = !isSoftwareGl;
      scene.add(lowerMesh);
    }

    const upperStart = Math.max(yStart, 1.65);
    const upperH = height + yStart - upperStart;
    if (upperH > 0.05) {
      const upperGeo = new THREE.PlaneGeometry(len, upperH, Math.max(2, Math.round(len)), 5);
      scaleGeometryUv(upperGeo, len * 0.417, upperH * 0.417);
      attachPaintMaskAttribute(upperGeo, (lx, ly) => {
        const yNorm = (ly + upperH * 0.5) / upperH;
        const n = noise2(lx * 0.45 + cx * 0.2, ly * 0.85 + cz * 0.2);
        const mossR = Math.min(1, Math.max(0, (yNorm - 0.48) * 0.82) + Math.max(0, n - 0.56) * 0.55);
        return [mossR, 0];
      });
      const upperMesh = new THREE.Mesh(upperGeo, plasterMat);
      upperMesh.position.set(cx, upperStart + upperH * 0.5, cz);
      upperMesh.rotation.y = angle;
      upperMesh.receiveShadow = !isSoftwareGl;
      scene.add(upperMesh);
    }
  };

  // Helper to add a doorway frame (jambs + lintel + transom wall above)
  const doorJambGeo = new THREE.BoxGeometry(0.24, 2.7, 0.22);
  const doorLintelGeo = new THREE.BoxGeometry(0.28, 0.22, 3.15);
  const buildOpenDoorwayFrame = (x: number, zCenter: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, zCenter);
    g.rotation.y = rotY;
    const jL = new THREE.Mesh(doorJambGeo, darkTrimMat);
    jL.position.set(0, 1.35, -1.45);
    const jR = new THREE.Mesh(doorJambGeo, darkTrimMat);
    jR.position.set(0, 1.35, 1.45);
    const lintel = new THREE.Mesh(doorLintelGeo, darkTrimMat);
    lintel.position.set(0, 2.75, 0);
    g.add(jL, jR, lintel);
    scene.add(g);
  };

  // ─── 2. MAIN FLOODED CORRIDOR FLOOR & WALLS ───
  const buildFloodedFloor = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    puddleStrength = 0.85
  ) => {
    const geo = new THREE.PlaneGeometry(w, d, Math.max(8, Math.round(w * 3)), Math.max(8, Math.round(d * 2.5)));
    scaleGeometryUv(geo, w * 0.34, d * 0.34);
    geo.rotateX(-Math.PI / 2);
    geo.translate(cx, 0, cz);
    attachPaintMaskAttribute(geo, (wx, _wy, wz) => {
      const nMoss = noise2(wx * 0.9, wz * 0.85);
      const nPuddle = noise2(wx * 0.6 + 3.1, wz * 0.45 - 1.7);
      const mossR = Math.min(1, Math.max(0, nMoss - 0.5) * 1.15);
      const puddleB = Math.min(1, puddleStrength * (0.45 + nPuddle * 0.65));
      return [mossR, puddleB];
    });
    const mesh = new THREE.Mesh(geo, floorMat);
    mesh.receiveShadow = !isSoftwareGl;
    scene.add(mesh);
  };

  // Main corridor floor (x: -3.65..3.65, z: -22.2..11.8)
  buildFloodedFloor(0, -5.2, halfW * 2 + 0.5, 34.4, 0.95);
  // West Generator Room floor (x: -13.2..-3.65, z: -6.5..2.7)
  buildFloodedFloor(-8.4, -1.9, 9.8, 9.4, 0.62);
  // East Infirmary Ward floor (x: 3.65..13.2, z: -15.5..-5.3)
  buildFloodedFloor(8.4, -10.4, 9.8, 10.4, 0.58);
  // North Pharmacy Cryo Vault floor (x: -4.7..4.7, z: -30.4..-22.1)
  buildFloodedFloor(0, -26.25, 9.6, 8.6, 0.42);

  // Main Corridor West Wall (open doorway at z ∈ [-2.5, 0.3])
  addWallSegment(-halfW, 11.8, -halfW, 0.3, -1);
  addWallSegment(-halfW, 0.3, -halfW, -2.5, -1, ceilH - 2.75, 2.75);
  addWallSegment(-halfW, -2.5, -halfW, -22.2, -1);
  buildOpenDoorwayFrame(-halfW, -1.1, 0);

  // Main Corridor East Wall (open doorway at z ∈ [-11.8, -9.0])
  addWallSegment(halfW, -22.2, halfW, -11.8, -1);
  addWallSegment(halfW, -11.8, halfW, -9.0, -1, ceilH - 2.75, 2.75);
  addWallSegment(halfW, -9.0, halfW, 11.8, -1);
  buildOpenDoorwayFrame(halfW, -10.4, 0);

  // Main Corridor South End Wall (Refuge Exit Door at z = 11.8)
  addWallSegment(halfW, 11.8, -halfW, 11.8, -1);
  // Main Corridor North Wall (Pharmacy Security Gate opening x ∈ [-1.45, 1.45] at z = -22.2)
  addWallSegment(-halfW, -22.2, -1.45, -22.2, -1);
  addWallSegment(1.45, -22.2, halfW, -22.2, -1);
  addWallSegment(-1.45, -22.2, 1.45, -22.2, -1, ceilH - 2.75, 2.75);
  buildOpenDoorwayFrame(0, -22.2, Math.PI / 2);

  // Wall bumper rails on solid corridor stretches
  scene.add(corrimao(-halfW, -12.3, 19.2, 1), corrimao(halfW, 0.8, 19.2, -1));

  // ─── 3. WEST GENERATOR WING (x: -13.1..-3.65, z: -6.4..2.6) ───
  addWallSegment(-13.1, 2.6, -13.1, -6.4, -1, 4.2);
  addWallSegment(-3.65, 2.6, -13.1, 2.6, -1, 4.2);
  addWallSegment(-13.1, -6.4, -3.65, -6.4, -1, 4.2);
  // Inner face of corridor wall inside West Room
  addWallSegment(-3.65, -6.4, -3.65, -2.5, -1, 4.2);
  addWallSegment(-3.65, 0.3, -3.65, 2.6, -1, 4.2);

  // Ceiling for West Room
  const makeRoomCeiling = (cx: number, cz: number, w: number, d: number, y = 4.2) => {
    const geo = new THREE.PlaneGeometry(w, d, 4, 4);
    scaleGeometryUv(geo, w * 0.34, d * 0.34);
    geo.rotateX(Math.PI / 2);
    attachPaintMaskAttribute(geo, () => [0.22, 0]);
    const mesh = new THREE.Mesh(geo, plasterMat);
    mesh.position.set(cx, y, cz);
    scene.add(mesh);
  };
  makeRoomCeiling(-8.4, -1.9, 9.6, 9.2, 4.2);

  // Heavy industrial diesel generator prop (composite 6-part model)
  scene.add(gerador(-8.6, -0.8));
  obstacles.push({ minX: -9.85, maxX: -7.25, minZ: -1.5, maxZ: -0.1 });

  // Warm industrial hazard light in Generator Wing
  const westRoomLight = new THREE.PointLight('#e39c4b', 7.2, 13.5, 1.6);
  westRoomLight.position.set(-8.6, 3.3, -2.5);
  scene.add(westRoomLight);

  // ─── 4. EAST INFIRMARY WARD (x: 3.65..13.1, z: -15.4..-5.4) ───
  addWallSegment(13.1, -15.4, 13.1, -5.4, -1, 4.2);
  addWallSegment(13.1, -5.4, 3.65, -5.4, -1, 4.2);
  addWallSegment(3.65, -15.4, 13.1, -15.4, -1, 4.2);
  addWallSegment(3.65, -5.4, 3.65, -9.0, -1, 4.2);
  addWallSegment(3.65, -11.8, 3.65, -15.4, -1, 4.2);
  makeRoomCeiling(8.4, -10.4, 9.6, 10.2, 4.2);

  // Cool clinical flickering light in East Ward
  const eastRoomLight = new THREE.PointLight('#6fa6b8', 7.5, 14.5, 1.55);
  eastRoomLight.position.set(8.6, 3.4, -10.4);
  scene.add(eastRoomLight);

  // Nurses station desk in East Ward
  scene.add(balcao(10.8, -12.6));
  obstacles.push({ minX: 9.7, maxX: 11.9, minZ: -13.15, maxZ: -12.05 });

  // ─── 5. NORTH PHARMACY CRYO VAULT (x: -4.6..4.6, z: -30.3..-22.2) ───
  addWallSegment(-4.6, -22.2, -4.6, -30.3, -1, 4.4);
  addWallSegment(4.6, -30.3, 4.6, -22.2, -1, 4.4);
  addWallSegment(-4.6, -30.3, 4.6, -30.3, -1, 4.4);
  addWallSegment(4.6, -22.2, 1.45, -22.2, -1, 4.4);
  addWallSegment(-1.45, -22.2, -4.6, -22.2, -1, 4.4);
  makeRoomCeiling(0, -26.25, 9.4, 8.3, 4.4);

  // Cryo-refrigeration cabinet at far North end (holding the Insulin!)
  scene.add(frigorifico(0, -29.3));
  obstacles.push({ minX: -1.2, maxX: 1.2, minZ: -29.9, maxZ: -28.75 });

  const pharmacyLight = new THREE.PointLight('#52c2e0', 9.0, 13.0, 1.5);
  pharmacyLight.position.set(0, 3.2, -26.5);
  scene.add(pharmacyLight);

  // Sliding Security Gate for Pharmacy (slides open along +X when unlocked)
  const pharmacyDoorGroup = new THREE.Group();
  pharmacyDoorGroup.position.set(0, 0, -22.2);
  pharmacyDoorGroup.add(porta(2.85, 2.72, '#75827b', 2, false));
  scene.add(pharmacyDoorGroup);

  const pharmacyDoorStatusMat = new THREE.MeshStandardMaterial({
    color: '#ff4242',
    emissive: '#ff2b2b',
    emissiveIntensity: 3.2,
    roughness: 0.2,
  });
  const doorStatusLamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.12), pharmacyDoorStatusMat);
  doorStatusLamp.position.set(0, 2.92, -22.05);
  scene.add(doorStatusLamp);

  // Breaker Box in Main Corridor (x = -3.55, z = -7.5)
  const breakerGroup = new THREE.Group();
  breakerGroup.position.set(-3.55, 1.35, MISSION_COORDS.generatorPanel.z);
  breakerGroup.add(quadro());
  const breakerLightMat = new THREE.MeshStandardMaterial({
    color: '#ff9632',
    emissive: '#f57c20',
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });
  const breakerLed = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20).rotateZ(Math.PI / 2), breakerLightMat);
  breakerLed.position.set(0.13, 0.22, 0);
  breakerGroup.add(breakerLed);
  scene.add(breakerGroup);

  // Emergency Corridor Light (turns on when breaker powered)
  const emergencyLight = new THREE.PointLight('#ffaa44', 0, 18, 1.4);
  emergencyLight.position.set(0, 4.1, -11.5);
  scene.add(emergencyLight);

  // South Refuge Exit Door (z = 11.68)
  const refugeDoor = porta(2.5, 2.65, '#7d5a44');
  refugeDoor.position.set(0, 0, 11.7);
  scene.add(refugeDoor);
  const refugeLightMat = new THREE.MeshStandardMaterial({
    color: '#32483c',
    emissive: '#22382c',
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });
  // letreiro de acrílico: a palavra e a seta deixam passar a luz, o fundo quase não
  const letras = drawn(512, 132, (g, w, h) => {
    g.fillStyle = '#4e6a5a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2fff6'; g.lineWidth = 5; g.strokeRect(9, 9, w - 18, h - 18);
    g.fillStyle = '#ffffff'; g.font = '700 78px Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('SAÍDA', w * 0.42, h / 2 + 5);
    g.beginPath(); for (const [x, y] of [[0.815, 0.22], [0.855, 0.22], [0.855, 0.5], [0.9, 0.5], [0.835, 0.8], [0.77, 0.5], [0.815, 0.5]]) g.lineTo(w * x, h * y); g.fill();
  });
  if (letras) { refugeLightMat.color.set('#a9c4b4'); refugeLightMat.map = letras; refugeLightMat.emissiveMap = letras; }
  const refugeCase = new THREE.Mesh(new THREE.BoxGeometry(0.91, 0.28, 0.08).translate(0, 2.88, 11.6), new THREE.MeshStandardMaterial({ color: '#23282a', roughness: 0.5, metalness: 0.4 }));
  scene.add(refugeCase);
  const refugeSign = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.1), refugeLightMat);
  refugeSign.position.set(0, 2.88, 11.58);
  scene.add(refugeSign);

  // ─── 6. ORNATE CORRIDOR ARCHES, CEILING & SKYLIGHT ───
  const archZs = [2.8, -3.4, -9.8, -16.2];
  const archRadius = halfW - 0.15;
  const archGeo = new THREE.TorusGeometry(archRadius, 0.125, 8, 28, Math.PI);
  const innerArchGeo = new THREE.TorusGeometry(archRadius - 0.22, 0.04, 6, 24, Math.PI);
  const spandrelRingBig = new THREE.TorusGeometry(0.32, 0.028, 6, 16);
  const spandrelRingSmall = new THREE.TorusGeometry(0.18, 0.024, 6, 12);
  const topBeamGeo = new THREE.BoxGeometry(halfW * 2, 0.26, 0.34);
  const corbelGeo = new THREE.BoxGeometry(0.32, 0.45, 0.38);
  const pilasterGeo = new THREE.BoxGeometry(0.28, 4.9, 0.42);
  scaleGeometryUv(pilasterGeo, 0.35, 1.65);
  attachPaintMaskAttribute(pilasterGeo, (_x, y) => [y < 0 ? 0.58 : 0.22, 0]);

  for (const az of archZs) {
    const archGroup = new THREE.Group();
    archGroup.position.set(0, 2.35, az);
    const arch = new THREE.Mesh(archGeo, ironMat);
    arch.scale.set(1.0, 0.68, 1.0);
    const innerArch = new THREE.Mesh(innerArchGeo, darkTrimMat);
    innerArch.scale.set(1.0, 0.68, 1.0);
    const topBeam = new THREE.Mesh(topBeamGeo, darkTrimMat);
    topBeam.position.set(0, 2.48, 0);
    archGroup.add(arch, innerArch, topBeam);

    for (const side of [-1, 1]) {
      const ringBig = new THREE.Mesh(spandrelRingBig, ironMat);
      ringBig.position.set(side * (halfW - 0.72), 1.98, 0);
      const ringSmall = new THREE.Mesh(spandrelRingSmall, ironMat);
      ringSmall.position.set(side * (halfW - 1.32), 2.18, 0);
      const corbel = new THREE.Mesh(corbelGeo, darkTrimMat);
      corbel.position.set(side * (halfW - 0.15), -0.05, 0);
      const pilaster = new THREE.Mesh(pilasterGeo, plasterMat);
      pilaster.position.set(side * (halfW - 0.14), 0.1, 0);
      archGroup.add(ringBig, ringSmall, corbel, pilaster);
    }
    scene.add(archGroup);
  }

  // Corridor ceiling slabs & skylight
  makeRoomCeiling(0, 6.9, halfW * 2, 10.6, ceilH);
  makeRoomCeiling(0, -13.6, halfW * 2, 17.8, ceilH);
  makeRoomCeiling(-halfW + 0.92, -1.5, 1.85, 6.2, ceilH - 0.04);
  makeRoomCeiling(halfW - 0.92, -1.5, 1.85, 6.2, ceilH - 0.04);

  const mullionGeo = new THREE.BoxGeometry(3.8, 0.06, 0.07);
  for (let m = -1; m <= 1; m++) {
    const bar = new THREE.Mesh(mullionGeo, ironMat);
    bar.position.set(0, ceilH + 0.18, -1.5 + m * 1.6);
    scene.add(bar);
  }

  const skylightShaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uOpacity: { value: 0.14 },
      uColor: { value: new THREE.Color('#8cb5c4') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float horiz = sin(vUv.x * 3.14159);
        float vert = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        gl_FragColor = vec4(uColor * 0.4, horiz * vert * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const shaftGeo = new THREE.PlaneGeometry(3.4, 5.2);
  const shaft1 = new THREE.Mesh(shaftGeo, skylightShaftMat);
  shaft1.position.set(0, 2.55, -1.6);
  shaft1.rotation.y = 0.25;
  const shaft2 = new THREE.Mesh(shaftGeo, skylightShaftMat);
  shaft2.position.set(0.2, 2.55, -2.4);
  shaft2.rotation.y = -0.35;
  scene.add(shaft1, shaft2);

  // ─── 7. HOSPITAL PROPS (KEPT CLEAR OF DOORWAYS) ───
  const gurneyFrameGeo = new THREE.BoxGeometry(0.92, 0.08, 1.98);
  const gurneyMattressGeo = new THREE.BoxGeometry(0.86, 0.16, 1.92);
  const gurneyPillowGeo = new THREE.BoxGeometry(0.56, 0.1, 0.32);
  const gurneyShelfGeo = new THREE.BoxGeometry(0.76, 0.04, 1.62);
  const gurneyLegGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.78, 6);
  const gurneyWheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.035, 10);
  gurneyWheelGeo.rotateZ(Math.PI / 2);
  const gurneyRailGeo = new THREE.CylinderGeometry(0.014, 0.014, 1.32, 6);
  gurneyRailGeo.rotateX(Math.PI / 2);

  const buildGurney = (x: number, z: number, rotY: number) => {
    const bed = pecaMesh('cama');
    if (bed) {
      bed.position.set(x, 0, z);
      bed.rotation.y = rotY + Math.PI / 2;
      scene.add(bed);
      obstacles.push({ minX: x - 0.65, maxX: x + 0.65, minZ: z - 1.2, maxZ: z + 1.2 });
      return;
    }
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const frame = new THREE.Mesh(gurneyFrameGeo, steelMat);
    frame.position.y = 0.82;
    const mattress = new THREE.Mesh(gurneyMattressGeo, mattressMat);
    mattress.position.y = 0.93;
    mattress.castShadow = !isSoftwareGl;
    const pillow = new THREE.Mesh(gurneyPillowGeo, mattressMat);
    pillow.position.set(0, 1.03, -0.7);
    const shelf = new THREE.Mesh(gurneyShelfGeo, steelMat);
    shelf.position.y = 0.32;
    g.add(frame, mattress, pillow, shelf);
    for (const lx of [-0.4, 0.4]) {
      for (const lz of [-0.88, 0.88]) {
        const leg = new THREE.Mesh(gurneyLegGeo, steelMat);
        leg.position.set(lx, 0.43, lz);
        const wheel = new THREE.Mesh(gurneyWheelGeo, steelMat);
        wheel.position.set(lx, 0.055, lz);
        g.add(leg, wheel);
      }
    }
    for (const sx of [-0.45, 0.45]) {
      const sideRail = new THREE.Mesh(gurneyRailGeo, steelMat);
      sideRail.position.set(sx, 1.12, 0);
      g.add(sideRail);
    }
    scene.add(g);
    obstacles.push({
      minX: x - 0.65,
      maxX: x + 0.65,
      minZ: z - 1.12,
      maxZ: z + 1.12,
    });
  };

  // Corridor gurneys (placed clear of both doorways & central sightline)
  buildGurney(2.15, 2.2, -0.1);
  buildGurney(-2.05, -13.4, 0.08);
  // East Infirmary Ward beds
  buildGurney(7.4, -7.2, 0.04);
  buildGurney(11.1, -7.2, -0.05);

  const ivPoleGeo = new THREE.CylinderGeometry(0.014, 0.018, 2.05, 6);
  const ivBaseGeo = new THREE.CylinderGeometry(0.28, 0.3, 0.04, 6);
  const ivBagGeo = new THREE.BoxGeometry(0.11, 0.22, 0.05);
  const buildIvStand = (x: number, z: number) => {
    const iv = new THREE.Group();
    iv.position.set(x, 0, z);
    const pole = new THREE.Mesh(ivPoleGeo, steelMat);
    pole.position.y = 1.025;
    const base = new THREE.Mesh(ivBaseGeo, steelMat);
    base.position.y = 0.04;
    const bag = new THREE.Mesh(ivBagGeo, ivBagMat);
    bag.position.set(0.11, 1.86, 0);
    iv.add(pole, base, bag);
    scene.add(iv);
  };
  buildIvStand(2.55, 1.15);
  buildIvStand(-2.55, -12.4);
  buildIvStand(8.15, -7.0);

  // Privacy curtain in East Ward
  const curtainGeo = new THREE.PlaneGeometry(1.65, 2.05, 10, 2);
  const cPos = curtainGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    cPos.setZ(i, Math.sin(cPos.getX(i) * 14) * 0.055);
  }
  curtainGeo.computeVertexNormals();
  const curtain = new THREE.Mesh(curtainGeo, curtainMat);
  curtain.visible = !peca('biombo');
  curtain.position.set(9.2, 1.55, -7.5);
  curtain.rotation.y = Math.PI / 2;
  scene.add(curtain);

  // ─── 8. INSTANCED CORDYCEPS, WET PAPERS, FERNS, VINES & RAIN ───
  const dummy = new THREE.Object3D();
  const fanGeo = new THREE.CircleGeometry(0.28, 9, 0, Math.PI * 1.15);
  fanGeo.rotateX(-Math.PI / 2);
  const fungusSpots: Array<[number, number, number, number]> = [
    [-3.52, 1.88, 2.4, 1],
    [-3.52, 1.32, -4.5, 1],
    [-3.52, 2.15, -10.2, 1],
    [3.52, 1.82, -5.8, -1],
    [3.52, 1.25, -14.8, -1],
    [-3.52, 1.75, -17.5, 1],
    [3.52, 1.95, -18.5, -1],
  ];
  const shelvesPerSpot = 9;
  const cordycepsInstanced = new THREE.InstancedMesh(
    fanGeo,
    cordycepsMat,
    fungusSpots.length * shelvesPerSpot
  );
  let fungusIdx = 0;
  for (const [fx, fy, fz, inward] of fungusSpots) {
    for (let i = 0; i < shelvesPerSpot; i++) {
      const s = 0.62 + (i % 4) * 0.34;
      dummy.position.set(
        fx + inward * (0.04 + (i % 3) * 0.07),
        fy + (i - 4) * 0.16,
        fz + (((i * 19) % 7) - 3) * 0.12
      );
      dummy.rotation.set(
        ((i % 3) - 1) * 0.24,
        inward > 0 ? -Math.PI / 2 : Math.PI / 2,
        ((i % 2) - 0.5) * 0.22
      );
      dummy.scale.set(s, s, s * 1.2);
      dummy.updateMatrix();
      cordycepsInstanced.setMatrixAt(fungusIdx++, dummy.matrix);
    }
  }
  cordycepsInstanced.instanceMatrix.needsUpdate = true;
  cordycepsInstanced.computeBoundingSphere();
  scene.add(cordycepsInstanced);

  const paperCoords: Array<[number, number, number]> = [
    [1.15, 5.2, 0.42],
    [0.82, 2.4, -0.35],
    [-1.4, -0.8, 1.1],
    [-0.45, -4.8, 0.8],
    [0.65, -8.4, -0.9],
    [-6.2, -1.6, 0.25],
    [6.5, -10.5, -0.5],
    [0.2, -15.2, 0.6],
  ];
  const pGeo = new THREE.PlaneGeometry(0.28, 0.36);
  pGeo.rotateX(-Math.PI / 2);
  const paperInstanced = new THREE.InstancedMesh(pGeo, paperMat, paperCoords.length);
  paperCoords.forEach(([px, pz, rot], i) => {
    dummy.position.set(px, 0.016, pz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    paperInstanced.setMatrixAt(i, dummy.matrix);
  });
  paperInstanced.instanceMatrix.needsUpdate = true;
  paperInstanced.computeBoundingSphere();
  scene.add(paperInstanced);

  const frondGeo = fronde();
  const foliageMat = new THREE.MeshStandardMaterial({
    color: '#41683a',
    roughness: 0.62,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const clusterCenters: Array<[number, number, number]> = [
    [-3.15, 0, 6.4],
    [3.15, 0, 4.8],
    [3.2, 0, -1.8],
    [-3.1, 0, -4.9],
    [3.15, 0, -6.1],
    [-3.2, 0, -10.8],
    [3.1, 0, -15.9],
    [-3.1, 0, -18.5],
  ];
  const bladesPerCluster = 14;
  const fernInstanced = new THREE.InstancedMesh(
    frondGeo,
    foliageMat,
    clusterCenters.length * bladesPerCluster
  );
  const tint = new THREE.Color();
  let idx = 0;
  for (let c = 0; c < clusterCenters.length; c++) {
    const [cx, cy, cz] = clusterCenters[c];
    for (let b = 0; b < bladesPerCluster; b++) {
      const angle = (b / bladesPerCluster) * Math.PI * 2 + c * 0.8;
      const radius = 0.06 + ((b * 31) % 8) * 0.035;
      const scale = 0.45 + ((b * 17 + c * 5) % 9) * 0.07;
      dummy.position.set(cx + Math.cos(angle) * radius, cy, cz + Math.sin(angle) * radius);
      dummy.rotation.set(0.3 + (b % 3) * 0.16, angle, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      fernInstanced.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.29 + ((b + c) % 5) * 0.012, 0.34, 0.22 + (b % 4) * 0.035);
      fernInstanced.setColorAt(idx, tint);
      idx++;
    }
  }
  fernInstanced.instanceMatrix.needsUpdate = true;
  if (fernInstanced.instanceColor) fernInstanced.instanceColor.needsUpdate = true;
  fernInstanced.computeBoundingSphere();
  scene.add(fernInstanced);

  // Hanging vines
  const vineStemMat = new THREE.MeshStandardMaterial({ color: '#263822', roughness: 0.85 });
  const vineCoords: Array<[number, number, number]> = [
    [-1.85, 4.92, -0.2],
    [1.82, 4.92, -1.2],
    [-2.35, 4.92, -3.1],
    [2.35, 4.92, -3.6],
    [-3.1, 4.85, -8.8],
    [3.1, 4.85, -13.2],
  ];
  for (let i = 0; i < vineCoords.length; i++) {
    const [vx, vy, vz] = vineCoords[i];
    const len = 1.2 + (i % 3) * 0.42;
    const vineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(Math.sin(i * 1.9) * 0.14, -len * 0.35, Math.cos(i * 1.3) * 0.1),
      new THREE.Vector3(-Math.sin(i * 2.1) * 0.12, -len * 0.72, Math.sin(i * 1.7) * 0.12),
      new THREE.Vector3(Math.cos(i * 1.4) * 0.08, -len, -Math.cos(i * 1.1) * 0.08),
    ]);
    const stemMesh = new THREE.Mesh(
      new THREE.TubeGeometry(vineCurve, 10, 0.014, 4, false),
      vineStemMat
    );
    stemMesh.position.set(vx, vy, vz);
    scene.add(stemMesh);
    vineMeshes.push({ mesh: stemMesh, baseRotZ: (i % 2 === 0 ? 1 : -1) * 0.03, phase: i * 1.1 });
  }

  // Rain streaks & dust motes
  const dropCount = isSoftwareGl ? 100 : 210;
  const rainPositions = new Float32Array(dropCount * 6);
  for (let i = 0; i < dropCount; i++) {
    const inSkylight = i < dropCount * 0.65;
    const rx = inSkylight ? (Math.random() - 0.5) * 3.8 : (Math.random() - 0.5) * 6.8;
    const ry = Math.random() * 5.1;
    const rz = inSkylight ? -4.8 + Math.random() * 6.6 : -19 + Math.random() * 27;
    rainPositions[i * 6] = rx;
    rainPositions[i * 6 + 1] = ry;
    rainPositions[i * 6 + 2] = rz;
    rainPositions[i * 6 + 3] = rx - 0.015;
    rainPositions[i * 6 + 4] = ry - 0.26;
    rainPositions[i * 6 + 5] = rz;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainLines = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({
      color: '#9db8c4',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  scene.add(rainLines);

  const moteCount = isSoftwareGl ? 60 : 140;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 6.5;
    motePos[i * 3 + 1] = 0.5 + Math.random() * 3.8;
    motePos[i * 3 + 2] = -20 + Math.random() * 29;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const dustPoints = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      color: '#e8e2cc',
      size: 0.042,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  scene.add(dustPoints);

  const spawnPickup = createPickupSpawner(scene, pickups);

  // Mission items
  spawnPickup('mission_fuse', 'fuse', 'Fusível de 40A', MISSION_COORDS.fuse.x, MISSION_COORDS.fuse.z, 0.45);
  spawnPickup('mission_keycard', 'keycard', 'Cartão da Farmácia', MISSION_COORDS.keycard.x, MISSION_COORDS.keycard.z, 0.5);
  spawnPickup('mission_insulin', 'insulin', 'Caixa Térmica de Insulina', MISSION_COORDS.insulin.x, MISSION_COORDS.insulin.z, 0.55);

  // Resource pickups (Ammo + Medkits across the hospital)
  spawnPickup('ammo_p1', 'ammo_pistol', 'Munição 9mm (+10)', -2.1, 4.4, 0.22);
  spawnPickup('ammo_s1', 'ammo_shotgun', 'Cartuchos Caçadeira (+4)', -6.8, 0.9, 0.22);
  spawnPickup('med_1', 'medkit', 'Kit Médico (+1)', -10.8, 1.2, 0.22);
  spawnPickup('ammo_p2', 'ammo_pistol', 'Munição 9mm (+10)', 2.1, -6.5, 0.22);
  spawnPickup('ammo_s2', 'ammo_shotgun', 'Cartuchos Caçadeira (+4)', 6.4, -13.6, 0.22);
  spawnPickup('med_2', 'medkit', 'Kit Médico (+1)', 11.4, -9.8, 0.22);
  spawnPickup('ammo_s3', 'ammo_shotgun', 'Cartuchos Caçadeira (+4)', -2.6, -24.8, 0.22);
  spawnPickup('med_3', 'medkit', 'Kit Médico (+1)', 2.6, -24.8, 0.22);

  const objectiveBeacon = createObjectiveBeacon(scene);

  return {
    skylightShaftMat,
    rainLines,
    rainPositions,
    dustPoints,
    vineMeshes,
    obstacles,
    pickups,
    pharmacyDoorGroup,
    pharmacyDoorStatusMat,
    breakerLightMat,
    emergencyLight,
    refugeLightMat,
    objectiveBeacon,
  };
}
