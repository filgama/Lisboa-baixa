// Câmara a 1,65 m do chão: teclado, rato, toque, colisões, drone e passeio guiado.
import * as THREE from 'three';

const EYE = 1.65, RAD = .38, CELL = 8;
export const WALK = [[-172, -300], [-168, -262], [-150, -238], [-139.7, -226.5], [-22.5, 156.3], [14.2, 276.6], [20, 298], [32, 345], [36, 386], [44, 412], [62, 445], [76, 474], [82, 494]];

export function makePlayer(camera, H, segs, land, el) {
  const grid = new Map(), key = (i, j) => i + ',' + j;
  const all = segs.slice(); for (let i = 0; i < land.length - 2; i += 2) all.push(land.slice(i, i + 4));
  for (const s of all) { const n = Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / 4) + 1, seen = new Set(); for (let k = 0; k <= n; k++) { const id = key(Math.floor((s[0] + (s[2] - s[0]) * k / n) / CELL), Math.floor((s[1] + (s[3] - s[1]) * k / n) / CELL)); if (!seen.has(id)) { seen.add(id); (grid.get(id) || grid.set(id, []).get(id)).push(s); } } }
  const P = { x: WALK[0][0], z: WALK[0][1], y: 0, yaw: 0, pitch: 0, fly: false, tour: false, keys: new Set(), stick: [0, 0], moved: 0, onchange: () => {} };
  let bob = 0, vx = 0, vz = 0, tourS = 0;

  function collide() {
    for (let it = 0; it < 3; it++) {
      const i = Math.floor(P.x / CELL), j = Math.floor(P.z / CELL); let hit = false;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of grid.get(key(i + a, j + b)) || []) {
        const dx = s[2] - s[0], dz = s[3] - s[1], l = dx * dx + dz * dz; if (l < 1e-6) continue; const t = Math.min(1, Math.max(0, ((P.x - s[0]) * dx + (P.z - s[1]) * dz) / l)), ex = P.x - s[0] - dx * t, ez = P.z - s[1] - dz * t, d = Math.hypot(ex, ez);
        if (d < RAD && d > 1e-5) { P.x += ex / d * (RAD - d); P.z += ez / d * (RAD - d); hit = true; }
      }
      if (!hit) return;
    }
  }
  const cum = [0]; for (let i = 1; i < WALK.length; i++) cum.push(cum[i - 1] + Math.hypot(WALK[i][0] - WALK[i - 1][0], WALK[i][1] - WALK[i - 1][1]));
  const along = s => { s = Math.min(cum.at(-1), Math.max(0, s)); let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const f = (s - cum[i - 1]) / (cum[i] - cum[i - 1]); return [WALK[i - 1][0] + (WALK[i][0] - WALK[i - 1][0]) * f, WALK[i - 1][1] + (WALK[i][1] - WALK[i - 1][1]) * f]; };

  P.look = (x, z) => { P.yaw = Math.atan2(-(x - P.x), -(z - P.z)); };
  P.goto = (x, z, lx, lz, pitch = .04) => { P.setTour(false); if (P.fly) P.setFly(false); P.x = x; P.z = z; P.y = H(x, z) + EYE; P.look(lx, lz); P.pitch = pitch; vx = vz = 0; };
  P.setFly = v => { P.fly = v; if (v) { P.setTour(false); P.y += 28; P.pitch = Math.min(P.pitch, -.25); } P.onchange(); };
  P.setTour = v => {
    if (v) { if (P.fly) P.fly = false; let best = 1e9; for (let s = 0; s < cum.at(-1); s += 2) { const [x, z] = along(s), d = Math.hypot(x - P.x, z - P.z); if (d < best) { best = d; tourS = s; } } if (best > 60 || tourS > cum.at(-1) - 15) tourS = 0; const [x, z] = along(tourS); if (best > 6) { P.x = x; P.z = z; } }
    P.tour = v; P.onchange();
  };
  P.progress = () => tourS / cum.at(-1);

  // olhar: arrastar, ou rato preso com duplo clique
  let drag = null;
  el.addEventListener('pointerdown', e => { drag = [e.pointerId, e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); el.focus(); });
  el.addEventListener('pointermove', e => {
    let dx, dy; if (document.pointerLockElement === el) { dx = e.movementX; dy = e.movementY; } else if (drag && drag[0] === e.pointerId) { dx = -(e.clientX - drag[1]) * 1.4; dy = -(e.clientY - drag[2]) * 1.4; drag[1] = e.clientX; drag[2] = e.clientY; } else return;
    P.yaw -= dx * .0024; P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - dy * .0024));
  });
  for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => drag = null);
  el.addEventListener('dblclick', () => { try { Promise.resolve(el.requestPointerLock()).catch(() => {}); } catch { /* moldura sem permissão */ } });
  const CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyE']);
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (CODES.has(e.code)) { P.keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); } });
  addEventListener('keyup', e => P.keys.delete(e.code)); addEventListener('blur', () => P.keys.clear());

  P.update = dt => {
    const k = c => P.keys.has(c) ? 1 : 0;
    P.yaw += (k('ArrowLeft') - k('ArrowRight')) * dt * 1.7;
    let f = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown') - P.stick[1], r = k('KeyD') - k('KeyA') + P.stick[0]; const m = Math.hypot(f, r); if (m > 1) { f /= m; r /= m; }
    if (P.tour && m > .1) P.setTour(false);
    if (P.tour) {
      tourS += dt * 2.6; const [x, z] = along(tourS), [ax, az] = along(tourS + 9), g = tourS >= cum.at(-1); vx = x - P.x; vz = z - P.z; P.x += vx * Math.min(1, dt * 3); P.z += vz * Math.min(1, dt * 3);
      if (!drag && !g) { let d = Math.atan2(-(ax - P.x), -(az - P.z)) - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); P.yaw += d * Math.min(1, dt * 1.1); P.pitch += (.07 - P.pitch) * Math.min(1, dt * .7); }
      bob += dt * 2.6 * 1.9; if (g) P.setTour(false);
    } else {
      const run = k('ShiftLeft') || k('ShiftRight'), v = P.fly ? (run ? 70 : 24) : run ? 7.5 : 3, s = Math.sin(P.yaw), c = Math.cos(P.yaw), a = Math.min(1, dt * 9);
      vx += ((-s * f + c * r) * v - vx) * a; vz += ((-c * f - s * r) * v - vz) * a; const d = Math.hypot(vx, vz) * dt, n = Math.max(1, Math.ceil(d / .25));
      for (let i = 0; i < n; i++) { P.x += vx * dt / n; P.z += vz * dt / n; if (!P.fly) collide(); }
      P.x = Math.max(-600, Math.min(530, P.x)); P.z = Math.max(-660, Math.min(P.fly ? 900 : 660, P.z)); bob += d * 1.9; if (P.fly) P.y += (k('KeyE') - k('KeyQ') + f * Math.sin(P.pitch)) * v * dt;
    }
    const g = H(P.x, P.z) + EYE; P.y = P.fly ? Math.min(420, Math.max(g, P.y)) : P.y + (g - P.y) * Math.min(1, dt * 12);
    camera.position.set(P.x, P.y + (P.fly || P.still ? 0 : Math.sin(bob) * .022), P.z); camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ');
  };
  return P;
}
