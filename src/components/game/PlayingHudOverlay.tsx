import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Crosshair,
  Flashlight,
  Pause,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { WEAPON_ORDER, WEAPON_SPECS, type GameHudSnapshot, type WeaponId } from '../../game/gameRules';

interface PlayingHudOverlayProps {
  hud: GameHudSnapshot;
  /** mapa próprio do nível; sem ele usa a planta do hospital */
  minimap?: React.ReactNode;
  onSelectWeapon: (id: WeaponId) => void;
  onUseMedkit: () => void;
  onToggleFlashlight: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onLockPointer: () => void;
  onOpenStudio: () => void;
}

const WeaponSvgIcon: React.FC<{ id: WeaponId; active: boolean }> = ({ id, active }) => {
  const accent = active ? '#e9b04f' : '#8fa0aa';
  if (id === 'pistol') {
    return (
      <svg viewBox="0 0 36 22" className="w-8 h-5 shrink-0" aria-hidden="true">
        <path
          d="M4 5h23l2 2v4H17l-2 8H9l2-8H4V5z"
          fill="#0c1012"
          stroke={accent}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <line x1="7" y1="8" x2="24" y2="8" stroke={accent} strokeWidth="1.2" />
      </svg>
    );
  }
  if (id === 'shotgun') {
    return (
      <svg viewBox="0 0 42 22" className="w-9 h-5 shrink-0" aria-hidden="true">
        <path
          d="M2 13l7-5h29v3H21v2h-6l-4 4H4l-2-4z"
          fill="#0c1012"
          stroke={accent}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="20" y="10" width="9" height="3" fill={accent} fillOpacity="0.85" />
      </svg>
    );
  }
  const paths: Partial<Record<WeaponId, string>> = {
    rifle: 'M1 14l8-4h9V7h9v3h14v2H22l-3 2h-5l-7 4H2zM17 5h11v2H17z',
    axe: 'M5 19L27 7M24 3l9 2 1 9-6-3-3 1z',
    flamethrower: 'M3 6h11v11H3zM14 9h16l4-2v6l-4-1H22l-2 5h-3l1-5h-4z',
  };
  if (paths[id]) {
    return (
      <svg viewBox="0 0 42 22" className="w-9 h-5 shrink-0" aria-hidden="true">
        <path d={paths[id]} fill="#0c1012" stroke={accent} strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 22" className="w-8 h-5 shrink-0" aria-hidden="true">
      <path
        d="M4 15l7-4 19-6-6 9-11 2-5 3-4-4z"
        fill="#0c1012"
        stroke={accent}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <line x1="12" y1="11" x2="15" y2="15" stroke={accent} strokeWidth="1.8" />
    </svg>
  );
};

/**
 * Projects hospital world coordinates (x ∈ [-13.5, 13.5], z ∈ [-30.5, 12.2]) onto a 132x152 SVG minimap.
 */
function mapX(wx: number): number {
  return ((wx + 13.5) / 27) * 124 + 4;
}
function mapY(wz: number): number {
  return ((wz + 30.5) / 42.7) * 144 + 4;
}

export const PlayingHudOverlay: React.FC<PlayingHudOverlayProps> = ({
  hud,
  minimap,
  onSelectWeapon,
  onUseMedkit,
  onToggleFlashlight,
  onToggleMute,
  onPause,
  onLockPointer,
  onOpenStudio,
}) => {
  // Trailing ghost health bar for physical damage feedback
  const [ghostHp, setGhostHp] = useState(hud.hp);
  useEffect(() => {
    if (hud.hp > ghostHp) {
      setGhostHp(hud.hp);
      return;
    }
    const t = window.setTimeout(() => setGhostHp(hud.hp), 360);
    return () => window.clearTimeout(t);
  }, [hud.hp, ghostHp]);

  const distToTarget = Math.round(
    Math.hypot(hud.mission.targetX - hud.playerX, hud.mission.targetZ - hud.playerZ)
  );
  const lowHp = hud.hp <= 30;
  const activeSpec = WEAPON_SPECS[hud.activeWeapon];
  const activeAmmo = hud.weapons[hud.activeWeapon];
  const hpPercent = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPercent = Math.max(hpPercent, Math.min(100, (ghostHp / hud.maxHp) * 100));
  const staminaPercent = Math.max(0, Math.min(100, hud.stamina));

  // Player heading cone points for minimap
  const px = mapX(hud.playerX);
  const py = mapY(hud.playerZ);
  const fx = Math.sin(hud.playerYaw);
  const fz = Math.cos(hud.playerYaw);
  const coneTipX = px + fx * 15;
  const coneTipY = py + fz * 15;
  const perpX = -fz * 8;
  const perpY = fx * 8;

  const crosshairGap = hud.aiming ? 5 : hud.sprinting ? 14 : 9;
  const hitColor =
    hud.hitMarker === 'kill'
      ? '#ef4444'
      : hud.hitMarker === 'headshot'
        ? '#f59e0b'
        : '#f8fafc';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Peripheral critical-HP & damage-hit vignette (zero backdrop-filter) */}
      {(lowHp || hud.damageFlash > 0.02) && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            boxShadow: `inset 0 0 ${lowHp ? 130 : 90}px rgba(185, 28, 28, ${Math.min(
              0.72,
              (lowHp ? 0.34 : 0) + hud.damageFlash * 0.55
            )})`,
          }}
        />
      )}

      {hud.scoped && (
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(circle at center, transparent 0, transparent min(36vh,36vw), #050708 calc(min(36vh,36vw) + 3px))' }}
        >
          <div className="absolute left-1/2 top-0 h-full w-px bg-black/80" />
          <div className="absolute top-1/2 left-0 w-full h-px bg-black/80" />
        </div>
      )}
      {hud.bossHp !== null && (
        <div className="absolute top-16 pointer-coarse:landscape:w-[34vw] pointer-coarse:portrait:top-64 left-1/2 -translate-x-1/2 w-[min(420px,60vw)]">
          <div className="text-center font-display font-bold text-[14px] text-[#f1ddcf] drop-shadow-[0_1px_3px_#000]">Quimera</div>
          <div className="mt-1 h-2 bg-[#1b1412] border border-[#4a2b22]"><div className="h-full bg-[#b5381f]" style={{ width: `${hud.bossHp * 100}%` }} /></div>
        </div>
      )}

      {/* TOP-LEFT: Active Mission Objective & Kill Readout */}
      <div className="absolute top-4 left-4 max-w-[320px] max-sm:max-w-[46vw] pointer-coarse:max-w-[210px] pointer-coarse:top-3 pointer-coarse:left-3 bg-[#101417]/92 border border-[#2c363d] px-3.5 py-2.5 shadow-[0_4px_16px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between gap-3 text-[11px] font-mono-tech text-[#d99b38] tracking-wider uppercase">
          <span>
            Missão {hud.mission.stepNumber}/{hud.mission.totalSteps}
          </span>
          <span className="text-[#9fb0ba] tabular-nums">{distToTarget}m</span>
        </div>
        <div className="font-display font-bold text-[15px] text-[#edf2f5] leading-snug mt-0.5">
          {hud.mission.title}
        </div>
        <p className="text-[12px] text-[#aebcc5] leading-snug mt-1 pointer-coarse:hidden">{hud.mission.detail}</p>
        <div className="mt-2 pt-1.5 border-t border-[#242d33] pointer-coarse:hidden flex items-center gap-3 font-mono-tech text-[11px] text-[#9eb0ba] tabular-nums">
          <span>Infetados Abatidos: {hud.kills}</span>
          <span aria-hidden="true">·</span>
          <span>Críticos: {hud.headshots}</span>
        </div>
      </div>

      {/* TOP-CENTER: Transient Mission/Pickup Status Banner */}
      {hud.statusBanner && (
        <div
          role="status"
          className="absolute top-4 left-1/2 -translate-x-1/2 max-w-[520px] pointer-coarse:landscape:max-w-[42vw] pointer-coarse:portrait:top-48 pointer-coarse:portrait:w-[88vw] bg-[#141a1e]/95 border border-[#d99b38]/70 px-4 py-2 text-center shadow-[0_4px_18px_rgba(0,0,0,0.5)]"
        >
          <p className="text-[13px] font-medium text-[#f2ebd9]">{hud.statusBanner}</p>
        </div>
      )}

      {/* TOP-RIGHT: Utility Buttons + Real Floorplan Minimap */}
      <div className="absolute top-4 right-4 pointer-coarse:top-3 pointer-coarse:right-3 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            title="Travar Rato na Câmara [L]"
            aria-label="Travar rato para mirar"
            onClick={(e) => {
              e.currentTarget.blur();
              onLockPointer();
            }}
            className={`pointer-coarse:hidden h-8 px-2.5 rounded-sm border text-[11px] font-mono-tech inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              hud.pointerLocked
                ? 'border-[#d99b38] bg-[#241d12] text-[#f5d287]'
                : 'border-[#2c363d] bg-[#101417]/92 text-[#cbd6dd] hover:border-[#d99b38]'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{hud.pointerLocked ? 'Mira Livre' : 'Mirar [L]'}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Silenciar / Ativar Som [M]"
            aria-label={hud.muted ? 'Ativar som' : 'Silenciar som'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-8 h-8 pointer-coarse:w-11 pointer-coarse:h-11 rounded-sm border border-[#2c363d] bg-[#101417]/92 hover:border-[#d99b38] text-[#cbd6dd] inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            {hud.muted ? <VolumeX className="w-4 h-4 text-[#ef4444]" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Abrir GDD & Estúdio UE5 [Tab]"
            aria-label="Abrir GDD e Estúdio UE5"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenStudio();
            }}
            className="pointer-coarse:hidden h-8 px-2.5 rounded-sm border border-[#2c363d] bg-[#101417]/92 hover:border-[#d99b38] text-[#cbd6dd] font-mono-tech text-[11px] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#d99b38]" />
            <span>GDD</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Pausa [P / Esc]"
            aria-label="Pausar jogo"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-8 h-8 pointer-coarse:w-11 pointer-coarse:h-11 rounded-sm border border-[#2c363d] bg-[#101417]/92 hover:border-[#d99b38] text-[#cbd6dd] inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {minimap ?? (
        <div className="bg-[#0e1316]/92 border border-[#2b353c] p-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.45)]">
          <svg
            viewBox="0 0 132 152"
            className="w-[116px] h-[134px] block"
            role="img"
            aria-label="Mapa tático do hospital"
          >
            {/* Walkable rooms projected 1:1 from HOSPITAL_ZONES */}
            {/* Main Corridor */}
            <rect
              x={mapX(-3.6)}
              y={mapY(-22.2)}
              width={mapX(3.6) - mapX(-3.6)}
              height={mapY(11.8) - mapY(-22.2)}
              fill="#1b2428"
              stroke="#3b4952"
              strokeWidth="1"
            />
            {/* West Generator Wing */}
            <rect
              x={mapX(-13.1)}
              y={mapY(-6.4)}
              width={mapX(-3.6) - mapX(-13.1)}
              height={mapY(2.6) - mapY(-6.4)}
              fill="#1f231d"
              stroke="#4d5244"
              strokeWidth="1"
            />
            {/* East Infirmary Ward */}
            <rect
              x={mapX(3.6)}
              y={mapY(-15.4)}
              width={mapX(13.1) - mapX(3.6)}
              height={mapY(-5.4) - mapY(-15.4)}
              fill="#19252a"
              stroke="#3c525c"
              strokeWidth="1"
            />
            {/* North Pharmacy Vault */}
            <rect
              x={mapX(-4.6)}
              y={mapY(-30.3)}
              width={mapX(4.6) - mapX(-4.6)}
              height={mapY(-22.2) - mapY(-30.3)}
              fill={hud.activeDoorLocked ? '#24191b' : '#142930'}
              stroke={hud.activeDoorLocked ? '#8c3434' : '#38bdf8'}
              strokeWidth="1"
            />

            {/* Room labels */}
            <text x={mapX(-8.5)} y={mapY(-1.8)} fill="#8f9c88" fontSize="6" textAnchor="middle" fontFamily="monospace">
              GER
            </text>
            <text x={mapX(8.5)} y={mapY(-10.2)} fill="#81a4b2" fontSize="6" textAnchor="middle" fontFamily="monospace">
              ENF
            </text>
            <text x={mapX(0)} y={mapY(-26.2)} fill="#7dd3fc" fontSize="6" textAnchor="middle" fontFamily="monospace">
              FARM
            </text>

            {/* Uncollected pickups */}
            {hud.minimapPickups.map((p, idx) => (
              <circle
                key={idx}
                cx={mapX(p.x)}
                cy={mapY(p.z)}
                r={p.kind === 'mission' ? 2.6 : 1.7}
                fill={p.kind === 'mission' ? '#f5a623' : p.kind === 'medkit' ? '#4ade80' : '#eab308'}
              />
            ))}

            {/* Active Objective Beacon */}
            <circle
              cx={mapX(hud.mission.targetX)}
              cy={mapY(hud.mission.targetZ)}
              r="4.8"
              fill="none"
              stroke="#f5a623"
              strokeWidth="1.4"
            />

            {/* Living Monsters */}
            {hud.minimapEnemies.map((m, idx) => (
              <circle
                key={idx}
                cx={mapX(m.x)}
                cy={mapY(m.z)}
                r={m.archetype === 'brute' ? 3.2 : 2.2}
                fill={m.alerted ? '#ef4444' : '#f97316'}
              />
            ))}

            {/* Player facing vision cone & marker */}
            <polygon
              points={`${px},${py} ${coneTipX + perpX},${coneTipY + perpY} ${coneTipX - perpX},${coneTipY - perpY}`}
              fill="#f5d287"
              fillOpacity="0.28"
            />
            <circle cx={px} cy={py} r="3" fill="#ffffff" stroke="#0d1114" strokeWidth="1.2" />
          </svg>
        </div>
        )}
        {hud.street && <div className="pointer-coarse:landscape:hidden bg-[#0e1316]/92 px-2 py-0.5 text-[12px] text-[#dfe7eb]">{hud.street}</div>}
      </div>

      {/* EXACT CENTER (50%, 50%): World-Matched Tactical Crosshair + Reload Arc + Hitmarker */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center">
        <svg width="56" height="56" viewBox="0 0 56 56" className="overflow-visible" aria-hidden="true">
          {/* Center dot */}
          <circle cx="28" cy="28" r="1.5" fill="#f3f6f8" stroke="#000000" strokeWidth="0.8" />

          {/* Dynamic 4-tick reticle */}
          <g stroke="#e6eef2" strokeWidth="1.6" strokeLinecap="square">
            <line x1="28" y1={28 - crosshairGap} x2="28" y2={28 - crosshairGap - 6} />
            <line x1="28" y1={28 + crosshairGap} x2="28" y2={28 + crosshairGap + 6} />
            <line x1={28 - crosshairGap} y1="28" x2={28 - crosshairGap - 6} y2="28" />
            <line x1={28 + crosshairGap} y1="28" x2={28 + crosshairGap + 6} y2="28" />
          </g>

          {/* Hit / Headshot / Kill diagonal ticks */}
          {hud.hitMarker !== 'none' && (
            <g stroke={hitColor} strokeWidth={hud.hitMarker === 'kill' ? '2.4' : '1.9'}>
              <line x1="20" y1="20" x2="24" y2="24" />
              <line x1="36" y1="20" x2="32" y2="24" />
              <line x1="20" y1="36" x2="24" y2="32" />
              <line x1="36" y1="36" x2="32" y2="32" />
            </g>
          )}

          {/* Reload circular gauge */}
          {hud.reloadProgress > 0 && (
            <circle
              cx="28"
              cy="28"
              r="18"
              fill="none"
              stroke="#d99b38"
              strokeWidth="2.4"
              strokeDasharray={`${Math.round(hud.reloadProgress * 113)} 113`}
              transform="rotate(-90 28 28)"
            />
          )}
        </svg>

        {hud.reloadProgress > 0 && (
          <span className="mt-1 font-mono-tech text-[11px] text-[#f5d287] bg-[#0e1215]/90 px-2 py-0.5">
            A RECARREGAR...
          </span>
        )}

        {hud.nearbyPrompt && (
          <div className="mt-4 bg-[#101518]/95 border border-[#d99b38] px-3 py-1.5 text-[13px] font-medium text-[#f4ead5] shadow-[0_4px_14px_rgba(0,0,0,0.5)] whitespace-nowrap">
            {hud.nearbyPrompt}
          </div>
        )}
      </div>

      {/* BOTTOM-LEFT: Vitality Bar (with trailing damage ghost), Stamina & Medkit */}
      <div className="absolute bottom-4 left-4 w-[256px] max-sm:w-[170px] pointer-coarse:w-[176px] pointer-coarse:bottom-3 pointer-coarse:left-3 pointer-coarse:p-2 bg-[#101417]/92 border border-[#2c363d] p-3 shadow-[0_4px_16px_rgba(0,0,0,0.45)]">
        <div className="flex items-baseline justify-between">
          <span className="font-mono-tech text-[11px] tracking-wider uppercase text-[#9eb0ba]">
            Saúde
          </span>
          <span
            className={`font-display font-bold text-[22px] leading-none tabular-nums ${
              lowHp ? 'text-[#ef4444]' : 'text-[#eef3f5]'
            }`}
          >
            {hud.hp}
          </span>
        </div>

        {/* Continuous vitality bar + trailing ghost damage bar */}
        <div className="relative h-2.5 bg-[#1b2226] mt-1.5 overflow-hidden border border-[#2b353c]">
          <div
            className="absolute inset-y-0 left-0 bg-[#d97706]/80 transition-all duration-300"
            style={{ width: `${ghostPercent}%` }}
          />
          <div
            className={`absolute inset-y-0 left-0 transition-all duration-100 ${
              lowHp ? 'bg-[#dc2626]' : 'bg-[#65a30d]'
            }`}
            style={{ width: `${hpPercent}%` }}
          />
        </div>

        {/* Stamina bar */}
        <div className="mt-2 pointer-coarse:mt-1 flex items-center gap-2">
          <span className="font-mono-tech text-[10px] uppercase text-[#8899a4] w-11">Vigor</span>
          <div className="flex-1 h-1.5 bg-[#1b2226] overflow-hidden">
            <div
              className="h-full bg-[#cbd5dc] transition-all duration-75"
              style={{ width: `${staminaPercent}%` }}
            />
          </div>
        </div>

        {/* Interactive Medkit quick-heal button + posture status */}
        <div className="mt-2.5 pt-2 pointer-coarse:mt-1.5 pointer-coarse:pt-1.5 border-t border-[#232c32] flex items-center justify-between gap-2">
          <button
            type="button"
            tabIndex={-1}
            disabled={hud.medkits <= 0 || hud.hp >= hud.maxHp}
            onClick={(e) => {
              e.currentTarget.blur();
              onUseMedkit();
            }}
            className={`pointer-events-auto px-2.5 py-1 pointer-coarse:py-2 rounded-sm border font-mono-tech text-[11px] transition-colors whitespace-nowrap ${
              hud.medkits > 0 && hud.hp < hud.maxHp
                ? 'border-[#4ade80] bg-[#16291e] text-[#dcfce7] hover:bg-[#1e3a29] cursor-pointer'
                : 'border-[#263036] bg-[#151a1e] text-[#7c8c96] cursor-default'
            }`}
          >
            <span className="pointer-coarse:hidden">[H] </span>Kit Médico · {hud.medkits}
          </button>

          <span className="font-mono-tech text-[11px] text-[#9eb0ba]">
            {hud.crouching ? 'Furtivo [C]' : hud.sprinting ? 'Corrida' : 'De Pé'}
          </span>
        </div>
      </div>

      {/* BOTTOM-RIGHT: Live 3-Weapon Arsenal Dock + Ammo Counter + Flashlight */}
      <div className="absolute bottom-4 right-4 flex flex-col items-end gap-2 pointer-coarse:bottom-3 pointer-coarse:right-3 pointer-coarse:flex-row">
        {/* Active Weapon Big Tabular Ammo Readout */}
        <div className="bg-[#101417]/92 border border-[#2c363d] px-4 py-2 pointer-coarse:px-2.5 pointer-coarse:py-1 pointer-coarse:gap-2.5 flex items-center gap-4 shadow-[0_4px_16px_rgba(0,0,0,0.45)]">
          <div>
            <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#d99b38]">
              {activeSpec.name}
            </div>
            <div className="text-[11px] text-[#9eb0ba] pointer-coarse:hidden">{activeSpec.role}</div>
          </div>

          <div className="text-right font-mono-tech tabular-nums">
            {activeSpec.isMelee ? (
              <span className="text-[22px] font-bold text-[#eef3f5] leading-none">∞</span>
            ) : (
              <div className="flex items-baseline gap-1 leading-none">
                <span
                  className={`text-[28px] font-bold ${
                    activeAmmo.mag === 0 ? 'text-[#ef4444]' : 'text-[#eef3f5]'
                  }`}
                >
                  {activeAmmo.mag}
                </span>
                <span className="text-[14px] text-[#8395a0]">/ {activeAmmo.reserve}</span>
              </div>
            )}
          </div>
        </div>

        {/* Armas encontradas + Flashlight [F] */}
        <div className="pointer-events-auto flex flex-wrap justify-end items-center gap-1.5">
          {WEAPON_ORDER.filter((w) => hud.owned.includes(w)).map((wId) => {
            const spec = WEAPON_SPECS[wId];
            const st = hud.weapons[wId];
            const isActive = hud.activeWeapon === wId;
            return (
              <button
                key={wId}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectWeapon(wId);
                }}
                className={`pointer-coarse:hidden px-2.5 py-2 rounded-sm border flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-[#d99b38] bg-[#241e15] text-[#f5e7c8]'
                    : 'border-[#2b353c] bg-[#101417]/92 text-[#9eb0ba] hover:border-[#6a7a85]'
                }`}
              >
                <span className="font-mono-tech text-[11px] font-bold text-[#d99b38]">
                  [{spec.slot}]
                </span>
                <WeaponSvgIcon id={wId} active={isActive} />
                <span className="hidden sm:inline font-mono-tech text-[11px] tabular-nums">
                  {spec.isMelee ? 'Machado' : `${st.mag}/${st.reserve}`}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            tabIndex={-1}
            title="Lanterna [F]"
            aria-label="Ligar ou desligar lanterna"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFlashlight();
            }}
            className={`px-2.5 py-2 pointer-coarse:py-3 rounded-sm border inline-flex items-center gap-1.5 font-mono-tech text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
              hud.flashlightOn
                ? 'border-[#d99b38] bg-[#241e15] text-[#f5d287]'
                : 'border-[#2b353c] bg-[#101417]/92 text-[#8d9ea8]'
            }`}
          >
            <Flashlight className="w-4 h-4" />
            <span className="pointer-coarse:hidden">[F]</span>
          </button>
        </div>
      </div>

      {/* BOTTOM-CENTER: Discreet single-line control hint whisper */}
      <div className="hidden xl:block fixed bottom-4 left-[43%] -translate-x-1/2 pointer-events-none">
        <p className="font-mono-tech text-[10px] text-[#b4c3cc]/85 whitespace-nowrap tracking-wide drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
          WASD Andar · Shift Correr · Rato/Setas Mirar · Clique/Espaço Disparar · R Recarregar · E Ação · V Golpe
        </p>
      </div>
    </div>
  );
};
