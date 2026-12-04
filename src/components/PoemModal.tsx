import { MapPin, X } from 'lucide-react';
import { Poem, Poet } from '../data/poetryData';

interface PoemModalProps {
  poet: Poet;
  poem: Poem;
  onClose: () => void;
}

export function PoemModal({ poet, poem, onClose }: PoemModalProps) {
  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-[#18241e]/42"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`诗词赏析：${poem.title}`}
        data-testid="poem-modal"
        className="w-full max-w-[380px] max-h-[82%] flex flex-col rounded-3xl bg-[#fcf9f1] border border-[#2c3b34]/15 shadow-[0_24px_60px_rgba(18,30,24,0.28)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Title Header */}
        <div className="px-5 pt-5 pb-4 border-b border-[#2c3b34]/10 bg-[#f6f0e1] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-poetry text-xl font-bold text-[#1d2a24] leading-snug">
              《{poem.title}》
            </h2>
            <p className="text-xs text-[#54665d] mt-1">
              {poet.dynasty} · {poet.name} · {poem.yearOrPeriod} · {poem.schoolLevel}篇
            </p>
            <div className="flex items-center gap-1.5 mt-2 text-xs text-[#45564d]">
              <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: poet.accentHex }} />
              <span>作于 {poem.locationName}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭诗词赏析"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#55665d] hover:text-[#1d2a24] hover:bg-[#2c3b34]/10 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Poem Verses & Historical Note */}
        <div className="px-5 py-5 overflow-y-auto poetry-scroll">
          <div className="py-4 px-3 rounded-2xl bg-[#f7f2e4] border border-[#2c3b34]/8 text-center space-y-2.5">
            {poem.lines.map((line, idx) => (
              <p
                key={idx}
                className="font-poetry text-lg font-semibold text-[#1b2822] tracking-wider leading-relaxed"
              >
                {line}
              </p>
            ))}
          </div>

          <div className="mt-4 pt-3.5 border-t border-[#2c3b34]/10">
            <h3 className="text-xs font-semibold text-[#5a6b62] mb-1.5">
              行旅诗境
            </h3>
            <p className="text-[13px] leading-relaxed text-[#33443c] text-justify">
              {poem.note}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#2c3b34]/10 bg-[#f8f4e8] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            style={{ backgroundColor: poet.accentHex }}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
          >
            返回地图
          </button>
        </div>
      </div>
    </div>
  );
}
