import React, { useState } from 'react';

export interface PieSlice {
  label: string;
  value: number;
  color: string;
}

interface InteractivePieChartProps {
  title: string;
  subtitle: string;
  slices: PieSlice[];
  centerLabel: string;
  centerValue: string | number;
}

export const InteractivePieChart: React.FC<InteractivePieChartProps> = ({
  title,
  subtitle,
  slices,
  centerLabel,
  centerValue,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  const radius = 64;
  const strokeWidth = 26;
  const cx = 90;
  const cy = 90;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;

  const activeSlice = hoveredIdx !== null ? slices[hoveredIdx] : null;
  const activePct =
    activeSlice && total > 0 ? ((activeSlice.value / total) * 100).toFixed(1) : null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
      <div>
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
      </div>

      <div className="mt-4 flex flex-col sm:flex-row items-center gap-6">
        <div className="relative w-[180px] h-[180px] shrink-0">
          <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
            {total === 0 ? (
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="transparent"
                stroke="#E2E8F0"
                strokeWidth={strokeWidth}
              />
            ) : (
              slices.map((slice, idx) => {
                if (slice.value <= 0) return null;
                const fraction = slice.value / total;
                const dashLength = fraction * circumference;
                const dashOffset = -cumulativePercent * circumference;
                cumulativePercent += fraction;
                const isHovered = hoveredIdx === idx;

                return (
                  <circle
                    key={slice.label}
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill="transparent"
                    stroke={slice.color}
                    strokeWidth={isHovered ? strokeWidth + 5 : strokeWidth}
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => setHoveredIdx(hoveredIdx === idx ? null : idx)}
                  />
                );
              })
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
            <span className="text-[11px] font-medium text-slate-500 leading-tight truncate max-w-[92px]">
              {activeSlice ? activeSlice.label : centerLabel}
            </span>
            <span className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
              {activeSlice ? `${activeSlice.value} (${activePct}%)` : centerValue}
            </span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2.5">
          {slices.map((slice, idx) => {
            const pct = total > 0 ? ((slice.value / total) * 100).toFixed(1) : '0.0';
            const isActive = hoveredIdx === idx;
            return (
              <button
                key={slice.label}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => setHoveredIdx(hoveredIdx === idx ? null : idx)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors ${
                  isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="text-sm font-medium text-slate-700 truncate">
                    {slice.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-2 font-mono text-xs tabular-nums">
                  <span className="font-bold text-slate-900">{slice.value}</span>
                  <span className="text-slate-500">({pct}%)</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
