/** Peças de luz partilhadas pelos materiais: penumbra, cáusticas, ruído e o relógio que as anima. */
import * as THREE from 'three';

/** tempo do jogo, igual em todos os materiais */
export const clock = { value: 0 };

/** ondas de luz refratada: três dobras de senos, sem textura */
export const CAUSTIC_GLSL = `
float caustic(vec2 p,float t){
  p=mod(p*2.1,6.28318)-250.;vec2 i=p;float c=1.;
  for(int n=0;n<4;n++){float k=t*(1.-3.5/float(n+1));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005)));}
  c=1.17-pow(c*.25,1.4);return clamp(pow(abs(c),8.)*3.6-.36,-.25,3.);
}`;

/** relevo a partir de uma altura calculada no próprio fragmento (metros) */
export const BUMP_GLSL = `
vec3 relief(vec3 n,vec3 vp,float h){
  vec3 sx=dFdx(-vp),sy=dFdy(-vp),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);
  vec3 o=abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2);float l=dot(o,o);return l>1e-20&&l<1e20?o/sqrt(l):n;
}`;

/**
 * Sombras que amaciam com a distância ao que as faz: quatro comparações a alturas crescentes dizem
 * quão longe está o obstáculo e escolhem a largura do filtro.
 */
let softened = false;
export function softenShadows(): void {
  if (softened) return;
  softened = true;
  const chunk = THREE.ShaderChunk as Record<string, string>, src = chunk.shadowmap_pars_fragment;
  const from = src.indexOf('shadow = (', src.indexOf('defined( SHADOWMAP_TYPE_PCF )\n\n\t\tfloat getShadow')), to = src.indexOf(') * 0.2;', from);
  if (from < 0 || to < 0) return;
  chunk.shadowmap_pars_fragment = src.slice(0, from) + `
    vec2 wide = radius * 2.2 + texelSize * 2.0;
    float far = 0.0, up = 0.003;
    for ( int i = 0; i < 4; i ++ ) {
      #ifdef USE_REVERSED_DEPTH_BUFFER
        far += 1.0 - texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 4, phi ) * wide, shadowCoord.z + up ) );
      #else
        far += 1.0 - texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 4, phi ) * wide, shadowCoord.z - up ) );
      #endif
      up *= 2.3;
    }
    vec2 pen = mix( texelSize * 1.2, wide, far * 0.25 );
    shadow = 0.0;
    for ( int i = 0; i < 9; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 9, phi ) * pen, shadowCoord.z ) );
    shadow /= 9.0;
  ` + src.slice(to + ') * 0.2;'.length);
}

/**
 * Cada luz só custa onde chega. O Three calcula o brilho completo de todas as luzes em todos os píxeis, mesmo
 * onde a atenuação já deu zero; aqui esses píxeis saltam a conta e a leitura da sombra. A imagem não muda.
 */
let culled = false;
export function skipDarkLights(): void {
  if (culled) return;
  culled = true;
  const chunk = THREE.ShaderChunk as Record<string, string>, swap = (k: string, a: string | RegExp, b: string) => {
    const was = chunk[k], now = was.replace(a, b);
    if (now === was) console.warn(`skipDarkLights: ${k} mudou nesta versão do Three; fica como estava`);
    chunk[k] = now;
  };
  swap('lights_fragment_begin', /RE_Direct\( directLight,/g, 'if ( directLight.visible ) RE_Direct( directLight,');
  swap('lights_pars_begin', /(void getDirectionalLightInfo[\s\S]*?)light\.visible = true;/, '$1light.visible = ( light.color != vec3( 0.0 ) );');
  // costas voltadas à luz: nada a somar
  swap('lights_physical_pars_fragment', 'vec3 irradiance = dotNL * directLight.color;', `
	#if ! defined( USE_CLEARCOAT ) && ! defined( USE_SHEEN )
		if ( dotNL <= 0.0 ) return;
	#endif
	vec3 irradiance = dotNL * directLight.color;`);
}

const BUFFER = new THREE.Vector2();
/** o Three mede os pontos pela altura do ecrã; no reflexo e na resolução dinâmica o alvo é mais baixo e saíam enormes */
export function steadyPoints(root: THREE.Object3D): void {
  root.traverse((o) => {
    const p = o as THREE.Points, m = p.material as THREE.PointsMaterial; if (!p.isPoints || !m.isPointsMaterial || !m.sizeAttenuation || p.userData.firme) return;
    p.userData.firme = true; const size = m.size, before = p.onBeforeRender;
    p.onBeforeRender = function (r, s, c, g, q, k) { before.call(this, r, s, c, g, q, k); const t = r.getRenderTarget(); m.size = t ? (size * t.height) / r.getDrawingBufferSize(BUFFER).y : size; };
  });
}
