// Luz da noite: a de todos os candeeiros e projetores fica somada num mapa visto de cima e cada material lê-a dali.
// Assim nada salta quando se anda, por muitas lanternas que haja, e de dia não custa nada.
import * as THREE from 'three';

const N = 1024, S = 1000, X0 = -450, Z0 = -470;

/**
 * @param lamps [x, y, z] de cada lanterna
 * @param floods [x, y, z, raio, força, altura] de cada monumento iluminado
 */
export function buildNight(lamps, floods) {
  const E = new Float32Array(N * N), Y = new Float32Array(N * N), F = new Float32Array(N * N), B = new Float32Array(N * N), k = N / S;
  const splat = (x, z, r, f) => { const u = (x - X0) * k, v = (z - Z0) * k, q = r * k; for (let j = Math.max(0, Math.floor(v - q)); j <= Math.min(N - 1, v + q); j++) for (let i = Math.max(0, Math.floor(u - q)); i <= Math.min(N - 1, u + q); i++) { const d = Math.hypot(i + .5 - u, j + .5 - v) / k; if (d < r) f(j * N + i, d); } };
  for (const [x, y, z, k = 1] of lamps) splat(x, z, k > 1 ? 44 : 24, (o, d) => { const w = k > 1 ? (1 - d / 44) ** 2 * 1.5 / (1 + d * d * .010) : (1 - d / 24) ** 2 / (1 + d * d * .045); E[o] += w; Y[o] += w * y; });
  for (const [x, y, z, r, p] of floods) splat(x, z, r, (o, d) => { const w = p * Math.min(1, (1 - d / r) * 3.5); if (w > F[o]) { F[o] = w; B[o] = y; } });
  const D = new Uint16Array(N * N * 4), h = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < N * N; i++) { D[i * 4] = h(E[i]); D[i * 4 + 1] = h(E[i] > 1e-5 ? Y[i] / E[i] : 0); D[i * 4 + 2] = h(F[i]); D[i * 4 + 3] = h(B[i]); }
  const map = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.HalfFloatType); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  const on = { value: 0 }, U = { value: map }, seen = new WeakSet();

  /** liga a luz da noite a todos os materiais por baixo de `root` */
  function wire(root) {
    root.traverse(o => { for (const m of o.isMesh ? [o.material].flat() : []) {
      if (!m.isMeshStandardMaterial || seen.has(m)) continue; seen.add(m);
      const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
      m.onBeforeCompile = (s, r) => { prev.call(m, s, r); s.uniforms.uNoite = on; s.uniforms.uLuzes = U;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNw;').replace('#include <project_vertex>', `#include <project_vertex>
          {vec4 g=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          g=instanceMatrix*g;
          #endif
          vNw=(modelMatrix*g).xyz;}`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNw;uniform float uNoite;uniform sampler2D uLuzes;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          if(uNoite>0.){vec2 q=(vNw.xz-vec2(${X0}.,${Z0}.))/${S}.;const float e=1.6/${S}.;vec4 a=texture2D(uLuzes,q);
          vec3 n=inverseTransformDirection(normal,viewMatrix);
          if(a.r>.0005){vec2 g=vec2(texture2D(uLuzes,q+vec2(e,0.)).r-texture2D(uLuzes,q-vec2(e,0.)).r,texture2D(uLuzes,q+vec2(0.,e)).r-texture2D(uLuzes,q-vec2(0.,e)).r)/a.r;
            float dy=a.g-vNw.y;vec3 l=normalize(vec3(g.x*7.,dy*.55+.001,g.y*7.));float k=clamp(dot(n,l)*.72+.34,0.,1.)/(1.+max(-dy,0.)*max(-dy,0.)*.09+max(dy,0.)*.05);
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.70,.40)*a.r*k*uNoite*1.15;}
          if(a.b>.001){float up=vNw.y-a.a,k=(.55-.4*n.y)*(1.-.55*smoothstep(4.,45.,up))*smoothstep(-1.,3.5,up)*mix(1.,.45,smoothstep(.75,.95,n.y));reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.87,.68)*a.b*max(k,0.)*uNoite*.62;}}`); };
      m.customProgramCacheKey = () => key + '|noite'; m.needsUpdate = true;
    } });
  }
  return { wire, set(v) { on.value = v; } };
}
