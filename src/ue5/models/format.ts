/** Leitura dos modelos convertidos por `tools/models` (cabeçalho JSON + blocos quantizados). */
import type { Base, V3 } from '../creatures/sculpt';

interface Head {
  name: string; n: number; i: number; lo: V3; s: V3; ul: [number, number]; us: [number, number];
  pos: number; nor: number; uv: number; si?: number; sw?: number; col?: number; srf?: number; wide: boolean; idx: number; far?: number; fi?: number; tam?: V3;
}
/** `far`: triângulos da malha de longe, sobre os mesmos vértices */
export interface ModelPart extends Base { name: string; far?: Uint16Array | Uint32Array; tam?: V3 }
export interface ModelFile<M> { meta: M; parts: Record<string, ModelPart> }

/** `src` é um URL de dados: assim o modelo vem no próprio código e não precisa de pedidos à rede */
export function readModel<M>(src: string): ModelFile<M> {
  const s = atob(src.slice(src.indexOf(',') + 1)), bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  const buf = bytes.buffer, len = new DataView(buf).getUint32(0, true), at = 4 + len;
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, at))) as M & { parts: Head[] };
  const parts: Record<string, ModelPart> = {};
  for (const h of head.parts) {
    const { n } = h, q = new Uint16Array(buf, at + h.pos, n * 4), m = new Int8Array(buf, at + h.nor, n * 4), t = new Uint16Array(buf, at + h.uv, n * 2);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3).fill(1), srf = new Float32Array(n * 2), sw = new Float32Array(n * 4);
    const c = h.col === undefined ? null : new Uint8Array(buf, at + h.col, n * 4), r = h.srf === undefined ? null : new Uint8Array(buf, at + h.srf, n * 4), w = h.sw === undefined ? null : new Uint8Array(buf, at + h.sw, n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        pos[i * 3 + k] = h.lo[k] + (q[i * 4 + k] / 65535) * h.s[k];
        nor[i * 3 + k] = m[i * 4 + k] / 127;
        if (c) col[i * 3 + k] = (c[i * 4 + k] / 255) ** 2.2;
      }
      for (let k = 0; k < 2; k++) uv[i * 2 + k] = h.ul[k] + (t[i * 2 + k] / 65535) * h.us[k];
      srf[i * 2] = r ? r[i * 4] / 20 : 6;
      srf[i * 2 + 1] = r ? r[i * 4 + 1] / 255 : 0.5;
      if (w) for (let k = 0; k < 4; k++) sw[i * 4 + k] = w[i * 4 + k] / 255;
      else sw[i * 4] = 1;
    }
    const si = h.si === undefined ? new Uint8Array(n * 4) : new Uint8Array(buf, at + h.si, n * 4);
    const idx = h.wide ? new Uint32Array(buf, at + h.idx, h.i) : new Uint16Array(buf, at + h.idx, h.i);
    parts[h.name] = { name: h.name, pos, nor, uv, col, srf, si, sw, idx, tam: h.tam, far: h.far === undefined ? undefined : h.wide ? new Uint32Array(buf, at + h.far, h.fi) : new Uint16Array(buf, at + h.far, h.fi) };
  }
  return { meta: head, parts };
}
