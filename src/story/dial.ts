/** O relógio de Tomás: o mesmo mostrador no pulso, no canto do ecrã e no plano final. */
import * as THREE from 'three';

export const DIAL = { face: '#e6dec6', ink: '#1d1912', rim: '#8e9293', strap: '#3b2a1d', second: '#b5321c' } as const;
let dial: THREE.Texture | null = null;
export function watchDial(): THREE.Texture | null {
  if (dial || typeof document === 'undefined') return dial;
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = 1024;
  g.fillStyle = DIAL.face; g.fillRect(0, 0, 1024, 1024);
  const v = g.createRadialGradient(512, 512, 250, 512, 512, 512); v.addColorStop(0, 'rgba(120,96,50,0)'); v.addColorStop(1, 'rgba(96,72,34,.42)'); g.fillStyle = v; g.fillRect(0, 0, 1024, 1024);
  // manchas de humidade e o esmalte riscado
  let s = 5; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) { const x = R() * 1024, y = R() * 1024, r = 12 + R() * 60, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(110,80,36,.13)'); q.addColorStop(1, 'rgba(110,80,36,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.strokeStyle = 'rgba(70,52,26,.25)'; for (let i = 0; i < 22; i++) { const x = R() * 1024, y = R() * 1024; g.lineWidth = 0.7 + R(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 160, y + (R() - 0.5) * 160); g.stroke(); }
  g.translate(512, 512); g.fillStyle = DIAL.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 60; i++) { g.save(); g.rotate((i * Math.PI) / 30); if (i % 5) g.fillRect(-2.5, -484, 5, 26); else g.fillRect(-7, -484, 14, 42); g.restore(); }
  g.font = "600 128px Georgia, 'Times New Roman', serif";
  for (let i = 1; i <= 12; i++) { const a = (i * Math.PI) / 6; g.fillText(String(i), Math.sin(a) * 356, -Math.cos(a) * 356 + 6); }
  dial = new THREE.CanvasTexture(c); dial.colorSpace = THREE.SRGBColorSpace; dial.anisotropy = 8;
  return dial;
}
