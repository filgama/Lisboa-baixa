/**
 * Versão leve para telemóveis: um iPhone fecha a página que passe de cerca de um gigabyte, e só as imagens de origem ocupavam 700 MB.
 * 0 = completo; 1 = telemóvel ou tablet; 2 = mínimo, quando a vez anterior foi abaixo antes de o jogo ficar de pé.
 * `?leve=0|1|2` no endereço obriga a um nível.
 */
import * as THREE from 'three';

const FAST = 'preia-mar-rapido', KEY = 'preia-mar-arranque', TTL = 10 * 60e3;
const browser = typeof window !== 'undefined' && typeof document !== 'undefined';
const read = (): { fails: number; at: number; open: boolean } => {
  try { const q = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { fails: +q.fails || 0, at: +q.at || 0, open: q.open === true }; } catch { return { fails: 0, at: 0, open: false }; }
};
const write = (q: object): void => { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* sem armazenamento */ } };

/** pedido pelo jogador nas opções: vale até o desligar */
function fast(): boolean { try { return localStorage.getItem(FAST) === '1'; } catch { return false; } }
export function setFast(on: boolean): void {
  try { if (on) localStorage.setItem(FAST, '1'); else { localStorage.removeItem(FAST); write({ fails: 0, at: 0, open: false }); } } catch { return; }
  location.reload();
}
function choose(): 0 | 1 | 2 {
  if (!browser) return 0;
  const ask = new URLSearchParams(location.search).get('leve');
  if (ask === '0' || ask === '1' || ask === '2') return Number(ask) as 0 | 1 | 2;
  if (!window.matchMedia?.('(pointer: coarse)').matches) return 0;
  return fast() || read().fails > 0 ? 2 : 1;
}
export const LEVE: 0 | 1 | 2 = choose();

/** marca que o jogo começou a carregar; se a página morrer a meio, a marca fica aberta e a vez seguinte sabe */
let timer = 0;
export function arrancar(): void {
  if (!browser || !LEVE) return;
  const q = read(), died = q.open && Date.now() - q.at < TTL;
  write({ fails: q.fails + (died ? 1 : 0), at: Date.now(), open: true });
  clearTimeout(timer);
}
/** o jogo já se aguenta há uns segundos: fecha a marca. Sair da página a meio não conta como queda */
export function firme(): void {
  if (!browser || !LEVE) return;
  clearTimeout(timer);
  timer = window.setTimeout(fechar, 15000);
}
function fechar(): void { const q = read(); if (q.open) write({ ...q, open: false }); }

if (browser && LEVE) {
  window.addEventListener('pagehide', fechar);
  // a placa desistiu durante o arranque, com a página à vista: conta como queda
  window.addEventListener('webglcontextlost', () => { const q = read(); if (q.open && !document.hidden) write({ ...q, fails: q.fails + 1, open: false }); }, true);
  const small = import.meta.glob('../../assets/leve/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
  const by = new Map(Object.entries(small).map(([p, u]) => [p.slice(p.lastIndexOf('/') + 1, -5), u]));
  // o nome publicado traz um traço e oito letras de controlo no fim
  THREE.DefaultLoadingManager.setURLModifier((url) => {
    if (url.startsWith('data:') || url.startsWith('blob:')) return url;
    const n = url.split(/[?#]/)[0].split('/').pop()!.replace(/\.(webp|jpe?g|png)$/, '');
    return by.get(n) ?? by.get(n.replace(/-[\w-]{8}$/, '')) ?? url;
  });
}

/** encolhe uma tela grande, já pintada, e solta a memória da original */
export function encolher(c: HTMLCanvasElement, max = LEVE === 2 ? 1024 : 2048): HTMLCanvasElement {
  const k = max / Math.max(c.width, c.height);
  if (!LEVE || k >= 1) return c;
  const o = document.createElement('canvas');
  o.width = Math.round(c.width * k); o.height = Math.round(c.height * k);
  const g = o.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, o.width, o.height);
  c.width = c.height = 0;
  return o;
}
