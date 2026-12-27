/** Página isolada para ver e medir cada movimento: câmara lenta, esqueleto, linha de chão e as mesmas medições dos testes. */
import * as THREE from 'three';
import { CENAS, Corpo, poseDe, type Cena } from '../ue5/anim/cenas';
import { CorpoAnimado, type PoseCorpo } from '../ue5/anim/corpo';
import { LIMIAR, mede, rubrica, type Relatorio } from '../ue5/anim/telemetria';
import { B, makeSkeleton } from '../ue5/creatures/biped';
import { HEROES } from '../ue5/creatures/survivor';
import { SUPPORT } from '../ue5/creatures/weapons';
import type { V3 } from '../ue5/creatures/sculpt';
import { loadLibrary } from '../ue5/models/library';
import type { SandboxTextureBundle } from '../ue5/sandboxTextures';
import { SurvivorRig } from '../ue5/sandbox/SurvivorCharacterRig';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, Q = new URLSearchParams(location.search), FPS = 60;
const MAOS: Record<string, Partial<PoseCorpo>> = { lanterna: {}, vazias: { inspect: true, flashlight: false }, shotgun: { weapon: 'shotgun' }, axe: { weapon: 'axe' } };

await loadLibrary();
const vista = $('vista'), gl = new THREE.WebGLRenderer({ antialias: true }); gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.toneMapping = THREE.AgXToneMapping; gl.toneMappingExposure = 1.25; gl.shadowMap.enabled = true;
vista.prepend(gl.domElement); $('aviso').remove();
const scene = new THREE.Scene(); scene.background = new THREE.Color('#5b6669');
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
scene.add(new THREE.HemisphereLight('#eef4f6', '#6b6f6a', 2.2)); const sol = new THREE.DirectionalLight('#fff3e0', 3.2); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); Object.assign(sol.shadow.camera, { left: -2, right: 2, top: 2.4, bottom: -1 }); scene.add(sol, sol.target);
const nada = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); nada.needsUpdate = true;
const rig = new SurvivorRig({ contactShadow: nada } as unknown as SandboxTextureBundle, false, new THREE.MeshBasicMaterial({ color: '#fff4d8' })); scene.add(rig.root);
const bones = rig.corpo.bones, J = HEROES.tomas.J;

// --- chão: quadrícula de meio metro, linha de referência no plano dos pés e o perfil de degraus quando os há
const piso = new THREE.Group(); scene.add(piso);
const fazPiso = (c: Cena) => {
  piso.clear();
  const mat = new THREE.MeshStandardMaterial({ color: '#7d888b', roughness: 0.95 }), linhas = new THREE.LineBasicMaterial({ color: '#98a4a7' }), ref = new THREE.LineBasicMaterial({ color: '#f4f7f8' });
  const L = 90, w = 3, y = (z: number) => c.chao?.(0, z) ?? 0, P: number[] = [], R: number[] = [], pas = c.chao ? 0.04 : 0.5, V: number[] = [];
  for (let z = -6; z < (c.chao ? 12 : L); z += pas) { const a = y(z + 1e-4), b = y(z + pas + 1e-4), q = z + pas; V.push(-w, a, z, w, a, z, w, a, q, -w, a, z, w, a, q, -w, a, q); if (a !== b) V.push(-w, a, q, w, a, q, w, b, q, -w, a, q, w, b, q, -w, b, q); for (const x of [-0.45, 0.45]) R.push(x, a + 0.002, z, x, a + 0.002, q, x, a + 0.002, q, x, b + 0.002, q); }
  for (let z = -6; z < (c.chao ? 12 : L); z += 0.5) { const a = y(z + 1e-4) + 0.002; P.push(-w, a, z, w, a, z); } if (!c.chao) for (let x = -w; x <= w; x += 0.5) P.push(x, 0.002, -6, x, 0.002, L);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.computeVertexNormals(); mat.side = THREE.DoubleSide;
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true;
  piso.add(m, new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)), linhas), new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(R, 3)), ref)); piso.children[1].visible = piso.children[2].visible = $('chao').ariaPressed === 'true';
};
// --- esqueleto por cima do corpo: azul à esquerda, laranja à direita
const PARES = [[B.hips, B.spine], [B.spine, B.chest], [B.chest, B.neck], [B.neck, B.head], [B.chest, B.armL], [B.armL, B.foreL], [B.foreL, B.handL], [B.chest, B.armR], [B.armR, B.foreR], [B.foreR, B.handR], [B.hips, B.legL], [B.legL, B.shinL], [B.shinL, B.footL], [B.footL, B.toeL], [B.hips, B.legR], [B.legR, B.shinR], [B.shinR, B.footR], [B.footR, B.toeR]];
const esq = new Set<number>([B.armL, B.foreL, B.handL, B.legL, B.shinL, B.footL, B.toeL]), dir = new Set<number>([B.armR, B.foreR, B.handR, B.legR, B.shinR, B.footR, B.toeR]), cor = (i: number) => new THREE.Color(esq.has(i) ? '#5cc8d6' : dir.has(i) ? '#e8a24c' : '#f4f7f8');
const ossos = new THREE.Group(); scene.add(ossos);
const varas = PARES.map(([, b]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 6).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: cor(b), depthTest: false, transparent: true })); m.renderOrder = 20; ossos.add(m); return m; });
const bolas = [...new Set(PARES.flat())].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), new THREE.MeshBasicMaterial({ color: cor(i), depthTest: false, transparent: true })); m.renderOrder = 21; ossos.add(m); return [i, m] as const; });
const p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), CIMA = new THREE.Vector3(0, 1, 0);
const desenhaOssos = () => { PARES.forEach(([a, b], n) => { bones[a].getWorldPosition(p1); bones[b].getWorldPosition(p2).sub(p1); const l = p2.length(); varas[n].position.copy(p1); varas[n].scale.set(1, l, 1); varas[n].quaternion.setFromUnitVectors(CIMA, p2.normalize()); }); for (const [i, m] of bolas) bones[i].getWorldPosition(m.position); };

// --- a cena é calculada desde o princípio e guardada: assim anda-se para trás sem a repetir
interface Quadro { q: Float32Array; p: Float32Array; root: [number, number, number, number]; feixe: [number, number, number] }
let cena = CENAS[0], quadros: Quadro[] = [], rel: Relatorio, tempo = 0, toca = true, vel = 1, maos = 'lanterna';
const extra = () => MAOS[maos], apoio = () => (SUPPORT[extra().weapon ?? 'pistol'] as V3 | undefined) ?? null;
const boneco = () => { const { bones: b } = makeSkeleton(J), root = new THREE.Group(); root.add(b[0]); const c = new CorpoAnimado(root, b, J, HEROES.tomas.L, HEROES.tomas.R); return { root, bones: b, J, c, pose: (k: Corpo, dt: number) => c.pose(poseDe(k, extra()), dt, apoio()), fase: () => c.fase }; };
function escolhe(id: string): void {
  cena = CENAS.find((c) => c.id === id) ?? CENAS[1]; quadros = []; tempo = cena.ciclo && cena.id !== 'parado' ? cena.desde ?? 0 : 0;
  const c = new Corpo(cena), m = boneco(), N = Math.round(cena.dur * FPS);
  for (let i = 0; i <= N; i++) { c.passo(1 / FPS); m.root.position.set(c.x, c.y, c.z); m.root.rotation.y = c.yaw; m.pose(c, 1 / FPS); const q = new Float32Array(m.bones.length * 4), p = new Float32Array(3); m.bones.forEach((b, n) => b.quaternion.toArray(q, n * 4)); m.bones[0].position.toArray(p); quadros.push({ q, p, root: [c.x, c.y, c.z, c.yaw], feixe: m.c.feixe.toArray() }); }
  // a malha, as armas e a lanterna: basta uma pose para as pôr à vista
  rig.pose(poseDe(new Corpo(cena), extra()), 0); fazPiso(cena); medidas(); $<HTMLSelectElement>('cena').value = cena.id;
  const u = new URL(location.href); u.searchParams.set('cena', cena.id); u.searchParams.set('maos', maos); try { history.replaceState(null, '', u); } catch { /* moldura sem endereço */ }
}
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function mostra(t: number): void {
  const x = Math.min(quadros.length - 1.001, Math.max(0, t * FPS)), i = Math.floor(x), f = x - i, a = quadros[i], b = quadros[i + 1] ?? a;
  bones.forEach((o, n) => o.quaternion.copy(qa.fromArray(a.q, n * 4)).slerp(qb.fromArray(b.q, n * 4), f)); bones[0].position.fromArray(a.p).lerp(p1.fromArray(b.p), f);
  rig.root.position.set(...(a.root.slice(0, 3) as V3)).lerp(p1.set(...(b.root.slice(0, 3) as V3)), f); rig.root.rotation.y = a.root[3] + (b.root[3] - a.root[3]) * f; rig.root.updateMatrixWorld(true);
  desenhaOssos();
}

// --- medições
const cm = (v: number) => `${(v * 100).toFixed(1).replace('.', ',')} cm`, n1 = (v: number) => v.toFixed(1).replace('.', ','), gr = (v: number) => `${Math.round(THREE.MathUtils.radToDeg(v))}°`;
function medidas(): void {
  rel = mede(boneco(), cena); const r = rel, L: Array<[string, string, boolean | null]> = [
    ['Pé a escorregar', cm(r.deslize.valor), r.deslize.valor <= LIMIAR.deslize], ['Solavanco numa junta', `${n1(r.salto.valor)} rad/s`, r.salto.valor <= LIMIAR.salto], ['Velocidade de junta', `${n1(r.angular.valor)} rad/s`, r.angular.valor <= LIMIAR.angular],
    ['Fora dos limites', `${r.limites.fora}`, r.limites.fora === 0], ['Sola enterrada', cm(r.enterra.valor), r.enterra.valor <= LIMIAR.enterra]];
  if (r.laco) L.push(['Fecho do ciclo', cm(r.laco.pos), r.laco.pos <= LIMIAR.lacoPos && r.laco.vel <= LIMIAR.lacoVel]);
  if (r.marcha) L.push(['Cadência', `${Math.round(r.marcha.cadencia)} passos/min`, null], ['Passada', `${r.marcha.passada.toFixed(2).replace('.', ',')} m`, null], ['Tempo no chão', `${Math.round(r.marcha.apoio * 100)} %`, null]);
  L.push(['Subida da bacia', cm(r.corpo.vertical), null], ['Bacia e tórax', `${gr(r.corpo.bacia)} e ${gr(r.corpo.torax)}`, null], ['Joelho mais dobrado', gr(r.corpo.joelhoMax), null]);
  $('medidas').innerHTML = L.map(([a, b, ok]) => `<tr><td>${a}</td><td class="${ok === null ? '' : ok ? 'bom' : 'mau'}">${b}</td></tr>`).join('');
}
const fita = $<HTMLCanvasElement>('fita');
function desenhaFita(): void {
  const w = fita.clientWidth, h = fita.clientHeight, d = Math.min(2, devicePixelRatio), g = fita.getContext('2d')!; if (fita.width !== Math.round(w * d)) { fita.width = Math.round(w * d); fita.height = Math.round(h * d); }
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const X = (t: number) => 64 + (t / cena.dur) * (w - 70); g.font = '12px Public Sans, sans-serif'; g.textBaseline = 'middle';
  const S = rel.serie, dx = Math.max(1, (w - 70) / Math.max(1, cena.dur * FPS) + 0.6);
  ([['Pé esq.', 'solaE', 'joelhoE', '#5cc8d6', 9], ['Pé dir.', 'solaD', 'joelhoD', '#e8a24c', 27]] as const).forEach(([n, k, j, c, y]) => { g.fillStyle = c; g.fillText(n, 0, y); for (const l of S) if (l[k]) g.fillRect(X(l.t), y - 6, dx, 12); g.strokeStyle = c; g.lineWidth = 1.5; g.beginPath(); S.forEach((l, i) => g[i ? 'lineTo' : 'moveTo'](X(l.t), h - 2 - (l[j] / 2.6) * (h - 46))); g.stroke(); });
  g.fillStyle = '#9fadb2'; g.fillText('Joelhos', 0, 66); g.fillStyle = '#f4f7f8'; g.fillRect(X(tempo) - 1, 0, 2, h);
}

// --- câmara
const ANG: Record<string, [number, number]> = { lado: [Math.PI / 2, 0.03], frente: [0, 0.05], tres: [0.72, 0.12], tras: [Math.PI - 0.45, 0.14] }; let az = Math.PI / 2, el = 0.03, dist = 5.2; const foco = new THREE.Vector3(0, 0.92, 0);
let segue = 0;
const poeCamara = () => { const r = rig.root.position; foco.set(r.x, (cena.chao ? r.y : 0) + 0.92, r.z); segue = cena.id === 'virar' || cena.id === 'rodar' ? 0 : rig.root.rotation.y; const a = az + segue; camera.position.set(foco.x + Math.sin(a) * Math.cos(el) * dist, foco.y + Math.sin(el) * dist, foco.z + Math.cos(a) * Math.cos(el) * dist); camera.lookAt(foco); sol.position.set(foco.x + 2, foco.y + 4.5, foco.z + 2.6); sol.target.position.copy(foco); };
const mede2 = () => { const w = vista.clientWidth, h = vista.clientHeight; gl.setSize(w, h, false); camera.aspect = w / h; camera.fov = camera.aspect < 0.8 ? 36 : 28; camera.updateProjectionMatrix(); }; new ResizeObserver(mede2).observe(vista); mede2();
const desenha = () => { mostra(tempo); poeCamara(); $('legenda').hidden = false; $('legenda').innerHTML = `${cena.nome}<small>${tempo.toFixed(2).replace('.', ',')} s, ${vel}x</small>`; gl.render(scene, camera); if (!document.body.classList.contains('limpo')) desenhaFita(); };

// --- comandos
const liga = (el: Element, on: boolean) => el.setAttribute('aria-pressed', String(on)), um = (id: string, f: (b: HTMLButtonElement) => void) => $(id).querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { $(id).querySelectorAll('button').forEach((o) => liga(o, o === b)); f(b); }));
$('cena').innerHTML = CENAS.map((c) => `<option value="${c.id}">${c.nome}</option>`).join(''); $('cena').addEventListener('change', (e) => escolhe((e.target as HTMLSelectElement).value));
$('maos').addEventListener('change', (e) => { maos = (e.target as HTMLSelectElement).value; escolhe(cena.id); });
const para = (on: boolean) => { toca = on; $('toca').textContent = on ? 'Pausa' : 'Tocar'; liga($('toca'), on); }; $('toca').addEventListener('click', () => para(!toca));
const passo = (n: number) => { para(false); tempo = Math.min(cena.dur, Math.max(0, Math.round(tempo * FPS + n) / FPS)); }; $('menos').addEventListener('click', () => passo(-1)); $('mais').addEventListener('click', () => passo(1));
um('vel', (b) => { vel = parseFloat(b.textContent!); }); um('angulo', (b) => { [az, el] = ANG[b.dataset.a!]; });
const malha = () => { const on = $('corpo').getAttribute('aria-pressed') === 'true'; rig.root.visible = on; };
for (const id of ['corpo', 'osso', 'chao']) $(id).addEventListener('click', () => { liga($(id), $(id).getAttribute('aria-pressed') !== 'true'); malha(); ossos.visible = $('osso').getAttribute('aria-pressed') === 'true'; piso.children[1].visible = piso.children[2].visible = $('chao').getAttribute('aria-pressed') === 'true'; });
const arrasta = (e: PointerEvent) => { const r = fita.getBoundingClientRect(); para(false); tempo = THREE.MathUtils.clamp((e.clientX - r.left - 64) / (r.width - 70), 0, 1) * cena.dur; };
fita.addEventListener('pointerdown', (e) => { fita.setPointerCapture(e.pointerId); arrasta(e); }); fita.addEventListener('pointermove', (e) => { if (fita.hasPointerCapture(e.pointerId)) arrasta(e); });
gl.domElement.addEventListener('pointerdown', (e) => gl.domElement.setPointerCapture(e.pointerId)); gl.domElement.addEventListener('pointermove', (e) => { if (!gl.domElement.hasPointerCapture(e.pointerId)) return; az -= e.movementX * 0.008; el = THREE.MathUtils.clamp(el + e.movementY * 0.006, -0.1, 1.3); }); gl.domElement.addEventListener('wheel', (e) => { e.preventDefault(); dist = THREE.MathUtils.clamp(dist * Math.exp(e.deltaY * 0.001), 1.5, 14); }, { passive: false });
addEventListener('keydown', (e) => { if ((e.target as HTMLElement).tagName === 'SELECT') return; if (e.code === 'Space' && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); para(!toca); } if (e.code === 'ArrowLeft') passo(-1); if (e.code === 'ArrowRight') passo(1); });
$('tudo').addEventListener('click', async () => {
  const b = $<HTMLButtonElement>('tudo'), R: Relatorio[] = []; b.disabled = true;
  for (const c of CENAS) { b.textContent = `A medir: ${c.nome}`; await new Promise((f) => setTimeout(f)); R.push(mede(boneco(), c)); }
  const n = rubrica(R); b.disabled = false; b.textContent = 'Medir outra vez';
  $('nota').innerHTML = `<table>${([['Pés sem escorregar', n.deslize], ['Juntas sem solavancos', n.salto], ['Ciclos que fecham', n.laco], ['Limites do corpo', n.limites]] as const).map(([a, v]) => `<tr><td>${a}</td><td>${n1(v)} / 15</td></tr>`).join('')}<tr><td><b>Total automático</b></td><td><b>${n1(n.total)} / 60</b></td></tr></table>`;
});

maos = MAOS[Q.get('maos') ?? ''] ? Q.get('maos')! : 'lanterna'; $<HTMLSelectElement>('maos').value = maos; escolhe(Q.get('cena') ?? 'andar');
(window as unknown as { lab: object }).lab = { cenas: CENAS.map((c) => c.id), escolhe, ir: (t: number, a = az, e = el, d = dist) => { para(false); tempo = t; az = a; el = e; dist = d; desenha(); }, limpo: () => { document.body.classList.add('limpo'); mede2(); }, osso: (on: boolean) => { ossos.visible = on; }, dur: () => cena.dur };
let antes = performance.now(); const anda = (agora: number) => { const dt = Math.min(0.1, (agora - antes) / 1000); antes = agora; if (toca) { tempo += dt * vel; if (tempo > cena.dur) tempo = cena.ciclo ? cena.desde ?? 0 : 0; } if (!Q.has('parado')) desenha(); requestAnimationFrame(anda); }; requestAnimationFrame(anda);
