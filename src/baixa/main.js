import * as THREE from 'three';
import { cullFields } from './field.js';
import { buildCity, night } from './facades.js';
import { makeGround, buildGround, buildWater, buildSky, buildStreetLife } from './environment.js';
import { pisoTeatro } from './monumentos.js';
import { buildLandmarks } from './landmarks.js';
import { makePlayer } from './player.js';
import { PostFx } from '../ue5/render/post';
import { buildTraffic } from './transito.js';
import { buildFurniture } from './mobiliario.js';
import { buildNight } from './noite.js';
import { buildPeople } from './people.js';
import { loadPecas, peca, Spread } from '../ue5/models/pecas';
import { planPecas } from '../game/levels/baixaPecas';
import { CityNav } from '../game/cityNav';
import { sculptures } from './sculptures.js';

const $ = i => document.getElementById(i), stage = $('stage'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fail = m => { $('load').hidden = false; $('msg').textContent = m; $('bar').hidden = true; };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } } };

const LIGHT = {
  manha: { az: 118, el: 34, sun: '#fff0dc', si: 4.2, top: '#2a68b4', hor: '#c3d8e6', glow: '#fff0d6', amb: 1.75, gnd: '#a39c8e', fog: '#bccfdb', exp: .8, cl: .9, nev: .0011 },
  tarde: { az: 236, el: 17, sun: '#ffc081', si: 5.2, top: '#2b66b2', hor: '#d9d2c6', glow: '#ff9d4d', amb: 1.75, gnd: '#b39c7c', fog: '#d8c5ab', exp: .84, cl: 1, nev: .0008 },
  noite: { az: 200, el: 48, sun: '#93aee0', si: .32, top: '#0a1428', hor: '#27344e', glow: '#2a3a5c', amb: 2.6, gnd: '#5a4630', fog: '#1b2537', exp: 1.5, cl: .5, nev: .0006 },
};
const QUAL = { leve: { px: 1, sh: 1024, r: 38, fx: 1 }, media: { px: 1.5, sh: 2048, r: 75, fx: 1 }, alta: { px: 2, sh: 4096, r: 125, fx: 2 } };
const PLACES = {
  rossio: ['Rossio', -172, -286, -214, -318, .16], figueira: ['Praça da Figueira', -88, -262, -52, -296, .1], teatro: ['Teatro D. Maria II', -212, -366, -236, -406, .12],
  justa: ['Elevador de Santa Justa', -160, -138, -206, -124, .5], augusta: ['Rua Augusta', -78, -25, -22, 156, .06], conceicao: ['Rua da Conceição', 14, 145.4, -120, 186, .05],
  arco: ['Arco da Rua Augusta', 30, 330, 15, 284, .24], comercio: ['Terreiro do Paço', 92, 418, 38, 300, .06], arcadas: ['Arcadas', 129, 335, 119, 300, .05], cais: ['Cais das Colunas', 72, 466, 88, 520, 0],
};

async function load() {
  const r = await fetch('baixa.json'); if (!r.ok) throw Error('dados indisponíveis');
  const total = 1.23e6, rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; $('bar').value = Math.min(.6, n / total * .6); }
  return JSON.parse(await new Blob(parts).text());
}
const step = (v, m) => { $('bar').value = v; $('msg').textContent = m; return new Promise(r => setTimeout(r, 20)); };

async function start() {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: false, powerPreference: 'high-performance' }); } catch { return fail('Este browser não tem WebGL 2 ativo, necessário para a vista 3D.'); }
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, .12, 9000);
  scene.fog = new THREE.FogExp2('#ccc', .0006);
  const data = await load(); await Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 1500))]);
  await step(.65, 'A assentar a calçada'); const H = makeGround(data.grid); buildGround(data, H, scene); const water = buildWater(scene), sky = buildSky(scene);
  await step(.75, 'A levantar os quarteirões'); const city = buildCity(data, scene, { worn: .12 }), art = await sculptures();
  await step(.9, 'A colocar monumentos e candeeiros'); const marcos = buildLandmarks(data, H, scene, city.colliders, art); const life = buildStreetLife(data, H, scene, city.wallLamps, { people: buildPeople, traffic: buildTraffic, colliders: city.colliders });
  const fachadas = city.colliders.slice(), movel = buildFurniture(data, H, scene, city.colliders), pecas = new Spread(scene);
  // bicicletas, motas e caixas de mercadoria à porta das lojas; fora da faixa, dos carris e do passo de quem anda
  await loadPecas(['rua', 'patio'], false); if (peca('mesaEsplanada')) life.senta(pecas); {
    const longe = (p, x, z) => { let d = 1e9; for (let i = 0; i < p.length - 2; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = Math.min(1, Math.max(0, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - p[i] - dx * t, z - p[i + 1] - dz * t)); } return d; };
    const vias = data.roads.filter(r => r.w > 3), open = (x, z) => vias.every(r => longe(r.p, x, z) > r.w / 2 + .5) && data.trams.every(t => longe(t, x, z) > 2.2) && longe([-139.7, -226.5, -22.5, 156.3, 14.2, 276.6], x, z) > 5.6;
    const plano = planPecas(new CityNav(city.colliders, { x: -141, z: -232 }), fachadas, H, { live: true, every: 24, open }); for (const [id, ...s] of plano.spots) pecas.add(id, s); city.colliders.push(...plano.segs);
  }
  const noite = buildNight(life.lamps, [[15, H(15, 284), 284, 21, 1.5], [47, H(47, 388), 388, 10, 1.3], [-236, H(-236, -400), -408, 40, .9], [-207.5, H(-207, -307), -307, 6, 1.5], [-206, H(-196, -127), -124, 9, 1.2], [-258, H(-246, -352), -350, 26, .8], [-219.6, H(-219, -355), -355, 7, .8], [-190.3, H(-190, -262), -262, 7, .8], [85, 1, 512, 9, .8], [-56, H(-56, -287), -287, 6, .9]]);
  const P = makePlayer(camera, pisoTeatro(H), city.colliders, data.land, stage); P.still = still;

  const sun = new THREE.DirectionalLight(), sc = sun.shadow.camera, SH = 85; sun.castShadow = true; Object.assign(sc, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 520 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#fff', '#8a7d68', .5); scene.add(hemi);
  const post = new PostFx(renderer, 1, 4), air = { density: 0, colour: new THREE.Color(0), floor: 0, time: 0, lamp: null, reach: 1.5 };
  const pm = new THREE.PMREMGenerator(renderer), envS = new THREE.Scene(); let env, dir = new THREE.Vector3(), mode, q;

  function setLight(m) {
    mode = m; const L = LIGHT[m], a = L.az * Math.PI / 180, e = L.el * Math.PI / 180, N = m === 'noite'; dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    sun.color.set(L.sun); sun.intensity = L.si; sky.U.sun.value.copy(dir); for (const k of ['top', 'hor', 'glow']) sky.U[k].value.set(L[k]); sky.U.cl.value = L.cl; sky.U.star.value = N ? 1 : 0;
    scene.fog.color.set(L.fog); scene.fog.density = L.nev; renderer.toneMappingExposure = L.exp; hemi.intensity = L.amb * .12; sky.U.solo.value.set(L.gnd); hemi.color.set(L.hor); hemi.groundColor.set(L.gnd);
    night.value = N ? 1 : m === 'tarde' ? .22 : 0; life.setNight(N ? 1 : 0); noite.set(N ? 1 : 0);
    const sm = sky.mesh; scene.remove(sm); envS.add(sm); sky.U.env.value = 1; const old = env; env = pm.fromScene(envS, 0, .1, 10); scene.environment = env.texture; scene.environmentIntensity = L.amb; old?.dispose(); envS.remove(sm); scene.add(sm); sky.U.env.value = 0;
    for (const b of document.querySelectorAll('[data-light]')) b.setAttribute('aria-pressed', b.dataset.light === m); store.set('baixa-luz', m);
  }
  function setQual(v) { q = QUAL[v] ? v : 'media'; const Q = QUAL[q]; renderer.setPixelRatio(Math.min(devicePixelRatio, Q.px)); sun.shadow.mapSize.set(Q.sh, Q.sh); sun.shadow.map?.dispose(); sun.shadow.map = null; $('qual').value = q; post.level = Q.fx; resize(); }
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 80 : 68; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize);

  // nome da rua mais próxima
  const named = data.roads.filter(r => r.n), sq = data.squares.filter(s => s.n), nice = { 'Praça Dom Pedro IV': ['Praça Dom Pedro IV', 'Rossio'], 'Praça do Comércio': ['Praça do Comércio', 'Terreiro do Paço'] };
  const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
  function where() {
    for (const s of sq) if (inside(s.p, P.x, P.z)) return s.n;
    let b = 30, n = 'Baixa de Lisboa'; for (const r of named) for (let i = 0; i < r.p.length - 2; i += 2) { const [ax, az, bx, bz] = [r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((P.x - ax) * dx + (P.z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(P.x - ax - dx * t, P.z - az - dz * t); if (d < b) { b = d; n = r.n; } }
    return n;
  }

  // planta
  const map = $('map'), mc = map.getContext('2d'), base = document.createElement('canvas'), MS = .62, mw = 720, mh = 780; base.width = mw; base.height = mh; const X = x => (x + 600) * MS, Z = z => (z + 660) * MS;
  { const g = base.getContext('2d'); g.fillStyle = '#8fb6c4'; g.fillRect(0, 0, mw, mh); const pl = p => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(X(p[i]), Z(p[i + 1])); g.closePath(); g.fill(); }; g.fillStyle = '#f6f3ea'; pl(data.land); g.fillStyle = '#c9d6b0'; data.grass.forEach(pl); g.fillStyle = '#2c4f8f'; for (const b of data.buildings) { g.globalAlpha = b.core ? .85 : .35; pl(b.p); } g.globalAlpha = 1; }
  const drawMap = () => { const w = map.width, r = w / 2, k = 1.5; mc.clearRect(0, 0, w, w); mc.save(); mc.translate(r, r); mc.scale(k, k); mc.translate(-X(P.x), -Z(P.z)); mc.fillStyle = '#8fb6c4'; mc.fillRect(-900, -900, 3000, 3000); mc.drawImage(base, 0, 0); mc.restore(); mc.save(); mc.translate(r, r); mc.rotate(-P.yaw); mc.fillStyle = 'rgba(192,57,43,.25)'; mc.beginPath(); mc.moveTo(0, 0); mc.arc(0, 0, 70, -2.15, -1); mc.fill(); mc.fillStyle = '#c0392b'; mc.beginPath(); mc.moveTo(0, -15); mc.lineTo(10, 11); mc.lineTo(0, 5); mc.lineTo(-10, 11); mc.fill(); mc.restore(); };
  map.addEventListener('click', e => { const r = map.getBoundingClientRect(), f = map.width / r.width, x = P.x + ((e.clientX - r.left) * f - map.width / 2) / 1.5 / MS, z = P.z + ((e.clientY - r.top) * f - map.height / 2) / 1.5 / MS; if (!inside(data.land, x, z) || data.buildings.some(b => inside(b.p, x, z))) return; P.goto(x, z, x - Math.sin(P.yaw), z - Math.cos(P.yaw)); });

  // comandos
  $('go').innerHTML = Object.entries(PLACES).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('');
  const go = k => { const [, x, z, lx, lz, p] = PLACES[k]; P.goto(x, z, lx, lz, p); $('go').value = k; };
  $('go').addEventListener('change', e => { go(e.target.value); stage.focus(); });
  $('tour').addEventListener('click', () => { P.setTour(!P.tour); stage.focus(); }); $('fly').addEventListener('click', () => { P.setFly(!P.fly); stage.focus(); });
  P.onchange = () => { $('tour').setAttribute('aria-pressed', P.tour); $('tour').textContent = P.tour ? 'Parar passeio' : 'Passeio guiado'; $('fly').setAttribute('aria-pressed', P.fly); $('fly').textContent = P.fly ? 'Voltar ao chão' : 'Ver de cima'; };
  document.querySelectorAll('[data-light]').forEach(b => b.addEventListener('click', () => { setLight(b.dataset.light); stage.focus(); }));
  let auto = true; $('qual').addEventListener('change', e => { auto = false; setQual(e.target.value); store.set('baixa-qualidade', q); });
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || /SELECT|BUTTON/.test(e.target.tagName)) return; if (e.code === 'KeyF') P.setFly(!P.fly); if (e.code === 'KeyT') P.setTour(!P.tour); });
  const st = $('stick'), kn = st.firstElementChild; const sm = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.max(1, Math.hypot(x, y)); P.stick = [x / l, y / l]; kn.style.transform = `translate(${x / l * 34}px,${y / l * 34}px)`; };
  st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); sm(e); }); st.addEventListener('pointermove', e => st.hasPointerCapture(e.pointerId) && sm(e)); for (const t of ['pointerup', 'pointercancel']) st.addEventListener(t, () => { P.stick = [0, 0]; kn.style.transform = ''; });

  noite.wire(scene); for (const m of city.mats || []) noite.wire({ traverse: f => f({ isMesh: true, material: m }) });
  const saved = store.get('baixa-qualidade'); if (saved) auto = false; setQual(saved || (matchMedia('(pointer:coarse)').matches ? 'leve' : 'media')); const sl = store.get('baixa-luz'); setLight(LIGHT[sl] ? sl : 'tarde'); go('rossio');
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ x: P.x, z: P.z, yaw: P.yaw, pitch: P.pitch, mode })); const back = d => { if (d && Number.isFinite(d.x) && Number.isFinite(d.yaw)) { P.goto(d.x, d.z, d.x, d.z - 1); P.yaw = d.yaw; P.pitch = d.pitch; if (LIGHT[d.mode]) setLight(d.mode); } }; hot?.ready ? hot.ready(back) : back(hot?.data);

  let prev = performance.now(), tick = 0, slow = 0, frames = 0, name = ''; const v = new THREE.Vector3();
  function frame(now) {
    const real = (now - prev) / 1000, dt = Math.max(0, Math.min(.05, real)); prev = now; tick += dt; frames++;
    P.update(dt); water(still ? 0 : dt); if (!still) { life.update(dt, P); sky.U.t.value += dt; } marcos(P.x, P.z, P.fly ? 3 : 1); movel.perto(P); pecas.update(P.x, P.z); city.update(P.x, P.z, P.fly ? QUAL[q].r * .6 : QUAL[q].r);
    const t = SH * 2 / QUAL[q].sh * 8; v.set(Math.round((P.x - Math.sin(P.yaw) * 45) / t) * t, H(P.x, P.z), Math.round((P.z - Math.cos(P.yaw) * 45) / t) * t); sun.target.position.copy(v); sun.position.copy(v).addScaledVector(dir, 260);
    if (tick > .2 || frames < 3) {
      tick = 0; noite.wire(scene); drawMap(); const w = where(); if (w !== name) { name = w; const [a, b] = nice[w] || [w, '']; $('street').textContent = a; $('aka').textContent = b; }
    }
    // baixa a qualidade sozinha se a máquina não acompanhar
    if (auto && frames > 90 && !document.hidden) { slow = slow * .97 + real * .03; if (slow > .045 && q !== 'leve') { setQual(q === 'alta' ? 'media' : 'leve'); slow = 0; frames = 0; } }
    cullFields(scene, camera); post.render(scene, camera, air);
  }
  if (still) life.update(0, P);
  await step(1, 'Pronto'); frame(performance.now()); $('load').hidden = true; $('hud').hidden = false; renderer.setAnimationLoop(frame);
  window.baixa = { P, go, setLight, setQual, renderer, H, scene, camera, pause: () => renderer.setAnimationLoop(null), frame, QUAL, life };
}
start().catch(e => { console.error(e); fail('Não foi possível montar a cena: ' + e.message); });
