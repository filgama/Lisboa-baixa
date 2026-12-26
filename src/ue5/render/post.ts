/**
 * Imagem final em luz linear: oclusão ambiente, nevoeiro volumétrico com a sombra da lanterna,
 * brilho das fontes de luz e curva ACES, por esta ordem.
 */
import * as THREE from 'three';

/** 0: direto para o ecrã; 1: tudo, com o ar e a oclusão a um terço da resolução e metade dos passos; 2: tudo a sério */
export type PostLevel = 0 | 1 | 2;
export interface Air { density: number; colour: THREE.Color; floor: number; time: number; lamp: THREE.SpotLight | null }

const LIGHTS = 4, MIPS = 5;
/** passos do nevoeiro e amostras da oclusão */
const FINE = new THREE.Vector2(16, 12), LIGHT = new THREE.Vector2(9, 7);
const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const IGN = 'float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';

/** ruído de valor em volume, que se repete sem costura */
function noiseVolume(n = 32): THREE.Data3DTexture {
  const a = new Uint8Array(n * n * n);
  let s = 1417;
  for (let i = 0; i < a.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; a[i] = s >>> 24; }
  const t = new THREE.Data3DTexture(a, n, n, n);
  t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
const pass = (fragmentShader: string, uniforms: Record<string, unknown>, extra: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({
  vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
  uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), ...extra,
});

/** cor em 11-11-10 bits onde a placa a sabe escrever; há telemóveis que só escrevem meia precisão */
export const small = (r: THREE.WebGLRenderer): THREE.RenderTargetOptions => r.extensions.has('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType };

export class PostFx {
  level: PostLevel;
  /** fração da resolução do ecrã a que a cena se desenha; o passo final amplia com nitidez */
  scale = 1;
  readonly timer: GpuTimer;
  readonly target: THREE.WebGLRenderTarget;
  private readonly half: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private readonly mips: THREE.WebGLRenderTarget[] = [];
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly stage = new THREE.Scene();
  private readonly eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly noise = noiseVolume();
  private readonly size = new THREE.Vector2();
  private lamps: THREE.PointLight[] = [];
  private scan = 0;
  private readonly v = new THREE.Vector3();
  private readonly air: THREE.ShaderMaterial;
  private readonly blur: THREE.ShaderMaterial;
  private readonly down: THREE.ShaderMaterial;
  private readonly up: THREE.ShaderMaterial;
  private readonly final: THREE.ShaderMaterial;

  constructor(private readonly renderer: THREE.WebGLRenderer, level: PostLevel, samples = 4) {
    this.level = level;
    this.timer = new GpuTimer(renderer);
    const hdr = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.target = hdr({ depthBuffer: true, samples });
    this.target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.half = [hdr(), hdr()];
    // o brilho não precisa de alfa: 11-11-10 bits, metade da largura de banda
    for (let i = 0; i < MIPS; i++) this.mips.push(hdr(small(renderer)));
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);

    this.air = pass(`
      precision highp sampler3D;
      uniform sampler2D tDepth;uniform sampler3D tNoise;uniform sampler2DShadow tShadow;
      uniform mat4 uInvP,uCam,uShadow;uniform vec2 uTexel;uniform float uProj,uDens,uFloor,uTime,uHasShadow;uniform vec3 uFog;
      uniform vec3 uLampP,uLampD,uLampC;uniform vec4 uLampK;
      uniform vec3 uPtP[${LIGHTS}],uPtC[${LIGHTS}];uniform float uPtR[${LIGHTS}];uniform int uLit;uniform ivec2 uSteps;
      varying vec2 vUv;${IGN}
      vec3 at(vec2 uv){float z=textureLod(tDepth,uv,0.).r;vec4 p=uInvP*vec4(vec3(uv,z)*2.-1.,1.);return p.xyz/p.w;}
      vec3 nearer(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
      float occlusion(vec3 p,float rnd){
        vec3 l=p-at(vUv-vec2(uTexel.x,0.)),r=at(vUv+vec2(uTexel.x,0.))-p,d=p-at(vUv-vec2(0.,uTexel.y)),u=at(vUv+vec2(0.,uTexel.y))-p;
        vec3 n=normalize(cross(nearer(l,r),nearer(d,u)));
        float R=.7,s=clamp(R*uProj/-p.z,uTexel.y*3.,.16),sum=0.;
        float N=float(uSteps.y);for(int i=0;i<uSteps.y;i++){
          float k=(float(i)+.5)/N,a=float(i)*2.399963+rnd*6.28318;
          vec2 o=vec2(cos(a)*uTexel.x/uTexel.y,sin(a))*s*k;
          vec3 w=at(vUv+o)-p;float d2=dot(w,w);
          sum+=max(0.,dot(w,n)-.012-.004*-p.z)/(d2+.012)*smoothstep(R*R,0.,d2)*sqrt(d2);
        }
        return mix(pow(clamp(1.-sum*2.52/N,0.,1.),1.5),1.,smoothstep(28.,46.,-p.z));
      }
      float haze(vec3 p){vec3 w=vec3(uTime*.11,-uTime*.02,uTime*.06);
        float n=texture(tNoise,(p*.55+w)/8.).r*.62+texture(tNoise,(p*1.7-w*1.6)/8.).r*.38;
        return smoothstep(.3,.78,n)*(.3+1.4*exp(-max(p.y-uFloor,0.)*.85));}
      void main(){
        vec3 p=at(vUv);float rnd=ign(gl_FragCoord.xy),far=min(length(p),26.);
        vec3 dir=normalize(mat3(uCam)*p),eye=uCam[3].xyz,S=vec3(0.);float T=1.,prev=0.;
        for(int i=0;i<uSteps.x;i++){
          float k=(float(i)+rnd)/float(uSteps.x),t=far*k*k,ds=t-prev;prev=t;vec3 q=eye+dir*t;
          float h=haze(q)*uDens,m=(uDens*.35+h)*ds;
          vec3 L=vec3(0.);
          vec3 o=q-uLampP;float d=length(o),c=dot(o/max(d,.01),uLampD);
          if(c>uLampK.x){
            float a=smoothstep(uLampK.x,uLampK.y,c)*pow(max(d,1.7),-uLampK.z)*pow(clamp(1.-pow(d/uLampK.w,4.),0.,1.),2.);
            if(uHasShadow>.5){vec4 s=uShadow*vec4(q,1.);s.xyz/=s.w;a*=texture(tShadow,vec3(s.xy,s.z-.0006));}
            float g=dot(dir,uLampD);a*=.026+.05*pow(max(-g,0.),4.)+.018*pow(max(g,0.),3.);
            L+=uLampC*a;
          }
          for(int j=0;j<uLit;j++){vec3 e=uPtP[j]-q;float d2=dot(e,e);L+=uPtC[j]*.06/(d2+.35)*pow(clamp(1.-d2/(uPtR[j]*uPtR[j]),0.,1.),2.);}
          S+=T*(L*m*1.15+uFog*(1.-exp(-h*ds*.9)));T*=exp(-h*ds*.9);
        }
        gl_FragColor=vec4(S,occlusion(p,rnd)*T);
        if(p.z<-900.)gl_FragColor.a=T;
      }`, {
      tDepth: null, tNoise: this.noise, tShadow: null, uInvP: null, uCam: null, uShadow: new THREE.Matrix4(), uTexel: new THREE.Vector2(), uProj: 1, uDens: 0, uFloor: 0, uTime: 0, uHasShadow: 0,
      uFog: new THREE.Color(), uLampP: new THREE.Vector3(), uLampD: new THREE.Vector3(0, 0, -1), uLampC: new THREE.Color(), uLampK: new THREE.Vector4(2, 3, 1, 1),
      uPtP: Array.from({ length: LIGHTS }, () => new THREE.Vector3()), uPtC: Array.from({ length: LIGHTS }, () => new THREE.Color(0)), uPtR: new Array(LIGHTS).fill(1), uLit: 0, uSteps: FINE,
    });

    // desfoca sem passar por cima das arestas
    const LIN = 'uniform vec2 uNF;float lin(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}';
    this.blur = pass(`uniform sampler2D tMap,tDepth;uniform vec2 uDir;varying vec2 vUv;${LIN}
      void main(){float c=lin(textureLod(tDepth,vUv,0.).r),w=1.;vec4 s=texture2D(tMap,vUv);
        for(int i=-3;i<=3;i++){if(i==0)continue;vec2 u=vUv+uDir*float(i);float k=exp(-float(i*i)*.12)*exp(-abs(lin(textureLod(tDepth,u,0.).r)-c)*8./max(c*.2,.4));s+=texture2D(tMap,u)*k;w+=k;}
        gl_FragColor=s/w;}`, { tMap: null, tDepth: null, uDir: new THREE.Vector2(), uNF: new THREE.Vector2() });

    this.down = pass(`uniform sampler2D tMap;uniform vec2 uTexel;uniform float uFirst,uExpo;varying vec2 vUv;
      vec3 t(vec2 o){vec3 c=texture2D(tMap,vUv+o*uTexel).rgb;c=c.r+c.g+c.b>=0.?min(c,vec3(60.)):vec3(0.);if(uFirst>.5){c*=uExpo;float l=max(c.r,max(c.g,c.b)),k=clamp(l-.75,0.,.7);k=max(k*k/1.4,l-1.1)/max(l,1e-4);c*=max(k,0.)/(1.+l*.12);}return max(c,vec3(0.));}
      void main(){gl_FragColor=vec4(t(vec2(0.))*.25+(t(vec2(-1.,-1.))+t(vec2(1.,-1.))+t(vec2(-1.,1.))+t(vec2(1.,1.)))*.125+(t(vec2(-1.9,0.))+t(vec2(1.9,0.))+t(vec2(0.,-1.9))+t(vec2(0.,1.9)))*.0625,1.);}`,
      { tMap: null, uTexel: new THREE.Vector2(), uFirst: 0, uExpo: 1 });
    this.up = pass(`uniform sampler2D tMap;uniform vec2 uTexel;varying vec2 vUv;
      vec3 t(float x,float y){return texture2D(tMap,vUv+vec2(x,y)*uTexel).rgb;}
      void main(){gl_FragColor=vec4((t(0.,0.)*4.+(t(1.,0.)+t(-1.,0.)+t(0.,1.)+t(0.,-1.))*2.+t(1.,1.)+t(-1.,1.)+t(1.,-1.)+t(-1.,-1.))/16.,1.);}`,
      { tMap: null, uTexel: new THREE.Vector2() }, { blending: THREE.AdditiveBlending, transparent: true });

    this.final = pass(`uniform sampler2D tMap,tBloom,tAir,tDepth;uniform vec2 uHalf,uNF;uniform float uAir,uBloom,uExpo,uSharp;uniform vec2 uPx;varying vec2 vUv;${IGN}
      float lin(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
      // o ar foi calculado a metade: junta só vizinhos à mesma distância
      vec4 air(){float c=lin(textureLod(tDepth,vUv,0.).r),w=1e-4;vec4 s=texture2D(tAir,vUv)*w;
        for(int i=0;i<4;i++){vec2 u=vUv+(vec2(float(i&1),float(i>>1))-.5)*uHalf;float k=1./(.02+abs(lin(textureLod(tDepth,u,0.).r)-c)/max(c,.1));s+=texture2D(tAir,u)*k;w+=k;}return s/w;}
      // ampliação com contraste local: devolve a aresta que a resolução mais baixa amolece, sem halos
      vec3 pick(vec2 u){vec3 c=texture2D(tMap,u).rgb;return c.r+c.g+c.b>=0.?c:vec3(0.);}
      float lum(vec3 c){float l=dot(c,vec3(.3,.59,.11))*uExpo;return l/(1.+l);}
      vec3 sharp(){vec3 c=pick(vUv);if(uSharp<=0.)return c;
        vec3 n=pick(vUv+vec2(0.,uPx.y)),s=pick(vUv-vec2(0.,uPx.y)),e=pick(vUv+vec2(uPx.x,0.)),w=pick(vUv-vec2(uPx.x,0.));
        float a=lum(n),b=lum(s),d=lum(e),f=lum(w),m=lum(c),lo=min(m,min(min(a,b),min(d,f))),hi=max(m,max(max(a,b),max(d,f)));
        float k=-sqrt(clamp(min(lo,1.-hi)/max(hi,1e-3),0.,1.))*uSharp;
        return max((c+(n+s+e+w)*k)/(1.+4.*k),vec3(0.));}
      void main(){vec3 c=sharp();
        if(uAir>.5){vec4 a=air();float l=dot(c,vec3(.3,.59,.11))*uExpo;c=c*mix(a.a,1.,smoothstep(.5,2.5,l)*.7)+a.rgb;}
        c+=texture2D(tBloom,vUv).rgb*uBloom/uExpo;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(ign(gl_FragCoord.xy)-.5)/255.;
      }`, { tMap: this.target.texture, tBloom: this.mips[0].texture, tAir: this.half[0].texture, tDepth: this.target.depthTexture, uHalf: new THREE.Vector2(), uNF: new THREE.Vector2(), uAir: 0, uBloom: 0.16, uExpo: 1, uSharp: 0, uPx: new THREE.Vector2() }, { toneMapped: true });
  }

  private fit(): void {
    const s = this.renderer.getDrawingBufferSize(this.size), w = Math.max(2, Math.round(s.x * this.scale)), h = Math.max(2, Math.round(s.y * this.scale));
    // o ar é difuso: acima de 960 de largura só custava mais
    const k = this.level === 2 ? Math.min(0.5, 960 / w) : Math.min(1 / 3, 560 / w); for (const t of this.half) t.setSize(Math.ceil(w * k), Math.ceil(h * k));
    if (this.target.width === w && this.target.height === h) return;
    this.target.setSize(w, h);
    this.mips.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  private run(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.stage, this.eye);
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, air: Air): void {
    const r = this.renderer;
    if (this.level === 0) { r.setRenderTarget(null); r.render(scene, camera); return; }
    this.fit();
    r.setRenderTarget(this.target);
    r.render(scene, camera);

    const depth = this.target.depthTexture, auto = r.autoClear;
    {
      const u = this.air.uniforms, w = this.half[0].width, h = this.half[0].height;
      u.tDepth.value = depth; u.uInvP.value = camera.projectionMatrixInverse; u.uCam.value = camera.matrixWorld;
      u.uSteps.value = this.level === 2 ? FINE : LIGHT;
      u.uTexel.value.set(1 / w, 1 / h); u.uProj.value = camera.projectionMatrix.elements[5] / 2;
      u.uDens.value = air.density; u.uFog.value.copy(air.colour); u.uFloor.value = air.floor; u.uTime.value = air.time;
      this.lantern(air.lamp);
      this.nearLamps(scene, camera);
      this.run(this.air, this.half[0]);
      const b = this.blur.uniforms;
      b.tDepth.value = depth; b.uNF.value.set(camera.near, camera.far);
      b.tMap.value = this.half[0].texture; b.uDir.value.set(1 / w, 0); this.run(this.blur, this.half[1]);
      b.tMap.value = this.half[1].texture; b.uDir.value.set(0, 1 / h); this.run(this.blur, this.half[0]);
    }

    const d = this.down.uniforms;
    for (let i = 0; i < MIPS; i++) {
      const from = i ? this.mips[i - 1] : this.target;
      d.tMap.value = from.texture; d.uTexel.value.set(1 / from.width, 1 / from.height); d.uFirst.value = i ? 0 : 1; d.uExpo.value = r.toneMappingExposure;
      this.run(this.down, this.mips[i]);
    }
    r.autoClear = false;
    for (let i = MIPS - 1; i > 0; i--) {
      this.up.uniforms.tMap.value = this.mips[i].texture;
      this.up.uniforms.uTexel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
      this.run(this.up, this.mips[i - 1]);
    }
    r.autoClear = auto;

    const f = this.final.uniforms;
    f.uAir.value = 1; f.uExpo.value = r.toneMappingExposure;
    f.uHalf.value.set(1 / this.half[0].width, 1 / this.half[0].height); f.uNF.value.set(camera.near, camera.far);
    f.uPx.value.set(1 / this.target.width, 1 / this.target.height); f.uSharp.value = this.scale < 0.99 ? 0.08 + 0.1 * (1 - this.scale) : 0;
    this.run(this.final, null);
  }

  private lantern(l: THREE.SpotLight | null): void {
    const u = this.air.uniforms, map = l?.castShadow && this.renderer.shadowMap.enabled ? l.shadow.map?.depthTexture ?? null : null;
    u.tShadow.value = map; u.uHasShadow.value = map ? 1 : 0;
    if (!l || !l.visible || l.intensity < 0.01) { u.uLampK.value.x = 2; return; }
    l.getWorldPosition(u.uLampP.value);
    u.uLampD.value.copy(l.target.getWorldPosition(this.v)).sub(u.uLampP.value).normalize();
    u.uLampC.value.copy(l.color).multiplyScalar(l.intensity);
    u.uLampK.value.set(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)), l.decay, l.distance || 60);
    u.uShadow.value.copy(l.shadow.matrix);
  }
  /** os candeeiros mais próximos ganham halo */
  /** cena nova, luzes novas */
  rescan(): void { this.scan = 0; }
  private nearLamps(scene: THREE.Scene, camera: THREE.Camera): void {
    if (this.scan-- <= 0) { this.scan = 30; this.lamps = []; scene.traverseVisible((o) => { if ((o as THREE.PointLight).isPointLight) this.lamps.push(o as THREE.PointLight); }); }
    const u = this.air.uniforms, c = this.v.setFromMatrixPosition(camera.matrixWorld).clone();
    const near = this.lamps.filter((l) => l.visible && l.intensity > 0.02).map((l) => ({ l, d: l.getWorldPosition(this.v).distanceTo(c) })).filter((q) => q.d < 34).sort((a, b) => a.d - b.d);
    u.uLit.value = Math.min(LIGHTS, near.length);
    for (let i = 0; i < LIGHTS; i++) {
      const l = near[i]?.l;
      if (!l) { u.uPtC.value[i].setRGB(0, 0, 0); continue; }
      l.getWorldPosition(u.uPtP.value[i]);
      u.uPtC.value[i].copy(l.color).multiplyScalar(l.intensity);
      u.uPtR.value[i] = l.distance || 20;
    }
  }

  dispose(): void {
    this.timer.dispose();
    this.target.depthTexture?.dispose();
    [this.target, ...this.half, ...this.mips].forEach((t) => t.dispose());
    [this.air, this.blur, this.down, this.up, this.final].forEach((m) => m.dispose());
    this.noise.dispose();
    this.quad.geometry.dispose();
  }
}

/** tempo que a placa gastou no fotograma, em ms; 0 enquanto não se sabe (nem todos os navegadores o dizem) */
export class GpuTimer {
  ms = 0;
  /** quantas medidas já chegaram */
  seen = 0;
  readonly able: boolean;
  private readonly gl: WebGL2RenderingContext;
  private readonly ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private readonly wait: WebGLQuery[] = [];
  private open = false;
  constructor(r: THREE.WebGLRenderer) { this.gl = r.getContext() as WebGL2RenderingContext; this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.able = !!this.ext; }
  begin(): void {
    const { gl, ext } = this; if (!ext) return;
    while (this.wait.length && gl.getQueryParameter(this.wait[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.wait.shift()!; if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { const t = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.ms = this.ms ? this.ms + (t - this.ms) * 0.12 : t; this.seen++; } gl.deleteQuery(q);
    }
    if (this.wait.length > 3) return;
    const q = gl.createQuery(); if (!q) return;
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q); this.wait.push(q); this.open = true;
  }
  end(): void { if (this.open) { this.gl.endQuery(this.ext!.TIME_ELAPSED_EXT); this.open = false; } }
  reset(): void { this.ms = 0; this.seen = 0; }
  dispose(): void { this.wait.forEach((q) => this.gl.deleteQuery(q)); this.wait.length = 0; }
}
