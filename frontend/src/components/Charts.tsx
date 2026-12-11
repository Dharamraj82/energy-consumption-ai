"use client";

import React, { useState } from "react";

interface HistoryForecastChartProps {
  history: Array<{ label: string; value: number }>;
  predictionKw: number;
  lowerKw: number;
  upperKw: number;
  actualNextKw?: number | null;
  persistenceKw?: number | null;
}

export function HistoryForecastChart({
  history,
  predictionKw,
  lowerKw,
  upperKw,
  actualNextKw,
  persistenceKw,
}: HistoryForecastChartProps) {
  if (history.length === 0) return null;

  const width = 760;
  const height = 250;
  const padL = 44;
  const padR = 24;
  const padT = 20;
  const padB = 34;

  const allValues = [
    ...history.map((h) => h.value),
    predictionKw,
    upperKw,
    ...(actualNextKw !== undefined && actualNextKw !== null ? [actualNextKw] : []),
  ];
  const maxY = Math.max(2.5, Math.ceil((Math.max(...allValues) + 0.3) * 2) / 2);
  const totalPoints = history.length + 1;

  const xAt = (idx: number) =>
    padL + (idx / Math.max(1, totalPoints - 1)) * (width - padL - padR);
  const yAt = (val: number) =>
    padT + (1 - Math.min(Math.max(val, 0), maxY) / maxY) * (height - padT - padB);

  const histPath = history
    .map((pt, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(pt.value).toFixed(1)}`)
    .join(" ");

  const lastIdx = history.length - 1;
  const predIdx = history.length;
  const lastX = xAt(lastIdx);
  const lastY = yAt(history[lastIdx].value);
  const predX = xAt(predIdx);
  const predY = yAt(predictionKw);
  const bandTop = yAt(upperKw);
  const bandBot = yAt(lowerKw);

  const yTicks = [0, maxY * 0.25, maxY * 0.5, maxY * 0.75, maxY];

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto min-w-[320px] select-none"
        role="img"
        aria-label="24-hour power consumption history and next-hour forecast"
      >
        {yTicks.map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="var(--chart-grid)"
                strokeDasharray="3 4"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fill="var(--chart-axis)"
                className="text-[10.5px] font-mono"
              >
                {tick.toFixed(1)}
              </text>
            </g>
          );
        })}

        <line
          x1={(lastX + predX) / 2}
          y1={padT}
          x2={(lastX + predX) / 2}
          y2={height - padB}
          stroke="var(--chart-grid)"
          strokeDasharray="4 4"
        />

        <polygon
          points={`${lastX},${lastY} ${predX},${bandTop} ${predX},${bandBot}`}
          fill="rgba(16, 185, 129, 0.16)"
        />
        <line
          x1={predX}
          y1={bandTop}
          x2={predX}
          y2={bandBot}
          stroke="#10b981"
          strokeWidth={2}
          strokeOpacity={0.55}
        />

        <path
          d={histPath}
          fill="none"
          stroke="#0ea5e9"
          strokeWidth={2.2}
          strokeLinejoin="round"
        />

        {history.map((pt, i) => (
          <circle
            key={`${pt.label}-${i}`}
            cx={xAt(i)}
            cy={yAt(pt.value)}
            r={2.5}
            fill="#0ea5e9"
          />
        ))}

        <line
          x1={lastX}
          y1={lastY}
          x2={predX}
          y2={predY}
          stroke="#10b981"
          strokeWidth={2.2}
          strokeDasharray="5 4"
        />

        {persistenceKw !== undefined && persistenceKw !== null && (
          <circle
            cx={predX}
            cy={yAt(persistenceKw)}
            r={4}
            fill="none"
            stroke="#f59e0b"
            strokeWidth={1.8}
          />
        )}

        {actualNextKw !== undefined && actualNextKw !== null && (
          <circle
            cx={predX}
            cy={yAt(actualNextKw)}
            r={5}
            fill="var(--text-primary)"
            stroke="var(--chart-point-stroke)"
            strokeWidth={1.5}
          />
        )}

        <circle
          cx={predX}
          cy={predY}
          r={5.5}
          fill="#10b981"
          stroke="var(--chart-point-stroke)"
          strokeWidth={1.5}
        />

        {history.map((pt, i) => {
          if (i % 6 !== 0 && i !== history.length - 1) return null;
          return (
            <text
              key={`xl-${i}`}
              x={xAt(i)}
              y={height - 10}
              textAnchor="middle"
              fill="var(--chart-axis)"
              className="text-[10px] font-mono"
            >
              {pt.label}
            </text>
          );
        })}
        <text
          x={predX}
          y={height - 10}
          textAnchor="middle"
          className="fill-emerald-600 dark:fill-emerald-400 text-[10.5px] font-mono font-semibold"
        >
          Next hr
        </text>
      </svg>

      <div className="mt-2.5 flex flex-wrap items-center gap-4 sm:gap-5 text-[11.5px] theme-text-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-sky-500 inline-block" /> Past 24h (kW)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> AI Forecast (±0.32 kW range)
        </span>
        {persistenceKw !== undefined && persistenceKw !== null && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-amber-500 inline-block" /> Same as Right Now
          </span>
        )}
        {actualNextKw !== undefined && actualNextKw !== null && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-900 dark:bg-white inline-block" /> What Actually Happened
          </span>
        )}
      </div>
    </div>
  );
}

interface MultiSeriesPoint {
  label: string;
  actual: number;
  tunedRf?: number;
  persistence?: number;
  linear?: number;
}

export function MultiSeriesLineChart({
  data,
  showTuned = true,
  showPersistence = false,
  showLinear = false,
}: {
  data: MultiSeriesPoint[];
  showTuned?: boolean;
  showPersistence?: boolean;
  showLinear?: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (data.length === 0) return null;

  const width = 880;
  const height = 280;
  const padL = 44;
  const padR = 20;
  const padT = 18;
  const padB = 34;

  const vals: number[] = [];
  for (const d of data) {
    vals.push(d.actual);
    if (showTuned && d.tunedRf !== undefined) vals.push(d.tunedRf);
    if (showPersistence && d.persistence !== undefined) vals.push(d.persistence);
    if (showLinear && d.linear !== undefined) vals.push(d.linear);
  }
  const maxY = Math.max(1.5, Math.ceil((Math.max(...vals) + 0.2) * 2) / 2);

  const xAt = (idx: number) =>
    padL + (idx / Math.max(1, data.length - 1)) * (width - padL - padR);
  const yAt = (v: number) =>
    padT + (1 - Math.min(Math.max(v, 0), maxY) / maxY) * (height - padT - padB);

  const buildPath = (getter: (d: MultiSeriesPoint) => number | undefined) => {
    let path = "";
    data.forEach((d, i) => {
      const v = getter(d);
      if (v === undefined) return;
      path += `${path === "" ? "M" : " L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`;
    });
    return path;
  };

  const yTicks = [0, maxY * 0.25, maxY * 0.5, maxY * 0.75, maxY];
  const labelStride = Math.max(1, Math.floor(data.length / 6));
  const hovered = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="relative w-full overflow-x-auto">
      {hovered && (
        <div className="mb-3 card-inset rounded-md px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-[12px] num-tabular">
          <span className="font-mono theme-text-secondary">{hovered.label}</span>
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-sky-600 dark:text-sky-400 font-semibold">
              Real Usage: {hovered.actual.toFixed(2)} kW
            </span>
            {showTuned && hovered.tunedRf !== undefined && (
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                AI Forecast: {hovered.tunedRf.toFixed(2)} kW
              </span>
            )}
            {showLinear && hovered.linear !== undefined && (
              <span className="text-amber-600 dark:text-amber-400">
                Trend Line: {hovered.linear.toFixed(2)} kW
              </span>
            )}
            {showPersistence && hovered.persistence !== undefined && (
              <span className="theme-text-secondary">
                Same-as-Now: {hovered.persistence.toFixed(2)} kW
              </span>
            )}
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto min-w-[320px] select-none"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {yTicks.map((t) => {
          const y = yAt(t);
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="var(--chart-grid)"
                strokeDasharray="3 4"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fill="var(--chart-axis)"
                className="text-[10.5px] font-mono"
              >
                {t.toFixed(1)}
              </text>
            </g>
          );
        })}

        <path d={buildPath((d) => d.actual)} fill="none" stroke="#0ea5e9" strokeWidth={1.9} />
        {showPersistence && (
          <path
            d={buildPath((d) => d.persistence)}
            fill="none"
            stroke="var(--chart-axis)"
            strokeWidth={1.3}
            strokeDasharray="3 3"
          />
        )}
        {showLinear && (
          <path
            d={buildPath((d) => d.linear)}
            fill="none"
            stroke="#f59e0b"
            strokeWidth={1.4}
            strokeOpacity={0.85}
          />
        )}
        {showTuned && (
          <path
            d={buildPath((d) => d.tunedRf)}
            fill="none"
            stroke="#10b981"
            strokeWidth={2}
          />
        )}

        {hoverIdx !== null && (
          <line
            x1={xAt(hoverIdx)}
            y1={padT}
            x2={xAt(hoverIdx)}
            y2={height - padB}
            stroke="var(--border-strong)"
          />
        )}

        {data.map((_, i) => {
          const colW = (width - padL - padR) / Math.max(1, data.length);
          return (
            <rect
              key={`h-${i}`}
              x={xAt(i) - colW / 2}
              y={padT}
              width={Math.max(4, colW)}
              height={height - padT - padB}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
            />
          );
        })}

        {data.map((d, i) => {
          if (i % labelStride !== 0 && i !== data.length - 1) return null;
          return (
            <text
              key={`lbl-${i}`}
              x={xAt(i)}
              y={height - 10}
              textAnchor="middle"
              fill="var(--chart-axis)"
              className="text-[10px] font-mono"
            >
              {d.label.slice(5, 16)}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

export function CompactBarChart({
  bars,
  unit = "kW",
  accent = "#0ea5e9",
}: {
  bars: Array<{ label: string; value: number }>;
  unit?: string;
  accent?: string;
}) {
  if (bars.length === 0) return null;
  const max = Math.max(0.01, ...bars.map((b) => b.value));

  return (
    <div className="w-full">
      <div className="flex items-end gap-1.5 h-36 pt-4">
        {bars.map((b) => {
          const pct = Math.max(4, (b.value / max) * 100);
          return (
            <div key={b.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
              <div className="relative w-full flex justify-center h-full items-end">
                <div
                  className="w-full max-w-[22px] rounded-t-md transition-opacity group-hover:opacity-100 opacity-85"
                  style={{ height: `${pct}%`, backgroundColor: accent }}
                  title={`${b.label}: ${b.value.toFixed(3)} ${unit}`}
                />
              </div>
              <span className="text-[10px] font-mono theme-text-muted truncate max-w-full">
                {b.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
