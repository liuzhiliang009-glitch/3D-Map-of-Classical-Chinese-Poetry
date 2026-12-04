import { ChevronDown, ChevronUp, Compass, RotateCcw } from 'lucide-react';
import { DYNASTY_TIMELINE, DynastyId, Poet, getDynastyMeta } from '../data/poetryData';

interface MapOverlayHUDProps {
  poets: Poet[];
  activeDynasty: DynastyId;
  dynastyCounts: Record<DynastyId, number>;
  activeWorksPoet: Poet | null;
  selectedPoet: Poet | null;
  dockCollapsed: boolean;
  onSelectDynasty: (dynastyId: DynastyId) => void;
  onToggleDock: () => void;
  onResetView: () => void;
  onClearWorks: () => void;
  onSelectPoet: (poet: Poet) => void;
}

export function MapOverlayHUD({
  poets,
  activeDynasty,
  dynastyCounts,
  activeWorksPoet,
  selectedPoet,
  dockCollapsed,
  onSelectDynasty,
  onToggleDock,
  onResetView,
  onClearWorks,
  onSelectPoet,
}: MapOverlayHUDProps) {
  const activeMeta = getDynastyMeta(activeDynasty);

  return (
    <>
      {/* Top Minimal Header */}
      <header className="absolute top-3 left-3 right-3 z-20 pointer-events-none flex items-center justify-between gap-2">
        <div className="pointer-events-auto px-3.5 py-2 rounded-2xl bg-[#fcf9f1]/94 border border-[#2c3b34]/14 shadow-[0_8px_22px_rgba(24,38,32,0.10)] flex items-center gap-2.5 min-w-0">
          <span
            className="w-6 h-6 rounded-lg bg-[#b9382c] text-[#fcf9f1] font-poetry text-xs font-bold flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            诗
          </span>
          <div className="min-w-0">
            <h1 className="font-poetry text-sm font-bold text-[#1d2a24] leading-tight whitespace-nowrap truncate">
              51古诗词 · 诗词山河
            </h1>
            <p className="text-[11px] text-[#5e7067] leading-tight whitespace-nowrap truncate">
              {activeWorksPoet
                ? `${activeWorksPoet.name} · 创作行迹 (${activeWorksPoet.poems.length}首)`
                : `${activeMeta.label} (${activeMeta.eraYears}) · ${poets.length}位诗人`}
            </p>
          </div>
        </div>

        {activeWorksPoet && (
          <button
            type="button"
            onClick={onClearWorks}
            data-testid="btn-clear-works"
            className="pointer-events-auto flex items-center gap-1 px-3 py-2 rounded-2xl bg-[#fcf9f1]/94 border border-[#2c3b34]/15 shadow-[0_8px_22px_rgba(24,38,32,0.10)] text-xs font-medium text-[#2c3b34] hover:bg-[#f2ebda] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#b9382c]" />
            <span>清除连线</span>
          </button>
        )}
      </header>

      {/* Collapsible Bottom Dynasty Timeline & Poet Navigation Dock */}
      <div className="absolute bottom-3 left-3 right-3 z-20 pointer-events-none flex flex-col items-center">
        <button
          type="button"
          onClick={onToggleDock}
          aria-expanded={!dockCollapsed}
          aria-label={dockCollapsed ? '展开朝代时间线与诗人导航' : '收起底部导航'}
          className="pointer-events-auto mb-1.5 px-3 py-1 rounded-t-xl rounded-b-lg bg-[#fcf9f1]/94 border border-[#2c3b34]/14 text-[11px] font-medium text-[#46584f] hover:text-[#1d2a24] shadow-sm flex items-center gap-1 transition-colors cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>朝代时间线 · {activeMeta.label} ({poets.length})</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>收起时间线</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full rounded-2xl bg-[#fcf9f1]/95 border border-[#2c3b34]/14 shadow-[0_12px_30px_rgba(24,38,32,0.16)] px-2.5 pt-2 pb-2 space-y-1.5">
            {/* Tier 1: Chronological Dynasty Timeline */}
            <div className="relative flex items-center gap-1.5 overflow-x-auto poetry-scroll pb-1 border-b border-[#2c3b34]/10">
              <nav aria-label="朝代时间线筛选" className="relative flex items-center gap-1 min-w-max">
                {DYNASTY_TIMELINE.map((period) => {
                  const isActive = activeDynasty === period.id;
                  const count = dynastyCounts[period.id] ?? 0;
                  return (
                    <button
                      key={period.id}
                      type="button"
                      data-testid={`timeline-dynasty-${period.id}`}
                      aria-pressed={isActive}
                      onClick={() => onSelectDynasty(period.id)}
                      style={
                        isActive
                          ? { backgroundColor: period.accentHex, color: '#ffffff' }
                          : undefined
                      }
                      className={`relative flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isActive
                          ? 'shadow-sm font-semibold'
                          : 'text-[#31413a] hover:bg-[#e9e2ce]'
                      }`}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: isActive ? '#ffffff' : period.accentHex,
                        }}
                        aria-hidden="true"
                      />
                      <span>{period.label}</span>
                      <span
                        className={`text-[10px] ${
                          isActive ? 'text-white/85' : 'text-[#6c7b72]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Tier 2: Filtered Poets Quick-Jump Strip */}
            <div className="flex items-center justify-between gap-2">
              <nav
                aria-label="诗人快速定位"
                data-testid="poet-quick-nav"
                className="flex items-center gap-1 overflow-x-auto poetry-scroll py-0.5"
              >
                {poets.map((poet) => {
                  const isSelected =
                    selectedPoet?.id === poet.id || activeWorksPoet?.id === poet.id;
                  return (
                    <button
                      key={poet.id}
                      type="button"
                      data-testid={`dock-poet-${poet.id}`}
                      onClick={() => onSelectPoet(poet)}
                      style={
                        isSelected
                          ? { backgroundColor: poet.accentHex, color: '#ffffff' }
                          : undefined
                      }
                      className={`px-2.5 py-1 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isSelected
                          ? 'shadow-sm'
                          : 'text-[#31413a] hover:bg-[#e9e2ce]'
                      }`}
                    >
                      {poet.name}
                    </button>
                  );
                })}
              </nav>

              <button
                type="button"
                onClick={onResetView}
                aria-label="重置地图视角"
                title="重置地图视角"
                className="w-8 h-8 rounded-xl bg-[#efe8d5] hover:bg-[#e4dbc3] flex items-center justify-center text-[#33443c] shrink-0 transition-colors cursor-pointer"
              >
                <Compass className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
