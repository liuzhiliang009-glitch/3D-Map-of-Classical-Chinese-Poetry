import { MapPin, Route, X } from 'lucide-react';
import { Poet } from '../data/poetryData';

interface BiographyModalProps {
  poet: Poet;
  onClose: () => void;
  onShowWorks: () => void;
}

export function BiographyModal({ poet, onClose, onShowWorks }: BiographyModalProps) {
  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-[#18241e]/42"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${poet.name}生平简介`}
        data-testid="biography-modal"
        className="w-full max-w-[380px] max-h-[82%] flex flex-col rounded-3xl bg-[#fcf9f1] border border-[#2c3b34]/15 shadow-[0_24px_60px_rgba(18,30,24,0.28)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Banner */}
        <div className="px-5 pt-5 pb-4 border-b border-[#2c3b34]/10 bg-[#f6f0e1]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-poetry text-2xl font-bold text-[#1d2a24]">
                  {poet.name}
                </h2>
                <span
                  className="text-xs font-semibold tracking-wide"
                  style={{ color: poet.accentHex }}
                >
                  {poet.titleTag}
                </span>
              </div>
              <p className="text-xs text-[#54665d] mt-1">
                {poet.dynasty} · {poet.lifespan} · {poet.courtesyName}
              </p>
              <p className="text-[11px] text-[#6a7a71] mt-1">
                课标收录：{poet.schoolLevels.join(' · ')}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭生平简介"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#55665d] hover:text-[#1d2a24] hover:bg-[#2c3b34]/10 transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 mt-3 text-xs text-[#45564d]">
            <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: poet.accentHex }} />
            <span>出生地：{poet.birthplaceName}</span>
          </div>
        </div>

        {/* Biography Prose */}
        <div className="px-5 py-4 overflow-y-auto poetry-scroll space-y-3 text-sm leading-relaxed text-[#2c3b34]">
          {poet.biography.map((para, idx) => (
            <p key={idx} className="text-justify">
              {para}
            </p>
          ))}
        </div>

        {/* Footer Action */}
        <div className="px-5 py-3.5 border-t border-[#2c3b34]/10 bg-[#f8f4e8] flex items-center justify-between gap-3">
          <span className="text-xs text-[#5f7067]">
            收录代表作 {poet.poems.length} 篇
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#46574e] hover:bg-[#2c3b34]/8 transition-colors whitespace-nowrap cursor-pointer"
            >
              返回地图
            </button>
            <button
              type="button"
              onClick={onShowWorks}
              style={{ backgroundColor: poet.accentHex }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
            >
              <Route className="w-3.5 h-3.5" />
              <span>查看作品轨迹</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
