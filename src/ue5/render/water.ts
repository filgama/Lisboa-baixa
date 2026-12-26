/** Água com reflexo plano: a cena é desenhada outra vez, espelhada, e o efeito de Fresnel decide quanto se vê. */
import * as THREE from 'three';
import { small } from './post';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { clock } from './shade';

/** de quantos em quantos fotogramas se volta a desenhar o reflexo; sobe quando a máquina não acompanha */
export const mirrorEvery = { value: 1 };
/** acompanha a resolução dinâmica da cena */
export const mirrorScale = { value: 1 };

export interface MirrorOptions { colour?: string; size?: number; normal: THREE.Texture | null; rain?: boolean; clear?: number }

export function mirrorWater(g: THREE.BufferGeometry, o: MirrorOptions): Reflector {
  const size = o.size ?? 1024;
  const r = new Reflector(g, { textureWidth: size, textureHeight: size, clipBias: 0.003, multisample: 0, shader: {
    name: 'EspelhoDeAgua',
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
      tN: { value: null }, uT: { value: 0 }, uC: { value: new THREE.Color(o.colour ?? '#0b1210') }, uRain: { value: o.rain ? 1 : 0 }, uClear: { value: o.clear ?? 0.7 },
    },
    vertexShader: `uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vP;varying vec3 vV;
      #include <fog_pars_vertex>
      void main(){vUv=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vV=cameraPosition-w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D tDiffuse,tN;uniform float uT,uRain,uClear;uniform vec3 uC;varying vec4 vUv;varying vec3 vP;varying vec3 vV;
      #include <fog_pars_fragment>
      float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      vec2 rings(vec2 p){vec2 g=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(k==0?1.5:2.7)+float(k)*7.3,i=floor(q),f=fract(q)-.5;float r=hs(i),a=fract(uT*(.7+.5*r)+r*9.);vec2 o=f-(vec2(hs(i+3.1),hs(i+5.7))-.5)*.5;float d=length(o);g+=o/(d+.001)*sin((d-a*.5)*62.)*smoothstep(.09,.0,abs(d-a*.5))*(1.-a);}return g;}
      void main(){
        float d=length(vV);vec3 v=vV/d;
        vec2 n=texture2D(tN,vP.xz*.16+uT*vec2(.012,.02)).xy+texture2D(tN,vP.zx*.34-uT*vec2(.017,.009)).xy-1.;
        n+=(texture2D(tN,vP.xz*.035+uT*vec2(.004,-.006)).xy-.5)*.7;
        if(uRain>0.&&d<24.)n+=rings(vP.xz)*uRain*.5*smoothstep(24.,4.,d);
        vec3 N=normalize(vec3(n.x*.22,1.,n.y*.22));
        // a rugosidade estica o reflexo na vertical
        vec4 q=vUv;q.xy+=n*vec2(.035,.06)*q.w;float s=.006*q.w;
        vec3 r=texture2DProj(tDiffuse,q).rgb*.4+(texture2DProj(tDiffuse,q+vec4(0.,s,0.,0.)).rgb+texture2DProj(tDiffuse,q-vec4(0.,s,0.,0.)).rgb)*.2
          +(texture2DProj(tDiffuse,q+vec4(0.,s*2.4,0.,0.)).rgb+texture2DProj(tDiffuse,q-vec4(0.,s*2.4,0.,0.)).rgb)*.1;
        float f=.02+.98*pow(1.-clamp(dot(v,N),0.,1.),5.);f=clamp(f*1.25+.1,0.,1.);
        gl_FragColor=vec4(mix(uC,r,f),mix(uClear,.985,smoothstep(.05,.45,f)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  } });
  const m = r.material as THREE.ShaderMaterial;
  m.transparent = true;
  m.fog = true;
  m.uniforms.tN.value = o.normal;
  m.uniforms.uT = clock;
  // o reflexo é captado antes do fotograma, não a meio: assim os materiais não mudam de programa duas vezes
  const redraw = r.onBeforeRender, sphere = new THREE.Sphere(); let n = 0, typed = false;
  r.onBeforeRender = () => {};
  g.computeBoundingSphere();
  mirrors.set(r, (renderer, scene, camera, view) => {
    if (!r.visible || !view.intersectsSphere(sphere.copy(g.boundingSphere!).applyMatrix4(r.matrixWorld)) || n++ % mirrorEvery.value !== 0) return;
    // metade do ecrã chega: as ondas e a chuva desfazem o resto
    const s = renderer.getDrawingBufferSize(SIZE), k = Math.min(0.5, size / s.x) * mirrorScale.value, w = Math.max(64, Math.round(s.x * k)), h = Math.max(64, Math.round(s.y * k)), t = r.getRenderTarget();
    if (!typed) { Object.assign(t.texture, small(renderer)); typed = true; }
    if (t.width !== w || t.height !== h) t.setSize(w, h);
    r.getReflectionCamera(camera).userData.espelho = true;
    redraw.call(r, renderer, scene, camera, g, m, null as never);
  });
  const free = r.dispose.bind(r);
  r.dispose = () => { mirrors.delete(r); free(); };
  return r;
}

const SIZE = new THREE.Vector2(), PV = new THREE.Matrix4(), VIEW = new THREE.Frustum();
const mirrors = new Map<Reflector, (r: THREE.WebGLRenderer, s: THREE.Scene, c: THREE.Camera, v: THREE.Frustum) => void>();
/** capta os reflexos à vista; chamado uma vez por fotograma, antes de desenhar a cena */
export function drawMirrors(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
  if (!mirrors.size) return;
  let ready = false;
  for (const [r, f] of mirrors) {
    let top: THREE.Object3D = r, shown = r.visible; while (top.parent) { top = top.parent; shown &&= top.visible; }
    if (top !== scene || !shown) continue;
    if (!ready) { ready = true; scene.updateMatrixWorld(); camera.updateMatrixWorld(); VIEW.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
    f(renderer, scene, camera, VIEW);
  }
}
