/** Material único para personagens e armas: cor por vértice + detalhe triplanar conforme a superfície. */
import * as THREE from 'three';
import skinUrl from '../../assets/images/zombie_necrotic_skin_1798201019586.jpg';
import fungusUrl from '../../assets/images/cordyceps_fungus_plates_1798201020891.jpg';
import clothUrl from '../../assets/images/tattered_lisbon_fabric_1798201019716.jpg';

export interface OrganicUniforms {
  uFlash: { value: number };
  /** brilho que anuncia um ataque */
  uTele: { value: number };
  uTeleColor: { value: THREE.Color };
  /** 0..1: carbonizado pelo fogo */
  uBurn: { value: number };
  uWet: { value: number };
}

let shared: { skin: THREE.Texture; fungus: THREE.Texture; cloth: THREE.Texture } | null = null;
function detail() {
  if (shared) return shared;
  const load = (url: string) => {
    const t = new THREE.TextureLoader().load(url);
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  shared = { skin: load(skinUrl), fungus: load(fungusUrl), cloth: load(clothUrl) };
  return shared;
}

export function organicMaterial(wet = 0.5): THREE.MeshStandardMaterial {
  const u: OrganicUniforms = {
    uFlash: { value: 0 },
    uTele: { value: 0 },
    uTeleColor: { value: new THREE.Color('#ff5a1f') },
    uBurn: { value: 0 },
    uWet: { value: wet },
  };
  const tex = detail();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  mat.userData.u = u;
  mat.customProgramCacheKey = () => 'organic-v1';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { tSkin: { value: tex.skin }, tFungus: { value: tex.fungus }, tCloth: { value: tex.cloth } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aSurf;varying vec2 vSurf;varying vec3 vBP;varying vec3 vBN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=aSurf;vBP=position;vBN=normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vSurf;varying vec3 vBP;varying vec3 vBN;
        uniform sampler2D tSkin,tFungus,tCloth;uniform float uFlash,uTele,uBurn,uWet;uniform vec3 uTeleColor;
        float gLum;float gMat;
        vec3 tri(sampler2D t,vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(4.));w/=(w.x+w.y+w.z);return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}
        float is(float m){return clamp(1.-abs(gMat-m)*3.,0.,1.);}
        float hh(vec3 p){return fract(sin(dot(floor(p),vec3(12.9,78.2,37.7)))*43758.5);}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        gMat=vSurf.x;
        vec3 bn=normalize(vBN);
        vec3 tx=tri(tSkin,vBP*1.9,bn)*2.55*is(0.)+vec3(.62+.85*dot(tri(tFungus,vBP*2.2,bn),vec3(.33)))*is(1.)+tri(tCloth,vBP*2.6,bn)*2.35*is(2.);
        float cover=is(0.)+is(1.)+is(2.);
        vec3 dt=mix(vec3(1.),tx,cover*.85);
        if(is(5.)>0.){float g=sin(vBP.x*420.+sin(vBP.z*21.)*2.4+vBP.y*260.)*.5+.5;dt*=mix(1.,.74+.34*g,is(5.));}
        if(is(4.)>0.){vec3 g=tri(tCloth,vBP*5.5,bn);float wear=smoothstep(.30,.52,g.r);dt*=mix(1.,.55+.75*wear,is(4.));}
        gLum=dot(dt,vec3(.33));
        diffuseColor.rgb*=dt;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.13+vec3(.012,.01,.008),uBurn);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor=clamp(vSurf.y*(1.12-.18*gLum)*(1.-.34*uWet),.07,1.);'
      )
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=.82*is(4.);')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);float bx=dFdx(gLum),by=dFdy(gLum);
        vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dd=dot(sx,r1);
        vec3 gg=sign(dd)*(bx*r1+by*r2);float amp=(.0042-.0034*is(1.)-.0022*is(2.))*clamp(1.6-length(vViewPosition)*.12,0.,1.);
        normal=normalize(abs(dd)*normal-gg*amp);}`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance+=uTeleColor*uTele*(.25+1.3*is(1.)+1.1*is(3.))*diffuseColor.rgb*2.6;
        totalEmissiveRadiance+=vec3(1.,.32,.06)*uBurn*smoothstep(.62,.9,hh(vBP*90.))*1.4;
        totalEmissiveRadiance+=vec3(1.,.85,.75)*uFlash;`
      );
  };
  return mat;
}
export const organicU = (m: THREE.Material): OrganicUniforms => m.userData.u as OrganicUniforms;
