import React, { useState } from 'react';
import type { MaterialNodeId, Ue5SceneParams } from '../../ue5/types';
import { MATERIAL_GRAPH_NODES, computeHeightLerp } from '../../ue5/ue5Calculations';

interface MaterialGraphModuleProps {
  params: Ue5SceneParams;
  onUpdate: (patch: Partial<Ue5SceneParams>) => void;
}

const EDGES: Array<{ from: MaterialNodeId; to: MaterialNodeId; color: string }> = [
  { from: 'concreteTextures', to: 'heightLerp', color: '#8e9ba4' },
  { from: 'vertexColor', to: 'heightLerp', color: '#d99b38' },
  { from: 'mossTextures', to: 'heightLerp', color: '#4f8a5b' },
  { from: 'heightLerp', to: 'porosityDarken', color: '#4f8a5b' },
  { from: 'heightLerp', to: 'roughnessLerp', color: '#4f8a5b' },
  { from: 'heightLerp', to: 'normalFlatten', color: '#4f8a5b' },
  { from: 'vertexColor', to: 'porosityDarken', color: '#3d85a8' },
  { from: 'vertexColor', to: 'roughnessLerp', color: '#3d85a8' },
  { from: 'vertexColor', to: 'normalFlatten', color: '#3d85a8' },
  { from: 'porosityDarken', to: 'materialOutput', color: '#3d85a8' },
  { from: 'roughnessLerp', to: 'materialOutput', color: '#3d85a8' },
  { from: 'normalFlatten', to: 'materialOutput', color: '#3d85a8' },
];

const NODE_W = 162;
const NODE_H = 54;

export const MaterialGraphModule: React.FC<MaterialGraphModuleProps> = ({ params, onUpdate }) => {
  const [selectedId, setSelectedId] = useState<MaterialNodeId>('heightLerp');

  const nodeMap = Object.fromEntries(MATERIAL_GRAPH_NODES.map((n) => [n.id, n])) as Record<
    MaterialNodeId,
    (typeof MATERIAL_GRAPH_NODES)[number]
  >;
  const activeNode = nodeMap[selectedId];

  // Live HeightLerp preview samples (crevice vs ridge)
  const creviceAlpha = computeHeightLerp(0.18, 0.72, params.mossCoverage, params.heightContrast);
  const ridgeAlpha = computeHeightLerp(0.84, 0.45, params.mossCoverage, params.heightContrast);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#4f8a5b]">
          Pilar 03 · Master Material PBR &amp; Mesh Paint (Shift+2)
        </p>
        <h1 className="font-display font-bold text-[22px] leading-tight text-[#e6ecef]">
          Vertex Painting: Betão, Musgo (HeightLerp) e Poças
        </h1>
        <p className="text-[14px] leading-relaxed text-[#9ca8b1]">
          Arquitetura de nós do <span className="font-mono-tech text-[#e6ecef]">M_Master_Ruins_VP</span>.
          Move os controlos de pintura de vértices abaixo para observar em direto o musgo a preencher fendas
          e as poças a achatar as normais no chão 3D.
        </p>
      </header>

      {/* Live Vertex Painting Controls */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-[15px] text-[#e6ecef]">
            Simulador de Vertex Paint em Tempo Real
          </h2>
          <span className="font-mono-tech text-[11px] text-[#8e9ba4]">R = Musgo · B = Poças</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px]">
              <label htmlFor="vp-moss" className="text-[#cbd5dc]">
                Canal R · Musgo (HeightLerp)
              </label>
              <span className="font-mono-tech text-[#4f8a5b] tabular-nums">
                {Math.round(params.mossCoverage * 100)}%
              </span>
            </div>
            <input
              id="vp-moss"
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={params.mossCoverage}
              onChange={(e) => onUpdate({ mossCoverage: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px]">
              <label htmlFor="vp-puddle" className="text-[#cbd5dc]">
                Canal B · Poças de Água
              </label>
              <span className="font-mono-tech text-[#3d85a8] tabular-nums">
                {Math.round(params.puddleCoverage * 100)}%
              </span>
            </div>
            <input
              id="vp-puddle"
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={params.puddleCoverage}
              onChange={(e) => onUpdate({ puddleCoverage: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px]">
              <label htmlFor="vp-contrast" className="text-[#cbd5dc]">
                HeightLerp Contrast (Nitidez Fendas)
              </label>
              <span className="font-mono-tech text-[#d99b38] tabular-nums">
                {params.heightContrast.toFixed(1)}
              </span>
            </div>
            <input
              id="vp-contrast"
              type="range"
              min={1.0}
              max={6.0}
              step={0.2}
              value={params.heightContrast}
              onChange={(e) => onUpdate({ heightContrast: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px]">
              <label htmlFor="vp-porosity" className="text-[#cbd5dc]">
                Porosidade Albedo Húmido
              </label>
              <span className="font-mono-tech text-[#3d85a8] tabular-nums">
                ×{params.porosityDarken.toFixed(2)}
              </span>
            </div>
            <input
              id="vp-porosity"
              type="range"
              min={0.35}
              max={0.85}
              step={0.02}
              value={params.porosityDarken}
              onChange={(e) => onUpdate({ porosityDarken: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <div className="flex justify-between text-[12px]">
              <label htmlFor="vp-ripples" className="text-[#cbd5dc]">
                Ondulação de Chuva nas Normais da Poça (Rain Ripples)
              </label>
              <span className="font-mono-tech text-[#3d85a8] tabular-nums">
                {Math.round(params.rainRipples * 100)}%
              </span>
            </div>
            <input
              id="vp-ripples"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={params.rainRipples}
              onChange={(e) => onUpdate({ rainRipples: Number(e.target.value) })}
              className="ue-slider"
            />
          </div>
        </div>

        {/* Live Mathematical Proof of HeightLerp */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded border border-[#242b30] bg-[#101417] font-mono-tech text-[11px] text-[#9ca8b1]">
          <span>
            Fenda funda (Height 0.18):{' '}
            <strong className="text-[#4f8a5b]">{Math.round(creviceAlpha * 100)}% musgo</strong>
          </span>
          <span>·</span>
          <span>
            Crista do betão (Height 0.84):{' '}
            <strong className="text-[#e6ecef]">{Math.round(ridgeAlpha * 100)}% musgo</strong>
          </span>
          <span>·</span>
          <span>
            Roughness Poça: <strong className="text-[#3d85a8]">0.02</strong>
          </span>
        </div>
      </section>

      {/* Interactive UE5 Material Editor Node Graph */}
      <section className="border-t border-[#242b30] pt-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-[15px] text-[#e6ecef]">
            Grafo Interativo do Master Material (Clica num Nó)
          </h2>
          <span className="font-mono-tech text-[11px] text-[#8e9ba4]">8 Nós · Material Attributes</span>
        </div>

        <div className="border border-[#242b30] rounded bg-[#0c0f11] p-2">
          <svg
            viewBox="0 0 844 246"
            className="w-full h-auto block select-none"
            role="img"
            aria-label="Grafo interativo de nós do Master Material UE5"
          >
            {/* Subtle UE Material Editor grid lines */}
            <defs>
              <pattern id="ue-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#181e22" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="844" height="246" fill="url(#ue-grid)" />

            {/* Bezier wires */}
            {EDGES.map((edge, idx) => {
              const a = nodeMap[edge.from];
              const b = nodeMap[edge.to];
              const x1 = a.x + NODE_W;
              const y1 = a.y + NODE_H / 2;
              const x2 = b.x;
              const y2 = b.y + NODE_H / 2;
              const cx = (x1 + x2) / 2;
              const highlighted = selectedId === edge.from || selectedId === edge.to;
              return (
                <path
                  key={`${edge.from}-${edge.to}-${idx}`}
                  d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth={highlighted ? 2.2 : 1.3}
                  strokeOpacity={highlighted ? 0.95 : 0.42}
                />
              );
            })}

            {/* Clickable UE5 Material Nodes */}
            {MATERIAL_GRAPH_NODES.map((node) => {
              const isSelected = node.id === selectedId;
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={() => setSelectedId(node.id)}
                  className="cursor-pointer"
                >
                  <rect
                    width={NODE_W}
                    height={NODE_H}
                    rx={4}
                    fill={isSelected ? '#1d2429' : '#14181b'}
                    stroke={isSelected ? '#d99b38' : '#2d363d'}
                    strokeWidth={isSelected ? 1.8 : 1}
                  />
                  {/* Node header bar */}
                  <rect width={NODE_W} height={18} rx={4} fill={node.accent} fillOpacity={0.22} />
                  <text
                    x={9}
                    y={12.5}
                    fill="#9fb0ba"
                    fontSize={9}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {node.category.toUpperCase()}
                  </text>
                  <text
                    x={9}
                    y={36}
                    fill="#e6ecef"
                    fontSize={11.5}
                    fontWeight={600}
                    fontFamily="Public Sans, sans-serif"
                  >
                    {node.title}
                  </text>
                  {/* Input / Output pins */}
                  <circle cx={0} cy={NODE_H / 2} r={3.5} fill="#0c0f11" stroke={node.accent} strokeWidth={1.5} />
                  <circle
                    cx={NODE_W}
                    cy={NODE_H / 2}
                    r={3.5}
                    fill={node.accent}
                    stroke="#0c0f11"
                    strokeWidth={1.2}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Node Inspector */}
        <div className="p-4 rounded border border-[#242b30] bg-[#181d21] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[#d99b38]">
                Inspeção de Nó · {activeNode.category}
              </span>
              <h3 className="font-display font-semibold text-[16px] text-[#e6ecef]">
                {activeNode.title}
              </h3>
            </div>
          </div>

          <p className="text-[13px] leading-relaxed text-[#b2bec6]">{activeNode.summary}</p>

          <div className="divide-y divide-[#242b30] border-y border-[#242b30]">
            {activeNode.pins.map((pin) => (
              <div key={pin.name} className="py-1.5 flex items-center justify-between gap-2 text-[12px]">
                <span className="font-mono-tech text-[#e6ecef]">{pin.name}</span>
                <span className="font-mono-tech text-[#8e9ba4] text-right">
                  {pin.type} · {pin.connection}
                </span>
              </div>
            ))}
          </div>

          <div className="p-2.5 rounded bg-[#0c0f11] border border-[#242b30] font-mono-tech text-[11.5px] text-[#cbd5dc] overflow-x-auto">
            {activeNode.formula}
          </div>

          <p className="text-[12px] text-[#9ca8b1] leading-relaxed">
            <strong className="text-[#e6ecef]">Dica de Produção UE 5.5:</strong> {activeNode.ue5Tip}
          </p>
        </div>
      </section>
    </div>
  );
};
