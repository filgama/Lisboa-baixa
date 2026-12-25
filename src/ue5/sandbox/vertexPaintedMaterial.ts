import * as THREE from 'three';

export interface VertexPaintUniforms {
  uMossMap: { value: THREE.Texture };
  uConcreteHeightMap: { value: THREE.Texture };
  uMossHeightMap: { value: THREE.Texture };
  uMossCoverage: { value: number };
  uPuddleCoverage: { value: number };
  uHeightContrast: { value: number };
  uPorosityDarken: { value: number };
  uRainRipples: { value: number };
  uTime: { value: number };
}

export function noise2(x: number, z: number): number {
  const v1 = Math.sin(x * 0.45 + z * 0.31) * Math.cos(z * 0.39 - x * 0.23);
  const v2 = Math.sin(x * 0.95 - z * 0.78 + 1.4) * 0.5;
  const v3 = Math.cos(x * 1.9 + z * 1.55 + 0.7) * 0.25;
  return (v1 + v2 + v3 + 1.75) / 3.5;
}

export function attachPaintMaskAttribute(
  geo: THREE.BufferGeometry,
  computeMask: (wx: number, wy: number, wz: number) => [number, number]
): void {
  const pos = geo.attributes.position;
  const mask = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const [r, b] = computeMask(pos.getX(i), pos.getY(i), pos.getZ(i));
    mask[i * 2] = Math.max(0, Math.min(1, r));
    mask[i * 2 + 1] = Math.max(0, Math.min(1, b));
  }
  geo.setAttribute('aPaintMask', new THREE.BufferAttribute(mask, 2));
}

export function scaleGeometryUv(geo: THREE.BufferGeometry, scaleU: number, scaleV: number): void {
  const uv = geo.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * scaleU, uv.getY(i) * scaleV);
  }
  uv.needsUpdate = true;
}

export function createHospitalOvercastEnvTexture(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#131b18');

  const skyOpening = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 22),
    new THREE.MeshBasicMaterial({ color: '#9ab6c2', side: THREE.DoubleSide })
  );
  skyOpening.position.set(0, 7.5, -3);
  skyOpening.rotation.x = Math.PI / 2;
  envScene.add(skyOpening);

  const mistyCorridorEnd = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 7),
    new THREE.MeshBasicMaterial({ color: '#586b60', side: THREE.DoubleSide })
  );
  mistyCorridorEnd.position.set(0, 3.2, -14);
  envScene.add(mistyCorridorEnd);

  const coolSkylightAccent = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 2.2),
    new THREE.MeshBasicMaterial({ color: '#7ea2ac', side: THREE.DoubleSide })
  );
  coolSkylightAccent.position.set(0.4, 4.2, -10.5);
  envScene.add(coolSkylightAccent);

  const sideWallGeo = new THREE.PlaneGeometry(22, 6);
  const sideWallMat = new THREE.MeshBasicMaterial({ color: '#39453b', side: THREE.DoubleSide });
  const leftWallBounce = new THREE.Mesh(sideWallGeo, sideWallMat);
  leftWallBounce.position.set(-7, 2.5, -2);
  leftWallBounce.rotation.y = Math.PI / 2;
  envScene.add(leftWallBounce);

  const rightWallBounce = new THREE.Mesh(sideWallGeo, sideWallMat);
  rightWallBounce.position.set(7, 2.5, -2);
  rightWallBounce.rotation.y = -Math.PI / 2;
  envScene.add(rightWallBounce);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();

  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      geos.add(obj.geometry);
      if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
      else mats.add(obj.material);
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  return rt.texture;
}

export function createVertexPaintedMaterial(
  basePack: {
    albedo: THREE.Texture;
    normal: THREE.Texture;
    roughness: THREE.Texture;
  },
  tileScale: number,
  mode: 'floor' | 'plaster' | 'tileWall',
  uniforms: VertexPaintUniforms,
  isSoftwareGl: boolean
): THREE.MeshStandardMaterial {
  const isFloor = mode === 'floor';
  const mat = new THREE.MeshStandardMaterial({
    map: basePack.albedo,
    normalMap: basePack.normal,
    normalScale: new THREE.Vector2(isFloor ? 1.15 : 1.35, isFloor ? 1.15 : 1.35),
    roughnessMap: basePack.roughness,
    roughness: mode === 'tileWall' ? 0.52 : 0.9,
    metalness: isFloor ? 0.1 : 0.04,
    envMapIntensity: isFloor ? 1.85 : mode === 'tileWall' ? 1.2 : 0.78,
  });

  const floorFlag = isFloor ? '1.0' : '0.0';
  const tileStr = tileScale.toFixed(3);

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMossMap = uniforms.uMossMap;
    shader.uniforms.uConcreteHeightMap = uniforms.uConcreteHeightMap;
    shader.uniforms.uMossHeightMap = uniforms.uMossHeightMap;
    shader.uniforms.uMossCoverage = uniforms.uMossCoverage;
    shader.uniforms.uPuddleCoverage = uniforms.uPuddleCoverage;
    shader.uniforms.uHeightContrast = uniforms.uHeightContrast;
    shader.uniforms.uPorosityDarken = uniforms.uPorosityDarken;
    shader.uniforms.uRainRipples = uniforms.uRainRipples;
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec2 aPaintMask;
varying vec2 vPaintMask;
varying vec2 vTileUv;
varying vec3 vWorldPosVP;
varying vec3 vViewUpVP;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vPaintMask = aPaintMask;
vec4 vpWorld = modelMatrix * vec4(transformed, 1.0);
vWorldPosVP = vpWorld.xyz;
vTileUv = uv;
vViewUpVP = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uMossMap;
uniform sampler2D uConcreteHeightMap;
uniform sampler2D uMossHeightMap;
uniform float uMossCoverage;
uniform float uPuddleCoverage;
uniform float uHeightContrast;
uniform float uPorosityDarken;
uniform float uRainRipples;
uniform float uTime;
varying vec2 vPaintMask;
varying vec2 vTileUv;
varying vec3 vWorldPosVP;
varying vec3 vViewUpVP;

vec2 computeRainRipple(vec2 p, float t) {
  vec2 acc = vec2(0.0);
  for (int i = 0; i < ${isSoftwareGl ? 1 : 2}; i++) {
    float fi = float(i);
    vec2 cell = floor(p * (1.85 + fi * 0.95));
    vec2 local = fract(p * (1.85 + fi * 0.95)) - 0.5;
    float h = fract(sin(dot(cell, vec2(127.1, 311.7)) + fi * 19.3) * 43758.5453);
    float phase = fract(t * (0.78 + h * 0.42) + h);
    float dist = length(local);
    float ring = sin((dist - phase * 0.48) * 42.0) * exp(-dist * 7.2) * (1.0 - phase);
    acc += normalize(local + vec2(0.0001)) * ring;
  }
  return acc;
}`
      )
      .replace(
        '#include <map_fragment>',
        `vec4 baseTex = texture2D(map, vTileUv);
vec4 mossTex = texture2D(uMossMap, vTileUv * 1.15);
float concH = texture2D(uConcreteHeightMap, vTileUv).r;
float mossH = texture2D(uMossHeightMap, vTileUv * 1.15).r;

${
  isFloor
    ? `// Subtle hospital floor tile grout lines (0.75m squares)
vec2 fTile = abs(fract(vWorldPosVP.xz * 1.25) - 0.5);
float grout = 1.0 - smoothstep(0.455, 0.495, max(fTile.x, fTile.y));
baseTex.rgb *= mix(0.68, 1.02, grout);`
    : ''
}

float effMossMask = clamp(vPaintMask.x * (uMossCoverage * 1.65), 0.0, 1.0);
float heightLerpAlpha = clamp(((effMossMask * 2.0 - 1.0) + (mossH - concH)) * uHeightContrast + 0.5, 0.0, 1.0);
if (effMossMask <= 0.005) heightLerpAlpha = 0.0;
if (effMossMask >= 0.995) heightLerpAlpha = 1.0;

float puddleBase = (vPaintMask.y * 1.42 + (uPuddleCoverage - 0.44) * 1.22 - concH * 0.28 - heightLerpAlpha * 0.5) * ${floorFlag};
float vpPuddleMask = smoothstep(0.10, 0.36, puddleBase) * step(0.01, uPuddleCoverage);
float vpWetHalo = smoothstep(0.0, 0.30, puddleBase) * step(0.01, uPuddleCoverage);

vec3 blendedAlbedo = mix(baseTex.rgb, mossTex.rgb * vec3(0.92, 1.05, 0.84), heightLerpAlpha);
blendedAlbedo *= mix(1.0, uPorosityDarken, vpWetHalo);
// Flooded hospital olive-slate stagnant rainwater depth tint
blendedAlbedo = mix(blendedAlbedo, blendedAlbedo * vec3(0.66, 0.78, 0.68) + vec3(0.015, 0.024, 0.020), vpPuddleMask * 0.7);

diffuseColor.rgb *= blendedAlbedo;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness;
vec4 texelRoughness = texture2D(roughnessMap, vTileUv);
roughnessFactor *= texelRoughness.g;
roughnessFactor = mix(roughnessFactor, 0.90, heightLerpAlpha);
roughnessFactor = mix(roughnessFactor, 0.32, vpWetHalo * (1.0 - vpPuddleMask));
roughnessFactor = mix(roughnessFactor, 0.024, vpPuddleMask);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
if (vpPuddleMask > 0.01) {
  vec2 rip = computeRainRipple(vWorldPosVP.xz * 1.05, uTime) * uRainRipples * 0.11;
  vec3 flatUp = normalize(vViewUpVP + vec3(rip.x, 0.0, rip.y));
  normal = normalize(mix(normal, flatUp, vpPuddleMask * 0.95));
}`
      );
  };

  mat.customProgramCacheKey = () => `ue5-hosp-${mode}-${tileStr}-${isSoftwareGl ? 1 : 2}`;
  return mat;
}
