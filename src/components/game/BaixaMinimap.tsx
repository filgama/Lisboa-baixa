import React, { useEffect, useMemo, useRef } from 'react';
import type { GameHudSnapshot } from '../../game/gameRules';
import type { BaixaData } from '../../game/levels/baixaPlan';

const S = 1.5; // píxeis por metro no desenho de base
const X0 = -290;
const Z0 = -410;

function drawBase(data: BaixaData): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 490 * S;
  c.height = 960 * S;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const fill = (p: number[], color: string) => {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo((p[i] - X0) * S, (p[i + 1] - Z0) * S);
    g.closePath();
    g.fill();
  };
  g.fillStyle = '#16303a';
  g.fillRect(0, 0, c.width, c.height);
  fill(data.land, '#3a464c');
  data.grass.forEach((p: number[]) => fill(p, '#3b4d38'));
  data.buildings.forEach((b: { p: number[] }) => fill(b.p, '#141b1f'));
  return c;
}

const COLOR = { mission: '#f5a623', medkit: '#4ade80', ammo: '#d8c65a' } as const;

/** Mapa que segue o jogador, com o norte para cima; o objetivo fica preso à margem quando está longe. */
export const BaixaMinimap: React.FC<{ data: BaixaData; hud: GameHudSnapshot }> = ({ data, hud }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const base = useMemo(() => drawBase(data), [data]);
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    const W = 280, k = 1.9, c = W / 2;
    const at = (x: number, z: number): [number, number] => [c + (x - hud.playerX) * k, c + (z - hud.playerZ) * k];
    const dot = (x: number, z: number, r: number, color: string) => {
      const [a, b] = at(x, z);
      if (a < -5 || b < -5 || a > W + 5 || b > W + 5) return;
      g.fillStyle = color;
      g.beginPath();
      g.arc(a, b, r, 0, 7);
      g.fill();
    };
    g.fillStyle = '#16303a';
    g.fillRect(0, 0, W, W);
    const [ox, oy] = at(X0, Z0);
    g.drawImage(base, ox, oy, (base.width / S) * k, (base.height / S) * k);
    hud.minimapPickups.forEach((p) => dot(p.x, p.z, p.kind === 'mission' ? 5 : 3.4, COLOR[p.kind]));
    hud.minimapEnemies.forEach((m) => dot(m.x, m.z, m.archetype === 'chimera' ? 9 : m.archetype === 'brute' ? 6 : 4.4, m.alerted ? '#ef4444' : '#d9794a'));
    let [tx, tz] = at(hud.mission.targetX, hud.mission.targetZ);
    const f = Math.min(1, (c - 14) / Math.max(1, Math.abs(tx - c), Math.abs(tz - c)));
    tx = c + (tx - c) * f;
    tz = c + (tz - c) * f;
    g.strokeStyle = '#f5a623';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(tx, tz, 9, 0, 7);
    g.stroke();
    g.save();
    g.translate(c, c);
    g.rotate(Math.PI - hud.playerYaw);
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(0, -13);
    g.lineTo(9, 9);
    g.lineTo(0, 4);
    g.lineTo(-9, 9);
    g.fill();
    g.restore();
  }, [base, hud]);
  return <canvas ref={ref} width={280} height={280} className="w-[140px] h-[140px] max-sm:w-[100px] max-sm:h-[100px] pointer-coarse:w-[88px] pointer-coarse:h-[88px] border border-[#2b353c]" role="img" aria-label="Mapa da Baixa" />;
};
