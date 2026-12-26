/**
 * Imagem final em luz linear: oclusão ambiente, nevoeiro volumétrico com a sombra da lanterna,
 * brilho das fontes de luz e curva ACES, por esta ordem.
 */
import * as THREE from 'three';

/** 0: direto para o ecrã; 1: tudo, com o ar e a oclusão a um terço da resolução e metade dos passos; 2: tudo a sério */
export type PostLevel = 0 | 1 | 2;
export interface Air { density: number; colour: THREE.Color; floor: number; time: number; lamp: THREE.SpotLight | null; /** alcance da oclusão, em metros */ reach?: number }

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
  /** sem isto não há nevoeiro nem oclusão: o último recurso */
  misty = true;
  /** curva das sombras: acima de 1 abre-as */
  lift = 1;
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
  private readonly merge: THREE.ShaderMaterial;
  private readonly final: THREE.ShaderMaterial;
  /** a cena com o ar, antes de ampliar */
  private readonly joined: THREE.WebGLRenderTarget;

  constructor(private readonly renderer: THREE.WebGLRenderer, level: PostLevel, samples = 4) {
    this.level = level;
    this.timer = new GpuTimer(renderer);
    const hdr = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.target = hdr({ depthBuffer: true, samples });
    this.target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.half = [hdr(), hdr()];
    this.joined = hdr(small(renderer));
    // o brilho não precisa de alfa: 11-11-10 bits, metade da largura de banda
    for (let i = 0; i < MIPS; i++) this.mips.push(hdr(small(renderer)));
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);

    this.air = pass(`
      precision highp sampler3D;
      uniform sampler2D tDepth;uniform sampler3D tNoise;uniform sampler2DShadow tShadow;
      uniform mat4 uInvP,uCam,uShadow;uniform vec2 uTexel;uniform float uProj,uDens,uFloor,uTime,uHasShadow;uniform vec3 uFog;uniform float uReach;
      uniform vec3 uLampP,uLampD,uLampC;uniform vec4 uLampK;
      uniform vec3 uPtP[${LIGHTS}],uPtC[${LIGHTS}];uniform float uPtR[${LIGHTS}];uniform int uLit;uniform ivec2 uSteps;
      varying vec2 vUv;${IGN}
      vec3 at(vec2 uv){float z=textureLod(tDepth,uv,0.).r;vec4 p=uInvP*vec4(vec3(uv,z)*2.-1.,1.);return p.xyz/p.w;}
      vec3 nearer(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
      float occlusion(vec3 p,float rnd){
        vec3 l=p-at(vUv-vec2(uTexel.x,0.)),r=at(vUv+vec2(uTexel.x,0.))-p,d=p-at(vUv-vec2(0.,uTexel.y)),u=at(vUv+vec2(0.,uTexel.y))-p;
        vec3 n=normalize(cross(nearer(l,r),nearer(d,u)));
        float R=uReach,s=clamp(R*uProj/-p.z,uTexel.y*3.,.16),sum=0.;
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
      tDepth: null, tNoise: this.noise, tShadow: null, uInvP: null, uCam: null, uShadow: new THREE.Matrix4(), uTexel: new THREE.Vector2(), uProj: 1, uDens: 0, uFloor: 0, uReach: .7, uTime: 0, uHasShadow: 0,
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

    // o ar foi calculado a metade: junta só vizinhos à mesma distância
    const JOIN = `float lin(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
      vec4 airAt(float c){float w=1e-4;vec4 s=texture2D(tAir,vUv)*w;
        for(int i=0;i<4;i++){vec2 u=vUv+(vec2(float(i&1),float(i>>1))-.5)*uHalf;float k=1./(.02+abs(lin(textureLod(tDepth,u,0.).r)-c)/max(c,.1));s+=texture2D(tAir,u)*k;w+=k;}return s/w;}
      // numa silhueta o píxel já traz as duas cores misturadas: o ar mistura-se na mesma conta, senão a aresta sai picotada
      vec4 air(){vec2 t=1./vec2(textureSize(tDepth,0));float c=lin(textureLod(tDepth,vUv,0.).r);
        vec4 d=vec4(lin(textureLod(tDepth,vUv+vec2(t.x,0.),0.).r),lin(textureLod(tDepth,vUv-vec2(t.x,0.),0.).r),lin(textureLod(tDepth,vUv+vec2(0.,t.y),0.).r),lin(textureLod(tDepth,vUv-vec2(0.,t.y),0.).r));
        vec4 a=airAt(c);float lo=min(c,min(min(d.x,d.y),min(d.z,d.w))),hi=max(c,max(max(d.x,d.y),max(d.z,d.w)));
        if(hi>lo*1.15+.1){float m=(lo+hi)*.5,k=dot(step(vec4(m),d),vec4(.15))+step(m,c)*.4;a=mix(airAt(lo),airAt(hi),k);}
        return a;}
      vec3 join(vec3 c){vec4 a=air();float l=dot(c,vec3(.3,.59,.11))*uExpo;return c*mix(a.a,1.,smoothstep(.5,2.5,l)*.7)+a.rgb;}`;
    // ao ampliar, o ar junta-se antes: depois, a profundidade de baixa resolução recortava as silhuetas em escada
    this.merge = pass(`uniform sampler2D tMap,tAir,tDepth;uniform vec2 uHalf,uNF;uniform float uExpo;varying vec2 vUv;
      ${JOIN}
      void main(){vec3 c=texture2D(tMap,vUv).rgb;gl_FragColor=vec4(join(c.r+c.g+c.b>=0.?c:vec3(0.)),1.);}`, { tMap: this.target.texture, tAir: this.half[0].texture, tDepth: this.target.depthTexture, uHalf: new THREE.Vector2(), uNF: new THREE.Vector2(), uExpo: 1 });
    this.final = pass(`uniform sampler2D tMap,tBloom,tAir,tDepth;uniform vec2 uHalf,uNF;uniform float uAir,uBloom,uExpo,uGrow,uLift;uniform vec2 uPx;varying vec2 vUv;${IGN}
      ${JOIN}
      vec3 pick(vec2 u){vec3 c=texture2D(tMap,u).rgb;return c.r+c.g+c.b>=0.?c:vec3(0.);}
      // comprimida como o olho a vê: uma lâmpada não esmaga a aresta ao lado
      vec4 soft(ivec2 p){vec3 c=texelFetch(tMap,clamp(p,ivec2(0),textureSize(tMap,0)-1),0).rgb*uExpo;c=c.r+c.g+c.b>=0.?c:vec3(0.);c/=1.+max(c.r,max(c.g,c.b));return vec4(c,dot(c,vec3(.3,.59,.11)));}
      // ampliação que segue as arestas, segundo a ideia do FSR 1 (AMD): doze vizinhos num filtro esticado ao longo da aresta
      vec3 grow(){
        vec2 q=vUv/uPx-.5,f=fract(q);ivec2 o=ivec2(floor(q));
        vec4 b=soft(o+ivec2(0,-1)),c=soft(o+ivec2(1,-1)),e=soft(o+ivec2(-1,0)),g=soft(o),h=soft(o+ivec2(1,0)),i=soft(o+ivec2(2,0)),
          j=soft(o+ivec2(-1,1)),k=soft(o+ivec2(0,1)),l=soft(o+ivec2(1,1)),m=soft(o+ivec2(2,1)),n=soft(o+ivec2(0,2)),p=soft(o+ivec2(1,2));
        // inclinação da luz em cada um dos quatro píxeis do meio
        vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
        vec2 d=vec2(h.a-e.a,k.a-b.a)*w.x+vec2(i.a-g.a,l.a-c.a)*w.y+vec2(l.a-j.a,n.a-g.a)*w.z+vec2(m.a-k.a,p.a-h.a)*w.w;
        float r=dot(d,d);vec3 lo=min(min(g.rgb,h.rgb),min(k.rgb,l.rgb)),hi=max(max(g.rgb,h.rgb),max(k.rgb,l.rgb));
        float edge=smoothstep(.02,.22,sqrt(r));d=r<1e-7?vec2(1.,0.):d*inversesqrt(r);
        float st=1./max(abs(d.x),abs(d.y));vec2 len=vec2(1.+(st-1.)*edge,1.-.5*edge);float lob=.5-.29*edge,cut=1./lob;
        vec4 s=vec4(0.);
        #define TAP(P,C) {vec2 v=vec2(P)-f;v=vec2(dot(v,d),dot(v,vec2(-d.y,d.x)))*len;float x=min(dot(v,v),cut),a=.4*x-1.,z=lob*x-1.;a*=a;z*=z;s+=vec4(C.rgb,1.)*(1.5625*a-.5625)*z;}
        TAP(vec2(0.,-1.),b) TAP(vec2(1.,-1.),c) TAP(vec2(-1.,0.),e) TAP(vec2(0.,0.),g) TAP(vec2(1.,0.),h) TAP(vec2(2.,0.),i)
        TAP(vec2(-1.,1.),j) TAP(vec2(0.,1.),k) TAP(vec2(1.,1.),l) TAP(vec2(2.,1.),m) TAP(vec2(0.,2.),n) TAP(vec2(1.,2.),p)
        vec3 t=clamp(s.rgb/s.a,lo,hi);return t/(max(1e-3,1.-max(t.r,max(t.g,t.b)))*uExpo);}
      void main(){vec3 c=uGrow>.5?grow():pick(vUv);
        if(uAir>.5)c=join(c);
        c+=texture2D(tBloom,vUv).rgb*uBloom/uExpo;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // brilho escolhido pelo jogador: abre as sombras sem queimar as luzes
        gl_FragColor.rgb=pow(max(gl_FragColor.rgb,vec3(0.)),vec3(uLift));
        gl_FragColor.rgb+=(ign(gl_FragCoord.xy)-.5)/255.;
      }`, { tMap: this.target.texture, tBloom: this.mips[0].texture, tAir: this.half[0].texture, tDepth: this.target.depthTexture, uHalf: new THREE.Vector2(), uNF: new THREE.Vector2(), uAir: 0, uBloom: 0.16, uExpo: 1, uLift: 1, uGrow: 0, uPx: new THREE.Vector2() }, { toneMapped: true });
  }

  /** amostras por píxel; num ecrã denso bastam duas */
  set samples(n: number) { if (this.target.samples !== n) { this.target.samples = n; this.target.dispose(); } }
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
    if (this.misty) {
      const u = this.air.uniforms, w = this.half[0].width, h = this.half[0].height;
      u.tDepth.value = depth; u.uInvP.value = camera.projectionMatrixInverse; u.uCam.value = camera.matrixWorld;
      u.uSteps.value = this.level === 2 ? FINE : LIGHT;
      u.uTexel.value.set(1 / w, 1 / h); u.uProj.value = camera.projectionMatrix.elements[5] / 2;
      u.uDens.value = air.density; u.uReach.value = air.reach ?? .7; u.uFog.value.copy(air.colour); u.uFloor.value = air.floor; u.uTime.value = air.time;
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
    f.uLift.value = 1 / this.lift;
    f.uAir.value = this.misty ? 1 : 0; f.uExpo.value = r.toneMappingExposure;
    f.uHalf.value.set(1 / this.half[0].width, 1 / this.half[0].height); f.uNF.value.set(camera.near, camera.far);
    f.uPx.value.set(1 / this.target.width, 1 / this.target.height); f.uGrow.value = this.target.width < this.size.x ? 1 : 0;
    const up = f.uGrow.value > 0; f.tMap.value = this.target.texture;
    if (up && this.misty) {
      const g = this.merge.uniforms; if (this.joined.width !== this.target.width || this.joined.height !== this.target.height) this.joined.setSize(this.target.width, this.target.height);
      g.uHalf.value.copy(f.uHalf.value); g.uNF.value.copy(f.uNF.value); g.uExpo.value = f.uExpo.value; this.run(this.merge, this.joined);
      f.tMap.value = this.joined.texture; f.uAir.value = 0;
    }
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
    [this.target, this.joined, ...this.half, ...this.mips].forEach((t) => t.dispose());
    [this.air, this.blur, this.down, this.up, this.merge, this.final].forEach((m) => m.dispose());
    this.noise.dispose();
    this.quad.geometry.dispose();
  }
}

/** tempo que a placa gastou no fotograma, em ms; 0 enquanto não se sabe (nem todos os navegadores o dizem) */
export class GpuTimer {
  ms = 0;
  /** quantas medidas já chegaram */
  seen = 0;
  able: boolean;
  private readonly gl: WebGL2RenderingContext;
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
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
  /** depois de perder o contexto as perguntas antigas nunca mais têm resposta */
  restore(): void { this.wait.length = 0; this.open = false; this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.able = !!this.ext; this.reset(); }
  dispose(): void { this.wait.forEach((q) => this.gl.deleteQuery(q)); this.wait.length = 0; }
}
