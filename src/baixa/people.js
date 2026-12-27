// Transeuntes: corpos digitalizados com o passo guardado numa textura; a placa gráfica mistura os fotogramas.
import * as THREE from 'three';
import bin from '../assets/props/gente.bin?inline';
import atlas from '../assets/props/gente.webp?inline';

const FAR = 95;

export function buildPeople(scene, n) {
  const s = atob(bin.slice(bin.indexOf(',') + 1)), B = Uint8Array.from(s, c => c.charCodeAt(0)).buffer, len = new DataView(B).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(B, 4, len))), at = 4 + len, N = head.frames, A = N + (head.still || 0), ROWS = head.rows || 3;
  const map = new THREE.Texture(); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; const im = new Image(); im.onload = () => { map.image = im; map.needsUpdate = true; }; im.src = THREE.DefaultLoadingManager.resolveURL(atlas);
  const kinds = head.parts.map((p, k) => {
    const q = new Uint16Array(B, at + p.pos, p.n * A * 3), t = new Uint16Array(B, at + p.uv, p.n * 2), idx = new Uint16Array(B, at + p.idx, p.i), T = new Float32Array(p.n * A * 2 * 4), P = new Float32Array(p.n * 3), rest = new Float32Array(p.n * 3);
    // vértices iguais com costura no mapa partilham a normal
    const same = new Map(), root = new Uint16Array(p.n); for (let i = 0; i < p.n; i++) { const key = q[i * 3] + '|' + q[i * 3 + 1] + '|' + q[i * 3 + 2]; root[i] = same.get(key) ?? (same.set(key, i), i); }
    for (let f = 0; f < A; f++) {
      for (let i = 0; i < p.n * 3; i++) P[i] = p.lo[i % 3] + q[f * p.n * 3 + i] / 65535 * p.s[i % 3];
      if (!f) rest.set(P); const M = new Float32Array(p.n * 3);
      for (let i = 0; i < p.i; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const v of [a, b, c]) { const r = root[v / 3] * 3; M[r] += x; M[r + 1] += y; M[r + 2] += z; } }
      for (let i = 0; i < p.n; i++) { const r = root[i] * 3, l = Math.hypot(M[r], M[r + 1], M[r + 2]) || 1, o = (f * 2 * p.n + i) * 4; for (let c = 0; c < 3; c++) { T[o + c] = P[i * 3 + c]; T[o + p.n * 4 + c] = M[r + c] / l; } }
    }
    const tex = new THREE.DataTexture(T, p.n, A * 2, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
    const uv = new Float32Array(p.n * 2); for (let i = 0; i < p.n; i++) { uv[i * 2] = t[i * 2] / 65535 / 4; uv[i * 2 + 1] = (1 - t[i * 2 + 1] / 65535) / ROWS; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(rest, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.n * 3).fill(.577), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const own = Math.ceil(n / head.parts.length) + 1, info = new THREE.InstancedBufferAttribute(new Float32Array(own * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('info', info);
    const walk = m => { m.onBeforeCompile = sh => { sh.uniforms.passo = { value: tex }; sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform sampler2D passo;attribute vec3 info;
      vec3 ver(int k){if(info.x<0.)return texelFetch(passo,ivec2(gl_VertexID,(${N}+int(-info.x+.5)-1)*2+k),0).xyz;float f=fract(info.x)*${N}.;int a=int(f)%${N},b=(a+1)%${N};return mix(texelFetch(passo,ivec2(gl_VertexID,a*2+k),0).xyz,texelFetch(passo,ivec2(gl_VertexID,b*2+k),0).xyz,fract(f));}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(ver(1));').replace('#include <begin_vertex>', 'vec3 transformed=ver(0);').replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv+=info.yz;\n#endif');
      // a cor de cada um só tinge a roupa: pele e cara ficam como são
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `{vec3 c=diffuseColor.rgb;float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),pele=step(c.b,c.g)*step(c.g,c.r)*smoothstep(.12,.3,(mx-mn)/(mx+.001))*smoothstep(.03,.1,mx),corpo=step(fract(vMapUv.x*4.),.6666);
        #ifdef USE_INSTANCING_COLOR
        diffuseColor.rgb=mix(c,(c*.55+vec3(dot(c,vec3(.3,.59,.11)))*.45)*vColor.rgb*1.7,corpo*(1.-pele));
        #endif
        }`); }; m.customProgramCacheKey = () => 'passo'; return m; };
    const mesh = new THREE.InstancedMesh(g, walk(new THREE.MeshStandardMaterial({ map, roughness: .86, alphaTest: .4 })), own); mesh.customDepthMaterial = walk(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
    return { mesh, info, k };
  });
  const O = new THREE.Object3D(), T = new THREE.Color(); let used;
  return {
    begin() { used = kinds.map(() => 0); },
    /** `phase` em ciclos de passo; quem está longe não se desenha */
    put(i, x, y, z, ry, scale, phase, eye) {
      if (Math.hypot(x - eye.x, z - eye.z) > FAR) return; const K = kinds[i % kinds.length], j = used[K.k]++, cell = K.k * 2 + (Math.floor(i / kinds.length) % 2);
      O.position.set(x, y, z); O.rotation.set(0, ry, 0); O.scale.setScalar(scale); O.updateMatrix(); K.mesh.setMatrixAt(j, O.matrix); K.info.setXYZ(j, phase < 0 ? phase : phase - Math.floor(phase), cell % 4 / 4, Math.floor(cell / 4) / ROWS); K.mesh.setColorAt(j, T.setHSL(i * .381 % 1, .35, .5 + (i * .618 % 1) * .42));
    },
    end() { kinds.forEach((K, k) => { K.mesh.count = used[k]; K.mesh.visible = used[k] > 0; K.mesh.instanceMatrix.needsUpdate = true; K.info.needsUpdate = true; if (K.mesh.instanceColor) K.mesh.instanceColor.needsUpdate = true; }); },
  };
}
