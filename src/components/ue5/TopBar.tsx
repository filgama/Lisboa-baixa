import React from 'react';
import { Maximize2, PanelRightOpen } from 'lucide-react';
import type { GuideModuleId } from '../../ue5/types';

interface TopBarProps {
  activeModule: GuideModuleId;
  onSelectModule: (id: GuideModuleId) => void;
  viewportOnly: boolean;
  onToggleViewportOnly: () => void;
}

const NAV_ITEMS: Array<{ id: GuideModuleId; label: string }> = [
  { id: 'render', label: '01 Render' },
  { id: 'lighting', label: '02 Iluminação' },
  { id: 'pbr', label: '03 Materiais PBR' },
  { id: 'camera', label: '04 Câmara C++' },
  { id: 'gdd', label: '05 GDD Criativo' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeModule,
  onSelectModule,
  viewportOnly,
  onToggleViewportOnly,
}) => {
  return (
    <header className="shrink-0 bg-[#14181b] border-b border-[#242b30]">
      <div className="h-14 px-4 lg:px-6 flex items-center justify-between gap-4 lg:gap-8">
        <div className="shrink-0">
          <span className="font-display font-bold text-[15px] tracking-tight text-[#e6ecef] whitespace-nowrap">
            UE5.5 Vertical Slice
          </span>
        </div>

        <nav
          aria-label="Módulos do guia Unreal Engine 5.5"
          className="hidden md:flex items-center gap-2"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeModule === item.id && !viewportOnly;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectModule(item.id);
                  if (viewportOnly) onToggleViewportOnly();
                }}
                className={`px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors border-b-2 ${
                  isActive
                    ? 'text-[#e6ecef] border-[#d99b38]'
                    : 'text-[#8e9ba4] border-transparent hover:text-[#e6ecef]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onToggleViewportOnly}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded bg-[#d99b38] hover:bg-[#e5aa49] text-[#0e1113] font-semibold text-[13px] whitespace-nowrap transition-colors"
          >
            {viewportOnly ? (
              <>
                <PanelRightOpen className="w-3.5 h-3.5" />
                <span>Abrir Guia</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Modo Viewport</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Module Strip (< md) */}
      <nav
        aria-label="Módulos do guia mobile"
        className="flex md:hidden items-center justify-between border-t border-[#242b30] px-2 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeModule === item.id && !viewportOnly;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectModule(item.id);
                if (viewportOnly) onToggleViewportOnly();
              }}
              className={`px-2 py-2 text-[12px] font-medium whitespace-nowrap transition-colors border-b-2 ${
                isActive
                  ? 'text-[#e6ecef] border-[#d99b38]'
                  : 'text-[#8e9ba4] border-transparent'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
