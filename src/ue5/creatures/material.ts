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
  /** luz de recorte só para o herói: lê-se contra o escuro sem alumiar o cenário */
  uHero: { value: number };
  /** variação de cada infetado: tinta da roupa, tom da pele e quanto a roupa está rasgada */
  uDye: { value: THREE.Color };
  uTone: { value: THREE.Color };
  uTear: { value: number };
}

/** cor e relevo de um modelo com texturas próprias (superfície 6) */
export interface BodyMaps { albedo: THREE.Texture; normal: THREE.Texture }
let flat: BodyMaps | null = null;
const noMaps = (): BodyMaps => {
  if (flat) return flat;
  const px = (r: number, g: number, b: number) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
  return (flat = { albedo: px(255, 255, 255), normal: px(128, 128, 64) });
};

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

export function organicMaterial(wet = 0.5, maps: BodyMaps = noMaps()): THREE.MeshStandardMaterial {
  const u: OrganicUniforms = {
    uFlash: { value: 0 },
    uTele: { value: 0 },
    uTeleColor: { value: new THREE.Color('#ff5a1f') },
    uBurn: { value: 0 },
    uWet: { value: wet },
    uHero: { value: 0 },
    uDye: { value: new THREE.Color(1, 1, 1) },
    uTone: { value: new THREE.Color(1, 1, 1) },
    uTear: { value: 0 },
  };
  const tex = detail();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  mat.userData.u = u;
  mat.customProgramCacheKey = () => 'organic-v18';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { tSkin: { value: tex.skin }, tFungus: { value: tex.fungus }, tCloth: { value: tex.cloth }, tBody: { value: maps.albedo }, tBodyN: { value: maps.normal } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aSurf;varying vec2 vSurf;varying vec3 vBP;varying vec3 vBN;varying vec2 vBU;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=aSurf;vBP=position;vBN=normal;vBU=uv;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vSurf;varying vec3 vBP;varying vec3 vBN;varying vec2 vBU;
        uniform sampler2D tBody,tBodyN;vec3 gBody;float gOwn;
        uniform sampler2D tSkin,tFungus,tCloth;uniform float uFlash,uTele,uBurn,uWet,uHero,uTear;uniform vec3 uTeleColor,uDye,uTone;
        float gLum;float gMat;float gNear;vec3 gHairT;
        // as derivadas tiram-se antes dos ramos: dentro deles a placa não garante que o píxel vizinho exista
        vec3 gPx,gPy;
        vec3 tri(sampler2D t,float k,vec3 n){vec3 w=pow(abs(n),vec3(4.)),p=vBP*k,x=gPx*k,y=gPy*k;w/=(w.x+w.y+w.z);return textureGrad(t,p.zy,x.zy,y.zy).rgb*w.x+textureGrad(t,p.xz,x.xz,y.xz).rgb*w.y+textureGrad(t,p.xy,x.xy,y.xy).rgb*w.z;}
        float is(float m){return clamp(1.-abs(gMat-m)*3.,0.,1.);}
        float hh(vec3 p){return fract(sin(dot(floor(p),vec3(12.9,78.2,37.7)))*43758.5);}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        gMat=vSurf.x;
        vec3 bn=normalize(vBN);gPx=dFdx(vBP);gPy=dFdy(vBP);
        // cada textura só se lê onde a matéria a usa: o corpo com textura própria poupa nove leituras por píxel
        vec3 dt=vec3(1.);
        if(is(0.)>0.)dt=mix(dt,tri(tSkin,1.9,bn)*2.55*is(0.),is(0.)*.85);
        if(is(1.)>0.)dt=mix(dt,vec3(.62+.85*dot(tri(tFungus,2.2,bn),vec3(.33)))*is(1.),is(1.)*.85);
        if(is(2.)>0.)dt=mix(dt,tri(tCloth,2.6,bn)*2.35*is(2.),is(2.)*.85);
        if(is(5.)>0.){float g=sin(vBP.x*420.+sin(vBP.z*21.)*2.4+vBP.y*260.)*.5+.5;dt*=mix(1.,.74+.34*g,is(5.));}
        if(is(4.)>0.){vec3 g=tri(tCloth,5.5,bn);float wear=smoothstep(.30,.52,g.r);dt*=mix(1.,.55+.75*wear,is(4.));}
        // tinta gasta (9): lascas até ao metal, riscos e lama
        if(is(9.)>0.){float a=tri(tCloth,4.3,bn).g,b9=tri(tSkin,11.,bn).r,l9=dot(tri(tFungus,2.1,bn),vec3(.33)),w9=a*1.5+b9*.95,ch=smoothstep(1.16,1.3,w9);
          dt*=.55+.45*w9;dt=mix(dt,vec3(.3,.24,.2)/max(vColor.rgb,vec3(.06)),ch*.55);dt*=mix(.4,1.,smoothstep(.05,.22,l9));}
        // de esguelha, o nível de detalhe subia até misturar o atlas todo e lia-se metal em cabelo e lona
        {vec2 du=dFdx(vBU),dv=dFdy(vBU);float lod=.5*log2(max(dot(du,du),dot(dv,dv))*float(textureSize(tBodyN,0).x)*float(textureSize(tBodyN,0).x)+1e-8);
        gBody=lod>3.5?textureLod(tBodyN,vBU,3.5).rgb:textureGrad(tBodyN,vBU,du,dv).rgb;}
        gOwn=max(max(is(6.),is(7.)),is(8.));
        vec4 own=texture2D(tBody,vBU);dt=mix(dt,own.rgb,gOwn);
        if(is(8.)>.5&&own.a<.42)discard;
        if(is(7.)>.5){dt*=uDye;float cut=(vSurf.y-.5)*.25+uTear;
          // longe do rasgão a fibra não chega a contar
          if(cut>-.048){cut+=(dot(tri(tCloth,9.,bn),vec3(.33))-.3)*.05;if(cut>0.)discard;dt*=mix(.45,1.,smoothstep(0.,-.012,cut));}}
        dt*=mix(vec3(1.),uTone,is(6.));
        gLum=mix(dot(dt,vec3(.33)),.5,gOwn);
        // grão de couro e poros: só de perto, onde a textura própria já não chega
        gNear=max(is(6.),is(7.))*smoothstep(1.5,.45,length(vViewPosition));
        if(gNear>0.){float g1=dot(tri(tSkin,13.,bn),vec3(.33)),g2=dot(tri(tFungus,31.,bn),vec3(.33));dt*=mix(1.,.7+1.*g1+.35*g2,gNear);}
        diffuseColor.rgb*=dt;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.13+vec3(.012,.01,.008),uBurn);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor=clamp(mix(vSurf.y*(1.12-.18*gLum),fract(gBody.b*1.9921875),gOwn)*(1.-.34*uWet*(1.-is(7.))),.07,1.);
        // rugosidade e metal partilham um canal: nas costuras a mistura passa por zero e dava espelhos de um píxel
        roughnessFactor=max(roughnessFactor,gOwn*mix(.36,.52,is(8.)));`
      )
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=max(.82*is(4.),gOwn*(1.-is(8.))*(1.-is(7.))*smoothstep(.5,.56,gBody.b)*.9);')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);float bx=dFdx(gLum),by=dFdy(gLum);
        vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dd=dot(sx,r1);
        vec3 gg=sign(dd)*(bx*r1+by*r2);float amp=(.0042-.0034*is(1.)-.0022*is(2.))*(1.-gOwn)*clamp(1.6-length(vViewPosition)*.12,0.,1.);
        normal=normalize(abs(dd)*normal-gg*amp);
        gHairT=vec3(0.);
        if(gOwn>.5){vec2 ux=dFdx(vBU),uy=dFdy(vBU);vec3 T=r1*ux.x+r2*uy.x,Bt=r1*ux.y+r2*uy.y;float mx=max(dot(T,T),dot(Bt,Bt));if(is(8.)>.5&&dot(T,T)>0.)gHairT=normalize(T);
        vec2 q=gBody.xy*2.-1.;q.y=-q.y;float iv=mx>0.?faceDirection*inversesqrt(mx):0.;normal=normalize(T*q.x*iv+Bt*q.y*iv+normal*sqrt(max(.05,1.-dot(q,q))));}
        {float q=dot(normal,normal);if(!(q>.5&&q<2.)||!(dot(vNormal,vNormal)>1e-6)){normal=normalize(vViewPosition);nonPerturbedNormal=normal;}}}`
      )
      // pele e fungo deixam passar luz; o contraluz desenha o recorte do corpo
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        float gSss=0.;vec3 gHair=vec3(0.);vec3 gBlood=vec3(1.,.28,.16);
        void RE_Direct_Pele(const in IncidentLight L,const in vec3 P,const in vec3 N,const in vec3 V,const in vec3 C,const in PhysicalMaterial m,inout ReflectedLight o){
          vec3 was=o.directSpecular;RE_Direct_Physical(L,P,N,V,C,m,o);
          // em contraluz rasante o Fresnel dá o máximo em cada aresta da malha: amacia-se onde a superfície foge da vista
          o.directSpecular=was+(o.directSpecular-was)*mix(smoothstep(.02,.5,dot(N,V)),1.,smoothstep(-.2,.55,dot(L.direction,V)))*(1.-.75*step(.5,dot(gHair,gHair)));
          if(dot(gHair,gHair)>.5){vec3 hv=normalize(L.direction+V);
            float a=dot(normalize(gHair+N*.12),hv),b2=dot(normalize(gHair-N*.16),hv),lit=smoothstep(-.35,.7,dot(N,L.direction));
            float s1=pow(sqrt(max(0.,1.-a*a)),90.),s2=pow(sqrt(max(0.,1.-b2*b2)),18.);
            o.directSpecular+=L.color*lit*(s1*.045+s2*m.diffuseColor*.42);
            o.directDiffuse+=L.color*m.diffuseColor*RECIPROCAL_PI*pow(saturate(dot(V,-L.direction)),6.)*.5*(1.-uBurn);}
          float nl=dot(N,L.direction),rv=dot(N,V),nv=saturate(rv);
          if(gSss>0.){float wrap=max(0.,pow(saturate((nl+.45)/1.45),2.)-saturate(nl));
          float thru=pow(saturate(dot(V,-normalize(L.direction+N*.35))),4.);
          o.directDiffuse+=L.color*m.diffuseColor*RECIPROCAL_PI*gBlood*gSss*(wrap*1.1+thru*.45);}
          o.directSpecular+=L.color*(1.-.8*dot(gHair,gHair))*pow(1.-nv,3.5)*smoothstep(-.15,.9,-dot(L.direction,V))*smoothstep(-.5,.3,nl)*smoothstep(.0,.3,rv)*.17*(1.-uBurn);
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Pele`)
      // brilho filtrado: onde o relevo muda mais depressa do que os píxeis, a superfície fica mais baça em vez de cintilar
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        {vec3 nx=dFdx(normal),ny=dFdy(normal);float va=min(.35,.6*(dot(nx,nx)+dot(ny,ny)));material.roughness=min(1.,sqrt(material.roughness*material.roughness+va));}`)
      .replace('#include <lights_fragment_begin>', `gHair=gHairT;{vec3 dc=diffuseColor.rgb;float red=smoothstep(.12,.4,(dc.r-dc.b)/max(dc.r,.02));
        gSss=(max(is(0.),is(1.)*.9)+is(6.)*step(.25,vSurf.y)*red*.8*(1.-metalnessFactor))*(1.-uBurn);gBlood=mix(vec3(1.,.28,.16),vec3(1.,.55,.18),is(1.));}
        #include <lights_fragment_begin>`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectSpecular+=(irradiance+iblIrradiance)*(1.-.8*is(8.))*pow(1.-saturate(dot(normal,geometryViewDir)),3.5)*smoothstep(.0,.14,dot(normal,geometryViewDir))*vec3(.8,.95,1.05)*.1;
        if(uHero>0.){vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float h=.5+.5*dot(normal,up),e=1.-saturate(dot(normal,geometryViewDir));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.62,.8,.92)*uHero*(.18+.82*h*h);
        reflectedLight.indirectSpecular+=vec3(.5,.72,.88)*uHero*e*e*e*smoothstep(.0,.3,dot(normal,geometryViewDir))*(.12+.88*h)*(1.-roughnessFactor*.6)*(1.-.7*is(8.));}`)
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

let veil: THREE.MeshBasicMaterial | null = null;
/**
 * Só a profundidade do corpo, desenhada antes dele: a pele e o pano são caros e, com a câmara atrás do ombro, cada
 * píxel chegava a ser pintado três vezes. O cabelo e o pano que se rasga ficam de fora, porque são recortados.
 */
export function depthOnly(): THREE.Material {
  if (veil) return veil;
  veil = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
  veil.userData.keep = true; veil.customProgramCacheKey = () => 'so-profundidade';
  veil.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSurf;').replace('#include <project_vertex>', '#include <project_vertex>\nif(aSurf.x>6.5&&aSurf.x<8.5)gl_Position=vec4(2.,2.,2.,1.);');
  };
  return veil;
}
