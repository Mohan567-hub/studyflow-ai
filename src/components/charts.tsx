import { useId, type ReactNode } from 'react';
import { durationLabel } from '../lib/date';

export interface BarDatum {
  label: string;
  value: number;
  current?: boolean;
}

export function BarChart({
  data,
  height = 150,
  formatValue,
  showValues = true,
  ariaLabel = 'Study time bar chart',
}: {
  data: BarDatum[];
  height?: number;
  formatValue?: (value: number) => string;
  showValues?: boolean;
  ariaLabel?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const fmt = formatValue ?? ((v: number) => (v === 0 ? '0' : durationLabel(v)));
  return (
    <div className="bar-chart" role="img" aria-label={ariaLabel}>
      {data.map((d, index) => {
        const pct = d.value > 0 ? Math.max(5, Math.round((d.value / max) * 100)) : 0;
        return (
          <div className={`bar-col ${d.current ? 'is-current' : ''}`} key={`${d.label}-${index}`}>
            {showValues && <span className="bar-value">{fmt(d.value)}</span>}
            <div className="bar-track" style={{ height }}>
              <div
                className="bar-fill"
                style={{ height: `${pct}%` }}
                title={`${d.label}: ${fmt(d.value)}`}
              />
            </div>
            <span className="bar-label">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export interface DonutSegment {
  value: number;
  color: string;
  label?: string;
}

export function DonutChart({
  segments,
  size = 168,
  thickness = 22,
  center,
}: {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  center?: ReactNode;
}) {
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  let cursor = 0;
  const parts: string[] = [];
  if (total <= 0) {
    parts.push('var(--surface-3) 0deg 360deg');
  } else {
    for (const seg of segments) {
      const sweep = (Math.max(0, seg.value) / total) * 360;
      if (sweep <= 0) continue;
      parts.push(`${seg.color} ${cursor}deg ${cursor + sweep}deg`);
      cursor += sweep;
    }
    if (cursor < 359.9) parts.push(`var(--surface-3) ${cursor}deg 360deg`);
  }
  const inner = size - thickness * 2;
  return (
    <div
      className="donut"
      style={{ width: size, height: size, background: `conic-gradient(${parts.join(', ')})` }}
      role="img"
      aria-label="Distribution chart"
    >
      <div className="donut-inner" style={{ width: inner, height: inner }}>
        {center}
      </div>
    </div>
  );
}

export function ProgressRing({
  percent,
  size = 128,
  stroke = 12,
  children,
  trackColor,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  trackColor?: string;
}) {
  const id = useId().replace(/:/g, '');
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safe = Math.max(0, Math.min(100, percent));
  const offset = circumference - (safe / 100) * circumference;
  return (
    <div className="progress-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8b6cff" />
            <stop offset="55%" stopColor="#6d4df6" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor ?? 'var(--surface-3)'}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="progress-ring-content">{children}</div>
    </div>
  );
}
