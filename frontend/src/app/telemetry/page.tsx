"use client";

import React, { useEffect, useState } from "react";
import PageShell from "@/components/PageShell";
import { CompactBarChart, MultiSeriesLineChart } from "@/components/Charts";
import { DataSummaryResponse, HourlyDataResponse, mlApi } from "@/lib/api";

const SPLIT_LABELS: Record<string, string> = {
  train: "Learned From",
  validation: "Tuned On",
  test: "Final Check",
};

export default function TelemetryPage() {
  const [summary, setSummary] = useState<DataSummaryResponse | null>(null);
  const [series, setSeries] = useState<HourlyDataResponse | null>(null);
  const [offset, setOffset] = useState(0);
  const [step, setStep] = useState(1);
  const [startDate, setStartDate] = useState("2010-04-24T00:00");
  const [endDate, setEndDate] = useState("2010-11-26T21:00");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    mlApi
      .getDataSummary()
      .then(setSummary)
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : "Failed to load summary."));
  }, []);

  useEffect(() => {
    mlApi
      .getHourlyData({
        start: `${startDate}:00`,
        end: `${endDate}:00`,
        offset,
        limit: 168,
        step,
      })
      .then((res) => {
        setSeries(res);
        setErrorMsg(null);
      })
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : "Failed to load series."));
  }, [startDate, endDate, offset, step]);

  return (
    <PageShell
      title="Past Home Electricity Data"
      subtitle="Explore 4 years of real hourly home readings and see which times of day use the most electricity."
    >
      {errorMsg && (
        <div className="mb-6 rounded-lg bg-red-500/12 border border-red-500/35 p-4 text-[13px] text-red-700 dark:text-red-200">
          {errorMsg}
        </div>
      )}

      {summary && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8 num-tabular">
            <div className="card-obsidian card-obsidian-interactive rounded-lg p-5">
              <span className="text-[12px] theme-text-muted block">Hourly Meter Readings</span>
              <span className="text-2xl sm:text-3xl font-semibold theme-text-primary mt-1 block">
                {summary.hourly_observations.toLocaleString()}
              </span>
              <span className="text-[11.5px] theme-text-muted mt-1 block">
                From {summary.raw_minute_records.toLocaleString()} minute checks
              </span>
            </div>

            <div className="card-obsidian card-obsidian-interactive rounded-lg p-5">
              <span className="text-[12px] theme-text-muted block">Typical Home Usage</span>
              <span className="text-2xl sm:text-3xl font-semibold theme-text-primary mt-1 block">
                {summary.power_stats_kw.mean_kw.toFixed(2)} kW
              </span>
              <span className="text-[11.5px] theme-text-muted mt-1 block">
                Half of all hours are below {summary.power_stats_kw.median_kw.toFixed(2)} kW
              </span>
            </div>

            <div className="card-obsidian card-obsidian-interactive rounded-lg p-5">
              <span className="text-[12px] theme-text-muted block">Highest Hour Recorded</span>
              <span className="text-2xl sm:text-3xl font-semibold text-amber-600 dark:text-amber-400 mt-1 block">
                {summary.power_stats_kw.max_kw.toFixed(2)} kW
              </span>
              <span className="text-[11.5px] theme-text-muted mt-1 block">
                95% of hours stay below {summary.power_stats_kw.p95_kw.toFixed(2)} kW
              </span>
            </div>

            <div className="card-obsidian card-obsidian-interactive rounded-lg p-5">
              <span className="text-[12px] theme-text-muted block">Clean Complete Hours</span>
              <span className="text-2xl sm:text-3xl font-semibold text-sky-600 dark:text-sky-400 mt-1 block">
                {summary.feature_samples.toLocaleString()}
              </span>
              <span className="text-[11.5px] theme-text-muted mt-1 block">
                {summary.interpolated_missing_hours} short gaps filled smoothly
              </span>
            </div>
          </div>

          <div className="card-obsidian rounded-lg p-6 mb-8">
            <h2 className="text-[16px] font-semibold theme-text-primary mb-1">
              How the 4 Years Were Divided (In Time Order)
            </h2>
            <p className="text-[13px] theme-text-secondary mb-5">
              Older readings taught the AI, middle readings fine-tuned it, and the newest readings
              tested it fairly — never peeking ahead.
            </p>
            <div className="w-full h-3 rounded-full overflow-hidden flex card-inset mb-5">
              <div className="bg-sky-500/80 h-full" style={{ width: "70%" }} />
              <div className="bg-amber-500/80 h-full" style={{ width: "15%" }} />
              <div className="bg-emerald-500 h-full" style={{ width: "15%" }} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[12.5px] num-tabular">
              {summary.chronological_splits.map((s) => (
                <div key={s.split} className="card-inset rounded-md p-3.5">
                  <div className="flex justify-between font-semibold theme-text-primary mb-1">
                    <span>
                      {SPLIT_LABELS[s.split] ?? s.split} ({s.proportion_pct}%)
                    </span>
                    <span className="font-mono">{s.samples.toLocaleString()} hrs</span>
                  </div>
                  <div className="text-[11.5px] font-mono theme-text-muted">
                    {s.start_timestamp.slice(0, 10)} → {s.end_timestamp.slice(0, 10)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
            <div className="lg:col-span-7 card-obsidian rounded-lg p-6">
              <h2 className="text-[16px] font-semibold theme-text-primary mb-1">
                Average Usage by Hour of Day (kW)
              </h2>
              <p className="text-[13px] theme-text-secondary mb-3">
                Electricity normally climbs during morning (7–9 AM) and evening (6–10 PM) routines.
              </p>
              <CompactBarChart
                bars={summary.hourly_profile.map((h) => ({
                  label: String(h.hour).padStart(2, "0"),
                  value: h.mean_kw,
                }))}
                accent="#0ea5e9"
              />
            </div>

            <div className="lg:col-span-5 card-obsidian rounded-lg p-6">
              <h2 className="text-[16px] font-semibold theme-text-primary mb-1">
                Average Usage by Day of Week (kW)
              </h2>
              <p className="text-[13px] theme-text-secondary mb-3">
                Compare everyday Monday through Sunday home electricity use.
              </p>
              <CompactBarChart
                bars={summary.weekday_profile.map((d) => ({
                  label: d.day_name.slice(0, 3),
                  value: d.mean_kw,
                }))}
                accent="#10b981"
              />
            </div>
          </div>
        </>
      )}

      <div className="card-obsidian rounded-lg p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-[17px] font-semibold theme-text-primary">Browse Hourly Readings Over Time</h2>
            <p className="text-[13px] theme-text-secondary mt-0.5">
              Hover over the chart to inspect exact electricity usage (kW) at any hour.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:items-center gap-3 text-[12px] w-full lg:w-auto">
            <div>
              <label className="block theme-text-muted mb-1">Start</label>
              <input
                type="datetime-local"
                value={startDate}
                onChange={(e) => {
                  setOffset(0);
                  setStartDate(e.target.value);
                }}
                className="w-full rounded-md card-inset px-3 py-1.5 font-mono theme-text-primary"
              />
            </div>
            <div>
              <label className="block theme-text-muted mb-1">End</label>
              <input
                type="datetime-local"
                value={endDate}
                onChange={(e) => {
                  setOffset(0);
                  setEndDate(e.target.value);
                }}
                className="w-full rounded-md card-inset px-3 py-1.5 font-mono theme-text-primary"
              />
            </div>
            <div>
              <label className="block theme-text-muted mb-1">Resolution</label>
              <select
                value={step}
                onChange={(e) => {
                  setOffset(0);
                  setStep(Number(e.target.value));
                }}
                className="w-full rounded-md card-inset px-3 py-1.5 theme-text-primary"
              >
                <option value={1} className="bg-white dark:bg-[#111318] text-slate-900 dark:text-white">1-Hour</option>
                <option value={6} className="bg-white dark:bg-[#111318] text-slate-900 dark:text-white">6-Hour</option>
                <option value={24} className="bg-white dark:bg-[#111318] text-slate-900 dark:text-white">Daily (24h)</option>
              </select>
            </div>
          </div>
        </div>

        {series && (
          <>
            <MultiSeriesLineChart
              data={series.records.map((r) => ({
                label: r.timestamp.replace("T", " "),
                actual: r.global_active_power_kw,
              }))}
              showTuned={false}
            />

            <div className="mt-5 pt-4 border-t theme-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12.5px] theme-text-secondary num-tabular">
              <span>
                Showing {offset + 1}–{offset + series.returned} of{" "}
                {series.total_matching.toLocaleString()} points
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - 168))}
                  className="px-3 py-1.5 rounded-lg card-inset theme-text-primary disabled:opacity-35 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={offset + series.returned >= series.total_matching}
                  onClick={() => setOffset(offset + 168)}
                  className="px-3 py-1.5 rounded-lg card-inset theme-text-primary disabled:opacity-35 cursor-pointer"
                >
                  Next 168h
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}
