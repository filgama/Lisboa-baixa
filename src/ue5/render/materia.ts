/** Matéria digitalizada (Poly Haven, CC0; cozedura em `tools/models/materia.py`): superfícies inteiras e grão para as tintas lisas. */
import * as THREE from 'three';

export type Grain = 'metal' | 'tecido' | 'madeira' | 'massa' | 'couro';
interface Scan { map: THREE.Texture; normal: THREE.Texture; orm: THREE.Texture }
const scans = new Map<string, Scan>(), grains = new Map<Grain, THREE.Texture>();
/** lado do quadrado de grão, em metros; quanto muda o tom; quanto muda o relevo */
const LOOK: Record<Grain, readonly [number, number, number]> = { metal: [0.9, 0.75, 0.7], tecido: [0.3, 0.8, 1.3], madeira: [0.6, 0.9, 0.9], massa: [0.9, 0.42, 0.55], couro: [0.4, 0.8, 1.2] };
let pending: Promise<void> | null = null, whole = false;

/** `surfaces`: também as superfícies dos lugares da história (todas, ou só as da lista), e não só o grão */
export function loadMateria(surfaces: boolean | readonly string[]): Promise<void> {
  if (pending && (whole || !surfaces)) return pending;
  whole = surfaces === true;
  return (pending = load(surfaces).catch((e) => { pending = null; throw e; }));
}
async function load(surfaces: boolean | readonly string[]): Promise<void> {
  const { URLS } = await import('./materiaUrls'), found = new Map<string, Partial<Scan>>();
  await Promise.all(Object.entries(URLS).map(async ([path, url]) => {
    const name = path.slice(path.lastIndexOf('/') + 1, -5), g = name.startsWith('grao_') ? (name.slice(5) as Grain) : null;
    if (g ? grains.has(g) : !surfaces || scans.has(name.slice(0, -2)) || (surfaces !== true && !surfaces.includes(name.slice(0, -2)))) return;
    const t = await new THREE.TextureLoader().loadAsync(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.userData.keep = true;
    if (g) { grains.set(g, t); return; }
    const s = name.slice(0, -2), slot = name.slice(-1), o = found.get(s) ?? {};
    found.set(s, o);
    if (slot === 'a') { t.colorSpace = THREE.SRGBColorSpace; o.map = t; } else if (slot === 'n') o.normal = t; else o.orm = t;
  }));
  for (const [s, o] of found) if (o.map && o.normal && o.orm) scans.set(s, o as Scan);
}
/** nada fora do navegador (testes) ou quando não foi carregado */
export const scanned = (s: string): Scan | undefined => scans.get(s);

const guess = (m: THREE.MeshStandardMaterial): Grain => (m.metalness > 0.25 ? 'metal' : m.roughness >= 0.8 ? 'massa' : 'metal');

/**
 * Tinta lisa com grão verdadeiro: riscos, trama ou veio projetados pelos três eixos do objeto, sem precisar de coordenadas de textura.
 * O brilho segue o mesmo grão, que é o que faz uma chapa parecer chapa quando a lanterna lhe passa por cima.
 */
export function grain<M extends THREE.MeshStandardMaterial>(m: M, kind: Grain = guess(m), force = 1): M {
  const t = grains.get(kind);
  if (!t || m.userData.grao) return m;
  const [side, tone, bump] = LOOK[kind], prev = m.onBeforeCompile, key = m.customProgramCacheKey(), K = new THREE.Vector3(1 / side, tone * force, bump * force);
  m.userData.grao = kind;
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r);
    s.uniforms.uGrao = { value: t }; s.uniforms.uGraoK = { value: K };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGraoP,vGraoN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGraoP=position;vGraoN=normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vGraoP,vGraoN;uniform sampler2D uGrao;uniform vec3 uGraoK;uniform mat3 normalMatrix;
float grh(vec3 p){return fract(sin(dot(p,vec3(41.3,289.1,97.7)))*43758.5);}
float grn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(grh(i),grh(i+vec3(1,0,0)),f.x),mix(grh(i+vec3(0,1,0)),grh(i+vec3(1,1,0)),f.x),f.y),mix(mix(grh(i+vec3(0,0,1)),grh(i+vec3(1,0,1)),f.x),mix(grh(i+vec3(0,1,1)),grh(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 grD;float grT;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{vec3 a=pow(abs(normalize(vGraoN)),vec3(5.));a/=a.x+a.y+a.z;vec3 p=vGraoP*uGraoK.x;
vec3 x=texture2D(uGrao,p.zy).rgb,y=texture2D(uGrao,p.xz+.37).rgb,z=texture2D(uGrao,p.xy+.71).rgb;
grT=(x.b*a.x+y.b*a.y+z.b*a.z)*2.-1.;
grD=(vec3(0.,x.g-.5,x.r-.5)*a.x+vec3(y.r-.5,0.,y.g-.5)*a.y+vec3(z.r-.5,z.g-.5,0.)*a.z)*2.*uGraoK.z;
float w=grn(vGraoP*2.3)*.6+grn(vGraoP*7.1+3.)*.4;
diffuseColor.rgb*=clamp(1.+grT*uGraoK.y,.35,1.5)*mix(1.,.66+.62*w,min(1.,uGraoK.y));grT+=(.5-w)*.5;}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor-grT*.32*uGraoK.y,.04,1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+normalMatrix*grD);');
  };
  m.customProgramCacheKey = () => `${key}|grao`;
  m.needsUpdate = true;
  return m;
}
/** grão em tudo o que ficou de cor lisa; salta vidro, água, luzes e o que já tem desenho ou programa próprio */
export function grainAll(root: THREE.Object3D): void {
  if (!grains.size) return;
  root.traverse((o) => {
    const l = (o as THREE.Mesh).material;
    for (const m of Array.isArray(l) ? l : [l]) {
      if (!(m instanceof THREE.MeshStandardMaterial) || m.map || m.normalMap || m.transparent || m.userData.grao || m.userData.gasto || m.userData.semGrao || m.roughness < 0.16) continue;
      if (m.emissive.getHex() && m.emissiveIntensity > 0.2) continue;
      if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) continue;
      grain(m);
    }
  });
}
