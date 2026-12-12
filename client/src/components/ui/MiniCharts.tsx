import React from 'react';

export const SimpleBarChart: React.FC<{
  title: string;
  unit?: string;
  data: Array<{ label: string; value: number }>;
}> = ({ title, unit = '', data }) => {
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="ft-card p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#F4F7F5]">{title}</h3>
        <span className="text-xs text-[#9BB3A4]">Max: {max} {unit}</span>
      </div>
      {data.length === 0 ? (
        <p className="text-xs text-[#9BB3A4]">No entries recorded yet for this chart.</p>
      ) : (
        <div className="flex items-end gap-2 h-36 pt-4" role="img" aria-label={title}>
          {data.map((item, i) => {
            const pct = Math.max(6, Math.round((item.value / max) * 100));
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <span className="text-[10px] text-[#9BB3A4] font-medium">{item.value}</span>
                <div
                  className="w-full max-w-[36px] rounded-t-lg bg-gradient-to-t from-[#2E9D63] to-[#34D399] transition-all"
                  style={{ height: `${pct}%` }}
                  title={`${item.label}: ${item.value} ${unit}`}
                />
                <span className="text-[10px] text-[#9BB3A4] truncate max-w-full">{item.label}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const SimpleLineChart: React.FC<{
  title: string;
  unit?: string;
  data: Array<{ label: string; value: number }>;
}> = ({ title, unit = '', data }) => {
  if (data.length === 0) {
    return (
      <div className="ft-card p-5">
        <h3 className="text-sm font-semibold text-[#F4F7F5]">{title}</h3>
        <p className="text-xs text-[#9BB3A4] mt-3">Log at least 1 entry to visualize this trend.</p>
      </div>
    );
  }

  const values = data.map((d) => d.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(0.5, maxVal - minVal);
  const width = 320;
  const height = 110;
  const pad = 14;

  const points = data.map((d, i) => {
    const x =
      data.length === 1
        ? width / 2
        : pad + (i / (data.length - 1)) * (width - pad * 2);
    const y = height - pad - ((d.value - minVal) / span) * (height - pad * 2);
    return { x, y, ...d };
  });

  const pathD = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="ft-card p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#F4F7F5]">{title}</h3>
        <span className="text-xs text-[#34D399] font-semibold">
          Latest: {data[data.length - 1].value} {unit}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-32 overflow-visible"
        role="img"
        aria-label={`${title} trend from ${minVal} to ${maxVal} ${unit}`}
      >
        <path d={pathD} fill="none" stroke="#34D399" strokeWidth="2.8" strokeLinecap="round" />
        {points.map((p, idx) => (
          <g key={idx}>
            <circle cx={p.x} cy={p.y} r="4" fill="#0D1712" stroke="#34D399" strokeWidth="2.2" />
          </g>
        ))}
      </svg>
      <div className="flex justify-between text-[11px] text-[#9BB3A4]">
        <span>{data[0].label}</span>
        <span>Min {minVal} / Max {maxVal} {unit}</span>
        <span>{data[data.length - 1].label}</span>
      </div>
    </div>
  );
};
