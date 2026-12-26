/** Luva de couro vista de perto: pregas nas articulações, costuras com linha e grão, calculadas no fragmento a partir do esqueleto da mão. */
import * as THREE from 'three';

/** quatro pontos por dedo (nó, duas articulações, ponta), relativos ao pulso esquerdo; medidos no modelo por `tools/models/hero.py` */
const DIGITS = [
  [0.0251, -0.0854, 0.0701], [-0.0106, -0.1066, 0.0665], [-0.0269, -0.0902, 0.0562], [-0.0274, -0.0693, 0.0453],
  [0.0353, -0.0853, 0.0345], [-0.0094, -0.1072, 0.0363], [-0.027, -0.0842, 0.0274], [-0.0243, -0.058, 0.0174],
  [0.0323, -0.0891, 0.0055], [-0.0068, -0.1081, 0.0068], [-0.0209, -0.0872, -0.0013], [-0.0162, -0.0647, -0.01],
  [0.0273, -0.0928, -0.0212], [-0.0015, -0.1088, -0.0207], [-0.0122, -0.0932, -0.0274], [-0.0086, -0.0762, -0.0342],
  [-0.0113, -0.0373, 0.0416], [-0.0493, -0.0604, 0.0556], [-0.0545, -0.0868, 0.036], [-0.062, -0.1047, 0.0114],
];
const HEAD = `
uniform vec3 uDigit[20],uWristL,uWristR;uniform float uGlove;float gGlove=0.,gGloveH=0.,gGloveR=.5;
float gvh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float gvn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(gvh(i),gvh(i+vec3(1,0,0)),f.x),mix(gvh(i+vec3(0,1,0)),gvh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gvh(i+vec3(0,0,1)),gvh(i+vec3(1,0,1)),f.x),mix(gvh(i+vec3(0,1,1)),gvh(i+vec3(1,1,1)),f.x),f.y),f.z);}
// distância às fronteiras de células: o desenho da pele curtida
float gvc(vec3 x){vec3 i=floor(x),f=fract(x);float a=9.,b=9.;for(int k=0;k<27;k++){vec3 o=vec3(float(k%3),float((k/3)%3),float(k/9))-1.;vec3 r=o-f+vec3(gvh(i+o),gvh(i+o+7.3),gvh(i+o+13.1))*.9;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
float line(float x,float w){return exp(-x*x/(w*w));}
`;
const COLOUR = `
if(uGlove>.5){vec3 p=vBP-uWristL;
  if(p.y<.012&&length(p-vec3(-.01,-.07,.02))<.12){
    float best=9.,h=0.,groove=0.,thread=0.,worn=0.;int bi=0,bs=0;
    for(int i=0;i<5;i++)for(int s=0;s<3;s++){vec3 a=uDigit[i*4+s],b=uDigit[i*4+s+1],e=b-a;float k=clamp(dot(p-a,e)/dot(e,e),0.,1.),d=length(p-a-e*k);if(d<best){best=d;bi=i;bs=s;}}
    vec3 A=uDigit[bi*4],K1=uDigit[bi*4+1],K2=uDigit[bi*4+2],T=uDigit[bi*4+3],hinge=normalize(cross(K1-A,T-K1));
    float wob=(gvn(p*260.)-.5)*.0016+(gvn(p*90.)-.5)*.0034,onF=smoothstep(.024,.017,best);
    for(int q=0;q<2;q++){vec3 K=q==0?K1:K2,a=q==0?A:K1,b=q==0?K2:T;vec3 along=normalize(normalize(K-a)+normalize(b-K)),inward=normalize(normalize(a-K)+normalize(b-K)),v=p-K;
      float s=dot(v,along)+wob,side=dot(normalize(v),inward),nearK=smoothstep(.026,.014,length(v))*onF;
      // por dentro o couro dobra em três pregas fundas; por fora estica e gasta-se
      float inn=smoothstep(-.35,.45,side)*nearK,ext=smoothstep(.1,-.6,side)*nearK;
      float f=line(s,.0011)+.75*line(s-.0044,.0009)+.7*line(s+.0041,.0009)+.4*line(s-.0083,.0007)+.4*line(s+.0079,.0007);
      groove+=f*inn;h+=.00075*inn*(.5+.5*cos(clamp(s/.0042,-3.,3.)*6.283))*smoothstep(.013,.003,abs(s));
      float g=.45*line(s-.0024,.0006)+.5*line(s+.0019,.0006)+.35*line(s-.0062,.0005)+.35*line(s+.0058,.0005);groove+=g*ext*.8;worn+=ext*smoothstep(.013,.002,abs(s));}
    // costura ao longo dos dois lados de cada dedo, com pontos de linha
    vec3 a=uDigit[bi*4+bs],b=uDigit[bi*4+bs+1],e=normalize(b-a),v=p-a;float z=dot(v,e);vec3 r=v-e*z,bn2=normalize(cross(hinge,e));float off=dot(r,bn2)+(gvn(p*70.)-.5)*.0012,lat=abs(dot(r,hinge));
    float sm=onF*smoothstep(.35,.75,lat/max(length(r),1e-4));groove+=1.15*line(off,.0008)*sm;h+=.00042*line(abs(off)-.0022,.0014)*sm;
    float st=(z+float(bs)*.017)/.0036;thread=line(abs(off)-.0025,.0006)*sm*smoothstep(.12,.25,fract(st))*smoothstep(.92,.78,fract(st));h+=.00035*thread;
    // palma: vincos largos e couro repuxado
    float palm=1.-onF,fold=abs(gvn(vec3(p.x*30.,p.y*46.+gvn(p*38.)*2.2,p.z*30.))*2.-1.);groove+=palm*.7*smoothstep(.13,.0,fold);
    float cell=gvc(p*620.),big=gvn(p*55.),fine=gvn(p*1900.);
    float px=length(fwidth(p));float close=smoothstep(.0011,.00035,px);
    h+=close*(.00007*smoothstep(.0,.35,cell)+.000018*fine)+.0005*big*palm+(gvn(p*140.)-.5)*.0005;
    groove=min(groove,1.4);h-=.0011*groove;gGlove=1.;gGloveH=h;
    worn=clamp(worn+smoothstep(.55,.85,big)*.35,0.,1.);
    diffuseColor.rgb*=(.8+.26*smoothstep(0.,.3,cell)*close+.13*(1.-close))*(1.-.62*min(groove,1.));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.7+vec3(.02,.014,.008),worn*.55);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.165,.105),thread*.8);
    gGloveR=clamp(.6-.12*worn+.22*groove+.12*(gvn(p*120.)-.5)-.1*smoothstep(.0,.4,cell)*close,.38,.95);
  }}
`;
/** mão direita, nua: a mesma leitura do esqueleto, espelhada, com pregas nos nós, tendões, unhas, poros e a sujidade da noite */
const SKIN = `
if(vBP.x<0.){vec3 p=vBP-uWristR;p.x=-p.x;p.y-=.005;
  float px=length(fwidth(p)),near=smoothstep(.0022,.0007,px);
  if(near>0.&&p.y<.02&&length(p-vec3(-.01,-.06,.02))<.115){
    float best=9.,next=9.,h=0.,groove=0.;int bi=0,bs=0;
    for(int i=0;i<5;i++){float m=9.;int ms=0;for(int s=0;s<3;s++){vec3 a=uDigit[i*4+s],b=uDigit[i*4+s+1],e=b-a;float k=clamp(dot(p-a,e)/dot(e,e),0.,1.),d=length(p-a-e*k);if(d<m){m=d;ms=s;}}if(m<best){next=best;best=m;bi=i;bs=ms;}else if(m<next)next=m;}
    vec3 A=uDigit[bi*4],K1=uDigit[bi*4+1],K2=uDigit[bi*4+2],T=uDigit[bi*4+3],hinge=normalize(cross(K1-A,T-K1));
    float wob=(gvn(p*330.)-.5)*.0012+(gvn(p*110.)-.5)*.0026,onF=smoothstep(.022,.013,best),red=0.,nail=0.;
    // entre dedos encostados há sempre uma sombra funda
    float gap=line(next-best+wob*.4,.0016)*smoothstep(.024,.012,best);groove+=1.2*gap;h-=.0009*gap;
    for(int q=0;q<3;q++){vec3 K=q==0?A:q==1?K1:K2,a=q==0?vec3(0.,.0,.02):q==1?A:K1,b=q==0?K1:q==1?K2:T;vec3 along=normalize(normalize(K-a)+normalize(b-K)),inward=normalize(normalize(a-K)+normalize(b-K)),v=p-K;
      float s=dot(v,along)+wob,side=dot(normalize(v),inward),nk=smoothstep(.02,.01,length(v)),ext=smoothstep(.15,-.5,side)*nk,inn=smoothstep(-.2,.4,side)*nk*(q==0?0.:1.);
      // por cima, rugas curtas em leque; por baixo, dois vincos
      float f=.7*line(s,.0005)+.6*line(s-.0019,.0004)+.55*line(s+.0017,.0004)+.4*line(s-.0036,.0004)+.4*line(s+.0034,.0004);
      groove+=f*ext*(q==0?.3:.75)+(.9*line(s,.0006)+.6*line(s-.0024,.0005))*inn;h+=.0007*ext*exp(-dot(v,v)/.00006);red+=ext*smoothstep(.013,.003,length(v));}
    // tendões do pulso aos nós
    float back=1.-onF;for(int i=0;i<4;i++){vec3 a=vec3(.006,.004,.026-.007*float(i)),e=uDigit[i*4]-a,v=p-a;float k=clamp(dot(v,e)/dot(e,e),0.,1.);vec3 q=v-e*k;float d=abs(q.z+.35*q.y);h+=.0011*line(d+wob*.6,.0024)*smoothstep(.0,.03,p.x+.012)*smoothstep(0.,.3,k)*(1.-.6*k);}
    float vein=abs(gvn(vec3(p.x*24.,p.y*30.+gvn(p*30.)*1.6,p.z*44.))*2.-1.);vein=smoothstep(.12,.0,vein)*back;h+=.00035*vein;
    // unha: placa lisa, com lúnula e sabugo
    if(bs==2){vec3 e=T-K2,n2=normalize(e),up=-normalize(normalize(K1-K2)+n2),v=p-K2;float k=dot(v,e)/dot(e,e);vec3 rr=v-n2*dot(v,n2);float u=dot(rr,hinge)/(bi==4?.0074:.0058),w=(k-.8)/.36,rim=pow(abs(u),3.)+pow(abs(w),4.);
      float top=smoothstep(.1,.45,dot(normalize(rr+1e-5),normalize(up-n2*dot(up,n2))));nail=smoothstep(1.,.8,rim)*top;float cut=line(rim-1.,.16)*top;groove+=cut*1.1;h-=.0004*cut;}
    float cell=gvc(p*900.),mot=gvn(p*70.),fine=near*smoothstep(.0009,.0003,px);
    h+=fine*.00005*smoothstep(0.,.3,cell)*(1.-nail);groove=min(groove,1.3);h-=.00055*groove;
    gGlove=near;gGloveH=h*near;
    vec3 c=diffuseColor.rgb;c*=(1.+.16*(mot-.5))*(.9+.13*smoothstep(0.,.25,cell)*fine+.1*(1.-fine));
    c=mix(c,c*vec3(1.06,.74,.66),clamp(red,0.,1.)*.55);c=mix(c,c*vec3(.86,.9,.96),vein*.35);
    // fuligem e lodo ficam nas pregas e à volta das unhas
    float dirt=clamp(groove*.72+smoothstep(.5,.85,gvn(p*48.+3.))*.3*(.6+gvn(p*400.)*.8),0.,1.);
    c=mix(c,mix(c*1.12,vec3(.62,.44,.36),.35)*(1.-.12*smoothstep(.55,.9,gvn(p*300.))),nail);c=mix(c,c*vec3(.34,.27,.22),dirt*(1.-nail*.7));
    diffuseColor.rgb=mix(diffuseColor.rgb,c,near);
    gGloveR=mix(clamp(.52+.2*groove-.08*mot,.35,.9),.3,nail);
  }}
`;
/** acrescenta a luva a um material orgânico; `on` liga-a só nos planos em que a mão enche o ecrã */
export function gloveMaterial(mat: THREE.MeshStandardMaterial, wrist: readonly number[], right: readonly number[]): { value: number } {
  const on = { value: 0 }, before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '-luva3';
  mat.onBeforeCompile = (s, r) => {
    before.call(mat, s, r);
    Object.assign(s.uniforms, { uGlove: on, uWristL: { value: new THREE.Vector3(...wrist) }, uWristR: { value: new THREE.Vector3(...right) }, uDigit: { value: DIGITS.map((p) => new THREE.Vector3(...p)) } });
    s.fragmentShader = s.fragmentShader
      .replace('varying vec2 vSurf;', HEAD + 'varying vec2 vSurf;')
      .replace('float roughnessFactor=', COLOUR + SKIN + 'float roughnessFactor=')
      .replace('float metalnessFactor=', 'if(gGlove>.01)roughnessFactor=mix(roughnessFactor,gGloveR,gGlove);\nfloat metalnessFactor=')
      .replace('{float q=dot(normal,normal);if(!(q>.5', '{if(gGlove>.01){vec3 g1=cross(dFdy(-vViewPosition),normal),g2=cross(normal,dFdx(-vViewPosition));float gd=dot(dFdx(-vViewPosition),g1);normal=normalize(abs(gd)*normal-sign(gd)*(dFdx(gGloveH)*g1+dFdy(gGloveH)*g2));}\nfloat q=dot(normal,normal);if(!(q>.5');
  };
  return on;
}
