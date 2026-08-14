import React from 'react';

export function WeekTrendChart({ data = {} }) {
  const weeks = Object.keys(data).sort();
  if (weeks.length === 0) return <div className="no-chart-data">No weekly trend data available</div>;

  const maxVal = Math.max(...Object.values(data), 1);
  const chartHeight = 140;
  const barWidth = 40;
  const gap = 30;
  const totalWidth = weeks.length * (barWidth + gap) + 40;

  return (
    <div className="chart-wrapper">
      <div className="chart-title">Forecast Units Trend by Week</div>
      <div className="svg-container">
        <svg width="100%" height={chartHeight + 40} viewBox={`0 0 ${Math.max(totalWidth, 360)} ${chartHeight + 40}`}>
          {weeks.map((week, idx) => {
            const val = data[week] || 0;
            const barH = (val / maxVal) * (chartHeight - 30);
            const x = 30 + idx * (barWidth + gap);
            const y = chartHeight - barH;

            return (
              <g key={week}>
                {/* Bar */}
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={Math.max(barH, 4)}
                  rx={4}
                  fill="url(#trendGrad)"
                />
                {/* Value label */}
                <text x={x + barWidth / 2} y={y - 6} textAnchor="middle" fill="#93c5fd" fontSize="11" fontWeight="600">
                  {val.toLocaleString()}
                </text>
                {/* X axis label */}
                <text x={x + barWidth / 2} y={chartHeight + 20} textAnchor="middle" fill="#94a3b8" fontSize="10">
                  {week.replace('2026-', '')}
                </text>
              </g>
            );
          })}
          <defs>
            <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    </div>
  );
}

export function DcDistributionChart({ data = {} }) {
  const dcs = Object.keys(data).sort();
  if (dcs.length === 0) return <div className="no-chart-data">No DC distribution data available</div>;

  const total = Object.values(data).reduce((a, b) => a + b, 0) || 1;
  const colors = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#6366f1'];

  return (
    <div className="chart-wrapper">
      <div className="chart-title">Forecast Distribution by DC</div>
      <div className="dc-progress-list">
        {dcs.map((dc, idx) => {
          const val = data[dc] || 0;
          const pct = ((val / total) * 100).toFixed(1);
          const color = colors[idx % colors.length];

          return (
            <div key={dc} className="dc-progress-item">
              <div className="dc-progress-label">
                <span className="dc-name">{dc}</span>
                <span className="dc-val">{val.toLocaleString()} units ({pct}%)</span>
              </div>
              <div className="progress-bg">
                <div
                  className="progress-fill"
                  style={{ width: `${pct}%`, backgroundColor: color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SkuBarChart({ data = {} }) {
  const skus = Object.keys(data).slice(0, 8); // Top 8 SKUs
  if (skus.length === 0) return <div className="no-chart-data">No SKU forecast data available</div>;

  const maxVal = Math.max(...skus.map(s => data[s]), 1);

  return (
    <div className="chart-wrapper">
      <div className="chart-title">Top SKU Forecast Demand</div>
      <div className="sku-bar-list">
        {skus.map((sku) => {
          const val = data[sku] || 0;
          const pct = Math.min(((val / maxVal) * 100), 100);

          return (
            <div key={sku} className="sku-bar-item">
              <span className="sku-code">{sku}</span>
              <div className="sku-bar-bg">
                <div className="sku-bar-fill" style={{ width: `${pct}%` }} />
              </div>
              <span className="sku-val">{val.toLocaleString()}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
