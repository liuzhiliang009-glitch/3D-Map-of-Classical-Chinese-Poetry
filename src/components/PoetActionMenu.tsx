import { BookOpen, Route, X } from 'lucide-react';
import { Poet } from '../data/poetryData';

interface PoetActionMenuProps {
  poet: Poet;
  anchorX: number;
  anchorY: number;
  containerWidth: number;
  containerHeight: number;
  onOpenBio: () => void;
  onShowWorks: () => void;
  onClose: () => void;
}

export function PoetActionMenu({
  poet,
  anchorX,
  anchorY,
  containerWidth,
  containerHeight,
  onOpenBio,
  onShowWorks,
  onClose,
}: PoetActionMenuProps) {
  // Center horizontally & vertically in the portrait stage directly below the centered poet card
  const menuWidth = 212;
  const menuHeight = 112;
  const left = Math.round(Math.max((containerWidth - menuWidth) / 2, 14));
  const top = Math.round(
    Math.min(
      Math.max(anchorY + 26, containerHeight * 0.545),
      Math.max(containerHeight - menuHeight - 104, 76),
    ),
  );

  return (
    <div
      role="dialog"
      aria-label={`${poet.name}操作菜单`}
      data-testid="poet-action-menu"
      style={{
        transform: `translate3d(${left}px, ${top}px, 0)`,
        width: `${menuWidth}px`,
      }}
      className="absolute top-0 left-0 z-30 rounded-2xl bg-[#fcf9f1]/95 border border-[#2c3b34]/15 shadow-[0_14px_34px_rgba(24,38,32,0.18)] p-3 transition-opacity duration-150"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#2c3b34]/10">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className="inline-block w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: poet.accentHex }}
              aria-hidden="true"
            />
            <span className="font-poetry text-sm font-bold text-[#1e2c26] truncate">
              {poet.name}
            </span>
            <span className="text-[11px] text-[#5c6d64] whitespace-nowrap">
              · {poet.dynasty}
            </span>
          </div>
          <p className="text-[11px] text-[#64756c] truncate mt-0.5">
            {poet.birthplaceName}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭作者菜单"
          className="w-7 h-7 rounded-full flex items-center justify-center text-[#5c6d64] hover:text-[#1e2c26] hover:bg-[#2c3b34]/8 transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onOpenBio}
          data-testid="menu-btn-bio"
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#f1ead8] hover:bg-[#e7dec6] active:scale-[0.98] text-[#22302a] text-xs font-semibold transition-all whitespace-nowrap cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#5a4a35]" />
          <span>简介</span>
        </button>

        <button
          type="button"
          onClick={onShowWorks}
          data-testid="menu-btn-works"
          style={{ backgroundColor: poet.accentHex }}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-white text-xs font-semibold shadow-sm hover:brightness-110 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
        >
          <Route className="w-3.5 h-3.5" />
          <span>作品</span>
        </button>
      </div>
    </div>
  );
}
